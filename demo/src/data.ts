import marketFile from "../../company/market.json";
import yearFile from "../../company/deals-year.json";
import customersFile from "../../company/customers.json";
import recording from "../../recordings/full-cycle.json";
import type { Account, Deal, DiscountRules, Health, Interview, Need, Segment, Signal, Source, Weights } from "./market";

export interface Lead { id: string; at: string; name: string; company: string; email: string; text: string }
export interface Person { name: string; role: string; part: string; cares: string; met: boolean; last: string }
export interface Trial { id: string; company: string; day: number; people: number; samples: number; limit: number; imports: number; note: string }
export interface Market {
  segments: Segment[]; segment_weights: Weights; needs: Need[]; build_weeks: number; heard: string[]; interviews: Interview[]; sources: Source[]; accounts: Account[]; signals: Signal[];
  score_weights: Weights; reps: { name: string; region: string }[]; inbound: Lead[]; group: { account: string; name: string; people: Person[]; facts: string[] }; trials: Trial[];
}
export interface Year { today: string; target: number; deals: Deal[]; stage_odds: Weights; discount_rules: DiscountRules; health: Health[] }

export const market = marketFile as unknown as Market;
export const year = yearFile as unknown as Year;
export const customers = customersFile as unknown as { name: string; type: string; yearly: number }[];

export type Month = "quiet" | "normal" | "busy";
export type Months = Record<Month, number>;
interface Bill { customer: string; today: number; limit: number; months: Months; over: Month[] }
export interface Option { option: string; name: string; customers: Bill[]; over_limit: number; normal_year: number }

/** What each step of the recorded run returned. */
export interface Results {
  market: { advice: { pick: string; why: string[]; against: string; check_first: string } };
  shape: { best: { needs: string[]; labs: number; value: number; weeks: number }; opens: Record<string, number>; order: { problem: string; must_do: { need: string; text: string }[]; left_out: { need: string; why: string }[]; checks: string[]; order: string } };
  price: { options: Option[]; tested: number; approved?: string; advice: { option: string; why: string; risk: string; watch: string; turned_down: { option: string; reason: string }[] } };
  enrich: { differ: { account: string; name: string; had: number; from: string; now: number; source: string; use: string; why: string }[] };
  score: { notes: { id: string; why_now: string; open_with: string; missing: string }[]; tiers: Record<string, number>; worth: number };
  territory: { now: Record<string, number>; balanced: Record<string, number>; moves: number; accounts: number };
  size: { releases: { release: string; name: string; summary: string; size: string; customers_asked: number; reason: string }[]; read: number };
  find: {
    read: number; messages: { id: string; match: string; quote: string; why: string; customer: string; date: string; tag: string; kind: string }[]; ask: { customer: string; owner: string; quote: string; why: string }[];
    customers: { name: string; type: string; owner: string; contact: { name: string; role: string } | null; action: string; why_not: string | null; yearly: number; open_deals: number; win_back: number }[]; revenue: number; open_deals: number; win_back: number; not_counted: number;
  };
  message: { lines: { kind: string; text: string; facts: string[]; verdict: string; why: string }[]; rejected: { text: string; caught_by: string; why: string }[]; facts: { id: string; says: string; proof: string }[]; does_not: string[]; never_say: string[] };
  contact: { customers: { customer: string; owner: string; action: string; summary: string; call_notes: string; message: { to: string; subject: string; body: string } | null; today: number; quote: Months; samples: Months }[]; stopped: { guardrail: string; reason: string; customer: string }[]; left_out: { customer: string; why: string }[] };
  inbound: { leads: { id: string; kind: string; send_to: string; speed: string; why: string; reply: string }[] };
  signals: { messages: { account: string; name: string; rep: string; contact: string; score: number; signals: Signal[]; subject: string; body: string; why_now: string }[]; seen: number; blocked: { name: string; text: string; why: string }[] };
  campaign: { story: string; gap: string; plays: { person: string; message: string; how: string; owner: string; week: number }[]; stop_if: string };
  trials: { accounts: { id: string; action: string; why: string; message: string }[] };
  sales: { brief: { about: string; text: string }[]; questions: { question: string; answer: string }[]; practice: { customer_says: string; replies: string[]; right: string; why: string }[]; price: string };
  deals: { requests: { id: string; customer: string; rep: string; value: number; asked: number; discount: number; years: number; asks: string; why: string; decision: string; trade: string; say: string; approver: string; yearly: number }[] };
  begin: { replies: { customer: string; date: string; answer: string; text: string }[]; plans: { customer: string; goal: string; answer: string; tasks: { do: string; owner: string; date: string }[] }[] };
  forecast: { won: number; open: number; low: number; middle: number; high: number; chance: number; read: { headline: string; decide_it: { deal: string; why: string; do: string }[]; doubt: { deal: string; sign: string }[]; close_gap: string[] } };
  renew: { plays: { customer: string; play: string; why: string; do: string; ask: string }[]; at_risk: number; up_soon: number };
  measure: {
    counts: { contacted: number; replied: number; said_yes: number; started: number; samples_loaded: number; billed_first_month: number; deals_won: number };
    read: { headline: string; worked: string[]; not_working: string[]; help: { customer: string; why: string; do: string }; credit: { deal: string; verdict: string; why: string }[]; next_request: { name: string; words: string; asked_by: string[] } };
    deals: { id: string; customer: string; name: string; status: string; yearly: number; note: string }[]; credited: number;
  };
}
export type FlowId = keyof Results;
export interface Step { id: FlowId; name: string; person: string; role: string; button: string; seconds: number; usd: number; runs: { agent: string; model: string; usd: number; seconds: number }[]; moves: { type: string; tool: string; agent: string }[]; sent_back: { agent: string; problems: string[] }[]; result: unknown }
export const run = recording as unknown as { started_at: string; usd: number; seconds: number; steps: Step[] };
export const stepOf = (id: FlowId) => run.steps.find((s) => s.id === id)!;
export const resultOf = <K extends FlowId>(id: K) => stepOf(id).result as Results[K];

