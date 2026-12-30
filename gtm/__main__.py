"""The command line. Run `python3 -m gtm --help` to see what it can do."""

import argparse
import sys
from pathlib import Path

from .run import CHAIN, STEPS, Runner

ROOT = Path(__file__).resolve().parent.parent


def tell(step):
    stops = sum(m["type"] == "stopped" for m in step["moves"])
    print(f"{step['name']}: {step['seconds']:.0f} seconds, ${step['usd']:.2f}, sent back {len(step['sent_back'])}, guardrail stops {stops}" + (f"\n  Stopped: {step['error']}" if step["status"] == "stopped" else ""), flush=True)


def run(yes, only, folder):
    """The whole cycle. Without --yes it asks you at every decision."""
    runner = Runner(folder or ROOT / "live-runs/latest")
    if only:
        for name in only:
            tell(runner.work(name))
        return
    if yes:
        if not runner.everything(tell):
            sys.exit("Not every step finished")
    else:
        for name in [*CHAIN, *(i for _, i, *_ in STEPS if i not in CHAIN)]:
            step = runner.work(name)
            tell(step)
            if step["status"] == "stopped" or input(f"  {step['person']}: {step['button']}? (y/n) ").strip().lower() != "y":
                sys.exit("Stopped here. Nothing was sent.")
            runner.decide(name)
    print(f"Finished. ${runner.record['usd']:.2f}. The record is in {runner.folder}/run.json")


def main():
    parser = argparse.ArgumentParser(prog="python3 -m gtm", description="Go-to-market (GTM) agents. They take a new product from an idea to revenue, with a person making every decision.")
    command = parser.add_subparsers(dest="command", required=True)
    r = command.add_parser("run", help="run the whole cycle with Claude Code")
    r.add_argument("only", nargs="*", help="only these steps, for example: market shape")
    r.add_argument("--yes", action="store_true", help="answer yes to every decision, for recordings")
    r.add_argument("--folder", type=Path, help="where to save it")
    given = parser.parse_args()
    run(given.yes, given.only, given.folder)


if __name__ == "__main__":
    main()
