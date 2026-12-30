import type { ReactNode } from "react";
import { YearChart, outlook } from "../charts";
import { market, millions, open, plural, resultOf, signed, stepOf, total, won, year } from "../data";
import { FLOWS, ROLES, isTheirs, linkTo } from "../flows";
import { routes } from "../flows/engage";
import { renewalRisk } from "../market";
import { useDesk } from "../state";
import { Bar, Stats, Tag } from "../ui";

const Panel = ({ name, link, children }: { name: string; link: string; children: ReactNode }) => <section className="panel"><h3 className="cap">{name}<a href={`#/workflows/${link}`}>Open</a></h3>{children}</section>;
const Rows = ({ head, rows, top }: { head: [string, string]; rows: [string, number, string, string?][]; top?: number }) => {
  const most = top ?? Math.max(...rows.map((r) => r[1]), 1);
  return <table className="tight"><thead><tr><th>{head[0]}</th><th className="wide" /><th className="num">{head[1]}</th></tr></thead><tbody>{rows.map(([k, n, label, more]) => <tr key={k}><td><b>{k}</b>{more && <small>{more}</small>}</td><td><Bar share={(n / most) * 100} /></td><td className="num">{label}</td></tr>)}</tbody></table>;
};

/** Each role gets the two panels that answer its question. */
const PANELS: Record<string, () => ReactNode> = {
  routes: () => <Panel key="routes" name="Where signed revenue came from" link="inbound"><Rows head={["Source", "Signed"]} rows={routes().map((r) => [r.name, r.value, millions(r.value), `Won ${r.won} of ${r.closed}`])} /></Panel>,
  stages: () => <Panel key="stages" name="Open deals by stage" link="forecast"><Rows head={["Stage", "Yearly value"]} rows={Object.keys(year.stage_odds).map((s) => { const d = open.filter((x) => x.stage === s), v = total(d, (x) => x.value); return [s, v, millions(v), `${plural(d.length, "deal")}, ${Math.round(year.stage_odds[s] * 100)}% close`]; })} /></Panel>,
  sellers: () => <Panel key="sellers" name="Signed by each seller" link="territory"><Rows head={["Seller", "Signed"]} rows={market.reps.map((r) => { const d = won.filter((x) => x.rep === r.name), v = total(d, (x) => x.value); return [r.name, v, millions(v), `${r.region}, ${plural(d.length, "deal")}`] as [string, number, string, string]; }).sort((a, b) => b[1] - a[1])} /></Panel>,
  renewals: () => <Panel key="renewals" name="Renewals most at risk" link="renew"><Rows head={["Customer", "Contract"]} top={100} rows={year.health.map((h) => [h, renewalRisk(h)] as const).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([h, r]) => [h.customer, r, millions(h.yearly), `Risk ${r} of 100`])} /></Panel>,
  tiers: () => { const t = resultOf("score").tiers; return <Panel key="tiers" name="Accounts by tier" link="score"><Rows head={["Tier", "Accounts"]} rows={Object.entries(t).map(([k, n]) => [k.length === 1 ? `Tier ${k}` : k, n, String(n)])} /></Panel>; },
  launch: () => { const c = resultOf("measure").counts; return <Panel key="launch" name="What the February launch did" link="measure"><Rows head={["Step", "Customers"]} rows={[["We wrote or called", c.contacted, String(c.contacted)], ["Replied", c.replied, String(c.replied)], ["Said yes", c.said_yes, String(c.said_yes)], ["Loaded samples", c.started, String(c.started)]]} /></Panel>; },
  needs: () => <Panel key="needs" name="What labs say they must have" link="shape"><Rows head={["Need", "Labs"]} top={market.interviews.length} rows={market.needs.map((n) => { const c = market.interviews.filter((i) => i.needs.includes(n.id)).length; return [n.name, c, String(c)] as [string, number, string]; }).sort((a, b) => b[1] - a[1]).slice(0, 6)} /></Panel>,
  prices: () => { const p = resultOf("price"); return <Panel key="prices" name="Customers each price would push over the limit" link="price"><Rows head={["Price", "Customers"]} top={p.tested} rows={p.options.map((o) => [o.name, o.over_limit, `${o.over_limit} of ${p.tested}`])} /></Panel>; },
};
const FOR: Record<string, [string, string]> = {
  "Go-to-market lead": ["routes", "stages"], "Product lead": ["needs", "launch"], "Pricing lead": ["prices", "routes"], "Product marketing lead": ["launch", "routes"],
  "Revenue operations lead": ["tiers", "stages"], "Sales lead": ["sellers", "stages"], "Account owners": ["stages", "renewals"], "Customer success lead": ["renewals", "launch"],
};

export function Dashboard() {
  const { role, approved } = useDesk();
  const mine = FLOWS.filter((f) => isTheirs(f, role)), waiting = mine.filter((f) => !approved(f.id)), done = mine.filter((f) => approved(f.id));
  const risky = year.health.filter((h) => renewalRisk(h) >= 50);
  return (
    <>
      <div className="page-head"><div><h1>{role === ROLES[0] ? "Go-to-market dashboard" : role}</h1><p>Helix Biosciences on 30 September 2027. Simulated data, all revenue is the yearly value of new contracts.</p></div></div>
      <Stats rows={[["Signed this year", millions(signed), plural(won.length, "deal")], ["Probably ends at", millions(outlook.middle, 1), `Target ${millions(year.target, 0)}`], ["Open deals", millions(total(open, (d) => d.value), 1), plural(open.length, "deal")], ["Contracts at risk", millions(total(risky, (h) => h.yearly)), plural(risky.length, "customer")]]} />
      <div className="main-side">
        <section className="panel pad"><h3>New revenue in 2027</h3><YearChart tall={350} /></section>
        <section className="panel queue">
          <h3 className="cap">{role === ROLES[0] ? "Waiting for a decision" : "Waiting for you"}<Tag tone={waiting.length ? "sun" : "good"}>{waiting.length}</Tag></h3>
          <ul>{waiting.map((f) => { const s = stepOf(f.id); return <li key={f.id}><a href={linkTo(f)}><b>{s.name}</b><small>{role === ROLES[0] ? s.role : f.line}</small></a><a className="btn" href={linkTo(f)} aria-label={`Review: ${s.name}`}>Review</a></li>; })}</ul>
          {!waiting.length && <p className="in">Nothing is waiting. {done.length ? "Your approved work is below." : ""}</p>}
        </section>
      </div>
      <div className="two">{FOR[role].map((p) => PANELS[p]())}</div>
      <section className="panel"><h3 className="cap">Approved work</h3><ul className="done-list">{done.map((f) => <li key={f.id}><a href={linkTo(f)}><b>{stepOf(f.id).name}</b><small>{f.when ?? "Approved just now"}</small></a></li>)}</ul></section>
    </>
  );
}
