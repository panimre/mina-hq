// Daily planner helpers: habit schedules + streaks, repeating to-dos, roll-over,
// Today layout, and the wellness check-in (mood, energy, water, sleep).
const pad = n => String(n).padStart(2, "0");
export const toKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return toKey(d); };
export const todayKey = () => toKey(new Date());
const monIdx = k => (fromKey(k).getDay() + 6) % 7; // 0 = Monday
const weekStartOf = k => addDays(k, -monIdx(k));
export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const short = k => fromKey(k).toLocaleDateString("en-US", { month: "short", day: "numeric" });

// ---------------- Habits ----------------
export function normalizeHabit(h) {
  if (!h.log || typeof h.log !== "object") {
    h.log = {};
    if (Array.isArray(h.checks)) {
      const ws = weekStartOf(todayKey());
      h.checks.forEach((c, i) => { if (c) h.log[addDays(ws, i)] = true; });
    }
  }
  if (!h.schedule) {
    const m = String(h.target || "").match(/(\d+)\s*(x|times)/i);
    h.schedule = m ? { type: "times", times: Math.min(7, Math.max(1, Number(m[1]))), days: [] } : { type: "daily", times: 7, days: [] };
  }
  if (!Array.isArray(h.schedule.days)) h.schedule.days = [];
  if (!h.created) h.created = Object.keys(h.log).sort()[0] || todayKey();
  delete h.checks;
  return h;
}
export const habitDone = (h, k) => Boolean(h.log?.[k]);
export function toggleHabit(h, k) { if (h.log[k]) delete h.log[k]; else h.log[k] = true; }
export function scheduledOn(h, k) {
  const s = h.schedule || { type: "daily" };
  if (s.type === "days") return s.days.includes(monIdx(k));
  return true; // daily, and "times per week" can be done any day
}
export function scheduleText(h) {
  const s = h.schedule || {};
  if (s.type === "days") return s.days.length ? s.days.slice().sort().map(i => DAY_SHORT[i]).join(", ") : "No days picked";
  if (s.type === "times") return `${s.times}× a week`;
  return "Every day";
}
function weekCount(h, ws) { let c = 0; for (let i = 0; i < 7; i++) if (h.log[addDays(ws, i)]) c++; return c; }
// Current and best streak. Rest days (days not on the schedule) never break a streak.
// "Times per week" habits count streaks in weeks.
export function habitStreak(h) {
  const t = todayKey();
  const s = h.schedule || { type: "daily" };
  const start = h.created && h.created < t ? h.created : (Object.keys(h.log).sort()[0] || t);
  if (s.type === "times") {
    const target = s.times || 1;
    let cur = 0, best = 0, run = 0;
    const firstWs = weekStartOf(start), thisWs = weekStartOf(t);
    for (let ws = firstWs; ws <= thisWs; ws = addDays(ws, 7)) {
      const met = weekCount(h, ws) >= target;
      if (met) { run++; best = Math.max(best, run); }
      else if (ws !== thisWs) run = 0; // this week is still in progress
    }
    // current: walk back from this week (in-progress week doesn't break it)
    let ws = thisWs;
    if (weekCount(h, ws) < target) ws = addDays(ws, -7);
    while (ws >= firstWs && weekCount(h, ws) >= target) { cur++; ws = addDays(ws, -7); }
    return { current: cur, best: Math.max(best, cur), unit: cur === 1 ? "week" : "weeks" };
  }
  // daily / certain days
  let best = 0, run = 0;
  for (let k = start; k <= t; k = addDays(k, 1)) {
    if (!scheduledOn(h, k)) continue;
    if (h.log[k]) { run++; best = Math.max(best, run); }
    else if (k !== t) run = 0; // today isn't over yet
  }
  let cur = 0, k = t;
  if (scheduledOn(h, k) && !h.log[k]) k = addDays(k, -1);
  for (let guard = 0; guard < 800 && k >= start; guard++, k = addDays(k, -1)) {
    if (!scheduledOn(h, k)) continue;
    if (h.log[k]) cur++; else break;
  }
  return { current: cur, best: Math.max(best, cur), unit: cur === 1 ? "day" : "days" };
}
export function habitWeekProgress(h, k = todayKey()) {
  const ws = weekStartOf(k);
  const done = weekCount(h, ws);
  const s = h.schedule || {};
  const goal = s.type === "times" ? s.times : s.type === "days" ? s.days.length : 7;
  return { done, goal };
}
// Last 30 days as dots: done / missed / rest / future
export function habitDots(h, n = 30) {
  const t = todayKey(); const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const k = addDays(t, -i);
    const state = h.log[k] ? "done" : (h.created && k < h.created) ? "before" : !scheduledOn(h, k) ? "rest" : k === t ? "today" : h.schedule?.type === "times" ? "open" : "miss";
    out.push(`<i class="hb-dot ${state}" title="${short(k)}${state === "done" ? " ✓" : state === "rest" ? " · rest day" : ""}"></i>`);
  }
  return out.join("");
}
export function habitsDueOn(habits, k) {
  return habits.filter(h => scheduledOn(h, k) && (h.schedule?.type !== "times" || habitDone(h, k) || habitWeekProgress(h, k).done < (h.schedule.times || 1)));
}

