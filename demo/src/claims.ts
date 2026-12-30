/** The same checks as gtm/claims.py: what we may not say, and numbers nobody proved. */
const WORDS = Object.fromEntries("zero one two three four five six seven eight nine ten eleven twelve".split(" ").map((w, n) => [w, String(n)]));
const NEVER: [string, RegExp][] = [
  ["Time or money saved, and nobody has measured it", /\bsav(?:e|es|ing|ings)\b.{0,40}\b(?:hours?|minutes?|days?|weeks?|time|money|costs?)\b|\b(?:hours?|time|money|costs?)\b.{0,20}\bsav(?:ed|ings?)\b|\b(?:twice|\d+x|times) (?:as )?fast(?:er)?\b|\bcuts? (?:costs?|time)\b/i],
  ["A health claim", /\bdiagnos\w*|\btreat(?:s|ment|ments|ing)\b|\bcures?\b|\bpatient (?:results?|outcomes?|safety)\b/i],
  ["A promise about the future", /\b(?:coming soon|will (?:soon )?(?:support|add|ship|launch|include)|on (?:our|the) roadmap|by (?:january|february|march|april|may|june|july|august|september|october|november|december|q[1-4]|next (?:month|quarter|year)))\b/i],
  ["A guarantee", /\bguarantee\w*|\b(?:100%|never fails?|error[- ]free|zero errors?|no errors?|any (?:file|format)|unlimited)\b/i],
  ["Hype", /\b(?:revolutionary|game[- ]chang\w+|cutting[- ]edge|seamless(?:ly)?|supercharge\w*|unleash\w*|effortless(?:ly)?|robust|world[- ]class)\b/i],
];
const HONEST = /[^.!?]*\b(?:haven't|have not|hasn't|has not|not|never|nobody has|no one has)\b(?:\s\w+)?\s(?:been )?measured\b[^.!?,;]*/gi;

export function numbers(text: string): Set<string> {
  const plain = text.toLowerCase().replace(/\.xlsx|\.csv/g, " ");
  const found = (plain.match(/\$?\d[\d,]*(?:\.\d+)?%?/g) ?? []).map((n) => Number(n.replace(/[$%,]/g, "")).toFixed(2).replace(/\.00$/, ""));
  const spelled = (plain.match(/[a-z]+/g) ?? []).filter((w) => Object.hasOwn(WORDS, w) && w !== "zero" && w !== "one").map((w) => WORDS[w]);
  return new Set([...found, ...spelled]);
}

export function problems(given: string, known: string[], names: string[], allowed: string[]): string[] {
  const text = given.replaceAll("\u2019", "'");
  const promises = text.replace(HONEST, "");
  const proven = new Set(known.flatMap((k) => [...numbers(k)]));
  return [
    ...NEVER.filter(([, pattern]) => pattern.test(promises)).map(([why]) => why),
    ...[...numbers(text)].filter((n) => !proven.has(n)).sort().map((n) => `The number ${n} isn't in the release record or the quote`),
    ...names.filter((n) => text.includes(n) && !allowed.includes(n)).map((n) => `Names ${n} without their permission`),
  ];
}
