const VERDICTS = [
  ["May contact", "good"],
  ["Needs review", "accent"],
  ["Over price cap", "warn"],
  ["No email", "soft"],
  ["Legal hold", "bad"]
];

const list = (v) => (Array.isArray(v) ? v.map((x) => (x && typeof x === "object" ? x : {})) : []);
const text = (v) => (v === null || v === undefined ? "" : String(v).trim());
const esc = (v) =>
  text(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

function num(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = text(v).replace(/[^0-9.\-]/g, "");
  if (!/[0-9]/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function verdictOf(item) {
  const raw = text(item.verdict);
  const at = VERDICTS.findIndex((v) => v[0].toLowerCase() === raw.toLowerCase());
  if (at >= 0) return { rank: at, name: VERDICTS[at][0], tone: VERDICTS[at][1] };
  return { rank: VERDICTS.length, name: "No verdict", tone: "soft" };
}

// Cleared customers first, then the largest normal bill.
function ranked(result) {
  return list(result && result.items)
    .map((item, i) => ({
      item,
      i,
      verdict: verdictOf(item),
      quiet: num(item.quiet_month),
      normal: num(item.normal_month),
      busy: num(item.busy_month)
    }))
    .sort(
      (a, b) =>
        a.verdict.rank - b.verdict.rank ||
        (b.normal === null ? -Infinity : b.normal) - (a.normal === null ? -Infinity : a.normal) ||
        a.i - b.i
    );
}

// Use a currency sign only when the result itself shows one.
function currency(result) {
  const parts = [text(result && result.headline)];
  list(result && result.items).forEach((x) =>
    parts.push(text(x.normal_month), text(x.message))
  );
  list(result && result.actions).forEach((x) => parts.push(text(x.text)));
  const hit = parts.join(" ").match(/([$€£])\s?\d/);
  return hit ? hit[1] : "";
}

function money(n, sign) {
  if (n === null) return "Unknown";
  const whole = Number.isInteger(n);
  const s = Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2
  });
  return (n < 0 ? "-" : "") + sign + s;
}

function short(n, sign) {
  const a = Math.abs(n);
  const cut = (x) => String(Number(x.toFixed(2)));
  const s = a >= 1e6 ? cut(a / 1e6) + "M" : a >= 1e3 ? cut(a / 1e3) + "k" : cut(a);
  return (n < 0 ? "-" : "") + sign + s;
}

function makeScale(rows) {
  const all = rows.flatMap((r) => [r.quiet, r.normal, r.busy]).filter((n) => n !== null);
  if (!all.length) return null;
  const min = Math.min(...all);
  const max = Math.max(...all);
  const clamp = (p) => Math.max(0, Math.min(100, p));

  if (min > 0 && max / min > 15) {
    const marks = [];
    for (let e = Math.floor(Math.log10(min)); e <= Math.ceil(Math.log10(max)); e++) {
      marks.push(Math.pow(10, e), 3 * Math.pow(10, e));
    }
    const lo = Math.max(...marks.filter((m) => m <= min * 1.000001));
    const hi = Math.min(...marks.filter((m) => m >= max * 0.999999));
    let ticks = marks.filter((m) => m >= lo && m <= hi);
    if (ticks.length > 5) ticks = ticks.filter((m) => Math.abs(Math.log10(m) % 1) < 0.001);
    const span = Math.log(hi / lo) || 1;
    return { log: true, ticks, at: (n) => clamp((Math.log(n / lo) / span) * 100) };
  }

  let from = min < 0 ? min : min < max * 0.5 || min === max ? 0 : min;
  let to = max > from ? max : from + 1;
  const rough = (to - from) / 4;
  const unit = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * unit).find((s) => s >= rough * 0.999) || 10 * unit;
  from = Math.floor(from / step) * step;
  to = Math.ceil(to / step - 1e-9) * step;
  const ticks = [];
  for (let k = 0; k <= Math.round((to - from) / step); k++) ticks.push(from + k * step);
  return { log: false, ticks, at: (n) => clamp(((n - from) / (to - from)) * 100) };
}

