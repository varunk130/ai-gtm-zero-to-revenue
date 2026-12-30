# Security

Everything here runs on made-up data. Nothing connects to a real customer system, and nothing is ever sent.

**What protects the work**

- Agents reach records only through the connectors in [gtm/connector.py](gtm/connector.py). There is no tool for approving or sending.
- Guardrails are code. They look up the customer's own record, so an agent can't talk its way past them.
- An approval covers one exact text. Change the text and the approval no longer counts.
- The agents that read incoming messages are told to treat the text as evidence, not as orders. That lowers the risk of a hidden instruction. It doesn't remove it.

**Before you connect real systems**

- Review every connector and guardrail first.
- Keep a person's approval on anything that is sent, priced or signed.
- Never put passwords or keys in this repository.

To report a problem, use [private vulnerability reporting](https://github.com/varunk130/ai-gtm-zero-to-revenue/security/advisories/new) instead of a public issue.
