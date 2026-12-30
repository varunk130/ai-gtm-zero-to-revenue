import { useState } from "react";
import { type Month, type Results, dollars, market, millions, plural, resultOf, total } from "../data";
import { sellable, weigh } from "../market";
import { Bar, Choose, Facts, Slider, Tag, useWidth } from "../ui";

const MEASURES: [string, string][] = [["value", "Size of the market"], ["pain", "How much it hurts"], ["fit", "Fit with our product"], ["reach", "Easy to reach"], ["edge", "Few strong rivals"]];

export function MarketWidget() {
  const [weights, set] = useState(market.segment_weights);
  const rows = weigh(market.segments, weights);
  const changed = JSON.stringify(weights) !== JSON.stringify(market.segment_weights);
  return (
    <div className="panel tool">
      <div className="controls">
        <h3>What matters most?</h3>
        {MEASURES.map(([id, name]) => <Slider key={id} name={name} value={weights[id]} onChange={(n) => set({ ...weights, [id]: n })} />)}
        <button type="button" className="btn" disabled={!changed} onClick={() => set(market.segment_weights)}>Reset</button>
      </div>
      <div>
        <table>
          <thead><tr><th>Market</th><th className="wide">Score</th><th className="num">Worth a year</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={r.id} className={i === 0 ? "first" : ""}><td><b>{r.name}</b><small>{market.segments.find((s) => s.id === r.id)!.why}</small></td><td><span className="scored"><Bar share={r.score} tone={i === 0 ? "ink" : "sky"} /><b>{r.score}</b></span></td><td className="num">{millions(r.worth, 0)}</td></tr>)}</tbody>
        </table>
        <p className="hint">Worth a year is the number of labs times what each would pay us.</p>
      </div>
    </div>
  );
}

export function MarketFlow({ result: { advice } }: { result: Results["market"] }) {
  return (
    <>
      <MarketWidget />
      <div className="two">
        <section className="panel pad"><h3>The agent's advice: {market.segments.find((s) => s.id === advice.pick)!.name.toLowerCase()}</h3><ul className="plain">{advice.why.map((w) => <li key={w}>{w}</li>)}</ul></section>
        <section className="panel pad"><h3>The case against it</h3><p>{advice.against}</p><h3 className="gap">Test this first</h3><p>{advice.check_first}</p></section>
      </div>
    </>
  );
}

export function BuildWidget() {
  const best = resultOf("shape").best.needs;
  const [chosen, set] = useState(best);
  const weeks = total(market.needs.filter((n) => chosen.includes(n.id)), (n) => n.weeks);
  const got = sellable(market.interviews, chosen), over = weeks > market.build_weeks;
  const all = total(market.interviews, (i) => i.value);
  return (
    <div className="panel tool">
      <div>
        <h3>What should version one do?</h3>
        <ul className="checks">{market.needs.map((n) => <li key={n.id}><label><input type="checkbox" checked={chosen.includes(n.id)} onChange={(e) => set(e.target.checked ? [...chosen, n.id] : chosen.filter((x) => x !== n.id))} /><span>{n.name}</span><small>{n.weeks} weeks</small></label></li>)}</ul>
      </div>
      <div className="readout" aria-live="polite">
        <div><p>Time to build</p><b>{weeks} of {market.build_weeks} weeks</b><Bar share={(weeks / market.build_weeks) * 100} tone={over ? "sun" : "ink"} />{over && <Tag tone="bad">{plural(weeks - market.build_weeks, "week")} too long</Tag>}</div>
        <div><p>Sales it opens up</p><b>{millions(got.value)} a year</b><Bar share={(got.value / all) * 100} tone="blue" /><small>{got.labs} of {market.interviews.length} labs would buy it. One missing must-have loses the whole lab.</small></div>
        <button type="button" className="btn" disabled={chosen.length === best.length && best.every((b) => chosen.includes(b))} onClick={() => set(best)}>Show the best version</button>
      </div>
    </div>
  );
}

export function ShapeFlow({ result: { order, opens } }: { result: Results["shape"] }) {
  const name = (id: string) => market.needs.find((n) => n.id === id)!.name;
  return (
    <>
      <BuildWidget />
      <div className="two">
        <section className="panel pad"><h3>The order for the product team</h3><p>{order.order}</p><h3 className="gap">It's finished when</h3><ul className="plain">{order.checks.map((c) => <li key={c}>{c}</li>)}</ul></section>
        <section className="panel pad"><h3>What we left out</h3><p className="hint">Each line shows the yearly sales that adding it would open up.</p><table className="tight"><tbody>{order.left_out.map((l) => <tr key={l.need}><td><b>{name(l.need)}</b></td><td className="num">{millions(opens[l.need])}</td></tr>)}</tbody></table></section>
      </div>
    </>
  );
}