const pc = (n) => n.toFixed(2) + "%";
const isWaiting = (a) => !text(a.status) || text(a.status).toLowerCase() === "waiting";
const squash = (v) => text(v).replace(/\s+/g, " ").toLowerCase();

export function start() {
  return { open: 0, approved: {} };
}

export function act(result, state, action) {
  const now = { open: 0, approved: {}, ...(state || {}) };
  const m = /^(row|approve|undo):(\d+)$/.exec(String(action));
  if (!m) return now;
  const i = Number(m[2]);
  if (m[1] === "row") {
    if (i >= list(result && result.items).length) return now;
    return { ...now, open: now.open === i ? -1 : i };
  }
  const target = list(result && result.actions)[i];
  if (!target || !isWaiting(target)) return now;
  const approved = { ...now.approved };
  if (m[1] === "approve") approved[i] = true;
  else delete approved[i];
  return { ...now, approved };
}

function statusOf(action, i, state) {
  if (isWaiting(action)) {
    return state.approved[i]
      ? { name: "Approved", tone: "good", can: "undo" }
      : { name: "Waiting for you", tone: "warn", can: "approve" };
  }
  const s = text(action.status).toLowerCase();
  if (s === "done") return { name: "Done", tone: "good", can: "" };
  if (s === "blocked") return { name: "Blocked", tone: "bad", can: "" };
  return { name: text(action.status), tone: "soft", can: "" };
}

const tag = (name, tone) => `<span class="tag t-${tone}"><i class="dot"></i>${esc(name)}</span>`;

function control(status, i, who) {
  const label = who ? " " + esc(who) : "";
  if (status.can === "approve") {
    return `<button type="button" class="btn" data-act="approve:${i}" aria-label="Approve${label}">Approve</button>`;
  }
  if (status.can === "undo") {
    return `<button type="button" class="btn quiet" data-act="undo:${i}" aria-label="Undo${label}">Undo</button>`;
  }
  return "";
}

function track(r, scale) {
  const lines = scale.ticks
    .map((t) => `<i class="line" style="left:${pc(scale.at(t))}"></i>`)
    .join("");
  const known = [r.quiet, r.normal, r.busy].filter((n) => n !== null);
  if (!known.length) return `<span class="track">${lines}<span class="none">No bill</span></span>`;
  const a = scale.at(Math.min(...known));
  const b = scale.at(Math.max(...known));
  const mark = (n, kind) =>
    n === null ? "" : `<i class="mark ${kind}" style="left:${pc(scale.at(n))}"></i>`;
  return `<span class="track">${lines}<i class="span" style="left:${pc(a)};width:${pc(b - a)}"></i>${mark(r.quiet, "m-quiet")}${mark(r.busy, "m-busy")}${mark(r.normal, "m-normal")}</span>`;
}

function detail(r, actions, state, sign) {
  const message = text(r.item.message);
  const at = message ? actions.findIndex((a) => squash(a.text) === squash(message)) : -1;
  const status = at >= 0 ? statusOf(actions[at], at, state) : null;
  const fact = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  return `<div class="detail">
    <dl class="facts">
      ${fact("Quiet month", esc(money(r.quiet, sign)))}
      ${fact("Normal month", esc(money(r.normal, sign)))}
      ${fact("Busy month", esc(money(r.busy, sign)))}
      ${fact("Request", esc(r.item.request_match) || "Unknown")}
      ${fact("Verdict", tag(r.verdict.name, r.verdict.tone))}
    </dl>
    <div class="note">
      <div class="note-head"><h4>Message</h4>${status ? tag(status.name, status.tone) : ""}</div>
      ${message ? `<p class="body">${esc(message)}</p>` : `<p class="muted">No message drafted</p>`}
      ${status ? control(status, at, r.item.customer) : ""}
    </div>
  </div>`;
}

