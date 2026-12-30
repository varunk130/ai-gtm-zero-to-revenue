"""The connectors: how agents reach company systems, over the Model Context Protocol (MCP).

Every change goes through the guardrails in rules.py. There is no tool for approving or sending,
so an agent can write a message and never send one.
"""

import json
import os
import sys
import tempfile
from pathlib import Path

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from gtm.desk import Desk, Stopped  # noqa: E402
from gtm.pricing import MONTHS, charge, monthly_bill  # noqa: E402

TEXT, NUMBER = {"type": "string"}, {"type": "number"}
NAME = {"customer": {**TEXT, "description": "The customer's name, exactly as in the records"}}


def read_feedback(desk):
    return desk.feedback()


def read_customer(desk, customer):
    c = desk.customer(customer)
    if not c:
        raise ValueError(f"{customer} isn't in the customer records")
    return {**c, "feedback": desk.feedback(customer)}


def read_release(desk):
    return {k: v for k, v in desk.release().items() if k != "approved_by"}


def read_price(desk, customer):
    c, option = desk.customer(customer), desk.approved_option()
    if not c:
        raise ValueError(f"{customer} isn't in the customer records")
    if not option:
        raise ValueError("The pricing lead hasn't approved a price yet")
    today = monthly_bill(c)
    return {"price": option["name"], "free_samples": option["free"], "price_for_each_sample_after_that": option["each"], "most_it_can_add_to_the_monthly_bill": f"{option['cap_pct']}%" if option["cap_pct"] else "no ceiling", "samples": c["samples"], "add_on_charge": {m: charge(option, c["samples"][m], today) for m in MONTHS}}


def save_draft(desk, **given):
    return {"saved": desk.save_draft(**given)["id"], "status": f"Waiting for {desk.customer(given['customer'])['owner']}"}


CONNECTORS = {
    "customer-records": {
        "read_feedback": (read_feedback, "Every support ticket, sales call and review", {}),
        "read_customer": (read_customer, "One customer: contacts, owner, deals, notes, samples and feedback", NAME),
    },
    "release-record": {
        "read_release": (read_release, "What shipped, what it can't do and what we never say", {}),
        "read_price": (read_price, "The approved price, worked out for one customer", NAME),
    },
    "message-desk": {
        "save_draft": (save_draft, "Saves a message for its owner to approve. Saving again replaces it", {**NAME, "to": {**TEXT, "description": "The contact's email address"}, "subject": TEXT, "body": TEXT, **{f"{m}_month": {**NUMBER, "description": f"The add-on charge in a {m} month, in dollars"} for m in MONTHS}}),
    },
}


def answer(tools, desk, method, params):
    if method == "initialize":
        return {"protocolVersion": params.get("protocolVersion", "2025-06-18"), "capabilities": {"tools": {}}, "serverInfo": {"name": "zero-to-revenue", "version": "1.0.0"}}
    if method == "tools/list":
        return {"tools": [{"name": n, "description": does, "inputSchema": {"type": "object", "properties": takes, "required": list(takes), "additionalProperties": False}} for n, (_, does, takes) in tools.items()]}
    if method == "tools/call":
        try:
            run, _, takes = tools[params["name"]]
            given = params.get("arguments") or {}
            if set(given) != set(takes):
                raise ValueError(f"This tool needs exactly: {', '.join(takes) or 'nothing'}")
            value, failed = json.dumps(run(desk, **given), ensure_ascii=False), False
        except Stopped as no:
            value, failed = str(no), True
        except (KeyError, ValueError, TypeError) as error:
            value, failed = str(error), True
        return {"content": [{"type": "text", "text": value}], "isError": failed}
    return {}


def serve(name, only=()):
    tools = {n: t for n, t in CONNECTORS[name].items() if not only or n in only}
    file = os.environ.get("LAUNCH_DESK")
    if file:
        desk = Desk(file)
    else:  # Used on its own as a plugin: a fresh sample desk with the recommended price approved.
        desk = Desk.new(Path(tempfile.mkdtemp(prefix="launch-desk-")) / "desk.db")
        desk.put("approved-price", "capped")
    for line in sys.stdin:
        message = json.loads(line)
        if "id" in message:
            print(json.dumps({"jsonrpc": "2.0", "id": message["id"], "result": answer(tools, desk, message.get("method"), message.get("params") or {})}, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    serve(sys.argv[1], sys.argv[2:])
