"""The launch desk: one SQLite file with the customer records, the release, the drafts and every decision."""

import json
import sqlite3
from pathlib import Path

from .rules import before, fingerprint

COMPANY = Path(__file__).parent.parent / "company"
TABLES = """
create table record (name text primary key, json text not null);
create table customers (name text primary key, json text not null);
create table deals (id text primary key, customer text not null, json text not null);
create table feedback (id text primary key, customer text, date text not null, json text not null);
create table drafts (id text primary key, customer text not null unique, json text not null);
create table approvals (draft text primary key, by text not null, fingerprint text not null);
create table sent (draft text primary key, json text not null);
create table stops (n integer primary key, guardrail text not null, reason text not null, json text not null);
"""


class Stopped(Exception):
    """A guardrail said no."""

    def __init__(self, guardrail, reason):
        super().__init__(f"[{guardrail}] {reason}")
        self.guardrail, self.reason = guardrail, reason


def read_company(folder=COMPANY):
    return {f.stem: json.loads(f.read_text("utf-8")) for f in Path(folder).glob("*.json")}


class Desk:
    def __init__(self, file):
        self.file = str(file)
        self.db = sqlite3.connect(self.file, isolation_level=None, timeout=10, check_same_thread=False)
        self.db.row_factory = sqlite3.Row

    @classmethod
    def new(cls, file, company=None):
        """A fresh desk, filled with the sample company."""
        data = company or read_company()
        Path(file).unlink(missing_ok=True) if str(file) != ":memory:" else None
        desk = cls(file)
        desk.db.executescript(TABLES)
        for name in ("about", "releases", "release-record", "price-rules"):
            desk.put(name, data[name])
        for c in data["customers"]:
            desk.db.execute("insert into customers values (?, ?)", (c["name"], json.dumps(c)))
        for d in data["deals"]:
            desk.db.execute("insert into deals values (?, ?, ?)", (d["id"], d["customer"], json.dumps(d)))
        for f in data["feedback"]:
            desk.db.execute("insert into feedback values (?, ?, ?, ?)", (f["id"], f["customer"], f["date"], json.dumps(f)))
        return desk

    def close(self):
        self.db.close()

    def put(self, name, value):
        self.db.execute("insert or replace into record values (?, ?)", (name, json.dumps(value)))

    def get(self, name, default=None):
        row = self.db.execute("select json from record where name = ?", (name,)).fetchone()
        return json.loads(row[0]) if row else default

    def _all(self, sql, *values):
        return [json.loads(r["json"]) for r in self.db.execute(sql, values)]

    # Reading

    def release(self):
        return self.get("release-record")

    def limit_pct(self):
        return self.get("price-rules")["limit"]["pct"]

    def approved_option(self):
        chosen = self.get("approved-price")
        return next((o for o in self.get("price-rules")["options"] if o["id"] == chosen), None)

    def customers(self):
        return [self._with_deals(c) for c in self._all("select json from customers order by rowid")]

    def customer(self, name):
        found = self._all("select json from customers where name = ?", name)
        return self._with_deals(found[0]) if found else None

    def _with_deals(self, c):
        deals = self._all("select json from deals where customer = ? order by id", c["name"])
        return {**c, "deals": deals, "deal_value": max((d["yearly"] for d in deals), default=0)}

    def feedback(self, customer=None):
        return self._all("select json from feedback where customer = ? order by date", customer) if customer else self._all("select json from feedback order by date")

    def draft(self, number):
        found = self._all("select json from drafts where id = ?", number)
        return found[0] if found else None

    def drafts(self):
        return self._all("select json from drafts order by id")

    def sent(self):
        return self._all("select json from sent order by draft")

    def approval(self, draft):
        row = self.db.execute("select * from approvals where draft = ?", (draft,)).fetchone()
        return dict(row) if row else None

    def stops(self):
        return [{"guardrail": r["guardrail"], "reason": r["reason"], **json.loads(r["json"])} for r in self.db.execute("select * from stops order by n")]

    # Changing. Every change goes through the guardrails, whoever asks for it.

    def _guard(self, tool, given):
        no = before(self, tool, given)
        if no:
            self.db.execute("insert into stops (guardrail, reason, json) values (?, ?, ?)", (*no, json.dumps({"tool": tool, "input": given})))
            raise Stopped(*no)

    def save_draft(self, **given):
        self._guard("save_draft", given)
        before_it = self.db.execute("select id from drafts where customer = ?", (given["customer"],)).fetchone()
        number = before_it["id"] if before_it else f"MSG-{self.db.execute('select count(*) from drafts').fetchone()[0] + 1:02}"
        draft = {"id": number, "customer": given["customer"], "to": given["to"], "subject": given["subject"], "body": given["body"], "quote": {m: given[f"{m}_month"] for m in ("quiet", "normal", "busy")}}
        self.db.execute("insert or replace into drafts values (?, ?, ?)", (number, draft["customer"], json.dumps(draft)))
        return draft

    def approve(self, number, by):
        """A person's yes to the exact text they saw. Agents have no tool for this."""
        self.db.execute("insert or replace into approvals values (?, ?, ?)", (number, by, fingerprint(self.draft(number))))

    def send_message(self, draft_id):
        """Puts the message in the test outbox. Nothing leaves this computer."""
        self._guard("send_message", {"draft_id": draft_id})
        draft = self.draft(draft_id)
        self.db.execute("insert or ignore into sent values (?, ?)", (draft_id, json.dumps(draft)))
        return {"sent": draft_id, "to": "the test outbox"}
