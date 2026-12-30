# Feature Launch Outreach

Turns shipped features into approved customer messages. Built by the AI Software Factory. The company data inside is made up.

## Use it

```bash
claude --plugin-dir ./launch-desk
```

Then type `/launch-desk:start` and say what you need.

## What is inside

- Agent: Release Checker. Lists what the release record proves.
- Agent: Request Finder. Finds every customer who asked for it.
- Agent: Contact Checker. Checks who we may contact.
- Agent: Price Modeler. Works out quiet, normal and busy bills.
- Agent: Launch Lead. Weighs evidence and decides each customer.
- Agent: Message Writer. Drafts messages and requests owner approval.
- Skill: Request Matching. Defines named, described and unclear requests.
- Skill: Price Rules. Sets add-on prices, month types and cap.
- Skill: Claim Rules. Defines banned date promises and medical claims.
- Skill: Customer Writing. Sets tone and structure for messages.
- Connector: Product Records. Holds releases and customer feature requests.
- Connector: Customer Accounts. Holds contact permissions, owners, usage and bills.
- Connector: Customer Mail. Saves drafts and sends approved messages.
- Guardrail: Contact Block. Stops messages to customers off limits.
- Guardrail: Price And Proof. Stops excess increases and unproven claims.
- Guardrail: Owner Approval. Holds every send for the account owner.
- App: Launch Review. Shows customers, bills and messages for approval.

To use real company systems, replace the connectors in `.mcp.json` with your own. Keep the tool names the same.
