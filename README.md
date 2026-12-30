# Zero to Revenue

**Go-to-market (GTM) with AI agents. They take a new product from an idea to revenue, and a person makes every decision.**

[The 20 GTM workflows](#the-20-gtm-workflows) · [How it works](#how-it-works) · [Run it](#run-it) · [What went wrong](#what-went-wrong)

![The demo in use: two data sources fill in 120 accounts, a price ceiling brings every bill under the limit, a claim is checked, a discount moves past what anyone may approve, and the forecast falls without the doubtful deals](docs/demo.gif)

*The demo in use, about 25 seconds. [Run it](#run-it) to try it yourself. It needs no account or key.*

> **Sample data only.** Helix Biosciences and all its customers, people, prices, messages and revenue are made up. Any match with a real company or person is a coincidence. Nothing is ever sent, and nothing connects to a real system.

## TLDR

| Question | Short answer |
|---|---|
| **Problem** | Product, marketing, sales and customer success each keep their own version of the customer, so requests get lost between them. |
| **Why now** | Sellers spend 40% of their time selling. 42% of companies missed their 2025 growth goals. |
| **Opportunity** | Companies will spend about $50.8 billion on AI for sales in 2026. |
| **Solution** | 20 connected GTM workflows, from choosing a market to renewing a contract. Agents prepare the work, code checks it and a named person approves it. |
| **Result** | One recorded run finished all 20 workflows, with 4 minutes of agent time and $0.68 of model use at list price. |
| **Status** | Working. The website needs no account or key. No company uses it, and nobody has measured the time it saves. |

Sources are in [The market](#the-market).

## The 20 GTM workflows

![The overview page: signed revenue, a forecast range and the six stages of the cycle](docs/overview.jpg)

Helix Biosciences sells lab software and wants to launch a new product, Sample Intake. Follow it through six stages.

| Stage | Workflows | What a person decides |
|---|---|---|
| **1. Plan** | Pick the market, shape the product, set the price | Which market, which first version, which price |
| **2. Target** | Fill in the gaps, score every account, share out accounts | Which records to trust, who gets which account |
| **3. Launch** | Size the launch, find who asked, write the launch, reach who asked | What to say, and to whom |
| **4. Engage** | Answer new leads, act on signals, win a key account, convert trials | Which messages go out |
| **5. Sell** | Prepare the call, price the deal, get them started | Which discounts to give |
| **6. Grow** | Call the year, keep and grow, learn and repeat | Which forecast to share, which customers to save |

The last workflow writes the next order for the product team, and the cycle starts again.

![Fill in the gaps: 120 accounts as columns, with known facts filled in from three sources](docs/enrich.jpg)

*Fill in the gaps. Each column is an account. Add a paid source and see what it finds and what it costs. When two sources disagree by a lot, a person chooses.*

![Call the year: signed revenue, the likely range and the target on one line](docs/forecast.jpg)

*Call the year. Take a deal out and the range moves.*

## How it works

**Agents read, judge and write. Code counts, checks and stops. People decide.**

| Part | What it does |
|---|---|
| **19 agents** | Each has one job, its own model and a short page of instructions |
| **5 skills** | Know-how that agents share, such as what the company may claim |
| **3 connectors** | Let agents read customer records and save drafts, over the Model Context Protocol (MCP). There is no tool for sending |
| **4 guardrails** | Code that runs before a message is saved or sent |

| Guardrail | What it stops |
|---|---|
| **Contact permission** | Legal holds, people who asked for no email, and deals closed for good |
| **Right price** | Any quote that isn't correct to the cent in a quiet, normal and busy month |
| **Proven words** | Numbers nobody proved, promises about the future and other customers' names |
| **Owner approval** | Anything the account owner hasn't approved, word for word |

One workflow, sharing out accounts, has no agent. It is arithmetic, so code does it.

The engine is Python and uses only the standard library. The website is TypeScript because it runs in a browser. It works out the same sums in both, and [a test](demo/tests/same-sums.test.ts) compares them.

## Put a widget in your own page

Eight of the interactive parts work alone. Open **How it works**, then **Embed a widget**, and copy the code. It works on any site that allows an `iframe`. GitHub pages like this one don't.

| Widget | Try this |
|---|---|
| Pick a market | Move the weights and see the ranking change |
| Choose what to build | Fit the most valuable product into 16 weeks |
| Test a price | See whose bill goes over the limit |
| Fill in the gaps | Add sources and watch 120 accounts fill up |
| Score accounts | Decide what matters and see who rises |
| Can we say this? | Check a sentence against the release record |
| Who can approve it? | Try a discount and a contract length |
| Call the year | Drop the doubtful deals and see where the year ends |

## What went wrong

- **An agent answered without looking.** A connector failed to start, and the request finder reported that no customer had asked. Now a missing connector stops the run, and an answer counts only if the agent opened its records.
- **The first guardrails trusted the agent.** The first version came from my [AI Software Factory](https://github.com/varunk130/ai-software-factory) and passed its final exam, 6 of 6. Its guardrails asked the agent whether a customer was on legal hold. I rewrote them to look it up. That version is in [factory-order](factory-order).
- **An honest sentence was blocked.** The claim check rejected "we haven't measured time saved" because it mentions time saved. It now knows a claim from an admission.
- **An unclear request disappeared.** One customer's note was too vague to count, and nobody was told. Unclear requests now go to the account owner.
- **An idea I dropped: planting mistakes and making the catch rate the headline.** It would have tested the checks and said little about going to market.

## Limits

- The figures show how the workflows fit together. They don't show that the workflows raise revenue.
- One full run is recorded here at these prices, plus an [earlier run](recordings/first-launch.json) of the launch steps at smaller ones. Agents can answer differently next time.
- In the recorded run, every decision was answered yes automatically. The website lets you make seven of them yourself.
- The launch sizer counted six customers who asked, and the request finder counted five. Nothing settles that automatically, so a person has to look.
- The forecast assumes that deals close independently of each other. Real deals often don't.
- The guardrails for wording catch patterns. A second agent reads for meaning, and it can be wrong too.

## The market

Every figure here was published in 2026 and is about the real market.

| Finding | Source |
|---|---|
| Sellers spend 40% of their time selling. 54% have used an AI agent. 51% of sales leaders who use AI say disconnected systems slow it down | [Salesforce](https://www.salesforce.com/news/stories/state-of-sales-report-announcement-2026/), 4,050 sales professionals |
| 42% of companies missed their 2025 growth goals | [Bain](https://www.bain.com/about/media-center/press-releases/2026/more-companies-missing-revenue-targets-amid-ai-and-geopolitical-volatility-bain--company-survey-finds/) |
| 75% of software teams ship faster than a year ago. 7% say their launch process keeps up | [Appcues and Navattic](https://www.appcues.com/lp/state-of-product-launches-2026), 60 marketers |
| Spending on AI for sales is forecast to grow from $50.8 billion in 2026 to $176.4 billion in 2035 | [Global Market Insights](https://www.gminsights.com/industry-analysis/ai-in-sales-market) |
| Lab software is forecast to grow from $3.26 billion in 2026 to $5.84 billion in 2031. Another firm puts 2026 at $2.2 billion | [MarketsandMarkets](https://www.marketsandmarkets.com/Market-Reports/laboratory-information-management-systems-market-250610373.html), [Grand View Research](https://grandviewresearch.com/industry-analysis/laboratory-information-management-system-lims-market) |

## Run it

**The website** needs [Node.js](https://nodejs.org). I used version 24.

```bash
cd demo
npm install
npm run dev
```

**The agents** need [Python](https://www.python.org/downloads/) and [Claude Code](https://claude.com/claude-code), signed in. I used Python 3.14. A run uses your own Claude plan.

| Command | What it does |
|---|---|
| `python3 -m gtm run` | Runs the cycle and asks you at every decision |
| `python3 -m gtm run size` | Runs one workflow |
| `python3 -m gtm run --yes` | Runs everything and answers yes, for recordings |
| `python3 -m unittest discover -s tests` | Tests the guardrails and the engine |
| `npm --prefix demo test` | Checks that the website and the engine agree |

## What is in here

| Folder | Contents |
|---|---|
| [gtm](gtm) | The engine: prices, guardrails, records, connectors and the 20 workflows |
| [agents](agents), [skills](skills) | The instructions agents follow |
| [company](company), [sample](sample) | The made-up company, and the code that makes it up |
| [recordings](recordings) | The recorded runs, with every result, time and cost |
| [demo](demo) | The website |
| [tests](tests) | Tests for the engine |
| [factory-order](factory-order) | The first version, built by the software factory |

[MIT license](LICENSE)
