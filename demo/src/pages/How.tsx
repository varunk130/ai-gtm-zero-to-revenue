import { useState } from "react";
import { type Paper as PaperType, agents, day, run, skills, title, total } from "../data";
import { SNIPPETS } from "../flows";
import { WIDGETS } from "../flows/index";
import { Choose, Drawer, Facts, Paper, Stats, Tabs } from "../ui";

const MODEL: Record<string, string> = { haiku: "Claude Haiku 5.5", sonnet: "Claude Sonnet 5.6", opus: "Claude Opus 5.6" };

export const AgentPage = ({ agent }: { agent: PaperType }) => (
  <>
    <p>{agent.does}</p>
    <Facts rows={[["Model", MODEL[agent.model]], ["Can use", agent.tools.join(", ") || "No tools. It works from what it's given"], ["Skills", agent.skills.map(title).join(", ") || "None"]]} />
    <h3>Its instructions</h3><Paper text={agent.text} />
  </>
);

const GUARDS: [string, string, string][] = [
  ["Contact permission", "Before any message is saved or sent", "Looks up the customer's own record. Stops legal holds, people who asked for no email, and deals closed for good."],
  ["Right price", "Before a quote is saved", "Works out the price again in a quiet, normal and busy month. The quote must match to the cent and stay within the 10% limit."],
  ["Proven words", "Before a customer reads anything", "Stops numbers nobody proved, promises about the future, health claims and other customers' names."],
  ["Owner approval", "Before anything is sent", "Needs a yes from the account owner for this exact text. Change one letter and the yes no longer counts."],
];
const LESSONS: [string, string, string][] = [
  ["An agent answered without looking", "A connector failed to start, and the request finder calmly reported that no customer had asked.", "An answer only counts if the agent opened its records. A connector that doesn't start now stops the run."],
  ["Guardrails that trusted the agent", "The first version came from my AI Software Factory and passed its final test. Its guardrails asked the agent whether a customer was on legal hold.", "I rewrote them to look up the record themselves."],
  ["An honest sentence was blocked", "The claim check rejected \"we haven't measured time saved\", because it mentions time saved.", "The check now knows the difference between a claim and an admission."],
  ["An unclear request disappeared", "One customer's note was too vague to count, so the agent set it aside and nobody was told.", "Unclear requests now go to the account owner."],
];

function Embed() {
  const [id, set] = useState(SNIPPETS[0].id), [copied, setCopied] = useState(false);
  const s = SNIPPETS.find((x) => x.id === id)!, View = WIDGETS[id];
  const code = `<iframe src="${location.origin}${location.pathname}?show=${s.id}" title="${s.name}" width="100%" height="${s.height}" style="border:0"></iframe>`;
  return (
    <div className="stack">
      <Choose label="Widget" options={SNIPPETS.map((x) => [x.id, x.name] as const)} value={id} onChange={(v) => { set(v); setCopied(false); }} />
      <div className="code"><code>{code}</code><button type="button" className="btn" onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true), () => {})}>{copied ? "Copied" : "Copy"}</button></div>
      <View />
    </div>
  );
}

export function How() {
  const [open, setOpen] = useState<PaperType>();
  const runs = run.steps.flatMap((s) => s.runs), back = total(run.steps, (s) => s.sent_back.length), stops = run.steps.flatMap((s) => s.moves).filter((m) => m.type === "stopped").length;
  return (
    <>
      <div className="page-head"><div><h1>How it works</h1><p>Agents read, judge and write. Code counts, checks and stops. People decide.</p></div></div>
      <Tabs label="How it works" tabs={[
        { name: "Agents", view: <section className="panel"><table><thead><tr><th>Agent</th><th>Its one job</th><th>Model</th><th>Skills</th></tr></thead><tbody>{agents.map((a) => <tr key={a.id}><td className="nowrap"><button type="button" className="link" onClick={() => setOpen(a)}>{title(a.id)}</button></td><td>{a.does}</td><td className="nowrap">{MODEL[a.model].replace("Claude ", "")}</td><td>{a.skills.map(title).join(", ") || "None"}</td></tr>)}</tbody></table></section> },
        { name: "Skills", view: <section className="panel"><table><thead><tr><th>Skill</th><th>What it teaches</th><th>Used by</th></tr></thead><tbody>{skills.map((s) => <tr key={s.id}><td className="nowrap"><button type="button" className="link" onClick={() => setOpen(s)}>{title(s.id)}</button></td><td>{s.does}</td><td>{agents.filter((a) => a.skills.includes(s.id)).map((a) => title(a.id)).join(", ")}</td></tr>)}</tbody></table></section> },
        { name: "Guardrails", view: <section className="panel"><table><thead><tr><th>Guardrail</th><th>When it runs</th><th>What it does</th></tr></thead><tbody>{GUARDS.map(([n, when, does]) => <tr key={n}><td className="nowrap"><b>{n}</b></td><td>{when}</td><td>{does}</td></tr>)}</tbody></table><p className="hint in">Each one is code that runs before the action. An agent can't talk its way past it.</p></section> },
        { name: "Recorded run", view: (
          <div className="stack">
            <Stats rows={[["Workflows finished", `${run.steps.filter((s) => s.result).length} of ${run.steps.length}`], ["Agent runs", runs.length], ["Sent back to fix", back], ["Guardrail stops", stops], ["Claude use", `$${run.usd.toFixed(2)}`]]} />
            <section className="panel"><table className="tight"><thead><tr><th>Workflow</th><th>Agents</th><th className="num">Seconds</th><th className="num">Cost</th><th>Sent back because</th></tr></thead><tbody>{run.steps.map((s) => <tr key={s.id}><td className="nowrap"><b>{s.name}</b></td><td>{[...new Set(s.runs.map((r) => r.agent))].map((a) => { const n = s.runs.filter((r) => r.agent === a).length; return title(a) + (n > 1 ? `, ${n} times` : ""); }).join(". ") || "Code only"}</td><td className="num">{Math.round(s.seconds)}</td><td className="num">{s.usd > 0 && s.usd < 0.005 ? "Under $0.01" : `$${s.usd.toFixed(2)}`}</td><td>{s.sent_back.length ? s.sent_back.flatMap((b) => b.problems).slice(0, 1).map((p) => p.replace(/^".*": /s, "").replace(/\d{5,}/g, (n) => Number(n).toLocaleString("en-US"))).join() : ""}</td></tr>)}</tbody></table><p className="hint in">Recorded with Claude Code on {day(run.started_at)} {run.started_at.slice(0, 4)}. In the recording, every decision was answered yes automatically.</p></section>
          </div>
        ) },
        { name: "What went wrong", view: <section className="panel"><table><thead><tr><th>Mistake</th><th>What happened</th><th>What changed</th></tr></thead><tbody>{LESSONS.map(([n, what, fix]) => <tr key={n}><td><b>{n}</b></td><td>{what}</td><td>{fix}</td></tr>)}</tbody></table></section> },
        { name: "Embed a widget", view: <Embed /> },
      ]} />
      {open && <Drawer title={title(open.id)} onClose={() => setOpen(undefined)}>{open.model ? <AgentPage agent={open} /> : <><p>{open.does}</p><Paper text={open.text} /></>}</Drawer>}
    </>
  );
}
