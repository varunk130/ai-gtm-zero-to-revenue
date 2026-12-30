import { type ReactNode, useState } from "react";
import { problems } from "../claims";
import { type Results, count, customers, day, dollars, millions, resultOf } from "../data";
import { Choose, Facts, Mail, Split, Stats, Tag } from "../ui";

export function SizeFlow({ result }: { result: Results["size"] }) {
  const tone = { "Full launch": "sun", "Small launch": "sky", "Release note": "plain" } as const;
  return (
    <section className="panel"><table>
      <thead><tr><th>Release</th><th>What it needs</th><th className="num">Customers who asked</th><th>Why</th></tr></thead>
      <tbody>{result.releases.map((r) => <tr key={r.release} className={r.size === "Full launch" ? "first" : ""}><td><b>{r.name}</b><small>{r.summary}</small></td><td><Tag tone={tone[r.size as keyof typeof tone]}>{r.size}</Tag></td><td className="num">{r.customers_asked}</td><td className="reason">{r.reason}</td></tr>)}</tbody>
    </table></section>
  );
}

export function FindFlow({ result }: { result: Results["find"] }) {
  const [show, set] = useState("Asked for it");
  const sized = resultOf("size").releases[0].customers_asked;
  const kinds = ["Asked for it", "Not this", "Unclear"].filter((k) => result.messages.some((m) => m.match === k));
  return (
    <>
      <Stats rows={[["Messages read", result.read], ["Customers who asked", result.customers.length], ["They pay us", millions(result.revenue), "A year, today"], ["Open and lost deals", millions(result.open_deals + result.win_back), "Tied to this request"]]} />
      <div className="two">
        <section className="panel">
          <div className="cap row between"><h3>What customers wrote</h3><Choose label="Show" options={kinds.map((k) => [k, k] as const)} value={show} onChange={set} /></div>
          <ul className="quotes">{result.messages.filter((m) => m.match === show).map((m) => <li key={m.id}><q>{m.quote}</q><p><b>{m.customer || "Unknown sender"}</b>, {day(m.date)}. {m.why}</p></li>)}</ul>
        </section>
        <section className="panel">
          <h3 className="cap">Who hears about it</h3>
          <table><tbody>{result.customers.map((c) => <tr key={c.name}><td><b>{c.name}</b><small>{c.yearly ? `${millions(c.yearly)} a year` : c.type}. {c.why_not ?? `${c.contact?.name}, ${c.contact?.role.toLowerCase()}`}</small></td><td className="act"><Tag tone={c.action === "Email" ? "good" : c.action === "Call" ? "sky" : "bad"}>{c.action}</Tag></td></tr>)}</tbody></table>
          {result.ask.length > 0 && <div className="in"><h3>Not clear, so their account owner checks</h3>{result.ask.map((a) => <p key={a.customer} className="hint">{a.customer}, {a.owner}: {a.why}</p>)}{sized !== result.customers.length && <p className="hint">The launch sizer counted {sized} customers. This agent was stricter, which is why a person looks.</p>}</div>}
        </section>
      </div>
    </>
  );
}

const TRY = ["Load up to 250,000 rows from one file.", "Saves your team 10 hours a week.", "Reading photos is coming soon.", "100,000 rows loaded in 3 minutes 40 seconds in our own test."];

/** The same checks the agents have to pass, running on whatever you type. */
export function ClaimWidget() {
  const { facts, does_not } = resultOf("message");
  const [text, set] = useState(TRY[1]);
  const names = customers.map((c) => c.name), allowed = names.filter((n) => facts.some((f) => f.says.includes(n)));
  const found = text.trim() ? problems(text, [...facts.map((f) => `${f.says} ${f.proof}`), ...does_not], names, allowed) : [];
  return (
    <div className="panel pad claim">
      <label htmlFor="say"><h3>Can we say this?</h3></label>
      <textarea id="say" rows={2} value={text} onChange={(e) => set(e.target.value)} />
      <div className="answer" aria-live="polite">{!text.trim() ? <p className="hint">Type a sentence about the product.</p> : found.length ? <><Tag tone="bad">Not like this</Tag><ul>{found.map((f) => <li key={f}>{f}</li>)}</ul></> : <><Tag tone="good">Nothing to stop it</Tag><p>Code found no problem. A second agent then reads it for meaning.</p></>}</div>
      <div className="row"><span className="hint">Try</span>{TRY.map((t) => <button key={t} type="button" className="chip" aria-pressed={t === text} onClick={() => set(t)}>{t}</button>)}</div>
    </div>
  );
}

export function MessageFlow({ result }: { result: Results["message"] }) {
  const [on, set] = useState(0), line = result.lines[on];
  return (
    <>
      <div className="split panel even">
        <div className="page-copy">{result.lines.map((l, i) => <button key={l.text} type="button" className={l.kind} aria-current={i === on} onClick={() => set(i)}>{l.text}</button>)}</div>
        <div className="detail" aria-live="polite">
          <h3>Why we can say it</h3>
          <p>{line.why.replace(/\bF(\d)\b/g, "Fact $1")}</p>
          {line.facts.length > 0 ? <Facts rows={line.facts.map((id) => { const f = result.facts.find((x) => x.id === id)!; return [id.replace("F", "Fact "), <>{f.says}<small>{f.proof}</small></>] as [string, ReactNode]; })} /> : line.kind === "limit" ? <p className="hint">This line says what the product doesn't do, from its release record.</p> : <p className="hint">This line makes no claim.</p>}
          <h3 className="gap">We never say</h3><ul className="plain">{result.never_say.map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
      </div>
      <ClaimWidget />
    </>
  );
}

export function ContactFlow({ result }: { result: Results["contact"] }) {
  return (
    <>
      <Split label="Customers" items={result.customers} id={(c) => c.customer} row={(c) => <><b>{c.customer}</b><small>{c.owner}</small><Tag tone={c.action === "Email" ? "good" : "sky"}>{c.action}</Tag></>}>
        {(c) => <>
          {c.message ? <Mail to={c.message.to} subject={c.message.subject} body={c.message.body} /> : <><h3>Call notes for {c.owner}</h3><p className="pre">{c.call_notes}</p></>}
          <Facts rows={[["Quiet month", `${count(c.samples.quiet)} samples, ${dollars(c.quote.quiet)}`], ["Normal month", `${count(c.samples.normal)} samples, ${dollars(c.quote.normal)}`], ["Busy month", `${count(c.samples.busy)} samples, ${dollars(c.quote.busy)}`]]} />
        </>}
      </Split>
      <div className="two">
        <section className="panel pad"><h3>Stopped by a guardrail, then rewritten</h3>{result.stopped.length ? <ul className="plain">{result.stopped.map((s, i) => <li key={i}><b>{s.customer}</b>: {s.reason}</li>)}</ul> : <p>No message was stopped in this run. The agents followed the rules the first time.</p>}</section>
        <section className="panel pad"><h3>Left out</h3><ul className="plain">{result.left_out.map((l) => <li key={l.customer}>{l.why}.</li>)}</ul></section>
      </div>
    </>
  );
}