// ---------------- Repeating to-dos ----------------
export const REPEAT_LABELS = { daily: "Every day", weekdays: "Weekdays", weekly: "Weekly", monthly: "Monthly" };
function occursOn(r, k) {
  if (k < (r.start || "0000")) return false;
  const d = fromKey(k);
  if (r.freq === "daily") return true;
  if (r.freq === "weekdays") return monIdx(k) < 5;
  if (r.freq === "weekly") return monIdx(k) === Number(r.weekday ?? monIdx(r.start || k));
  if (r.freq === "monthly") {
    const want = Number(r.monthday || fromKey(r.start || k).getDate());
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return d.getDate() === Math.min(want, last);
  }
  return false;
}
// The next occurrence that hasn't been ticked, on or after (lastDone + 1) — one instance only, never piles up.
export function nextDue(r, limitKey) {
  let k = r.lastDone ? addDays(r.lastDone, 1) : (r.start || todayKey());
  for (let i = 0; i < 400 && k <= limitKey; i++, k = addDays(k, 1)) if (occursOn(r, k)) return k;
  return null;
}
export function repeatsForDay(repeats, viewKey) {
  const t = todayKey();
  if (viewKey === t) {
    return repeats.map(r => {
      if (r.lastDone === t) return { r, due: t, done: true, overdue: false };
      const due = nextDue(r, t);
      return due ? { r, due, done: false, overdue: due < t } : null;
    }).filter(Boolean);
  }
  if (viewKey > t) return repeats.filter(r => occursOn(r, viewKey)).map(r => ({ r, due: viewKey, done: false, overdue: false, future: true }));
  return repeats.filter(r => occursOn(r, viewKey)).map(r => ({ r, due: viewKey, done: Boolean(r.lastDone && r.lastDone >= viewKey), overdue: false, past: true }));
}
export function tickRepeat(r) {
  const t = todayKey();
  if (r.lastDone === t) { r.lastDone = r.prevDone || null; delete r.prevDone; return false; }
  r.prevDone = r.lastDone || null; r.lastDone = t; return true;
}
export const overdueText = due => `Overdue · since ${short(due)}`;

// ---------------- Roll-over ----------------
// Moves unfinished to-dos (and unfinished Top 3, as to-dos) from earlier days to today.
// Runs once a day; on the very first run it only looks at yesterday.
export function rollover(state, dayRecord, uid) {
  const t = todayKey();
  if (state.lastRollover === t) return 0;
  const from = state.lastRollover && state.lastRollover < t ? state.lastRollover : addDays(t, -1);
  const oldest = addDays(t, -14) > from ? addDays(t, -14) : from;
  let moved = 0;
  const targets = [];
  for (let k = oldest; k < t; k = addDays(k, 1)) {
    const rec = state.days?.[k];
    if (!rec) continue;
    const keep = [];
    (rec.todos || []).forEach(td => {
      if (td.done) keep.push(td);
      else { targets.push({ ...td, from: td.from || k, rolled: true }); moved++; }
    });
    rec.todos = keep;
    (rec.top3 || []).forEach((title, i) => {
      if (title && !(rec.top3done || [])[i] && !(rec.top3rolled || [])[i]) {
        targets.push({ id: uid("todo"), title, done: false, from: k, rolled: true, wasTop3: true });
        rec.top3rolled = rec.top3rolled || [false, false, false]; rec.top3rolled[i] = true; moved++;
      }
    });
  }
  if (targets.length) {
    const today = dayRecord(t, true);
    const have = new Set(today.todos.map(x => x.title.trim().toLowerCase()));
    targets.forEach(td => { const key = td.title.trim().toLowerCase(); if (!have.has(key)) { today.todos.push(td); have.add(key); } });
  }
  state.lastRollover = t;
  return moved;
}

