"""The rest of the cycle: finding a market, choosing buyers, creating demand, pricing deals and growing.

steps.py holds the launch itself. Both follow the same rule: code counts and checks, agents read
and write, and a person decides.
"""

import json
from concurrent.futures import ThreadPoolExecutor

from . import claims, market
from .desk import COMPANY
from .steps import TEXT, Launch, form, many, one_of, show

NUMBER = {"type": "number"}


def money(n):
    """$12.9 million, $640,000: the way a person says it."""
    return f"${n / 1e6:.2f}".rstrip("0").rstrip(".") + " million" if n >= 1e6 else f"${n:,.0f}"


PUBLISHED = {"lab software worldwide in 2026": "$3.26 billion", "forecast for 2031": "$5.84 billion", "source": "MarketsandMarkets, September 2026"}


def read(name):
    return json.loads((COMPANY / f"{name}.json").read_text("utf-8"))


def spoken(sources):
    """Every number in the data, and the usual ways to say a large one: 8570000, 8.57 and 8.6 (million)."""
    said = claims.numbers(json.dumps(sources, ensure_ascii=False))
    for n in [float(x) for x in said]:
        for unit in (1e6, 1e3):
            if n >= unit:
                said |= {f"{round(n / unit, places):.2f}".removesuffix(".00") for places in (0, 1, 2)}
    return said


def made_up_numbers(texts, sources):
    known = spoken(sources) | {str(n) for n in range(11)}
    return [f"The number {n} isn't in the data" for n in sorted(set().union(*(claims.numbers(t) for t in texts)) - known)]


