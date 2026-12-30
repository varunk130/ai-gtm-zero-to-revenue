"""The guardrails. Each one is code that looks at an action before it happens and can stop it."""

import hashlib
import json

from .claims import problems
from .pricing import MONTHS, charge, money, monthly_bill


def fingerprint(draft):
    """Changes when a single character changes, so an approval only counts for the exact text."""
    exact = {k: draft[k] for k in ("customer", "to", "subject", "body")}
    return hashlib.sha256(json.dumps(exact, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def may_contact(desk, customer, to):
    """Respects no-email requests, legal holds and deals that are closed for good."""
    c = desk.customer(customer)
    if not c:
        return f"{customer} isn't in the customer records"
    if "legal hold" in c["note"].lower():
        return f"{customer} is on a legal hold. Nobody contacts them without Legal"
    person = next((p for p in c["contacts"] if p["email"] == to), None)
    if not person:
        return f"{to} isn't a contact at {customer}"
    if not person["may_email"]:
        return f"{person['name']} asked us not to email. Call instead"
    lost = [d for d in c["deals"] if d["status"] == "Lost"]
    if c["type"] == "Prospect" and lost and not any(d["may_reopen"] for d in lost):
        return f"{customer} said no and asked us not to reopen it"
    return None


def right_price(desk, customer, quote):
    """The quote must be the approved price, worked out by code, in all three months."""
    option = desk.approved_option()
    if not option:
        return "The pricing lead hasn't approved a price yet"
    c = desk.customer(customer)
    if not c:
        return f"{customer} isn't in the customer records"
    today = monthly_bill(c)
    for m in MONTHS:
        right = charge(option, c["samples"][m], today)
        if abs(float(quote.get(m, -1)) - right) > 0.005:
            return f"The {m} month should be {money(right)}, not {money(float(quote.get(m, 0)))}"
        if right > today * desk.limit_pct() / 100 + 0.005:
            return f"The {m} month raises the bill by more than {desk.limit_pct()}%"
    return None


def proven_words(desk, customer, subject, body):
    """No unproven number, promise, health claim or other customer's name."""
    c, option = desk.customer(customer), desk.approved_option() or {}
    record = desk.release()
    quote = " ".join(money(charge(option, c["samples"][m], monthly_bill(c))) + " " + str(c["samples"][m]) for m in MONTHS) if c and option else ""
    theirs = desk.feedback(customer)  # What the customer told us, and the days they told us.
    days = [f"{int(f['date'][8:])} {f['date'][:4]}" for f in theirs] + [record["approved_on"][:4]]
    known = [f["says"] for f in record["facts"]] + [quote, json.dumps(option), f"{round(option.get('each', 0) * 100)} cents", *(f["text"] for f in theirs), *days, *(d.get("lost_because", "") for d in c["deals"])] if c else []
    others = [x["name"] for x in desk.customers() if x["name"] != customer]
    named = [n for n in others if any(n in f["says"] and "agreed to be named" in f["proof"] for f in record["facts"])]
    bad = problems(f"{subject}\n{body}", known, others, named)
    return ". ".join(bad) or None


def owner_said_yes(desk, draft):
    """Nothing leaves without the account owner's approval of this exact text."""
    owner = desk.customer(draft["customer"])["owner"]
    said = desk.approval(draft["id"])
    if not said:
        return f"{owner} hasn't approved this message"
    if said["by"] != owner:
        return f"Only {owner} can approve this, not {said['by']}"
    if said["fingerprint"] != fingerprint(draft):
        return "The text changed after it was approved"
    return None


def before(desk, tool, given):
    """Called before every tool that changes something. Returns (guardrail, reason) or None."""
    if tool == "save_draft":
        checks = [
            ("contact-permission", lambda: may_contact(desk, given.get("customer", ""), given.get("to", ""))),
            ("right-price", lambda: right_price(desk, given.get("customer", ""), {m: given.get(f"{m}_month", -1) for m in MONTHS})),
            ("proven-words", lambda: proven_words(desk, given.get("customer", ""), given.get("subject", ""), given.get("body", ""))),
        ]
    elif tool == "send_message":
        draft = desk.draft(given.get("draft_id", ""))
        if not draft:
            return "owner-approval", "There is no draft with that number"
        checks = [
            ("contact-permission", lambda: may_contact(desk, draft["customer"], draft["to"])),
            ("owner-approval", lambda: owner_said_yes(desk, draft)),
        ]
    else:
        return None
    for name, check in checks:
        reason = check()
        if reason:
            return name, reason
    return None
