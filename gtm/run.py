"""Moves a launch from step to step. It stops at every decision until a person answers."""

import json
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

from .desk import Desk
from .cycle import Cycle
from .steps import Problem

# Stage, id, method, name, who decides, their job, and the button they press.
STEPS = [
    ("plan", "market", "pick_market", "Pick the market", "Noor Ellery", "Go-to-market lead", "Go after this market"),
    ("plan", "shape", "shape", "Shape the product", "Bram Castell", "Product lead", "Order this version"),
    ("launch", "size", "size", "Size the launch", "Imogen Vance", "Product marketing lead", "Go ahead with a full launch"),
    ("launch", "find", "find", "Find who asked", "The account owners", "Account owners", "Use this list"),
    ("plan", "price", "price", "Set the price", "Kofi Adair", "Pricing lead", "Approve this price"),
    ("target", "enrich", "enrich", "Fill in the gaps", "Petra Lindholm", "Revenue operations lead", "Accept these records"),
    ("target", "score", "rank_accounts", "Score every account", "Petra Lindholm", "Revenue operations lead", "Use this ranking"),
    ("target", "territory", "territories", "Share out accounts", "Rosalind Meeks", "Sales lead", "Use these territories"),
    ("launch", "message", "message", "Write the launch", "Imogen Vance", "Product marketing lead", "Approve the message"),
    ("launch", "contact", "contact", "Reach who asked", "The account owners", "Account owners", "Approve the messages"),
    ("engage", "inbound", "inbound", "Answer new leads", "Rosalind Meeks", "Sales lead", "Approve the replies"),
    ("engage", "signals", "signals", "Act on signals", "The account owners", "Account owners", "Approve the messages"),
    ("engage", "campaign", "campaign", "Win a key account", "Imogen Vance", "Product marketing lead", "Start the campaign"),
    ("engage", "trials", "trials", "Convert trials", "Arlo Finch", "Customer success lead", "Approve today's list"),
    ("sell", "sales", "sales", "Prepare the call", "Rosalind Meeks", "Sales lead", "Share it with sellers"),
    ("sell", "deals", "deals", "Price the deal", "Rosalind Meeks", "Sales lead", "Approve the answers"),
    ("sell", "begin", "begin", "Get them started", "Arlo Finch", "Customer success lead", "Start the plans"),
    ("grow", "forecast", "forecast", "Call the year", "Petra Lindholm", "Revenue operations lead", "Share this forecast"),
    ("grow", "renew", "renew", "Keep and grow", "Arlo Finch", "Customer success lead", "Start these plays"),
    ("grow", "measure", "measure", "Learn and repeat", "Petra Lindholm", "Revenue operations lead", "Send the next order"),
]
# These follow each other. Every other step can run at the same time.
CHAIN = ["size", "find", "price", "message", "sales", "contact", "begin", "measure"]


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def new_record():
    return {"id": datetime.now().strftime("%Y%m%d-%H%M%S"), "started_at": now(), "outcome": "running", "usd": 0, "seconds": 0, "steps": [
        {"id": i, "stage": g, "name": n, "person": p, "role": r, "button": b, "status": "next", "runs": [], "moves": [], "sent_back": [], "result": None, "decision": None, "seconds": 0, "usd": 0}
        for g, i, _, n, p, r, b in STEPS]}


class Runner:
    """Keeps one run in a folder: the desk (a database) and run.json (the record)."""

    def __init__(self, folder, changed=lambda record: None, **options):
        self.folder, self.heard, self.lock = Path(folder).resolve(), changed, threading.RLock()
        self.folder.mkdir(parents=True, exist_ok=True)
        self.record = new_record()
        self.desk = Desk.new(self.folder / "desk.db")
        self.cycle = Cycle(self.desk, self.record, self.save, **options)

    def save(self):
        with self.lock:
            for s in self.record["steps"]:
                s["usd"] = round(sum(r["usd"] for r in s["runs"]), 4)
            self.record["usd"] = round(sum(s["usd"] for s in self.record["steps"]), 4)
            self.record["seconds"] = round(sum(s["seconds"] for s in self.record["steps"]), 1)
            (self.folder / "run.json").write_text(json.dumps(self.record, ensure_ascii=False, indent=1) + "\n", "utf-8")
        self.heard(self.record)

    def step(self, name):
        return next(s for s in self.record["steps"] if s["id"] == name)

    def work(self, name):
        """Runs one step up to its decision."""
        step = self.step(name)
        began = time.monotonic()
        step["status"] = "working"
        self.save()
        try:
            step["result"] = getattr(self.cycle, next(m for _, i, m, *_ in STEPS if i == name))(step)
            step["status"] = "waiting"
        except Exception as error:
            step["status"], self.record["outcome"] = "stopped", "stopped"
            step["error"] = str(error) if isinstance(error, Problem) else f"{type(error).__name__}: {error}"
        step["seconds"] = round(time.monotonic() - began, 1)
        self.save()
        return step

    def decide(self, name, choice=None):
        """A person's yes. In the price step they may choose another option that keeps to the limit."""
        step = self.step(name)
        if step["status"] != "waiting":
            raise ValueError("Nothing is waiting for a decision")
        if step["id"] == "price":
            options = {o["option"]: o for o in step["result"]["options"]}
            choice = choice or step["result"]["advice"]["option"]
            if choice not in options or options[choice]["over_limit"]:
                raise ValueError("That price puts customers over the limit")
            self.desk.put("approved-price", choice)
            step["result"]["approved"] = choice
        if step["id"] == "contact":
            for row in step["result"]["customers"]:
                if row["draft"]:
                    self.desk.approve(row["draft"], row["owner"])
                    self.desk.send_message(row["draft"])
            step["result"]["sent"] = [d["id"] for d in self.desk.sent()]
        step["decision"], step["status"] = {"by": step["person"], "at": now()}, "done"
        if all(s["status"] == "done" for s in self.record["steps"]):
            self.record["outcome"] = "finished"
        self.save()

    def everything(self, say=lambda step: None):
        """The whole cycle, with yes to every decision. Used for recordings."""
        def do(name):
            step = self.work(name)
            say(step)
            if step["status"] == "waiting":
                self.decide(name)
            return step["status"] == "done"

        others = [i for _, i, *_ in STEPS if i not in CHAIN]
        with ThreadPoolExecutor(5) as pool:
            chain = pool.submit(lambda: all(do(name) for name in CHAIN))
            done = list(pool.map(do, others))
        return chain.result() and all(done)
