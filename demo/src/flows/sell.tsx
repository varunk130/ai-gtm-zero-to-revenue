import { useState } from "react";
import { type Results, day, millions, year } from "../data";
import { approver } from "../market";
import { Choose, Facts, Slider, Split, Tag, type Tone } from "../ui";

export function SalesFlow({ result }: { result: Results["sales"] }) {
  const [said, say] = useState<Record<number, number>>({});
  return (
    <>
      <div className="two">
        <section className="panel pad"><h3>The brief</h3><Facts rows={result.brief.map((b) => [b.about, b.text] as [string, string])} /></section>
        <section className="panel pad"><h3>Questions buyers ask</h3>{result.questions.map((q, i) => <details key={q.question} open={i === 0} name="question"><summary>{q.question}</summary><p>{q.answer}</p></details>)}</section>
      </div>
      <section className="panel pad"><h3>Practice: pick the better reply</h3><div className="practice">{result.practice.map((p, i) => { const right = p.right === "first" ? 0 : 1, done = said[i] !== undefined; return (
        <div key={p.customer_says}><q>{p.customer_says}</q>{p.replies.map((r, n) => <button key={r} type="button" disabled={done} className={done ? (n === right ? "right" : n === said[i] ? "wrong" : "") : ""} onClick={() => say({ ...said, [i]: n })}>{r}</button>)}{done && <p aria-live="polite"><b>{said[i] === right ? "Yes." : "Not this one."}</b> {p.why}</p>}</div>
      ); })}</div></section>
    </>
  );
}

const WHO: Record<string, Tone> = { "Account owner": "good", "Sales lead": "sun", "Not allowed": "bad" };

export function DiscountWidget({ value = 1180000, start = 14, years: first = 3 }: { value?: number; start?: number; years?: number }) {
  const [cut, setCut] = useState(start), [years, setYears] = useState(first);
  const who = approver(cut, years, year.discount_rules);
  return (
    <div className="panel pad discount">
      <div className="row between"><h3>Who can approve this discount?</h3><Choose label="Contract length" options={[[1, "1 year"], [2, "2 years"], [3, "3 years"]] as const} value={years} onChange={setYears} /></div>
      <Slider name="Discount" value={cut} onChange={setCut} max={30} step={1} show={(n) => `${n}%`} />
      <div className="answer" aria-live="polite"><Tag tone={WHO[who]}>{who}</Tag><p>{millions(value)} a year becomes {millions(value * (1 - cut / 100))}. Over the contract that costs {millions((value * cut * years) / 100)}.</p></div>
      <p className="hint">Account owners may give 10% and the sales lead 15%. A two-year contract adds 3 points and a three-year contract adds 6.</p>
    </div>
  );
}

const SAYS: Record<string, Tone> = { Approve: "good", "Offer something else": "sun", Refuse: "bad" };

export function DealsFlow({ result }: { result: Results["deals"] }) {
  return (
    <>
      <Split label="Requests" items={result.requests} id={(r) => r.id} row={(r) => <><b>{r.customer}</b><small>{millions(r.value)} a year. {r.rep}</small><Tag tone={SAYS[r.decision]}>{r.decision}</Tag></>}>
        {(r) => <>
          <h3>They ask for: {r.asks}</h3>
          <Facts rows={[["Our answer", r.discount ? `${r.discount}% off, ${millions(r.yearly)} a year` : `Full price, ${millions(r.yearly)} a year`], ["Why", r.why], ["In return", r.trade], ["Approved by", r.approver]]} />
          <h3>What {r.rep.split(" ")[0]} can say</h3><p className="pre box">{r.say}</p>
        </>}
      </Split>
      <DiscountWidget />
    </>
  );
}

const ANSWER: Record<string, Tone> = { Yes: "good", Question: "sky", "Not now": "plain" };

export function BeginFlow({ result }: { result: Results["begin"] }) {
  const items = result.plans.map((p) => ({ ...p, reply: result.replies.find((r) => r.customer === p.customer)! }));
  return (
    <Split label="Customers" items={items} id={(p) => p.customer} row={(p) => <><b>{p.customer}</b><small>Replied {day(p.reply.date)}</small><Tag tone={ANSWER[p.reply.answer]}>{p.reply.answer}</Tag></>}>
      {(p) => <>
        <blockquote>{p.reply.text}</blockquote>
        {p.answer && <Facts rows={[["We answer", p.answer]]} />}
        <h3>{p.goal}</h3>
        <ol className="tasks">{p.tasks.map((t) => <li key={t.do}><time>{day(t.date)}</time><span>{t.do}<small>{t.owner}</small></span></li>)}</ol>
      </>}
    </Split>
  );
}
