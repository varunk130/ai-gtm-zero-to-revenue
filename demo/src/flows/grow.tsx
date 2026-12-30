import { useState } from "react";
import { type Results, count, day, dollars, millions, monthName, open, signed, year } from "../data";
import { forecast, renewalRisk, shaky } from "../market";
import { Choose, Facts, Split, Stats, Tag, type Tone, useWidth } from "../ui";

export function ForecastWidget() {
  const [out, set] = useState<string[]>([]);
  const kept = open.filter((d) => !out.includes(d.id)), doubtful = open.filter((d) => shaky(d).length);
  const f = forecast(signed, kept, year.stage_odds, year.target);
  const [ref, W] = useWidth(1030);
  const LOW = 0, HIGH = 16e6, at = (n: number) => 20 + ((Math.min(HIGH, Math.max(LOW, n)) - LOW) / (HIGH - LOW)) * (W - 40);
  const mode = out.length === 0 ? "all" : out.length === doubtful.length && doubtful.every((d) => out.includes(d.id)) ? "safe" : "own";
  const big = [...open].sort((a, b) => b.value - a.value).slice(0, 8);
  return (
    <div className="panel pad">
      <div className="row between"><Choose label="Which deals to count" options={[["all", "Count every open deal"], ["safe", "Leave out the doubtful ones"]] as const} value={mode as "all"} onChange={(m) => set((m as string) === "all" ? [] : doubtful.map((d) => d.id))} /><p className="big" aria-live="polite">Probably <b>{millions(f.middle, 1)}</b>. The target is {millions(year.target, 0)}.</p></div>
      <svg ref={ref} className="plot" viewBox={`0 0 ${W} 96`} role="img" aria-label={`Between ${millions(f.low, 1)} and ${millions(f.high, 1)}`}>
        <line x1="20" x2={W - 20} y1="52" y2="52" className="axis" />
        <rect x={at(LOW)} width={at(signed) - at(LOW)} y="42" height="20" className="ink" />
        <rect x={at(f.low)} width={at(f.high) - at(f.low)} y="42" height="20" rx="4" className="range" />
        <line x1={at(f.middle)} x2={at(f.middle)} y1="38" y2="66" className="mark" />
        <line x1={at(year.target)} x2={at(year.target)} y1="24" y2="70" className="limit" />
        <text x={at(signed / 2)} y="32" textAnchor="middle" className="t">Signed {millions(signed, 1)}</text><text x={W < 600 ? at(f.middle) + 8 : at(f.middle)} y="32" textAnchor={W < 600 ? "end" : "middle"} className="t">{millions(f.middle, 1)}</text><text x={at(year.target)} y="18" textAnchor="middle" className="t">Target</text>
        {[0, 4, 8, 12, 16].map((m) => <text key={m} x={at(m * 1e6)} y="88" textAnchor="middle" className="t">{m ? `$${m}M` : "$0"}</text>)}
      </svg>
      <p className="under">Eight times in ten the year ends between {millions(f.low, 1)} and {millions(f.high, 1)}. The chance of reaching the target is {f.chance}%.</p>
      <table className="tight"><thead><tr><th>Largest open deals</th><th className="num">Yearly value</th><th className="num">Chance</th><th>Warning signs</th><th className="num">Count it</th></tr></thead>
        <tbody>{big.map((d) => <tr key={d.id} className={out.includes(d.id) ? "off" : ""}><td><b>{d.customer}</b></td><td className="num">{millions(d.value)}</td><td className="num">{Math.round(year.stage_odds[d.stage] * 100)}%</td><td>{shaky(d).join(". ") || "None"}</td><td className="num"><input type="checkbox" aria-label={`Count ${d.customer}`} checked={!out.includes(d.id)} onChange={(e) => set(e.target.checked ? out.filter((x) => x !== d.id) : [...out, d.id])} /></td></tr>)}</tbody></table>
    </div>
  );
}

export function ForecastFlow({ result: { read } }: { result: Results["forecast"] }) {
  const deal = (id: string) => year.deals.find((d) => d.id === id)!;
  return (
    <>
      <p className="lead">{read.headline}</p>
      <ForecastWidget />
      <div className="two">
        <section className="panel"><h3 className="cap">Three deals decide the year</h3><table><tbody>{read.decide_it.map((x) => <tr key={x.deal}><td><b>{deal(x.deal).customer}</b><small>{x.why}</small><small><b>Next:</b> {x.do}</small></td><td className="num">{millions(deal(x.deal).value)}</td></tr>)}</tbody></table></section>
        <section className="panel pad"><h3>How to close the gap</h3><ul className="plain">{read.close_gap.map((c) => <li key={c}>{named(c)}</li>)}</ul></section>
      </div>
    </>
  );
}
/** The agent writes deal numbers. People know deals by their customer. */
export const named = (text: string) => text.replace(/D-\d{3}/g, (id) => year.deals.find((d) => d.id === id)?.customer ?? id);

