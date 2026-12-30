"""What each customer would pay. Plain arithmetic, so no model ever works out a price."""

MONTHS = ("quiet", "normal", "busy")


def money(amount):
    return f"${amount:,.2f}".removesuffix(".00")


def monthly_bill(customer):
    """What the customer pays today, per month. For a prospect, what their deal would be worth."""
    return (customer["yearly"] or customer.get("deal_value") or 0) / 12


def charge(option, samples, today):
    """The add-on's price for one month."""
    used = max(0, samples - option["free"]) * option["each"]
    total = option["flat"] + used
    if option["cap_pct"] is not None:
        total = min(total, today * option["cap_pct"] / 100)
    return round(total, 2)


def test_option(option, customers, limit_pct):
    """Charges every customer for a quiet, normal and busy month, and marks who passes the limit."""
    rows = []
    for c in customers:
        today = monthly_bill(c)
        limit = round(today * limit_pct / 100, 2)
        months = {m: charge(option, c["samples"][m], today) for m in MONTHS}
        rows.append({"customer": c["name"], "today": round(today, 2), "limit": limit, "months": months, "over": [m for m in MONTHS if months[m] > limit + 0.005]})
    return {
        "option": option["id"],
        "name": option["name"],
        "customers": rows,
        "over_limit": sum(bool(r["over"]) for r in rows),
        "normal_year": round(sum(r["months"]["normal"] for r in rows) * 12),
    }
