"""The sums behind finding a market, choosing buyers, forecasting and renewing.

The demo has the same sums in demo/src/market.ts, and a test checks that both give the same answers.
"""

import math
from itertools import combinations

FIELDS = ("staff", "sites", "samples", "system", "contact")
SYSTEM = {"Spreadsheets": 100, "Older lab system": 70, "Modern lab system": 15}


def nearest(n):
    """Rounds halves up, the way a browser does."""
    return math.floor(n + 0.5)


# Plan


def weigh(segments, weights):
    """Scores each market from 0 to 100. The size of a market counts next to how well we can win it."""
    most = max(s["labs"] * s["value"] for s in segments)
    total = sum(weights.values()) or 1
    rows = []
    for s in segments:
        parts = {"value": s["labs"] * s["value"] / most * 100, **{k: s[k] for k in ("pain", "fit", "reach", "edge")}}
        rows.append({"id": s["id"], "name": s["name"], "worth": s["labs"] * s["value"], "score": nearest(sum(parts[k] * weights[k] for k in weights) / total)})
    return sorted(rows, key=lambda r: (-r["score"], r["name"]))


def sellable(interviews, chosen):
    """What we could sell to the labs we spoke to. One missing must-have loses the whole lab."""
    can = [i for i in interviews if set(i["needs"]) <= set(chosen)]
    return {"labs": len(can), "value": sum(i["value"] for i in can)}


def best_build(needs, interviews, weeks):
    """Tries every first version that fits the time and keeps the one that sells most."""
    best = ([], {"labs": 0, "value": 0}, 0)
    for size in range(1, len(needs) + 1):
        for group in combinations(needs, size):
            took = sum(n["weeks"] for n in group)
            if took <= weeks:
                got = sellable(interviews, [n["id"] for n in group])
                if (got["value"], -took) > (best[1]["value"], -best[2]):
                    best = ([n["id"] for n in group], got, took)
    return {"needs": best[0], **best[1], "weeks": best[2]}


# Target


def enrich(account, sources):
    """Asks one source at a time and stops when nothing is missing. Later answers never overwrite earlier ones."""
    known, came_from, asked, cost, differ = {}, {}, [], 0, []
    for s in sources:
        if len(known) == len(FIELDS):
            break
        found = account["sources"][s["id"]]
        asked.append(s["id"])
        cost += s["cost"]
        if "staff" in found and "staff" in known and abs(found["staff"] - known["staff"]) / known["staff"] > 0.25:
            differ.append({"field": "staff", "had": known["staff"], "from": came_from["staff"], "now": found["staff"], "source": s["id"]})
        for f in FIELDS:
            if f in found and f not in known:
                known[f], came_from[f] = found[f], s["id"]
    return {"known": known, "from": came_from, "asked": asked, "cost": round(cost, 2), "differ": differ}


def coverage(accounts, sources):
    rows = [enrich(a, sources) for a in accounts]
    return {"filled": nearest(sum(len(r["known"]) for r in rows) / (len(rows) * len(FIELDS)) * 100), "cost": round(sum(r["cost"] for r in rows), 2), "differ": sum(bool(r["differ"]) for r in rows), "complete": sum(len(r["known"]) == len(FIELDS) for r in rows)}


def yearly_value(samples):
    """What a new customer would pay in a year at list price: a base fee, then 40 cents for each sample over 5,000 a month."""
    return 120000 + nearest(min(max(0, (samples or 0) - 5000), 160000) * 0.4 * 12)


def timing(signals):
    """Fresh signals count most. After 90 days a signal counts for nothing."""
    return min(100, nearest(sum(s["points"] * max(0, 1 - s["days"] / 90) for s in signals)))


def score(known, segment_score, signals, weights):
    samples = known.get("samples")
    parts = {
        "segment": segment_score,
        "system": SYSTEM.get(known.get("system"), 40),
        "volume": min(100, max(0, nearest(100 * math.log((samples or 3000) / 3000) / math.log(250000 / 3000)))),
        "timing": timing(signals),
    }
    total = sum(weights.values()) or 1
    return {"score": nearest(sum(parts[k] * weights[k] for k in parts) / total), "parts": parts}


def tier(points, blocked=""):
    return "Do not contact" if blocked else "A" if points >= 65 else "B" if points >= 50 else "C"


def rank(market, weights=None, segment_weights=None):
    """Every account with its score, tier and value, best first."""
    segments = {r["id"]: r["score"] for r in weigh(market["segments"], segment_weights or market["segment_weights"])}
    rows = []
    for a in market["accounts"]:
        known = enrich(a, market["sources"])["known"]
        s = score(known, segments[a["segment"]], [x for x in market["signals"] if x["account"] == a["id"]], weights or market["score_weights"])
        rows.append({"id": a["id"], "name": a["name"], "segment": a["segment"], "region": a["region"], "rep": a["rep"], "blocked": a["blocked"], "score": s["score"], "parts": s["parts"], "tier": tier(s["score"], a["blocked"]), "value": yearly_value(known.get("samples"))})
    return sorted(rows, key=lambda r: (bool(r["blocked"]), -r["score"], r["name"]))


def balance(rows, reps):
    """Shares accounts inside each region: the next largest always goes to the rep with the least."""
    load, given = {r["name"]: 0 for r in reps}, {}
    for row in sorted(rows, key=lambda r: (-r["value"], r["name"])):
        who = min((r["name"] for r in reps if r["region"] == row["region"]), key=lambda n: (load[n], n))
        given[row["id"]] = who
        load[who] += row["value"]
    return given, load


# Grow


def outcomes(deals, odds, step):
    """The chance of every possible total: each deal either closes at its odds or doesn't."""
    spread = {0: 1.0}
    for d in deals:
        p, size, after = odds[d["stage"]], nearest(d["value"] / step), {}
        for total, chance in spread.items():
            after[total] = after.get(total, 0) + chance * (1 - p)
            after[total + size] = after.get(total + size, 0) + chance * p
        spread = after
    return sorted(spread.items())


def forecast(won, deals, odds, target, step=5000):
    """A low, middle and high end to the year, and the chance of reaching the target."""
    result, seen, want = {}, 0.0, [(0.1, "low"), (0.5, "middle"), (0.9, "high")]
    spread = outcomes(deals, odds, step)
    for total, chance in spread:
        seen += chance
        while want and seen >= want[0][0] - 1e-9:
            result[want.pop(0)[1]] = won + total * step
    return {**result, "chance": nearest(sum(c for t, c in spread if won + t * step >= target) * 100)}


def shaky(deal):
    """Plain warning signs in one open deal."""
    signs = []
    if deal["quiet_days"] > 14:
        signs.append(f"No contact for {deal['quiet_days']} days")
    if deal["people"] < 2:
        signs.append("Only one person involved")
    if deal["pushed"]:
        signs.append(f"Close date moved {'once' if deal['pushed'] == 1 else 'twice'}")
    return signs


def renewal_risk(h):
    """From 0 to 100. Falling use matters most."""
    points = max(0, -h["use_change"]) * 1.2 + h["open_tickets"] * 6 + (25 if h["sponsor_left"] else 0)
    return min(100, nearest(points))


def approver(discount, years, rules):
    """Who has to say yes. A longer contract earns a little more room."""
    room = rules["years_bonus"].get(str(years), 0)
    if discount <= rules["rep_can_give"] + room:
        return "Account owner"
    return "Sales lead" if discount <= rules["sales_lead_can_give"] + room else "Not allowed"
