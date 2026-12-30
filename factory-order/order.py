"""Orders the first version of the launch team from the AI Software Factory.

Run it with the path to a copy of https://github.com/varunk130/ai-software-factory:

    python3 factory-order/order.py ../ai-software-factory

The factory writes the agents, skills, connectors, guardrails and tests. This script only gives it
the order, the sample company and the date. Everything it makes is saved in factory-order/launch-desk.
"""

import json
import sys
from pathlib import Path
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent
COMPANY = HERE.parent / "company"
sys.path.insert(0, str(Path(sys.argv[1]).resolve()))

from factory import makers, team  # noqa: E402
from factory.__main__ import describe  # noqa: E402
from factory.build import build_system  # noqa: E402

THEN, TODAY = "28 December 2026", "8 February 2027"
ORDER = json.loads((HERE / "order.json").read_text("utf-8"))

# The factory's own examples happen on one fixed day. This order happens on another.
ask_agent, follow = makers.agent, team.follow
makers.agent = lambda prompt, page, **rest: ask_agent(prompt, page.replace(THEN, TODAY), **rest)
team.follow = lambda args, *rest: follow([a.replace(THEN, TODAY) for a in args], *rest)


def write_world(request, blueprint, **rest):
    """The tester uses the sample company in this repository, so the story stays the same everywhere."""
    company = {f.stem: json.loads(f.read_text("utf-8")) for f in sorted(COMPANY.glob("*.json"))}
    note = "\n\nUse this company data for the connectors. Keep names, numbers and quotes exactly as they are. You may leave records out, and add only what the tests need:\n"
    return makers.write_world({**request, "words": request["words"] + note + json.dumps(company, ensure_ascii=False)}, blueprint, **rest)


def tell(event):
    line = describe(event)
    if line:
        print(f"{event['t'] // 1000:4}s  {line}", flush=True)


names = ("draw_blueprint", "make_connector", "make_skill", "make_agent", "make_guardrail", "make_app", "find_cause")
crew = SimpleNamespace(write_world=write_world, **{n: getattr(makers, n) for n in names})
record = build_system(ORDER, out_dir=HERE / ORDER["id"], emit=tell, makers=crew)
print(f"{record['outcome']}, ${record['usd']:.2f}, {round(record['seconds'])} seconds")
