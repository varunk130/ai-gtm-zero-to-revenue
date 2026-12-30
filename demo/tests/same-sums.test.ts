import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { problems } from "../src/claims";
import { approver, coverage, forecast, rank, renewalRisk, sellable, shaky, weigh } from "../src/market";

const root = new URL("../..", import.meta.url).pathname;
const read = (file: string) => JSON.parse(readFileSync(`${root}company/${file}.json`, "utf8"));
const m = read("market"), y = read("deals-year");
const python = (code: string) => JSON.parse(execFileSync("python3", ["-c", `import json\nfrom gtm import market as k, claims\nm=json.load(open('company/market.json')); y=json.load(open('company/deals-year.json'))\nprint(json.dumps(${code}))`], { cwd: root, encoding: "utf8" }));

const WEIGHTS = [m.segment_weights, { value: 50, pain: 0, fit: 5, reach: 45, edge: 10 }, { value: 0, pain: 0, fit: 0, reach: 0, edge: 0 }];
const SCORES = [m.score_weights, { segment: 50, system: 5, volume: 0, timing: 35 }];

test("markets score the same in both languages", () => {
  expect(WEIGHTS.map((w) => weigh(m.segments, w))).toEqual(python(`[k.weigh(m['segments'], w) for w in json.loads('${JSON.stringify(WEIGHTS)}')]`));
});
test("accounts rank the same", () => {
  expect(SCORES.map((w) => rank(m, w))).toEqual(python(`[k.rank(m, w) for w in json.loads('${JSON.stringify(SCORES)}')]`));
});
test("each source adds the same facts for the same cost", () => {
  expect([1, 2, 3].map((n) => coverage(m.accounts, m.sources.slice(0, n)))).toEqual(python("[k.coverage(m['accounts'], m['sources'][:n]) for n in (1, 2, 3)]"));
});
test("versions of the product sell to the same labs", () => {
  const sets = [[], ["bulk"], ["bulk", "checks", "confirm"], ["bulk", "photos"]];
  expect(sets.map((s) => sellable(m.interviews, s))).toEqual(python(`[k.sellable(m['interviews'], s) for s in ${JSON.stringify(sets)}]`));
});
test("the year ends in the same place", () => {
  const open = y.deals.filter((d: { stage: string }) => d.stage in y.stage_odds), won = y.deals.filter((d: { stage: string }) => d.stage === "Won").reduce((a: number, d: { value: number }) => a + d.value, 0);
  const calm = open.filter((d: never) => !shaky(d).length);
  expect([forecast(won, open, y.stage_odds, y.target), forecast(won, calm, y.stage_odds, y.target)]).toEqual(python(`(lambda o, w: [k.forecast(w, o, y['stage_odds'], y['target']), k.forecast(w, [d for d in o if not k.shaky(d)], y['stage_odds'], y['target'])])([d for d in y['deals'] if d['stage'] in y['stage_odds']], ${won})`));
  expect(open.map(shaky)).toEqual(python("[k.shaky(d) for d in y['deals'] if d['stage'] in y['stage_odds']]"));
});
test("renewal risk and discount approval agree", () => {
  expect(y.health.map(renewalRisk)).toEqual(python("[k.renewal_risk(h) for h in y['health']]"));
  const tries = [0, 10, 11, 13, 15, 16, 18, 21, 22].flatMap((d) => [1, 2, 3].map((n) => [d, n]));
  expect(tries.map(([d, n]) => approver(d, n, y.discount_rules))).toEqual(python(`[k.approver(d, n, y['discount_rules']) for d, n in ${JSON.stringify(tries)}]`));
});
test("the claim check gives the same answers", () => {
  const says = ["Load up to 250,000 rows.", "Load up to 500,000 rows.", "Saves ten hours a week", "It will support photos by June", "We haven't measured time saved.", "We haven’t measured time saved, but it cuts costs.", "Guaranteed, zero errors", "A seamless import", "Ferncastle Biologics uses it", "Loads .xlsx files in 3 minutes", "", "constructor two"];
  const known = ["Loads up to 250,000 rows in one file."], names = ["Ferncastle Biologics"];
  expect(says.map((s) => problems(s, known, names, []))).toEqual(python(`[claims.problems(s, ${JSON.stringify(known)}, ${JSON.stringify(names)}) for s in json.loads(${JSON.stringify(JSON.stringify(says))})]`));
});