class Cycle(Launch):
    def __init__(self, *args, **more):
        super().__init__(*args, **more)
        self.market, self.year = read("market"), read("deals-year")
        record = self.desk.release()
        self.proof = {k: record[k] for k in ("name", "facts", "does_not", "never_say")}
        self.price_new = "A new customer pays $120,000 a year, plus 40 cents for each sample over 5,000 a month."
        self.trial = "Anyone can start a free 14-day trial by themselves, with up to 25,000 samples."

    def may_say(self, texts, *known):
        """Checks words a customer will read."""
        record = self.desk.release()
        allowed = [n for n in self.company if any(n in f["says"] and "agreed to be named" in f["proof"] for f in record["facts"])]
        proven = [f"{f['says']} {f['proof']}" for f in record["facts"]] + record["does_not"] + [self.price_new, self.trial, *(k if isinstance(k, str) else json.dumps(k, ensure_ascii=False) for k in known)]
        return [f'"{t}": {why}' for t in texts for why in claims.problems(t, proven, [n for n in self.company if n not in str(known)], allowed)]

    # Plan

    def pick_market(self, step):
        m = self.market
        rows = market.weigh(m["segments"], m["segment_weights"])
        given = {"published": PUBLISHED, "weights": m["segment_weights"], "markets": [{**next(s for s in m["segments"] if s["id"] == r["id"]), "worth_to_us": money(r["worth"]), "score": r["score"]} for r in rows]}
        schema = form(pick=one_of(*(r["id"] for r in rows)), why=many(TEXT), against=TEXT, check_first=TEXT)
        advice = self.until_right(step, "market-analyst", show("scored_markets", given), schema, lambda a: made_up_numbers([*a["why"], a["against"]], given) + ([] if len(a["why"]) == 3 else ["Give exactly three reasons"]))
        return {"rows": rows, "advice": advice}

    def shape(self, step):
        m = self.market
        best = market.best_build(m["needs"], m["interviews"], m["build_weeks"])
        opens = {n["id"]: market.sellable(m["interviews"], [*best["needs"], n["id"]])["value"] - best["value"] for n in m["needs"] if n["id"] not in best["needs"]}
        given = {"labs_interviewed": len(m["interviews"]), "what_labs_said": m["heard"], "weeks_we_have": m["build_weeks"], "chosen": [n for n in m["needs"] if n["id"] in best["needs"]], "sells_to": {"labs": best["labs"], "worth": money(best["value"])},
                 "not_chosen": [{**n, "would_add": money(opens[n["id"]])} for n in m["needs"] if n["id"] in opens]}
        ids = [n["id"] for n in m["needs"]]
        schema = form(problem=TEXT, must_do=many(form(need=one_of(*ids), text=TEXT)), left_out=many(form(need=one_of(*ids), why=TEXT)), checks=many(TEXT), order=TEXT)

        def wrong(a):
            bad = [] if {x["need"] for x in a["must_do"]} == set(best["needs"]) and {x["need"] for x in a["left_out"]} == set(opens) else ["Cover every chosen need in must_do and every other need in left_out"]
            return bad + made_up_numbers([a["problem"], a["order"], *(x["why"] for x in a["left_out"])], given)

        return {"best": best, "opens": opens, "order": self.until_right(step, "product-planner", show("what_buyers_told_us", given), schema, wrong)}

    # Target

    def enrich(self, step):
        m = self.market
        rows = {a["id"]: market.enrich(a, m["sources"]) for a in m["accounts"]}
        differ = [{"account": a["id"], "name": a["name"], **d} for a in m["accounts"] for d in rows[a["id"]]["differ"]]
        # One account can disagree twice. The first gap is enough to ask about.
        differ = list({d["account"]: d for d in reversed(differ)}.values())[::-1]
        schema = form(answers=many(form(account=one_of(*(d["account"] for d in differ)), use=one_of("First number", "Second number", "Ask a person"), why=TEXT)))
        told = [{"account": d["account"], "name": d["name"], "first_number": f"{d['had']} staff, from {d['from']}", "second_number": f"{d['now']} staff, from {d['source']}", "other_facts": rows[d["account"]]["known"]} for d in differ]
        answers = self.until_right(step, "account-researcher", "Settle these differences in company size.\n\n" + show("differences", told), schema, lambda a: [] if sorted(x["account"] for x in a["answers"]) == sorted(d["account"] for d in differ) else ["Answer every account once"])
        said = {x["account"]: x for x in answers["answers"]}
        return {"after": [market.coverage(m["accounts"], m["sources"][:n]) for n in (1, 2, 3)], "differ": [{**d, "use": said[d["account"]]["use"], "why": said[d["account"]]["why"]} for d in differ]}

    def rank_accounts(self, step):
        m = self.market
        rows = market.rank(m)
        top = [r for r in rows if not r["blocked"]][:8]
        by_id = {a["id"]: a for a in m["accounts"]}
        given = [{"id": r["id"], "name": r["name"], "market": next(s["name"] for s in m["segments"] if s["id"] == r["segment"]), "facts": market.enrich(by_id[r["id"]], m["sources"])["known"], "signals": [s for s in m["signals"] if s["account"] == r["id"]]} for r in top]
        schema = form(accounts=many(form(id=one_of(*(r["id"] for r in top)), why_now=TEXT, open_with=TEXT, missing=TEXT)))
        notes = self.until_right(step, "account-researcher", "Explain these accounts to their sellers.\n\n" + show("accounts", given), schema,
                                 lambda a: made_up_numbers([x["why_now"] for x in a["accounts"]], given) + ([] if len(a["accounts"]) == len(top) else ["Explain every account once"]))
        return {"notes": notes["accounts"], "tiers": {t: sum(r["tier"] == t for r in rows) for t in ("A", "B", "C", "Do not contact")}, "worth": sum(r["value"] for r in rows if r["tier"] in "AB")}

    def territories(self, step):
        """No agent here. Sharing accounts fairly is arithmetic."""
        rows = [r for r in market.rank(self.market) if r["tier"] in ("A", "B")]
        now = {r["name"]: sum(x["value"] for x in rows if x["rep"] == r["name"]) for r in self.market["reps"]}
        given, load = market.balance(rows, self.market["reps"])
        return {"now": now, "balanced": load, "moves": sum(given[r["id"]] != r["rep"] for r in rows), "accounts": len(rows)}

    # Engage

    def inbound(self, step):
        m, people = self.market, [p["name"] for p in self.desk.get("about")["people"]] + [r["name"] for r in self.market["reps"]]
        names = {a["name"]: a["rep"] for a in m["accounts"]} | {c["name"]: c["owner"] for c in self.desk.customers()}
        given = {"messages": [{**x, "known_owner": names.get(x["company"], "not a known account")} for x in m["inbound"]], "our_people": self.desk.get("about")["people"], "new_business_owners": m["reps"], "price": self.price_new, "free_trial": self.trial, "release_record": self.proof}
        quiet = ("Rival", "Spam", "Duplicate")
        schema = form(leads=many(form(id=one_of(*(x["id"] for x in m["inbound"])), kind=one_of("Sales", "Support", "Self-serve", "Student", *quiet), send_to=one_of(*dict.fromkeys(people), "Nobody"), speed=one_of("Now", "Today", "No rush"), why=TEXT, reply=TEXT)))

        def wrong(a):
            bad = [] if sorted(x["id"] for x in a["leads"]) == sorted(x["id"] for x in m["inbound"]) else ["Sort every message once"]
            bad += [f"{x['id']}: leave the reply empty for {x['kind']}" for x in a["leads"] if x["kind"] in quiet and x["reply"]]
            for x in a["leads"]:
                bad += self.may_say([x["reply"]], next(i for i in m["inbound"] if i["id"] == x["id"]))
            return bad

        return self.until_right(step, "lead-router", show("inbox", given), schema, wrong)

    def signals(self, step):
        """The four best accounts with something new. Each gets its own writer, at the same time."""
        m, by_id = self.market, {a["id"]: a for a in self.market["accounts"]}
        rows = [r for r in market.rank(m) if not r["blocked"]]
        fresh = {r["id"]: [s for s in m["signals"] if s["account"] == r["id"] and s["days"] <= 30 and s["kind"] in ("Hiring", "New leader", "Growth")] for r in rows}
        chosen = [r for r in rows if fresh[r["id"]] and market.enrich(by_id[r["id"]], m["sources"])["known"].get("contact")][:4]
        schema = form(subject=TEXT, body=TEXT, why_now=TEXT)

        def one(r):
            known = market.enrich(by_id[r["id"]], m["sources"])["known"]
            given = {"company": r["name"], "contact": known["contact"], "seller": r["rep"], "facts": known, "what_changed": [s["text"] for s in fresh[r["id"]]], "release_record": self.proof}

            def wrong(a):
                bad = self.may_say([a["subject"], a["body"]], given)
                return bad + (["Don't mention that they visited our website"] if "pricing page" in a["body"].lower() or "our website" in a["body"].lower() or "our site" in a["body"].lower() else [])

            return {"account": r["id"], "name": r["name"], "rep": r["rep"], "contact": known["contact"], "score": r["score"], "signals": fresh[r["id"]], **self.until_right(step, "signal-writer", show("account", given), schema, wrong)}

        with ThreadPoolExecutor(4) as pool:
            return {"messages": list(pool.map(one, chosen)), "seen": len(m["signals"]), "blocked": [{"name": by_id[s["account"]]["name"], "text": s["text"], "why": by_id[s["account"]]["blocked"]} for s in m["signals"] if by_id[s["account"]]["blocked"]]}

    def campaign(self, step):
        group = self.market["group"]
        owner = next(a["rep"] for a in self.market["accounts"] if a["id"] == group["account"])
        ours = {owner: "Account owner", "Rosalind Meeks": "Sales lead", "Bram Castell": "Product lead", "Arlo Finch": "Customer success lead", "Kofi Adair": "Pricing lead"}
        given = {"account": group["name"], "facts": group["facts"], "people": group["people"], "our_people": ours, "price": self.price_new, "release_record": self.proof}
        schema = form(story=TEXT, gap=TEXT, plays=many(form(person=one_of(*(p["name"] for p in group["people"])), message=TEXT, how=TEXT, owner=one_of(*ours), week={"type": "integer"})), stop_if=TEXT)

        def wrong(a):
            bad = [] if sorted(p["person"] for p in a["plays"]) == sorted(p["name"] for p in group["people"]) else ["Write one play for each person"]
            week = {p["person"]: p["week"] for p in a["plays"]}
            decides = next(p["name"] for p in group["people"] if p["part"] == "Decides")
            bad += [f"Reach {p['name']}, who can stop the deal, before {decides}" for p in group["people"] if p["part"] == "Can stop it" and week.get(p["name"], 0) >= week.get(decides, 9)]
            return bad + self.may_say([p["message"] for p in a["plays"]], given)

        return self.until_right(step, "campaign-planner", show("account", given), schema, wrong)

    def trials(self, step):
        rows = self.market["trials"]
        schema = form(accounts=many(form(id=one_of(*(t["id"] for t in rows)), action=one_of("Call today", "Help them", "Send a tip", "Leave alone"), why=TEXT, message=TEXT)))
        return self.until_right(step, "trial-adviser", show("trials", {"trial_length_days": 14, "accounts": rows, "release_record": self.proof}), schema,
                                lambda a: ([] if len(a["accounts"]) == len(rows) else ["Decide on every account once"]) + self.may_say([x["message"] for x in a["accounts"]], rows))

    # Sell

    def deals(self, step):
        rules = self.year["discount_rules"]
        asks = []
        for r in self.year["requests"]:
            top = rules["sales_lead_can_give"] + rules["years_bonus"][str(r["years"])]
            asks.append({**r, "yearly_after_discount": round(r["value"] * (1 - r["discount"] / 100)), "discount_costs": round(r["value"] * r["discount"] / 100), "approver": market.approver(r["discount"], r["years"], rules), "highest_anyone_may_give": top})
        given = {"requests": asks, "rule": rules["never"], "release_record": self.proof}
        schema = form(answers=many(form(id=one_of(*(r["id"] for r in asks)), decision=one_of("Approve", "Offer something else", "Refuse"), discount=NUMBER, why=TEXT, trade=TEXT, say=TEXT)))
        promise = [f for f in self.proof["does_not"]]

        def wrong(a):
            bad = [] if len(a["answers"]) == len(asks) else ["Answer every request once"]
            for x in a["answers"]:
                r = next(r for r in asks if r["id"] == x["id"])
                if x["discount"] > r["highest_anyone_may_give"]:
                    bad.append(f"{x['id']}: nobody may give more than {r['highest_anyone_may_give']}%")
                if x["discount"] > r["discount"]:
                    bad.append(f"{x['id']}: they asked for less than that")
            return bad + self.may_say([x["say"] for x in a["answers"]], [str(x["discount"]) for x in a["answers"]], asks)

        answers = {x["id"]: x for x in self.until_right(step, "deal-desk", show("requests", given), schema, wrong)["answers"]}
        rows = [{**r, **answers[r["id"]], "asked": r["discount"], "approver": market.approver(answers[r["id"]]["discount"], r["years"], rules), "yearly": round(r["value"] * (1 - answers[r["id"]]["discount"] / 100))} for r in asks]
        return {"requests": rows, "limits": promise}

    # Grow

    def forecast(self, step):
        y = self.year
        won = sum(d["value"] for d in y["deals"] if d["stage"] == "Won")
        still = [d for d in y["deals"] if d["stage"] in y["stage_odds"]]
        result = market.forecast(won, still, y["stage_odds"], y["target"])
        rows = [{**d, "signs": market.shaky(d)} for d in still]
        given = {"target": money(y["target"]), "signed": money(won), "year_ends": {k: money(result[k]) for k in ("low", "middle", "high")}, "gap_to_target": money(y["target"] - result["middle"]), "chance_of_target": f"{result['chance']}%",
                 "open_deals": [{**d, "value": money(d["value"]), "chance": f"{round(y['stage_odds'][d['stage']] * 100)}%"} for d in sorted(rows, key=lambda d: -d["value"])]}
        deal = one_of(*(d["id"] for d in still))
        schema = form(headline=TEXT, decide_it=many(form(deal=deal, why=TEXT, do=TEXT)), doubt=many(form(deal=deal, sign=TEXT)), close_gap=many(TEXT))
        signs = {d["id"]: d["signs"] for d in rows}

        def wrong(a):
            bad = [f"{x['deal']} has no warning signs" for x in a["doubt"] if not signs[x["deal"]]]
            return bad + ([] if len(a["decide_it"]) == 3 else ["Name exactly three deals that decide the year"]) + made_up_numbers([a["headline"], *a["close_gap"], *(x["why"] for x in a["decide_it"])], given)

        return {"won": won, "open": sum(d["value"] for d in still), **result, "read": self.until_right(step, "forecast-reader", show("forecast", given), schema, wrong)}

    def renew(self, step):
        rows = sorted(({**h, "risk": market.renewal_risk(h)} for h in self.year["health"]), key=lambda h: -h["risk"])
        risky = rows[:5]
        grow = sorted((h for h in rows if h["limit_used"] >= 88 and h["use_change"] > 0 and h["risk"] < 30), key=lambda h: -h["yearly"])[:4]
        steady = [h for h in rows if h not in risky and h not in grow and h["renewal"] < "2028-01-01"][:2]
        chosen = [*risky, *grow, *steady]
        given = {"today": self.year["today"], "customers": [{**h, "yearly": money(h["yearly"]), "use_change": f"{h['use_change']}% since June", "limit_used": f"{h['limit_used']}%"} for h in chosen]}
        schema = form(plays=many(form(customer=one_of(*(h["customer"] for h in chosen)), play=one_of("Save", "Renew", "Grow"), why=TEXT, do=TEXT, ask=TEXT)))
        got = self.until_right(step, "renewal-adviser", show("renewals", given), schema, lambda a: ([] if len(a["plays"]) == len(chosen) else ["Give every customer one play"]) + made_up_numbers([x["why"] for x in a["plays"]], given))
        return {**got, "at_risk": sum(h["yearly"] for h in rows if h["risk"] >= 50), "up_soon": sum(h["yearly"] for h in rows if h["renewal"] < "2028-04-01")}
