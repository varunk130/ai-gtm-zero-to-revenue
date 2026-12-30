import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

export type Tone = "good" | "bad" | "sun" | "sky" | "plain";
export const Tag = ({ tone = "plain", children }: { tone?: Tone; children: ReactNode }) => <span className={`tag ${tone}`}>{children}</span>;

export function Choose<T extends string | number>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return <div className="choose" role="group" aria-label={label}>{options.map(([id, name]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>{name}</button>)}</div>;
}

export function Tabs({ label, tabs }: { label: string; tabs: { name: string; view: ReactNode }[] }) {
  const [at, setAt] = useState(0);
  return (
    <div>
      <div className="tabs" role="tablist" aria-label={label}>{tabs.map((t, i) => <button key={t.name} type="button" role="tab" aria-selected={i === at} onClick={() => setAt(i)}>{t.name}</button>)}</div>
      <div role="tabpanel" className="tab-body">{tabs[at].view}</div>
    </div>
  );
}

/** The drawn width of a chart, so its text stays the same size on every screen. */
export function useWidth(first: number) {
  const ref = useRef<SVGSVGElement>(null), [width, set] = useState(first);
  useLayoutEffect(() => {
    const read = () => set(Math.max(240, Math.round(ref.current?.getBoundingClientRect().width || first)));
    const watch = new ResizeObserver(read);
    read(); watch.observe(ref.current!);
    return () => watch.disconnect();
  }, [first]);
  return [ref, width] as const;
}

/** A list on the left and the chosen item on the right. */
export function Split<T>({ label, items, id, row, children }: { label: string; items: T[]; id: (x: T) => string; row: (x: T) => ReactNode; children: (x: T) => ReactNode }) {
  const [at, setAt] = useState(id(items[0]));
  const chosen = items.find((x) => id(x) === at) ?? items[0];
  return (
    <div className="split panel">
      <ul className="list" aria-label={label}>{items.map((x) => <li key={id(x)}><button type="button" aria-current={x === chosen} onClick={() => setAt(id(x))}>{row(x)}</button></li>)}</ul>
      <div className="detail" key={at}>{children(chosen)}</div>
    </div>
  );
}

export function Slider({ name, value, onChange, max = 50, step = 5, show = String }: { name: string; value: number; onChange: (n: number) => void; max?: number; step?: number; show?: (n: number) => string }) {
  const id = useId();
  return <div className="slider"><label htmlFor={id}>{name}</label><output htmlFor={id}>{show(value)}</output><input id={id} type="range" min={0} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /></div>;
}

export const Facts = ({ rows }: { rows: [string, ReactNode][] }) => <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
export const Stats = ({ rows }: { rows: [string, ReactNode, string?][] }) => <dl className="stats">{rows.map(([k, v, more]) => <div key={k}><dt>{k}</dt><dd>{v}</dd>{more && <p>{more}</p>}</div>)}</dl>;
export const Bar = ({ share, tone = "blue" }: { share: number; tone?: "blue" | "sun" | "sky" | "ink" }) => <span className="bar"><i className={tone} style={{ width: `${Math.max(0, Math.min(100, share))}%` }} /></span>;

export function Mail({ to, subject, body }: { to: string; subject: string; body: string }) {
  return <div className="mail"><p><span>To</span>{to}</p><p><span>Subject</span><b>{subject}</b></p><div>{body}</div></div>;
}

/** A panel that opens from the right. Escape and a click outside close it. */
export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className="drawer" aria-label={title} onClose={onClose} onClick={(e) => e.target === box.current && box.current.close()}>
      <div><header><h2>{title}</h2><button type="button" className="btn" onClick={() => box.current?.close()}>Close</button></header>{children}</div>
    </dialog>
  );
}

/** Shows one of our own instruction pages: headings, lists, bold and code. */
export function Paper({ text }: { text: string }) {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((p, i) => (p.startsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : p.startsWith("`") ? <code key={i}>{p.slice(1, -1)}</code> : p));
  return (
    <div className="paper">
      {text.split("\n").filter((l) => l.trim()).map((l, i) => l.startsWith("#") ? <h4 key={i}>{l.replace(/^#+ /, "")}</h4> : /^(- |\d+\. )/.test(l) ? <p key={i} className="li">{inline(l.replace(/^- /, ""))}</p> : <p key={i}>{inline(l)}</p>)}
    </div>
  );
}
