import { type FlowId, stepOf } from "./data";

export const STAGES = [
  { id: "plan", name: "Plan", line: "Choose a market, a product and a price" },
  { id: "target", name: "Target", line: "Know which accounts to go after" },
  { id: "launch", name: "Launch", line: "Tell the customers who asked" },
  { id: "engage", name: "Engage", line: "Create new demand" },
  { id: "sell", name: "Sell", line: "Turn interest into contracts" },
  { id: "grow", name: "Grow", line: "Forecast, renew and learn" },
] as const;
export type StageId = (typeof STAGES)[number]["id"];

/** Every workflow in one place. `when` is the month it was approved; without it, it waits for a person. */
export interface Flow { id: FlowId; stage: StageId; line: string; starts: string; checks: string; when?: string }
export const FLOWS: Flow[] = [
  { id: "market", stage: "plan", line: "Compare five markets and commit to one.", starts: "Five markets, scored on five measures", checks: "Every number must be in the data", when: "Sep 2026" },
  { id: "shape", stage: "plan", line: "Build the smallest product that sells the most.", starts: "24 interviews and 16 weeks to build", checks: "Code tries every version that fits", when: "Oct 2026" },
  { id: "price", stage: "plan", line: "Test each price on every customer's real bill.", starts: "Four prices and 21 paying customers", checks: "No bill may rise more than 10%", when: "Feb 2027" },
  { id: "enrich", stage: "target", line: "Complete each account from three sources, cheapest first.", starts: "120 accounts with missing facts", checks: "Large differences go to a person" },
  { id: "score", stage: "target", line: "Rank accounts by fit and timing.", starts: "120 accounts and 55 buying signals", checks: "Accounts we may not contact stay out", when: "Sep 2027" },
  { id: "territory", stage: "target", line: "Give every seller a fair share.", starts: "The best accounts and six sellers", checks: "Accounts stay in their region" },
  { id: "size", stage: "launch", line: "Spend launch effort where customers care.", starts: "Six releases from product", checks: "One full launch at a time", when: "Feb 2027" },
  { id: "find", stage: "launch", line: "Find everyone who asked, in their own words.", starts: "Tickets, calls, reviews and lost deals", checks: "Quotes must match word for word", when: "Feb 2027" },
  { id: "message", stage: "launch", line: "Put a proven fact behind every claim.", starts: "The product's release record", checks: "Code and a second agent read every line", when: "Feb 2027" },
  { id: "contact", stage: "launch", line: "Write to each customer about what they asked for.", starts: "Customers we may contact", checks: "Four guardrails stop a bad message", when: "Feb 2027" },
  { id: "inbound", stage: "engage", line: "Route each new lead and draft the reply.", starts: "Eight messages from the website", checks: "No unproven claims or invented prices", when: "Apr 2027" },
  { id: "signals", stage: "engage", line: "Write when something changes at a good account.", starts: "Hiring, new leaders, funding and new labs", checks: "Never mentions their website visits" },
  { id: "campaign", stage: "engage", line: "Win over all six people in one large deal.", starts: "One account and its buying group", checks: "Reach people who can stop it first", when: "May 2027" },
  { id: "trials", stage: "engage", line: "Call the trial users who are ready to buy.", starts: "Seven free trials and how they're used", checks: "Says so when the product can't help" },
  { id: "sales", stage: "sell", line: "Prepare sellers for the hard questions.", starts: "The release record and customer calls", checks: "Every answer rests on a fact", when: "Feb 2027" },
  { id: "deals", stage: "sell", line: "Answer discount requests with a clear rule.", starts: "Four requests from sellers", checks: "Code decides who may approve what" },
  { id: "begin", stage: "sell", line: "Get each new customer to first real use.", starts: "Replies from five customers", checks: "Real owners and working days", when: "Feb 2027" },
  { id: "forecast", stage: "grow", line: "Show where the year will end, and why.", starts: "30 open deals and their odds", checks: "Code works out every total" },
  { id: "renew", stage: "grow", line: "Decide who to save, renew or grow.", starts: "Use, tickets and contract dates", checks: "Never sell more to an unhappy customer" },
  { id: "measure", stage: "grow", line: "Give the launch fair credit, then order what's next.", starts: "First month of use, bills and deals", checks: "A deal needs evidence to count", when: "Mar 2027" },
];
export const flowOf = (id: string) => FLOWS.find((f) => f.id === id);
export const inStage = (id: StageId) => FLOWS.filter((f) => f.stage === id);
export const linkTo = (f: Flow) => `#/workflows/${f.id}`;

export const ROLES = ["Go-to-market lead", "Product lead", "Pricing lead", "Product marketing lead", "Revenue operations lead", "Sales lead", "Account owners", "Customer success lead"];
/** The go-to-market lead sees everything. Everyone else sees their own decisions. */
export const isTheirs = (f: Flow, role: string) => role === ROLES[0] || stepOf(f.id).role === role;

/** The widgets that work on their own, for embedding in another page. */
export const SNIPPETS: { id: string; flow: FlowId; name: string; does: string; height: number }[] = [
  { id: "market", flow: "market", name: "Pick a market", does: "Move the weights and watch the ranking change", height: 630 },
  { id: "build", flow: "shape", name: "Choose what to build", does: "Fit the most valuable product into 16 weeks", height: 410 },
  { id: "price", flow: "price", name: "Test a price", does: "See whose bill goes over the limit", height: 470 },
  { id: "enrich", flow: "enrich", name: "Fill in the gaps", does: "Add sources and watch 120 accounts fill up", height: 510 },
  { id: "score", flow: "score", name: "Score accounts", does: "Decide what matters and see who rises", height: 905 },
  { id: "claim", flow: "message", name: "Can we say this?", does: "Check any sentence against the release record", height: 330 },
  { id: "discount", flow: "deals", name: "Who can approve it?", does: "Try a discount and a contract length", height: 285 },
  { id: "forecast", flow: "forecast", name: "Call the year", does: "Drop the doubtful deals and see where the year ends", height: 620 },
];
