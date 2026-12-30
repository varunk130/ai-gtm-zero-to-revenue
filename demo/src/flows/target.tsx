import { useMemo, useState } from "react";
import { type Results, count, market, millions, plural, resultOf } from "../data";
import { FIELDS, type Field, coverage, enrich, rank } from "../market";
import { Bar, Choose, Facts, Slider, Stats, Tag } from "../ui";

const FIELD: Record<Field, string> = { staff: "People", sites: "Sites", samples: "Samples a month", system: "Current system", contact: "Who to call" };

/** Every account is a column and every fact is a row. The color says where the fact came from. */
export function EnrichWidget() {
  const [n, setN] = useState(1), [on, setOn] = useState(market.accounts[0].id);
  const sources = market.sources.slice(0, n);
  const got = coverage(market.accounts, sources), rows = market.accounts.map((a) => ({ a, e: enrich(a, sources) }));
  const shown = rows.find((r) => r.a.id === on)!;
  const value = (f: Field) => { const v = shown.e.known[f]; return v === undefined ? <span className="none">Missing</span> : typeof v === "number" ? count(v) : v; };
  return (
    <div className="panel pad">
      <div className="row between"><Choose label="Sources used" options={[[1, "Our own records"], [2, "Add a directory"], [3, "Add web research"]] as const} value={n} onChange={setN} /><p className="big" aria-live="polite"><b>{got.filled}%</b> of facts known, for ${got.cost.toFixed(2)}</p></div>
      <div className="weave">
        <div className="names">{FIELDS.map((f) => <span key={f}>{FIELD[f]}</span>)}</div>
        <svg viewBox="0 0 960 130" preserveAspectRatio="none" role="img" aria-label={`${got.filled}% of facts known`}>
          {rows.map(({ a, e }, x) => <g key={a.id} onMouseEnter={() => setOn(a.id)}>{FIELDS.map((f, y) => <rect key={f} x={x * 8} y={y * 26} width="7" height="24" className={`cell ${e.from[f] ?? ""} ${a.id === on ? "on" : ""}`} />)}</g>)}
        </svg>
      </div>
      <div className="row between under"><ul className="legend">{market.sources.map((s) => <li key={s.id}><i className={`cell ${s.id}`} />{s.name}, {s.cost ? `${Math.round(s.cost * 100)} cents` : "free"}</li>)}</ul><p className="hint">Point at a column to see the account.</p></div>
      <div className="strip"><b>{shown.a.name}</b>{FIELDS.map((f) => <span key={f}><small>{FIELD[f]}</small>{value(f)}</span>)}</div>
    </div>
  );
}

export function EnrichFlow({ result }: { result: Results["enrich"] }) {
  const [said, say] = useState<Record<string, string>>({});
  const ask = result.differ.filter((d) => d.use === "Ask a person").length;
  return (
    <>
      <EnrichWidget />
      <section className="panel">
        <h3 className="cap">Two sources disagree on {result.differ.length} accounts <Tag tone="sun">{ask - Object.keys(said).length} for you</Tag></h3>
        <table>
          <thead><tr><th>Account</th><th className="num">Our records</th><th className="num">Directory</th><th>Decision</th></tr></thead>
          <tbody>{[...result.differ].sort((a, b) => Number(b.use === "Ask a person") - Number(a.use === "Ask a person")).map((d) => (
            <tr key={d.account}><td><b>{d.name}</b><small>{d.why}</small></td><td className="num">{count(d.had)}</td><td className="num">{count(d.now)}</td>
              <td className="act">{d.use !== "Ask a person" ? <Tag>{d.use === "First number" ? "Our records" : "Directory"}</Tag> : said[d.account] ? <Tag tone="good">You chose {said[d.account]}</Tag> : <span className="row"><button type="button" className="btn" onClick={() => say({ ...said, [d.account]: count(d.had) })}>Use {count(d.had)}</button><button type="button" className="btn" onClick={() => say({ ...said, [d.account]: count(d.now) })}>Use {count(d.now)}</button></span>}</td></tr>
          ))}</tbody>
        </table>
      </section>
    </>
  );
}

const PARTS: [string, string][] = [["segment", "Right market"], ["system", "Old system today"], ["volume", "Many samples"], ["timing", "Something just changed"]];
const TONE = { A: "good", B: "sky", C: "plain", "Do not contact": "bad" } as const;