// The agents and skills, read from their own pages.
const pages = (files: Record<string, unknown>) => Object.entries(files).map(([path, raw]) => {
  const [, head, ...rest] = (raw as string).split("---\n");
  const line = (name: string) => head.match(new RegExp(`^${name}: "?(.*?)"?$`, "m"))?.[1] ?? "";
  return { id: line("name") || path, does: line("description"), model: line("model"), tools: line("tools").split(", ").filter((t) => t.startsWith("mcp__")).map((t) => t.split("__").at(-1)!.replaceAll("_", " ")), skills: [...head.matchAll(/^ {2}- (.+)$/gm)].map((m) => m[1]), text: rest.join("---\n").trim() };
});
export type Paper = ReturnType<typeof pages>[number];
export const agents = pages(import.meta.glob("../../agents/*.md", { query: "?raw", import: "default", eager: true }));
export const skills = pages(import.meta.glob("../../skills/*/SKILL.md", { query: "?raw", import: "default", eager: true }));

export const title = (id: string) => id.replaceAll("-", " ").replace(/^./, (c) => c.toUpperCase());
/** Millions with two decimals, so every deal and total reads the same way. */
export const millions = (n: number, places = 2) => `$${(n / 1e6).toFixed(places)}M`;
export const dollars = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
export const count = (n: number) => n.toLocaleString("en-US");
export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;
const MONTH = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
export const monthName = (iso: string) => MONTH[Number(iso.slice(5, 7)) - 1];
export const day = (iso: string) => `${Number(iso.slice(8, 10))} ${monthName(iso)}`;
export const total = <T,>(list: T[], of: (x: T) => number) => list.reduce((a, x) => a + of(x), 0);

export const won = year.deals.filter((d) => d.stage === "Won");
export const open = year.deals.filter((d) => d.stage in year.stage_odds);
export const signed = total(won, (d) => d.value);