function board(rows, actions, state, sign) {
  if (!rows.length) return `<section class="card empty"><p>No customers yet</p></section>`;
  const scale = makeScale(rows) || { ticks: [], at: () => 0, log: false };
  const groups = [];
  rows.forEach((r, pos) => {
    const last = groups[groups.length - 1];
    if (last && last.verdict.rank === r.verdict.rank) last.rows.push([r, pos]);
    else groups.push({ verdict: r.verdict, rows: [[r, pos]] });
  });
  const clear = rows.filter((r) => r.verdict.rank === 0).length;

  const strip = groups
    .map((g) => `<i class="t-${g.verdict.tone}" style="flex-grow:${g.rows.length}"></i>`)
    .join("");
  const key = groups
    .map((g) => `<li class="t-${g.verdict.tone}"><i class="dot"></i>${g.verdict.name} <b>${g.rows.length}</b></li>`)
    .join("");
  const ticks = scale.ticks
    .map((t) => {
      const p = scale.at(t);
      const edge = p < 3 ? " first" : p > 97 ? " last" : "";
      return `<span class="tick${edge}" style="left:${pc(p)}">${esc(short(t, sign))}</span>`;
    })
    .join("");

  const body = groups
    .map((g) => {
      const items = g.rows
        .map(([r, pos]) => {
          const open = state.open === pos;
          return `<li class="item${open ? " open" : ""}">
            <button type="button" class="row" data-act="row:${pos}" aria-expanded="${open}">
              <span class="who"><span class="name">${esc(r.item.customer) || "Unnamed customer"}</span><span class="match">${esc(r.item.request_match) || "Match unknown"}</span></span>
              ${track(r, scale)}
              <span class="bill">${esc(money(r.normal, sign))}</span>
              <i class="chev"></i>
            </button>
            ${open ? detail(r, actions, state, sign) : ""}
          </li>`;
        })
        .join("");
      return `<div class="group t-${g.verdict.tone}"><h3>${g.verdict.name}</h3><ul>${items}</ul></div>`;
    })
    .join("");

  return `<section class="card">
    <div class="sum">
      <p class="big"><strong>${clear}</strong><span>of ${rows.length} may be contacted</span></p>
      <div class="mix"><div class="strip" aria-hidden="true">${strip}</div><ul class="key">${key}</ul></div>
    </div>
    <div class="chart-head">
      <h2>Monthly bill with add-on</h2>
      <ul class="key marks">
        <li><i class="mark m-quiet"></i>Quiet</li><li><i class="mark m-normal"></i>Normal</li><li><i class="mark m-busy"></i>Busy</li>
        ${scale.log ? "<li>Log scale</li>" : ""}
      </ul>
    </div>
    <div class="axis"><span class="axis-in" aria-hidden="true">${ticks}</span><span class="axis-end">Normal</span></div>
    ${body}
  </section>`;
}

function drafts(actions, state) {
  const waiting = actions.filter((a, i) => isWaiting(a) && !state.approved[i]).length;
  const rows = actions
    .map((a, i) => {
      const s = statusOf(a, i, state);
      const title = text(a.title) || "Untitled draft";
      return `<li class="draft">
        <div class="draft-side">
          <h3>${esc(title)}</h3>
          ${text(a.to) ? `<p class="to">To ${esc(a.to)}</p>` : ""}
          ${tag(s.name, s.tone)}
        </div>
        <div class="draft-main">
          ${text(a.text) ? `<p class="body">${esc(a.text)}</p>` : `<p class="muted">No text</p>`}
          ${control(s, i, title)}
        </div>
      </li>`;
    })
    .join("");
  return `<section class="drafts">
    <div class="drafts-head"><h2>Drafts</h2>${actions.length ? `<p>${waiting} waiting</p>` : ""}</div>
    ${rows ? `<ul>${rows}</ul>` : `<p class="muted">No drafts</p>`}
  </section>`;
}

export function render(result, state) {
  const now = { open: 0, approved: {}, ...(state || {}) };
  const actions = list(result && result.actions);
  const sign = currency(result);
  return `<main class="app">
    <header><p class="brand">Launch Review</p><h1>${esc(result && result.headline) || "No results yet"}</h1></header>
    ${board(ranked(result), actions, now, sign)}
    ${drafts(actions, now)}
  </main>`;
}
