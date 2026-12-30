import { useState } from "react";
import { type Results, count, market, year } from "../data";
import { Bar, Facts, Mail, Split, Stats, Tag, type Tone } from "../ui";

const KIND: Record<string, Tone> = { Sales: "good", Support: "sun", "Self-serve": "sky", Student: "plain", Rival: "bad", Spam: "bad", Duplicate: "plain" };

export function InboundFlow({ result }: { result: Results["inbound"] }) {
  const items = market.inbound.map((m) => ({ ...m, ...result.leads.find((l) => l.id === m.id)! }));
  return (
    <Split label="New messages" items={items} id={(m) => m.id} row={(m) => <><b>{m.company || m.name}</b><small>{m.at.slice(11)}, {m.name}</small><Tag tone={KIND[m.kind]}>{m.kind}</Tag></>}>
      {(m) => <>
        <blockquote>{m.text}</blockquote>
        <Facts rows={[["Goes to", m.send_to], ["How fast", m.speed], ["Why", m.why]]} />
        {m.reply ? <><h3>Draft reply</h3><p className="pre box">{m.reply}</p></> : <p className="hint">No reply. Answering would only give something away or start a second thread.</p>}
      </>}
    </Split>
  );
}

export function SignalsFlow({ result }: { result: Results["signals"] }) {
  return (
    <>
      <Stats rows={[["Signals seen", result.seen, "In the last 60 days"], ["Written to", result.messages.length, "Best score, freshest news"], ["Held back", result.blocked.length, "Interested, but off limits"]]} />
      <Split label="Accounts" items={result.messages} id={(m) => m.account} row={(m) => <><b>{m.name}</b><small>{m.signals[0].text}, {m.signals[0].days} days ago</small><Tag tone="sky">{m.score}</Tag></>}>
        {(m) => <><Mail to={`${m.contact}, ${m.name}`} subject={m.subject} body={m.body} /><Facts rows={[["What changed", m.signals.map((s) => s.text).join(". ")], ["Note for the seller", m.why_now], ["Sends it", m.rep]]} /></>}
      </Split>
      {result.blocked.map((b) => <p key={b.name} className="note"><b>{b.name}</b> looks interested: {b.text.toLowerCase()}. Nobody writes to them, because of a {b.why.toLowerCase()}.</p>)}
    </>
  );
}

const PART: Record<string, Tone> = { Champion: "good", Decides: "sun", "Can stop it": "bad", Signs: "sky", "Uses it": "plain" };

export function CampaignFlow({ result }: { result: Results["campaign"] }) {
  const { people, name, facts } = market.group;
  const plays = [...result.plays].sort((a, b) => a.week - b.week), weeks = [1, 2, 3, 4, 5, 6];
  const [on, set] = useState(plays[0].person);
  const play = plays.find((p) => p.person === on)!, person = people.find((p) => p.name === on)!;
  return (
    <>
      <section className="panel pad"><div className="row between"><h3>{name}</h3><p className="hint">{facts.join(". ")}.</p></div><p className="lead">{result.story}</p></section>
      <div className="split panel even">
        <div className="plan">
          <div className="weeks" aria-hidden="true"><span>Week</span>{weeks.map((w) => <span key={w}>{w}</span>)}</div>
          {plays.map((p) => { const who = people.find((x) => x.name === p.person)!; return (
            <button key={p.person} type="button" aria-current={p.person === on} onClick={() => set(p.person)}><span><b>{p.person}</b><small>{who.role}</small></span>{weeks.map((w) => <i key={w} className={w === p.week ? "here" : ""}>{w === p.week && <span className="sr">Week {w}</span>}</i>)}</button>
          ); })}
        </div>
        <div className="detail" aria-live="polite">
          <div className="row"><h3>{person.name}</h3><Tag tone={PART[person.part]}>{person.part}</Tag></div>
          <p className="pre box">{play.message}</p>
          <Facts rows={[["Cares about", person.cares], ["So far", person.last], ["How", play.how], ["Who does it", play.owner]]} />
        </div>
      </div>
      <div className="two"><section className="panel pad"><h3>The biggest gap</h3><p>{result.gap}</p></section><section className="panel pad"><h3>Stop if</h3><p>{result.stop_if}</p></section></div>
    </>
  );
}

const DO: Record<string, Tone> = { "Call today": "sun", "Help them": "sky", "Send a tip": "plain", "Leave alone": "plain" };

export function TrialsFlow({ result }: { result: Results["trials"] }) {
  const order = Object.keys(DO), items = result.accounts.map((a) => ({ ...a, ...market.trials.find((t) => t.id === a.id)! })).sort((a, b) => order.indexOf(a.action) - order.indexOf(b.action));
  return (
    <Split label="Free trials" items={items} id={(t) => t.id} row={(t) => <><b>{t.company}</b><small>Day {t.day} of 14, {t.people === 1 ? "1 person" : `${t.people} people`}</small><Tag tone={DO[t.action]}>{t.action}</Tag></>}>
      {(t) => <>
        <h3>{t.company}</h3><p>{t.note}. {t.why}</p>
        <div className="part long"><span>Samples loaded</span><Bar share={(t.samples / t.limit) * 100} /><b>{count(t.samples)} of {count(t.limit)}</b></div>
        <div className="part long"><span>Trial used</span><Bar share={(t.day / 14) * 100} tone="sky" /><b>{t.day} of 14 days</b></div>
        {t.message ? <><h3>Draft message</h3><p className="pre box">{t.message}</p></> : <p className="hint">Nothing to send. This one is a test.</p>}
      </>}
    </Split>
  );
}

export const routes = () => {
  const names = [...new Set(year.deals.map((d) => d.route))];
  return names.map((name) => {
    const all = year.deals.filter((d) => d.route === name), won = all.filter((d) => d.stage === "Won"), lost = all.filter((d) => d.stage === "Lost");
    return { name, value: won.reduce((a, d) => a + d.value, 0), won: won.length, closed: won.length + lost.length };
  }).sort((a, b) => b.value - a.value);
};
