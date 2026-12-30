"""The eight steps. Code does the counting and checking, agents do the reading and writing, a person decides."""

import json
import time
from concurrent.futures import ThreadPoolExecutor

from . import claims
from .claude import AgentError, load_agent, run_agent
from .desk import COMPANY
from .pricing import MONTHS, charge, money, monthly_bill, test_option
from .rules import may_contact

TEXT, FLAG = {"type": "string"}, {"type": "boolean"}


def many(items):
    return {"type": "array", "items": items}


def form(**fields):
    return {"type": "object", "properties": fields, "required": list(fields), "additionalProperties": False}


def one_of(*values):
    return {"type": "string", "enum": list(values)}


def show(tag, value):
    return f"<{tag}>\n{value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, indent=1)}\n</{tag}>"


class Problem(Exception):
    """The step can't finish. The message is the reason a person reads."""


class Launch:
    """One release on its way to customers. `record` is everything that happened."""

    TRIES = 3

    def __init__(self, desk, record, changed=lambda: None, agent=run_agent, after=None):
        self.desk, self.record, self.changed, self.agent = desk, record, changed, agent
        self.after = after or json.loads((COMPANY / "after-launch.json").read_text("utf-8"))
        self.company = [c["name"] for c in desk.customers()]

    def result(self, step):
        return next(s["result"] for s in self.record["steps"] if s["id"] == step)

    def ask(self, step, name, prompt, schema, budget=1.0):
        """One agent doing one job. Its moves and cost go on the record, even when it fails."""
        must_read = {t.split("__")[1] for t in load_agent(name)["tools"] if t.split("__")[1].startswith("read_")}
        again = ""
        for _ in range(self.TRIES):
            used = set()

            def note(move, used=used):
                used.add(move["tool"].split(".")[-1])
                step["moves"].append(move)
                self.changed()

            try:
                answer, usage = self.agent(name, prompt + again, schema, desk_file=self.desk.file, budget=budget, on_move=note)
            except AgentError as error:
                step["runs"].append({**error.usage, "agent": name, "error": str(error)})
                raise Problem(f"The {name} agent stopped: {error}") from error
            step["runs"].append(usage)
            self.changed()
            missed = sorted(must_read - used)
            if not missed:
                return answer
            # An answer that never looked at the records is a guess, however sure it sounds.
            again = f"\n\nYour last answer didn't count, because you never used {', '.join(missed)}. Use it before you answer."
            step["sent_back"].append({"agent": name, "problems": [f"Answered without using {', '.join(missed)}"]})
        raise Problem(f"The {name} agent kept answering without reading its records")

    def until_right(self, step, name, prompt, schema, find_problems):
        """Sends the work back with the reasons until it passes, up to three times."""
        problems = []
        for _ in range(self.TRIES):
            fix = "\n\n" + show("fix_these_problems", problems) if problems else ""
            answer = self.ask(step, name, prompt + fix, schema)
            problems = find_problems(answer)
            if not problems:
                return answer
            step["sent_back"].append({"agent": name, "problems": problems})
            self.changed()
        raise Problem(f"The {name} agent still had problems after {self.TRIES} tries: {problems[0]}")

    # 1

    def size(self, step):
        releases = self.desk.get("releases")
        row = form(release=one_of(*(r["id"] for r in releases)), size=one_of("Full launch", "Small launch", "Release note"), customers_asked={"type": "integer"}, reason=TEXT)

        def wrong(answer):
            got = [r["release"] for r in answer["releases"]]
            bad = [] if sorted(got) == sorted(r["id"] for r in releases) else ["Return every release exactly once"]
            return bad + (["Only one full launch at a time"] if sum(r["size"] == "Full launch" for r in answer["releases"]) > 1 else [])

        sized = self.until_right(step, "launch-sizer", show("releases", releases), form(releases=many(row)), wrong)
        by_id = {r["id"]: r for r in releases}
        order = ["Full launch", "Small launch", "Release note"]
        rows = sorted(({**r, "name": by_id[r["release"]]["name"], "summary": by_id[r["release"]]["summary"]} for r in sized["releases"]), key=lambda r: (order.index(r["size"]), -r["customers_asked"]))
        return {"releases": rows, "read": len(self.desk.feedback())}

    # 2

    def find(self, step):
        record, everything = self.desk.release(), {f["id"]: f for f in self.desk.feedback()}
        row = form(id=TEXT, match=one_of("Asked for it", "Not this", "Unclear"), quote=TEXT, why=TEXT)

        def wrong(answer):
            bad = []
            for r in answer["messages"]:
                if r["id"] not in everything:
                    bad.append(f"{r['id']} doesn't exist")
                elif r["quote"].strip(" .\"'") not in everything[r["id"]]["text"]:
                    bad.append(f"The quote for {r['id']} isn't word for word")
            return bad

        found = self.until_right(step, "request-finder", show("what_shipped", {"name": record["name"], "facts": [f["says"] for f in record["facts"][:5]], "does_not": record["does_not"]}), form(messages=many(row)), wrong)
        messages = [{**r, "customer": everything[r["id"]]["customer"], "date": everything[r["id"]]["date"], "tag": everything[r["id"]]["tag"], "kind": everything[r["id"]]["kind"]} for r in found["messages"]]
        asked = list(dict.fromkeys(m["customer"] for m in messages if m["match"] == "Asked for it" and m["customer"]))
        customers = []
        for name in asked:
            c = self.desk.customer(name)
            person = c["contacts"][0] if c["contacts"] else None
            no = may_contact(self.desk, name, person["email"]) if person else "No contact on file"
            action = "Email" if not no else "Call" if "Call instead" in no else "Don't contact"
            open_deals = [d for d in c["deals"] if d["status"] == "Open"]
            win_back = [d for d in c["deals"] if d["status"] == "Lost" and d["may_reopen"]]
            customers.append({
                "name": name, "type": c["type"], "owner": c["owner"], "contact": person, "action": action, "why_not": no,
                "yearly": c["yearly"], "open_deals": sum(d["yearly"] for d in open_deals), "win_back": sum(d["yearly"] for d in win_back),
                "not_counted": [{"name": d["name"], "yearly": d["yearly"], "why": d["lost_because"]} for d in c["deals"] if d["status"] == "Lost" and not d["may_reopen"]],
                "asked_on": [m["date"] for m in messages if m["customer"] == name and m["match"] == "Asked for it"], "renewal": c["renewal"],
            })
        rank = {"Email": 0, "Call": 1, "Don't contact": 2}
        customers.sort(key=lambda c: (rank[c["action"]], -(c["yearly"] + c["open_deals"] + c["win_back"])))
        reach = [c for c in customers if c["action"] != "Don't contact"]
        return {
            "ask": [{"customer": m["customer"], "owner": self.desk.customer(m["customer"])["owner"], "quote": m["quote"], "why": m["why"]} for m in messages if m["match"] == "Unclear" and m["customer"] and m["customer"] not in asked],
            "read": len(everything), "messages": sorted(messages, key=lambda m: m["date"]), "customers": customers,
            "revenue": sum(c["yearly"] for c in reach), "open_deals": sum(c["open_deals"] for c in reach), "win_back": sum(c["win_back"] for c in reach),
            "not_counted": sum(d["yearly"] for c in customers for d in c["not_counted"]),
        }

    # 3

    def price(self, step):
        rules, customers = self.desk.get("price-rules"), self.desk.customers()
        paying = [c for c in customers if c["type"] == "Customer"]
        tests = [test_option(o, paying, rules["limit"]["pct"]) for o in rules["options"]]
        given = {"rule": rules["limit"]["says"], "options": [{**o, "customers_over_the_limit": t["over_limit"], "customers_tested": len(paying), "earned_in_a_normal_year": t["normal_year"]} for o, t in zip(rules["options"], tests, strict=True)],
                 "who_asked": [{**next(r for r in t["customers"] if r["customer"] == c["name"]), "option": t["name"]} for t in tests for c in paying if c["name"] in {x["name"] for x in self.result("find")["customers"]}]}
        safe = {t["option"] for t in tests if not t["over_limit"]}
        schema = form(option=one_of(*(o["id"] for o in rules["options"])), why=TEXT, risk=TEXT, watch=TEXT, turned_down=many(form(option=one_of(*(o["id"] for o in rules["options"])), reason=TEXT)))
        advice = self.until_right(step, "price-adviser", show("release", {"name": self.desk.release()["name"]}) + "\n\n" + show("tested_options", given), schema,
                                  lambda a: [] if a["option"] in safe else ["This option puts customers over the limit"])
        asked = {c["name"]: c for c in customers if c["name"] in {x["name"] for x in self.result("find")["customers"]}}
        prospects = [test_option(o, [c for c in asked.values() if c["type"] == "Prospect"], rules["limit"]["pct"])["customers"] for o in rules["options"]]
        return {"options": [{**o, **t, "prospects": p} for o, t, p in zip(rules["options"], tests, prospects, strict=True)], "limit": rules["limit"], "tested": len(paying), "advice": advice}

    # 4

    def message(self, step):
        record = self.desk.release()
        kinds = ("headline", "opening", "point", "limit", "action")
        write = form(lines=many(form(kind=one_of(*kinds), text=TEXT, facts=many(TEXT), claim=FLAG)))
        judge = form(lines=many(form(n={"type": "integer"}, verdict=one_of("Proven", "Not proven"), why=TEXT)))
        proof = {k: record[k] for k in ("name", "facts", "does_not", "never_say")}
        rejected, prompt = [], "Write the launch message for this release: " + record["name"]
        for _ in range(self.TRIES):
            lines = self.ask(step, "message-writer", prompt, write)["lines"]
            verdicts = {v["n"]: v for v in self.ask(step, "claim-checker", show("release_record", proof) + "\n\n" + show("lines", [{"n": n, "kind": x["kind"], "text": x["text"], "facts": x["facts"]} for n, x in enumerate(lines, 1)]), judge)["lines"]}
            bad = []
            for n, line in enumerate(lines, 1):
                limits = record["does_not"] if line["kind"] == "limit" else []
                line["problems"] = claims.check_line(line, record, self.company, limits)
                line["verdict"], line["why"] = verdicts.get(n, {}).get("verdict", "Not proven"), verdicts.get(n, {}).get("why", "The checker skipped this line")
                if line["problems"] or line["verdict"] == "Not proven":
                    bad.append({"kind": line["kind"], "text": line["text"], "caught_by": "Code" if line["problems"] else "Claim checker", "why": line["problems"][0] if line["problems"] else line["why"]})
            if not bad:
                return {"lines": lines, "rejected": rejected, "facts": record["facts"], "does_not": record["does_not"], "never_say": record["never_say"]}
            rejected += bad
            step["sent_back"].append({"agent": "message-writer", "problems": [f"{b['text']} -> {b['why']}" for b in bad]})
            prompt = f"Fix the lines that were turned down. Keep the others word for word.\n\n{show('your_lines', [{k: x[k] for k in ('kind', 'text', 'facts', 'claim')} for x in lines])}\n\n{show('turned_down', bad)}"
        raise Problem("The message still had unproven lines after three tries")

    # 5

    def price_in_words(self):
        o = self.desk.approved_option()
        if not o["flat"] and not o["each"]:
            return "Included in every plan at no extra charge."
        if o["flat"]:
            return f"{money(o['flat'])} a month."
        ceiling = f" It never adds more than {o['cap_pct']}% to the monthly bill." if o["cap_pct"] else ""
        return f"The first {o['free']:,} samples each month are free. After that each sample is {round(o['each'] * 100)} cents.{ceiling}"

    def sales(self, step):
        record, price = self.desk.release(), self.price_in_words()
        schema = form(brief=many(form(about=one_of("Who it is for", "What to show", "What it costs"), text=TEXT)), questions=many(form(question=TEXT, answer=TEXT, facts=many(TEXT))),
                      practice=many(form(customer_says=TEXT, replies=many(TEXT), right=one_of("first", "second"), why=TEXT)))
        words = [f"{f['says']} {f['proof']}" for f in record["facts"]] + record["does_not"] + [price] + [f["text"] for f in self.desk.feedback()]
        allowed = [n for n in self.company if any(n in f["says"] and "agreed to be named" in f["proof"] for f in record["facts"])]

        def wrong(a):
            good = [("answer", q["answer"]) for q in a["questions"]] + [("brief", b["text"]) for b in a["brief"]]
            good += [("right reply", p["replies"][p["right"] == "second"]) for p in a["practice"] if len(p["replies"]) == 2]
            bad = [f"In the {where} \"{text}\": {why}" for where, text in good for why in claims.problems(text, words, self.company, allowed)]
            bad += [] if all(len(p["replies"]) == 2 for p in a["practice"]) else ["Every practice moment needs exactly two replies"]
            return bad + ([] if len(a["practice"]) == 3 and len(a["questions"]) == 4 and len(a["brief"]) == 3 else ["Return 3 brief lines, 4 questions and 3 practice moments"])

        return {**self.until_right(step, "sales-coach", f"Prepare the sellers for {record['name']}.\n\n{show('price', price)}", schema, wrong), "price": price}

    # 6

    def contact(self, step):
        """Every customer gets their own writer, and they all work at the same time."""
        reach = [c for c in self.result("find")["customers"] if c["action"] != "Don't contact"]
        if not reach:
            raise Problem("Nobody we may contact has asked for this")
        schema = form(summary=TEXT, call_notes=TEXT)

        def one(c):
            how = f"Email {c['contact']['name']} at {c['contact']['email']} and save the draft. Leave `call_notes` empty." if c["action"] == "Email" else f"{c['contact']['name']} asked us not to email. Write call notes for {c['owner']} instead."
            before = len(self.desk.stops())
            answer = self.ask(step, "outreach-writer", f"The customer is {c['name']}. The account owner is {c['owner']}. {how}", schema)
            draft = next((d for d in self.desk.drafts() if d["customer"] == c["name"]), None)
            if c["action"] == "Email" and not draft:
                raise Problem(f"No message was saved for {c['name']}")
            return {"customer": c["name"], "owner": c["owner"], "action": c["action"], "summary": answer["summary"], "call_notes": answer["call_notes"] if c["action"] == "Call" else "", "draft": draft["id"] if draft else None, "_before": before}

        with ThreadPoolExecutor(5) as pool:
            rows = list(pool.map(one, reach))
        for r in rows:
            r.pop("_before")
            r["message"] = self.desk.draft(r["draft"]) if r["draft"] else None
            c = self.desk.customer(r["customer"])
            r["today"] = round(monthly_bill(c), 2)
            r["quote"] = {m: charge(self.desk.approved_option(), c["samples"][m], monthly_bill(c)) for m in MONTHS}
            r["samples"] = c["samples"]
        return {"customers": rows, "stopped": [{k: s[k] for k in ("guardrail", "reason")} | {"customer": s["input"].get("customer", "")} for s in self.desk.stops()],
                "left_out": [{"customer": c["name"], "why": c["why_not"]} for c in self.result("find")["customers"] if c["action"] == "Don't contact"]}

    # 7

    def begin(self, step):
        written = {r["customer"]: r for r in self.result("contact")["customers"]}
        replies = [r for r in self.after["replies"] if r["customer"] in written]
        people, record = self.desk.get("about")["people"], self.desk.release()
        given = [{**r, "samples": written[r["customer"]]["samples"], "account_owner": written[r["customer"]]["owner"], "renewal": self.desk.customer(r["customer"])["renewal"]} for r in replies]
        schema = form(plans=many(form(customer=one_of(*(r["customer"] for r in replies)), goal=TEXT, answer=TEXT, tasks=many(form(do=TEXT, owner=one_of(*(p["name"] for p in people)), date=TEXT)))))

        def wrong(a):
            bad = [] if sorted(p["customer"] for p in a["plans"]) == sorted(r["customer"] for r in replies) else ["Make exactly one plan for each customer who replied"]
            for p in a["plans"]:
                for t in p["tasks"]:
                    try:
                        day = time.strptime(t["date"], "%Y-%m-%d")
                    except ValueError:
                        bad.append(f"Write dates like 2027-02-16, not {t['date']}")
                        continue
                    if day.tm_wday > 4 or t["date"] < "2027-02-16":
                        bad.append(f"{t['date']} ({p['customer']}) is a weekend or already past")
            return bad

        prompt = f"Today is Tuesday 2027-02-16.\n\n{show('replies', given)}\n\n{show('people', people)}\n\n{show('release_record', {k: record[k] for k in ('facts', 'does_not')})}\n\nLeave `answer` empty when the customer asked nothing."
        return {"replies": replies, **self.until_right(step, "start-planner", prompt, schema, wrong)}

    # 8

    def measure(self, step):
        after, written = self.after, [r["customer"] for r in self.result("contact")["customers"]]
        replied = [r for r in after["replies"] if r["customer"] in written]
        started = [u for u in after["use"] if u["imports"] and u["customer"] in written]
        counts = {
            "contacted": len(written), "replied": len(replied), "said_yes": sum(r["answer"] == "Yes" for r in replied), "started": len(started),
            "samples_loaded": sum(u["samples"] for u in after["use"]), "billed_first_month": round(sum(b["amount"] for b in after["billed"]), 2),
            "deals_won": sum(d["yearly"] for d in after["deals"] if d["status"] == "Won"), "started_without_a_message": [u["customer"] for u in after["use"] if u["imports"] and u["customer"] not in written],
        }
        deals = [d for d in after["deals"] if d["status"] == "Won"]
        schema = form(headline=TEXT, worked=many(TEXT), not_working=many(TEXT), help=form(customer=TEXT, why=TEXT, do=TEXT),
                      credit=many(form(deal=one_of(*(d["id"] for d in deals)), verdict=one_of("Credit", "Part credit", "No credit"), why=TEXT)), next_request=form(name=TEXT, words=TEXT, asked_by=many(TEXT)))
        given = {"counts": counts, **{k: after[k] for k in ("replies", "use", "billed", "deals", "feedback")}}
        sources = [json.dumps(given, ensure_ascii=False)] + [money(b["amount"]) for b in after["billed"]]

        def wrong(a):
            texts = [a["headline"], *a["worked"], *a["not_working"], *a["help"].values(), a["next_request"]["words"]]
            new = sorted(set().union(*(claims.numbers(t) for t in texts)) - set().union(*(claims.numbers(s) for s in sources)) - {str(n) for n in range(13)})
            bad = [f"The number {n} isn't in the data" for n in new]
            return bad + ([] if sorted(c["deal"] for c in a["credit"]) == sorted(d["id"] for d in deals) else ["Judge every closed deal once"])

        read = self.until_right(step, "results-analyst", f"Today is {after['today']}.\n\n{show('after_launch', given)}", schema, wrong)
        fair = {c["deal"]: c["verdict"] for c in read["credit"]}
        order = {"id": "next-order", "team": "Product", "customer": self.desk.get("about")["company"], "from": "Revenue operations lead", "words": read["next_request"]["words"]}
        return {"counts": counts, "read": read, "deals": after["deals"], "use": after["use"], "credited": sum(d["yearly"] for d in deals if fair[d["id"]] == "Credit"), "order": order}