export function ScoreWidget() {
  const [weights, set] = useState(market.score_weights), [on, setOn] = useState<string>();
  const before = useMemo(() => new Map(rank(market).map((r, i) => [r.id, i])), []);
  const rows = rank(market, weights), top = rows.slice(0, 10), shown = top.find((r) => r.id === on) ?? top[0];
  const note = resultOf("score").notes.find((n) => n.id === shown.id), facts = enrich(market.accounts.find((a) => a.id === shown.id)!, market.sources).known;
  return (
    <div className="panel tool three-part">
      <div className="controls"><h3>What matters most?</h3>{PARTS.map(([id, name]) => <Slider key={id} name={name} value={weights[id]} onChange={(n) => set({ ...weights, [id]: n })} />)}<button type="button" className="btn" disabled={JSON.stringify(weights) === JSON.stringify(market.score_weights)} onClick={() => set(market.score_weights)}>Reset</button></div>
      <table>
        <thead><tr><th>Top 10 of 120</th><th className="num">Score</th><th>Tier</th></tr></thead>
        <tbody>{top.map((r, i) => { const moved = before.get(r.id)! - i; return <tr key={r.id} className={r === shown ? "first" : ""}><td><button type="button" className="link" onClick={() => setOn(r.id)}>{r.name}</button>{moved !== 0 && <small className="inline">{moved > 0 ? "Up" : "Down"} {Math.abs(moved)}</small>}</td><td className="num">{r.score}</td><td><Tag tone={TONE[r.tier]}>{r.tier}</Tag></td></tr>; })}</tbody>
      </table>
      <div className="why" aria-live="polite">
        <h3>{shown.name}</h3>
        <p className="hint">{shown.rep}, {shown.region}. Worth {millions(shown.value)} a year.</p>
        {PARTS.map(([id, name]) => <div key={id} className="part"><span>{name}</span><Bar share={shown.parts[id]} /><b>{shown.parts[id]}</b></div>)}
        {note ? <Facts rows={[["Why now", note.why_now], ["Open with", note.open_with], ["Find out first", note.missing]]} /> : <Facts rows={[["Current system", facts.system ?? "Not known"], ["Samples a month", facts.samples ? count(facts.samples) : "Not known"], ["Who to call", facts.contact ?? "Not known"]]} />}
      </div>
    </div>
  );
}

export function ScoreFlow({ result }: { result: Results["score"] }) {
  const blocked = market.accounts.filter((a) => a.blocked);
  return (
    <>
      <Stats rows={[["Tier A", result.tiers.A, "Call this week"], ["Tier B", result.tiers.B, "Keep in touch"], ["Tier C", result.tiers.C, "Wait for a signal"], ["Do not contact", result.tiers["Do not contact"], "Whatever their score"], ["Tiers A and B are worth", millions(result.worth, 1), "A year, at list price"]]} />
      <ScoreWidget />
      <section className="panel"><h3 className="cap">Accounts nobody may contact</h3><table><tbody>{blocked.map((a) => <tr key={a.id}><td><b>{a.name}</b></td><td>{a.blocked}</td></tr>)}</tbody></table></section>
    </>
  );
}

export function TerritoryFlow({ result }: { result: Results["territory"] }) {
  const [view, set] = useState<"now" | "balanced">("balanced");
  const top = Math.max(...Object.values(result.now), ...Object.values(result.balanced)), load = result[view];
  const gap = (l: Record<string, number>, region: string) => { const v = market.reps.filter((r) => r.region === region).map((r) => l[r.name]); return Math.max(...v) - Math.min(...v); };
  return (
    <>
      <section className="panel pad">
        <div className="row between"><h3>Yearly value each seller could win</h3><Choose label="Territories" options={[["now", "Today"], ["balanced", "Proposed"]] as const} value={view} onChange={set} /></div>
        <div className="reps">{["East", "West", "Europe"].map((region) => (
          <div key={region}><h4>{region}</h4>{market.reps.filter((r) => r.region === region).map((r) => <div key={r.name} className="rep"><span>{r.name}</span><Bar share={(load[r.name] / top) * 100} tone={view === "now" ? "sky" : "blue"} /><b>{millions(load[r.name])}</b></div>)}<p className="hint">Gap between the two: {millions(gap(load, region))}</p></div>
        ))}</div>
      </section>
      <Stats rows={[["Accounts shared", result.accounts, "Tiers A and B"], ["Change hands", result.moves, "Within the same region"], ["Largest gap today", millions(Math.max(...["East", "West", "Europe"].map((r) => gap(result.now, r)))), "Between two sellers"], ["Largest gap proposed", millions(Math.max(...["East", "West", "Europe"].map((r) => gap(result.balanced, r)))), "Between two sellers"]]} />
      <section className="panel pad"><h3>Why there is no agent here</h3><p>Sharing accounts fairly is arithmetic, so code does it. The next largest account always goes to the seller with the least. {plural(result.moves, "account")} would get a new seller, and only the sales lead can weigh that.</p></section>
    </>
  );
}