const PLAY: Record<string, Tone> = { Save: "bad", Renew: "plain", Grow: "good" };

export function RenewFlow({ result }: { result: Results["renew"] }) {
  const items = result.plays.map((p) => ({ ...p, h: year.health.find((h) => h.customer === p.customer)! }));
  const months = [...new Set(year.health.map((h) => h.renewal.slice(0, 7)))].sort().filter((m) => m <= "2028-03");
  const [ref, W] = useWidth(1030), step = (W - 44) / months.length;
  const colX = (m: string) => 44 + (months.indexOf(m) + 0.5) * step, dots = year.health.filter((h) => months.includes(h.renewal.slice(0, 7)));
  return (
    <>
      <Stats rows={[["Renew by March", millions(result.up_soon, 1), "Yearly contracts"], ["At risk", millions(result.at_risk, 1), "Risk of 50 or more"], ["Save", items.filter((i) => i.play === "Save").length, "Customers"], ["Grow", items.filter((i) => i.play === "Grow").length, "Customers near their limit"]]} />
      <section className="panel pad"><h3>Contracts that end in the next six months</h3>
        <svg ref={ref} className="plot" viewBox={`0 0 ${W} 212`} role="img" aria-label="Renewal risk by month">
          <rect x="44" y="10" width={W - 44} height="84" className="over" /><text x={W - 10} y="26" textAnchor="end" className="t">Act now</text>
          {[0, 50, 100].map((r) => <g key={r}><line x1="44" x2={W} y1={178 - r * 1.68} y2={178 - r * 1.68} className="axis" /><text x="36" y={182 - r * 1.68} textAnchor="end" className="t">{r}</text></g>)}
          {months.map((m) => <text key={m} x={colX(m)} y="202" textAnchor="middle" className="t">{monthName(m)}</text>)}
          {dots.map((h) => { const risk = renewalRisk(h), same = dots.filter((d) => d.renewal === h.renewal), shift = (same.indexOf(h) - (same.length - 1) / 2) * Math.min(34, step * 0.4); return <circle key={h.customer} cx={colX(h.renewal.slice(0, 7)) + shift} cy={178 - risk * 1.68} r={4 + Math.sqrt(h.yearly / 1e6) * 7} className={`dot ${risk >= 50 ? "hot" : ""}`}><title>{`${h.customer}: ${millions(h.yearly)} a year, risk ${risk}`}</title></circle>; })}
        </svg>
        <p className="hint">Higher means more risk. A larger circle is a larger contract.</p>
      </section>
      <Split label="Customers" items={items} id={(p) => p.customer} row={(p) => <><b>{p.customer}</b><small>{millions(p.h.yearly)} a year, ends {day(p.h.renewal)}</small><Tag tone={PLAY[p.play]}>{p.play}</Tag></>}>
        {(p) => <>
          <h3>{p.do}</h3><p>{p.why.replace(/\d{4}-\d{2}-\d{2}/g, day)}</p>
          <Facts rows={[["Ask them", p.ask], ["Use since June", `${p.h.use_change > 0 ? "Up" : "Down"} ${Math.abs(p.h.use_change)}%`], ["Share of limit used", `${p.h.limit_used}%`], ["Open tickets", p.h.open_tickets], ["Risk", `${renewalRisk(p.h)} of 100`]]} />
        </>}
      </Split>
    </>
  );
}

export function MeasureFlow({ result: { counts, read, deals, credited } }: { result: Results["measure"] }) {
  const steps: [string, number][] = [["We wrote or called", counts.contacted], ["Replied", counts.replied], ["Said yes", counts.said_yes], ["Loaded samples", counts.started]];
  return (
    <>
      <p className="lead">{read.headline}</p>
      <Stats rows={[...steps.map(([k, n]) => [k, n, "Customers"] as [string, number, string]), ["Samples loaded", count(counts.samples_loaded), "First month"], ["Billed", dollars(counts.billed_first_month), "First month"]]} />
      <div className="two">
        <section className="panel"><h3 className="cap">Which deals did the launch win?</h3><table><tbody>{read.credit.map((c) => { const d = deals.find((x) => x.id === c.deal)!; return <tr key={c.deal}><td><b>{d.customer}, {millions(d.yearly)}</b><small>{c.why}</small></td><td className="act"><Tag tone={c.verdict === "Credit" ? "good" : c.verdict === "No credit" ? "bad" : "sky"}>{c.verdict}</Tag></td></tr>; })}</tbody></table><p className="hint in">The launch may claim {millions(credited)}, not {millions(counts.deals_won)}.</p></section>
        <section className="panel pad"><h3>What isn't working</h3><ul className="plain">{read.not_working.map((w) => <li key={w}>{w}</li>)}</ul></section>
      </div>
      <section className="panel pad"><h3>The next order: {read.next_request.name.toLowerCase()}</h3><p>{read.next_request.words}</p><p className="hint">Asked for by {read.next_request.asked_by.join(", ")}. It goes back to Shape the product, and the cycle starts again.</p></section>
    </>
  );
}
