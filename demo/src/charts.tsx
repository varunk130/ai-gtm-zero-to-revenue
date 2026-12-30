import { useState } from "react";
import { millions, open, signed, total, won, year } from "./data";
import { forecast } from "./market";
import { useWidth } from "./ui";

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const byMonth = MONTHS.map((_, i) => total(won.filter((d) => Number(d.closed!.slice(5)) === i + 1), (d) => d.value));
const line = byMonth.map((_, i) => total(byMonth.slice(0, i + 1), (n) => n)).slice(0, 9);
export const outlook = forecast(signed, open, year.stage_odds, year.target);

/** New yearly revenue signed so far, and where the year could end. Point at a month to read it. */
export function YearChart({ tall = 270 }: { tall?: number }) {
  const [on, set] = useState<number>();
  const [ref, W] = useWidth(620), left = 40, right = W - 58, step = (right - left) / 11, top = 16, low = tall - 30, TOP = 15e6;
  const x = (m: number) => left + (m / 11) * (right - left), y = (n: number) => low - (n / TOP) * (low - top);
  const path = line.map((n, i) => `${i ? "L" : "M"}${x(i)} ${y(n)}`).join("");
  const at = on === undefined ? 8 : Math.min(on, 8), later = on !== undefined && on > 8;
  const deals = won.filter((d) => Number(d.closed!.slice(5)) === at + 1).length;
  return (
    <figure className="year">
      <figcaption aria-live="polite">{later ? <><b>{millions(outlook.low, 1)} to {millions(outlook.high, 1)}</b> is where the year will probably end. Simulated</> : <><b>{millions(line[at])}</b> signed by the end of {MONTHS[at]}{deals > 0 && `, ${deals} ${deals === 1 ? "deal" : "deals"} that month`}. Simulated</>}</figcaption>
      <svg ref={ref} viewBox={`0 0 ${W} ${tall}`} role="img" aria-label={`${millions(signed)} signed by September. The target is ${millions(year.target, 0)}.`} onMouseLeave={() => set(undefined)}>
        {[0, 5, 10].map((m) => <g key={m}><line x1={left} x2={right} y1={y(m * 1e6)} y2={y(m * 1e6)} className="axis" /><text x={left - 8} y={y(m * 1e6) + 4} textAnchor="end" className="t">{m ? `$${m}M` : "$0"}</text></g>)}
        <line x1={left} x2={right} y1={y(year.target)} y2={y(year.target)} className="limit" /><text x={left} y={y(year.target) - 6} className="t">Target {millions(year.target, 0)}</text>
        <path d={`${path}L${x(8)} ${low}L${left} ${low}Z`} className="area" />
        <path d={`M${x(8)} ${y(signed)}L${x(11)} ${y(outlook.high)}L${x(11)} ${y(outlook.low)}Z`} className="fan" />
        <line x1={x(8)} y1={y(signed)} x2={x(11)} y2={y(outlook.middle)} className="guess" />
        <path d={path} className="line" />
        <circle cx={later ? x(11) : x(at)} cy={later ? y(outlook.middle) : y(line[at])} r="5.5" className="point" />
        <text x={right + 8} y={y(outlook.high) + 4} className="t">{millions(outlook.high, 1)}</text><text x={right + 8} y={y(outlook.middle) + 4} className="t strong">{millions(outlook.middle, 1)}</text><text x={right + 8} y={y(outlook.low) + 4} className="t">{millions(outlook.low, 1)}</text>
        {MONTHS.map((m, i) => <g key={m}>{(step > 30 || i % 3 === 2) && <text x={x(i)} y={tall - 8} textAnchor="middle" className={`t ${i === (later ? 11 : at) ? "strong" : ""}`}>{m}</text>}<rect x={x(i) - step / 2} y="0" width={step} height={tall} fill="transparent" onMouseEnter={() => set(i)} /></g>)}
      </svg>
    </figure>
  );
}