// ---------------- Today layout ----------------
export const TODAY_CARDS = [
  ["chores", "Daily chores & checklist", "main"],
  ["top3", "Top 3 priorities", "main"],
  ["todos", "To-dos", "main"],
  ["checkin", "Check-in (mood, energy, water, sleep)", "main"],
  ["notes", "Notes", "main"],
  ["calendar", "Schedule", "side"],
  ["habits", "Habits", "side"],
  ["goals", "Goal steps due", "side"],
  ["money", "Money", "side"],
  ["health", "Workout & meals", "side"],
  ["business", "Made by Mina orders", "side"],
  ["content", "Content", "side"],
  ["endochat", "EndoChat", "side"]
];
export const LAYOUT_DEFAULT = { order: TODAY_CARDS.map(c => c[0]), hidden: ["checkin", "notes"] };
export function todayLayout(state) {
  const l = state.todayLayout && Array.isArray(state.todayLayout.order) ? state.todayLayout : JSON.parse(JSON.stringify(LAYOUT_DEFAULT));
  TODAY_CARDS.forEach(([k]) => { if (!l.order.includes(k)) l.order.unshift(k); });
  l.order = l.order.filter(k => TODAY_CARDS.some(c => c[0] === k));
  if (!Array.isArray(l.hidden)) l.hidden = [];
  return l;
}

// ---------------- Check-in ----------------
export const MOODS = ["😞", "😕", "😐", "🙂", "😄"];
export function wellPrefs(state) {
  if (!state.wellness || typeof state.wellness !== "object") state.wellness = {};
  const w = state.wellness;
  if (!w.bottleOz) w.bottleOz = 32;
  if (!w.bottleGoal) w.bottleGoal = 2;
  if (!w.sleepGoal) w.sleepGoal = 8;
  return w;
}
export function checkinCard(rec, prefs, e) {
  const scale = (field, val, icons) => icons.map((ic, i) => `<button class="ci-pick ${val === i + 1 ? "on" : ""}" data-action="ci-set" data-f="${field}" data-v="${i + 1}" type="button" aria-label="${field} ${i + 1}">${ic}</button>`).join("");
  const water = Number(rec.water) || 0;
  const bottles = Array.from({ length: Math.max(prefs.bottleGoal, water) }, (_, i) => `<span class="ci-bottle ${i < water ? "full" : ""}">🧴</span>`).join("");
  return `
    <div class="ci-grid">
      <div class="ci-item"><span class="ci-label">Mood</span><div class="ci-row">${scale("mood", rec.mood, MOODS)}</div></div>
      <div class="ci-item"><span class="ci-label">Energy</span><div class="ci-row">${scale("energy", rec.energy, ["1", "2", "3", "4", "5"])}</div></div>
      <div class="ci-item"><span class="ci-label">Water · ${water}/${prefs.bottleGoal} bottles (${prefs.bottleOz} oz)</span>
        <div class="ci-row"><button class="ci-pm" data-action="ci-water" data-n="-1" type="button" aria-label="One less bottle">−</button><span class="ci-bottles">${bottles}</span><button class="ci-pm" data-action="ci-water" data-n="1" type="button" aria-label="One more bottle">＋</button></div></div>
      <div class="ci-item"><span class="ci-label">Sleep last night</span>
        <div class="ci-row"><input class="number-control ci-sleep" type="number" min="0" max="16" step="0.5" data-day-field="sleep" value="${rec.sleep ?? ""}" placeholder="hrs" aria-label="Hours slept" /><span class="ci-unit">hrs</span>${scale("sleepQ", rec.sleepQ, ["😴", "🥱", "😐", "🙂", "🌟"])}</div></div>
    </div>
    <p class="form-hint" style="margin-top:8px">Quality: 😴 rough → 🌟 great. <button class="link-button" data-action="ci-prefs" type="button">Bottle size & goals</button> · <button class="link-button" data-route="wellness" type="button">See 30-day trends</button></p>`;
}

