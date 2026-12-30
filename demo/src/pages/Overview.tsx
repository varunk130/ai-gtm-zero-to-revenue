import type { ReactNode } from "react";
import { YearChart } from "../charts";
import { plural, agents, run } from "../data";
import { FLOWS, ROLES, STAGES, inStage, isTheirs, linkTo } from "../flows";
import { stepOf } from "../data";
import { useDesk } from "../state";
import { Tabs } from "../ui";

const Src = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;
const SALESFORCE = "https://www.salesforce.com/news/stories/state-of-sales-report-announcement-2026/";
const BAIN = "https://www.bain.com/about/media-center/press-releases/2026/more-companies-missing-revenue-targets-amid-ai-and-geopolitical-volatility-bain--company-survey-finds/";
const APPCUES = "https://www.appcues.com/lp/state-of-product-launches-2026";
const GMI = "https://www.gminsights.com/industry-analysis/ai-in-sales-market";
const MM = "https://www.marketsandmarkets.com/Market-Reports/laboratory-information-management-systems-market-250610373.html";
const GRAND = "https://grandviewresearch.com/industry-analysis/laboratory-information-management-system-lims-market";

const Growth = ({ name, rows, src }: { name: string; rows: [string, number, string][]; src: ReactNode }) => {
  const most = Math.max(...rows.map((r) => r[1]));
  return <section className="panel pad"><h3>{name}</h3><div className="growth">{rows.map(([when, n, label], i) => <div key={when}><span>{when}</span><i className={i ? "sky" : "blue"} style={{ width: `${(n / most) * 100}%` }} /><b>{label}</b></div>)}</div><p className="hint">{src}</p></section>;
};
const ROLE_ASK: Record<string, string> = {
  "Go-to-market lead": "Are we in the right market, and will we reach the target?", "Product lead": "What should we build first, and what can wait?", "Pricing lead": "Which price is fair to every customer?", "Product marketing lead": "Who should hear about this, and what can we say?",
  "Revenue operations lead": "Can we trust the data and the forecast?", "Sales lead": "Which deals need me, and what may we give away?", "Account owners": "Who should I talk to today, and about what?", "Customer success lead": "Who is stuck, who may leave and who is ready to grow?",
};

export function Overview() {
  const { setRole, approved } = useDesk();
  const minutes = Math.round(run.seconds / 60), waiting = FLOWS.filter((f) => !approved(f.id)).length;
  return (
    <>
      <section className="hero">
        <div className="hero-top">
          <div>
            <h1>Go-to-market (GTM) with AI agents, from idea to revenue</h1>
            <p>Take a new product through the whole GTM cycle, from choosing a market to renewing contracts. Agents prepare the work, and people make every decision.</p>
            <div className="row"><a className="btn go" href="#/dashboard">Open the dashboard</a><a className="btn" href="#/workflows">See the {FLOWS.length} workflows</a></div>
          </div>
          <YearChart />
        </div>
        <ol className="stages">{STAGES.map((s) => { const all = inStage(s.id), left = all.filter((f) => !approved(f.id)).length; return <li key={s.id}><a href={linkTo(all[0])} className={left ? "wait" : "done"}><b>{s.name}</b><span>{s.line}</span><small>{left ? `${left} waiting for a person` : `${all.length} workflows, all approved`}</small></a></li>; })}</ol>
      </section>
      <Tabs label="About this project" tabs={[
        { name: "Summary", view: (
          <dl className="brief">
            <div><dt>Where things stand</dt><dd>Sellers spend <Src href={SALESFORCE}>40% of their time selling</Src>. Most sales teams now use some AI, yet 51% of the leaders who do say disconnected systems slow it down.</dd></div>
            <div><dt>The problem</dt><dd>Product, marketing, sales and customer success each keep their own version of the customer. Requests get lost between them, and finished products reach the market late. <Src href={BAIN}>42% of companies</Src> missed their 2025 growth goals.</dd></div>
            <div><dt>The opportunity</dt><dd>Companies will spend about <Src href={GMI}>$50.8 billion on AI for sales</Src> in 2026. I think the larger gain is in connecting the work, so that what one team learns changes what the next one does.</dd></div>
            <div><dt>What this does</dt><dd>It runs {FLOWS.length} connected GTM workflows with {agents.length} AI agents, from choosing a market to renewing a contract. Code does the arithmetic and stops unproven claims. A named person approves each result.</dd></div>
            <div><dt>What happened</dt><dd>In the recorded run, the agents finished all {FLOWS.length} workflows. That took {minutes} minutes of agent time and ${run.usd.toFixed(2)} of Claude use. You can make the {waiting} decisions that are still open.</dd></div>
            <div><dt>What isn't proven</dt><dd>Helix Biosciences, its customers and its revenue are simulated. No company has used this yet, and nobody has measured the time it saves.</dd></div>
          </dl>
        ) },
        { name: "Market", view: (
          <div className="stack">
            <div className="two">
              <Growth name="Spending on AI for sales" rows={[["2026", 50.8, "$50.8B"], ["2035 forecast", 176.4, "$176.4B"]]} src={<Src href={GMI}>Global Market Insights</Src>} />
              <Growth name="Lab software, the market Helix sells in" rows={[["2026", 3.26, "$3.26B"], ["2031 forecast", 5.84, "$5.84B"]]} src={<><Src href={MM}>MarketsandMarkets, September 2026</Src>. Estimates differ: <Src href={GRAND}>Grand View Research</Src> puts 2026 at $2.2 billion.</>} />
            </div>
            <section className="panel pad"><h3>Why it matters now</h3>
              <ul className="figures"><li><b>54%</b><span>of sellers have used an AI agent. <Src href={SALESFORCE}>Salesforce, 2026</Src>, 4,050 people</span></li><li><b>75%</b><span>of software teams ship faster than a year ago. <Src href={APPCUES}>Appcues and Navattic, 2026</Src>, 60 marketers</span></li><li><b>7%</b><span>say their launch process keeps up. Same survey</span></li></ul>
            </section>
          </div>
        ) },
        { name: "Workflows", view: <div className="map">{STAGES.map((s) => <section key={s.id}><h3>{s.name}</h3><ul>{inStage(s.id).map((f) => <li key={f.id}><a href={linkTo(f)}><b>{stepOf(f.id).name}</b><span>{f.line}</span></a></li>)}</ul></section>)}</div> },
        { name: "Roles", view: <div className="roles">{ROLES.map((r) => <section key={r} className="panel pad"><h3>{r}</h3><p>{ROLE_ASK[r]}</p><small>{plural(FLOWS.filter((f) => isTheirs(f, r)).length, "workflow")}</small><button type="button" className="btn" onClick={() => { setRole(r); location.hash = "#/dashboard"; }}>View as this role</button></section>)}</div> },
      ]} />
    </>
  );
}
