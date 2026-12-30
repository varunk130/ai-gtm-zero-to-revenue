import { type ComponentType, useState } from "react";
import { type FlowId, agents, resultOf, stepOf, title } from "../data";
import { FLOWS, STAGES, flowOf, inStage, linkTo } from "../flows";
import { VIEWS } from "../flows/index";
import { useDesk } from "../state";
import { Drawer } from "../ui";
import { AgentPage } from "./How";

export function Workflows({ part }: { part?: string }) {
  const { approved, decide } = useDesk(), [open, setOpen] = useState<string>();
  const flow = flowOf(part ?? "") ?? FLOWS[0], step = stepOf(flow.id), yes = approved(flow.id);
  const View = VIEWS[flow.id] as ComponentType<{ result: unknown }>;
  const team = [...new Set(step.runs.map((r) => r.agent))], agent = agents.find((a) => a.id === open);
  const next = FLOWS[FLOWS.indexOf(flow) + 1];
  return (
    <>
      <nav className="path" aria-label="Stages">{STAGES.map((s) => { const all = inStage(s.id), left = all.filter((f) => !approved(f.id)).length; return <a key={s.id} href={linkTo(all[0])} aria-current={s.id === flow.stage ? "step" : undefined}><b>{s.name}</b>{left > 0 && <span>{left}<span className="sr"> waiting</span></span>}</a>; })}</nav>
      <nav className="tabs" aria-label="Workflows">{inStage(flow.stage).map((f) => <a key={f.id} href={linkTo(f)} aria-current={f === flow ? "page" : undefined}>{stepOf(f.id).name}{!approved(f.id) && <i><span className="sr">Waiting</span></i>}</a>)}</nav>
      <div className="flow-head">
        <div><h1>{step.name}</h1><p>{flow.line}</p></div>
        <div className={`verdict ${yes ? "yes" : ""}`}>
          <p><b>{step.role === step.person || flow.id === "contact" || flow.id === "find" || flow.id === "signals" ? "Account owners" : step.person}</b><small>{yes ? `Approved${flow.when ? `, ${flow.when}` : ""}` : step.role === "Account owners" ? "Each decides for their customers" : step.role}</small></p>
          {yes ? <button type="button" className="btn" onClick={() => decide(flow.id, false)}>Reopen</button> : <button type="button" className="btn go" onClick={() => decide(flow.id, true)}>{step.button}</button>}
        </div>
      </div>
      <ol className="wire">
        <li><small>Starts with</small>{flow.starts}</li>
        <li><small>{team.length ? "Agents" : "Code"}</small>{team.length ? team.map((t) => <button key={t} type="button" className="link" onClick={() => setOpen(t)}>{title(t)}</button>) : "No agent needed"}</li>
        <li><small>Check</small>{flow.checks}</li>
        <li><small>Recorded run</small>{team.length ? `${Math.round(step.seconds)} seconds, ${step.usd < 0.01 ? "under 1 cent" : `$${step.usd.toFixed(2)}`}` : "Instant, no cost"}{step.sent_back.length > 0 && `, sent back ${step.sent_back.length === 1 ? "once" : `${step.sent_back.length} times`}`}</li>
      </ol>
      <div className="flow" key={flow.id}><View result={resultOf(flow.id as FlowId)} /></div>
      {next && <a className="btn next" href={linkTo(next)}>Next: {stepOf(next.id).name}</a>}
      {agent && <Drawer title={title(agent.id)} onClose={() => setOpen(undefined)}><AgentPage agent={agent} /></Drawer>}
    </>
  );
}
