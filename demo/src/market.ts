/** The same sums as gtm/market.py. tests/same-sums.test.ts checks that both give the same answers. */
export interface Segment { id: string; name: string; labs: number; value: number; pain: number; fit: number; reach: number; edge: number; why: string }
export interface Need { id: string; name: string; weeks: number }
export interface Interview { id: string; value: number; needs: string[] }
export interface Source { id: string; name: string; cost: number; note: string }
export interface Facts { staff?: number; sites?: number; samples?: number; system?: string; contact?: string }
export interface Account { id: string; name: string; segment: string; region: string; rep: string; sources: Record<string, Facts>; blocked: string }
export interface Signal { account: string; kind: string; points: number; days: number; text: string }
export interface Deal { id: string; customer: string; segment: string | null; rep: string; route: string; value: number; opened: string; stage: string; closed?: string; due?: string; quiet_days?: number; people?: number; pushed?: number }
export interface Health { customer: string; yearly: number; renewal: string; owner: string; use_change: number; open_tickets: number; sponsor_left: boolean; limit_used: number }
export type Weights = Record<string, number>;
export type Field = keyof Facts;

export const FIELDS: Field[] = ["staff", "sites", "samples", "system", "contact"];
const SYSTEM: Record<string, number> = { Spreadsheets: 100, "Older lab system": 70, "Modern lab system": 15 };
const nearest = (n: number) => Math.floor(n + 0.5);
const add = (list: number[]) => list.reduce((a, b) => a + b, 0);
const byName = (a: { name: string }, b: { name: string }) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

export function weigh(segments: Segment[], weights: Weights) {
  const most = Math.max(...segments.map((s) => s.labs * s.value));
  const total = add(Object.values(weights)) || 1;
  return segments.map((s) => {
    const parts: Record<string, number> = { value: ((s.labs * s.value) / most) * 100, pain: s.pain, fit: s.fit, reach: s.reach, edge: s.edge };
    return { id: s.id, name: s.name, worth: s.labs * s.value, score: nearest(add(Object.keys(weights).map((k) => parts[k] * weights[k])) / total) };
  }).sort((a, b) => b.score - a.score || byName(a, b));
}

export function sellable(interviews: Interview[], chosen: string[]) {
  const can = interviews.filter((i) => i.needs.every((n) => chosen.includes(n)));
  return { labs: can.length, value: add(can.map((i) => i.value)) };
}

export interface Enriched { known: Facts; from: Partial<Record<Field, string>>; asked: string[]; cost: number; differ: boolean }
export function enrich(account: Account, sources: Source[]): Enriched {
  const known: Record<string, unknown> = {}, from: Partial<Record<Field, string>> = {}, asked: string[] = [];
  let cost = 0, differ = false;
  for (const s of sources) {
    if (Object.keys(known).length === FIELDS.length) break;
    const found = account.sources[s.id];
    asked.push(s.id);
    cost += s.cost;
    if (found.staff !== undefined && known.staff !== undefined && Math.abs(found.staff - (known.staff as number)) / (known.staff as number) > 0.25) differ = true;
    for (const f of FIELDS) if (found[f] !== undefined && known[f] === undefined) { known[f] = found[f]; from[f] = s.id; }
  }
  return { known: known as Facts, from, asked, cost, differ };
}

export function coverage(accounts: Account[], sources: Source[]) {
  const rows = accounts.map((a) => enrich(a, sources));
  return { filled: nearest((add(rows.map((r) => Object.keys(r.known).length)) / (rows.length * FIELDS.length)) * 100), cost: nearest(add(rows.map((r) => r.cost)) * 100) / 100, differ: rows.filter((r) => r.differ).length, complete: rows.filter((r) => Object.keys(r.known).length === FIELDS.length).length };
}

export const yearlyValue = (samples = 0) => 120000 + nearest(Math.min(Math.max(0, samples - 5000), 160000) * 0.4 * 12);
export const timing = (signals: Signal[]) => Math.min(100, nearest(add(signals.map((s) => s.points * Math.max(0, 1 - s.days / 90)))));

export type Tier = "A" | "B" | "C" | "Do not contact";
export interface Ranked { id: string; name: string; segment: string; region: string; rep: string; blocked: string; score: number; parts: Record<string, number>; tier: Tier; value: number }
export function rank(m: { segments: Segment[]; segment_weights: Weights; accounts: Account[]; sources: Source[]; signals: Signal[]; score_weights: Weights }, weights = m.score_weights): Ranked[] {
  const segment = Object.fromEntries(weigh(m.segments, m.segment_weights).map((r) => [r.id, r.score]));
  const total = add(Object.values(weights)) || 1;
  return m.accounts.map((a) => {
    const { known } = enrich(a, m.sources);
    const parts: Record<string, number> = {
      segment: segment[a.segment],
      system: SYSTEM[known.system ?? ""] ?? 40,
      volume: Math.min(100, Math.max(0, nearest((100 * Math.log((known.samples || 3000) / 3000)) / Math.log(250000 / 3000)))),
      timing: timing(m.signals.filter((s) => s.account === a.id)),
    };
    const score = nearest(add(Object.keys(parts).map((k) => parts[k] * weights[k])) / total);
    const tier: Tier = a.blocked ? "Do not contact" : score >= 65 ? "A" : score >= 50 ? "B" : "C";
    return { id: a.id, name: a.name, segment: a.segment, region: a.region, rep: a.rep, blocked: a.blocked, score, parts, tier, value: yearlyValue(known.samples) };
  }).sort((a, b) => Number(!!a.blocked) - Number(!!b.blocked) || b.score - a.score || byName(a, b));
}

/** Every possible total: each deal either closes at its odds or doesn't. */
export function forecast(won: number, deals: Deal[], odds: Weights, target: number, step = 5000) {
  let spread = new Map([[0, 1]]);
  for (const d of deals) {
    const p = odds[d.stage], size = nearest(d.value / step), after = new Map<number, number>();
    for (const [total, chance] of spread) {
      after.set(total, (after.get(total) ?? 0) + chance * (1 - p));
      after.set(total + size, (after.get(total + size) ?? 0) + chance * p);
    }
    spread = after;
  }
  const points = [...spread].sort((a, b) => a[0] - b[0]);
  const at = (share: number) => {
    let seen = 0;
    for (const [total, chance] of points) if ((seen += chance) >= share - 1e-9) return won + total * step;
    return won;
  };
  return { low: at(0.1), middle: at(0.5), high: at(0.9), chance: nearest(add(points.filter(([t]) => won + t * step >= target).map(([, c]) => c)) * 100) };
}

export function shaky(d: Deal): string[] {
  const signs: string[] = [];
  if ((d.quiet_days ?? 0) > 14) signs.push(`No contact for ${d.quiet_days} days`);
  if ((d.people ?? 9) < 2) signs.push("Only one person involved");
  if (d.pushed) signs.push(`Close date moved ${d.pushed === 1 ? "once" : "twice"}`);
  return signs;
}

export const renewalRisk = (h: Health) => Math.min(100, nearest(Math.max(0, -h.use_change) * 1.2 + h.open_tickets * 6 + (h.sponsor_left ? 25 : 0)));

export interface DiscountRules { rep_can_give: number; sales_lead_can_give: number; years_bonus: Record<string, number>; never: string }
export function approver(discount: number, years: number, rules: DiscountRules) {
  const room = rules.years_bonus[years] ?? 0;
  return discount <= rules.rep_can_give + room ? "Account owner" : discount <= rules.sales_lead_can_give + room ? "Sales lead" : "Not allowed";
}
