"""Checks what we say against the release record.

Code catches what code can: a number nobody proved, a promise, a date, a health claim.
A second agent then reads for meaning (see the claim checker).
"""

import re

NUMBER = re.compile(r"\$?\d[\d,]*(?:\.\d+)?%?")
WORDS = {w: str(n) for n, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve".split())}
NEVER = [
    ("Time or money saved, and nobody has measured it", r"\bsav(?:e|es|ing|ings)\b.{0,40}\b(?:hours?|minutes?|days?|weeks?|time|money|costs?)\b|\b(?:hours?|time|money|costs?)\b.{0,20}\bsav(?:ed|ings?)\b|\b(?:twice|\d+x|times) (?:as )?fast(?:er)?\b|\bcuts? (?:costs?|time)\b"),
    ("A health claim", r"\bdiagnos\w*|\btreat(?:s|ment|ments|ing)\b|\bcures?\b|\bpatient (?:results?|outcomes?|safety)\b"),
    ("A promise about the future", r"\b(?:coming soon|will (?:soon )?(?:support|add|ship|launch|include)|on (?:our|the) roadmap|by (?:january|february|march|april|may|june|july|august|september|october|november|december|q[1-4]|next (?:month|quarter|year)))\b"),
    ("A guarantee", r"\bguarantee\w*|\b(?:100%|never fails?|error[- ]free|zero errors?|no errors?|any (?:file|format)|unlimited)\b"),
    ("Hype", r"\b(?:revolutionary|game[- ]chang\w+|cutting[- ]edge|seamless(?:ly)?|supercharge\w*|unleash\w*|effortless(?:ly)?|robust|world[- ]class)\b"),
]

# "We haven't measured time saved" is honest, so it isn't a claim about time saved.
HONEST = re.compile(r"[^.!?]*\b(?:haven't|have not|hasn't|has not|not|never|nobody has|no one has)\b(?:\s\w+)?\s(?:been )?measured\b[^.!?,;]*", re.I)


def numbers(text):
    """Every number in the text, written one way. Small numbers in words count too."""
    text = re.sub(r"\.xlsx|\.csv", " ", text.lower())
    found = {f"{float(n.strip('$%').replace(',', '')):.2f}".removesuffix(".00") for n in NUMBER.findall(text)}
    return found | {WORDS[w] for w in re.findall(r"[a-z]+", text) if w in WORDS and w not in ("zero", "one")}


def problems(text, known=(), names=(), allowed_names=()):
    """Reasons this text can't go out. `known` holds the texts whose numbers have been proven."""
    text = text.replace("\u2019", "'")
    promises = HONEST.sub("", text)
    bad = [why for why, pattern in NEVER if re.search(pattern, promises, re.I)]
    proven = set().union(*(numbers(k) for k in known)) if known else set()
    bad += [f"The number {n} isn't in the release record or the quote" for n in sorted(numbers(text) - proven)]
    bad += [f"Names {n} without their permission" for n in names if n in text and n not in allowed_names]
    return bad


def check_line(line, record, names=(), extra=()):
    """One sentence of a launch message, with the facts it says it rests on."""
    facts = {f["id"]: f for f in record["facts"]}
    missing = [i for i in line["facts"] if i not in facts]
    if missing:
        return [f"Points to a fact that doesn't exist: {', '.join(missing)}"]
    used = [facts[i] for i in line["facts"]]
    may_name = [n for n in names if any(n in f["says"] and "agreed to be named" in f["proof"] for f in used)]
    bad = problems(line["text"], [f["says"] for f in used] + list(extra), names, may_name)
    if line.get("claim", True) and not used:
        bad.append("Makes a claim with no fact behind it")
    return bad