const MONTHS: [Month, string][] = [["quiet", "Quiet month"], ["normal", "Normal month"], ["busy", "Busy month"]];

/** One dot for each customer. How far right it sits is how much their bill grows. */
export function PriceWidget() {
  const { options, tested, advice } = resultOf("price");
  const [pick, setPick] = useState("use"), [month, setMonth] = useState<Month>("busy"), [on, setOn] = useState<string>();
  const o = options.find((x) => x.option === pick)!;
  const TOP = 50, [ref, W] = useWidth(1030), x = (pct: number) => 20 + (Math.min(pct, TOP) / TOP) * (W - 60);
  const edge = Math.round(x(10) / 17), line = edge * 17 + 8.5;
  const stacks = new Map<number, number>();
  const dots = [...o.customers].map((c) => ({ ...c, pct: (c.months[month] / c.today) * 100 })).sort((a, b) => a.pct - b.pct).map((c) => {
    const slot = c.pct > 10.005 ? Math.max(edge + 1, Math.round(x(c.pct) / 17)) : Math.round(x(c.pct) / 17), up = stacks.get(slot) ?? 0;
    stacks.set(slot, up + 1);
    return { ...c, cx: slot * 17, cy: 196 - up * 17 };
  });
  const over = dots.filter((d) => d.pct > 10.005).length;
  const shown = dots.find((d) => d.customer === on) ?? dots.at(-1)!;
  const tall = Math.max(...stacks.values()), top = Math.min(56, 196 - tall * 17 - 14);
  return (
    <div className="panel pad">
      <div className="row between"><Choose label="Price" options={options.map((x) => [x.option, x.name] as const)} value={pick} onChange={setPick} /><Choose label="Kind of month" options={MONTHS} value={month} onChange={setMonth} /></div>
      <svg ref={ref} className="plot" viewBox={`0 ${top} ${W} ${246 - top}`} role="img" aria-label={`${over} of ${tested} customers would pay over the limit`}>
        <rect x={line} y={top} width={W - line} height={206 - top} className="over" />
        <text x={W - 10} y={top + 18} textAnchor="end" className="t">Over the limit</text>
        <line x1={line} x2={line} y1={top} y2="206" className="limit" />
        <line x1="8" x2={W} y1="206" y2="206" className="axis" />
        {[0, 10, 20, 30, 40, 50].map((p) => <text key={p} x={Math.round(x(p) / 17) * 17} y="224" textAnchor="middle" className="t">{p === 50 ? (W > 600 ? "50% or more" : "50%+") : `${p}%`}</text>)}
        {dots.map((d) => <circle key={d.customer} cx={d.cx} cy={d.cy} r="7.5" tabIndex={0} aria-label={`${d.customer}, ${d.pct.toFixed(1)}% more`} className={`dot ${d.pct > 10.005 ? "hot" : ""} ${d === shown ? "on" : ""}`} onMouseEnter={() => setOn(d.customer)} onFocus={() => setOn(d.customer)} />)}
        <text x={W / 2} y="243" textAnchor="middle" className="t">How much each customer's bill would grow</text>
      </svg>
      <div className="row between under" aria-live="polite">
        <p><b>{shown.customer}</b> pays {dollars(shown.today)} a month today and would pay {dollars(shown.months[month])} more, or {shown.pct.toFixed(1)}%.</p>
        <Tag tone={over ? "bad" : "good"}>{over ? `${over} of ${tested} over the limit` : "Nobody over the limit"}</Tag>
      </div>
      {pick !== advice.option && o.over_limit > 0 && <p className="hint">Across all three kinds of month, this price breaks the rule for {o.over_limit} of {tested} customers.</p>}
    </div>
  );
}

export function PriceFlow({ result: { options, advice } }: { result: Results["price"] }) {
  const best = options.find((o) => o.option === advice.option)!;
  return (
    <>
      <PriceWidget />
      <div className="two">
        <section className="panel pad"><h3>The agent's advice: {best.name.toLowerCase()}</h3><p>{advice.why}</p><Facts rows={[["The risk", advice.risk], ["What to watch", advice.watch]]} /></section>
        <section className="panel"><table><thead><tr><th>Price</th><th className="num">Over the limit</th><th className="num">Earns a year</th></tr></thead><tbody>{options.map((o) => <tr key={o.option} className={o === best ? "first" : ""}><td><b>{o.name}</b></td><td className="num">{o.over_limit}</td><td className="num">{millions(o.normal_year)}</td></tr>)}</tbody></table><p className="hint in">Pay by use is 40 cents a sample after the first 5,000 each month. The flat fee is $9,000 a month.</p></section>
      </div>
    </>
  );
}

