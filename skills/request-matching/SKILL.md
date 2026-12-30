---
name: request-matching
description: "How to tell whether a customer really asked for the feature that shipped."
---

# Request matching

Match against what the release record says the feature does. Ignore tags, titles and star ratings.

**Asked for it**: the customer wants the same action on the same thing. They don't need to use its name.
- "We have a temp typing our samples in. Can we load the list from Excel?" is a match for importing samples.

**Not this**: the action or the thing is different, even when the words look alike.
- "Load our reagent list from a spreadsheet" is not a match for importing samples.

**Unclear**: it could mean something else, or the release covers only part of it.

- One customer who asked twice gets two entries. The second shows it still matters.
- A former customer still counts as having asked.
- A later message that withdraws the request wins over an earlier one.