// 30-day charts + this month vs last month
const METRICS = [
  ["water", "Water", "bottles", "#4a90b8"],
  ["sleep", "Sleep", "hrs", "#7a5cb8"],
  ["mood", "Mood", "/5", "#c25b86"],
  ["energy", "Energy", "/5", "#c9a15b"]
];
function series(state, field, n = 30) {
  const t = todayKey(); const out = [];
  for (let i = n - 1; i >= 0; i--) { const k = addDays(t, -i); const v = Number(state.days?.[k]?.[field]); out.push({ k, v: Number.isFinite(v) && v > 0 ? v : null }); }
  return out;
}
function avgMonth(state, field, y, m) {
  let sum = 0, c = 0;
  const days = new Date(y, m + 1, 0).getDate();
  for (let d = 1; d <= days; d++) { const v = Number(state.days?.[`${y}-${pad(m + 1)}-${pad(d)}`]?.[field]); if (Number.isFinite(v) && v > 0) { sum += v; c++; } }
  return c ? { avg: sum / c, n: c } : null;
}
function miniChart(pts, color, goal, max) {
  const W = 300, H = 90, P = 6;
  const vals = pts.map(p => p.v).filter(v => v !== null);
  const top = Math.max(max || 0, goal || 0, ...vals, 1);
  const bw = (W - P * 2) / pts.length;
  const bars = pts.map((p, i) => p.v === null ? `<rect x="${(P + i * bw + 1).toFixed(1)}" y="${H - 4}" width="${(bw - 2).toFixed(1)}" height="2" rx="1" fill="${color}" opacity=".18"/>` : `<rect x="${(P + i * bw + 1).toFixed(1)}" y="${(H - 2 - (p.v / top) * (H - 12)).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${((p.v / top) * (H - 12)).toFixed(1)}" rx="2" fill="${color}"><title>${short(p.k)}: ${p.v}</title></rect>`).join("");
  const gl = goal ? `<line x1="${P}" x2="${W - P}" y1="${(H - 2 - (goal / top) * (H - 12)).toFixed(1)}" y2="${(H - 2 - (goal / top) * (H - 12)).toFixed(1)}" stroke="${color}" stroke-dasharray="4 4" opacity=".55"/>` : "";
  return `<svg class="ci-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img">${gl}${bars}</svg>`;
}
export function trendsSection(state, e) {
  const prefs = wellPrefs(state);
  const now = new Date();
  const ly = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear(), lm = (now.getMonth() + 11) % 12;
  const thisName = now.toLocaleDateString("en-US", { month: "long" }), lastName = new Date(ly, lm, 1).toLocaleDateString("en-US", { month: "long" });
  const cards = METRICS.map(([f, label, unit, color]) => {
    const pts = series(state, f);
    const logged = pts.filter(p => p.v !== null);
    const avg30 = logged.length ? logged.reduce((s, p) => s + p.v, 0) / logged.length : null;
    const goal = f === "water" ? prefs.bottleGoal : f === "sleep" ? prefs.sleepGoal : null;
    const max = f === "mood" || f === "energy" ? 5 : null;
    const a = avgMonth(state, f, now.getFullYear(), now.getMonth()), b = avgMonth(state, f, ly, lm);
    const diff = a && b ? a.avg - b.avg : null;
    const fmt = v => v === null || v === undefined ? "—" : (Math.round(v * 10) / 10).toString();
    const arrow = diff === null ? "" : Math.abs(diff) < 0.05 ? `<span class="ci-same">same</span>` : `<span class="${diff > 0 ? "ci-up" : "ci-down"}">${diff > 0 ? "▲" : "▼"} ${fmt(Math.abs(diff))}</span>`;
    return `<article class="ci-trend">
      <div class="ci-trend-head"><b>${label}</b><span>30-day avg <strong>${fmt(avg30)}</strong> ${unit}${goal ? ` · goal ${goal}` : ""}</span></div>
      ${miniChart(pts, color, goal, max)}
      <div class="ci-axis"><span>${short(pts[0].k)}</span><span>${logged.length} of 30 days logged</span><span>Today</span></div>
      <div class="ci-compare"><span>${thisName}: <strong>${fmt(a?.avg)}</strong></span><span>${lastName}: <strong>${fmt(b?.avg)}</strong></span>${arrow}</div>
    </article>`;
  }).join("");
  return `<section class="content-card" style="margin-top:18px">
      <div class="card-header"><div><p class="section-kicker">CHECK-IN TRENDS</p><h3 class="card-title">Water, sleep, mood & energy</h3></div><div class="inline-actions"><button class="btn btn-soft btn-small" data-action="ci-prefs" type="button">Goals</button><button class="btn btn-secondary btn-small" data-route="today" type="button">Check in today</button></div></div>
      <p class="card-subtitle">Last 30 days, plus this month compared with last month (averages of the days you logged). Dashed line = your goal.</p>
      <div class="ci-trends">${cards}</div>
    </section>`;
}
