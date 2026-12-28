// Monthly + Quarterly Reflection: Plan | Reflect tabs, guided prompts (editable), print builders.
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const QS = ["Q1", "Q2", "Q3", "Q4"];
const AREAS = [["finances", "Finances"], ["health", "Health and wellness"], ["career", "Career and learning"], ["brands", "Brands"], ["home", "Home"], ["relationships", "Relationships"]];

export const DEFAULT_PROMPTS = {
  mPlan: ["My word for this month is…", "This month will feel successful if…", "My top 3 priorities are…", "What's already on the calendar that I need to prepare for?", "What will I say no to this month?", "How will I take care of myself?"],
  mReflect: ["My biggest win this month was…", "What moved my goals forward?", "What felt hard, and what did it teach me?", "Where did my money go, and how do I feel about it?", "A moment I want to remember…", "What am I letting go of?", "What will I carry into next month?"],
  qPlan: ["By the end of this quarter, I want to be able to say…", "My 3 big priorities, and the goal each one serves…", "Key milestones and dates…", "What could get in the way, and my plan for it…", "My brand focus this quarter is…", "How I'll protect my health and energy…"],
  qReflect: ["What did I accomplish this quarter that I'm proud of?", "Which priorities did I finish, and which do I carry forward?", "What surprised me?", "What drained me, and what fueled me?", "Looking at my satisfaction wheel, which area needs the most love next quarter?", "One thing I'll do differently next quarter…"]
};
const LEGACY_MONTHLY = [["money", "My money win"], ["career", "My career or business win"], ["life", "The best life moment"], ["joy", "Something that made me happy"], ["hard", "What felt hard"], ["release", "What I am letting go"], ["next", "One priority for next month"], ["support", "What support would help"]];

let ctx = null;
let monthSel = "";   // "2026-December"
let quarterSel = "";  // "2027-Q1"
const tabSel = {};    // period key -> "plan" | "reflect"

const pad = n => String(n).padStart(2, "0");
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function mountReflect(context) {
  ctx = context;
  document.addEventListener("click", onClick);
  document.addEventListener("input", onInput);
  document.addEventListener("change", onChange);
}

function S() { return ctx.getState(); }
function e(v) { return ctx.e(v); }

function prompts(set) {
  const st = S();
  if (!st.promptSets) st.promptSets = {};
  if (!Array.isArray(st.promptSets[set])) st.promptSets[set] = DEFAULT_PROMPTS[set].map((t, i) => ({ id: `${set}-${i}`, t }));
  return st.promptSets[set];
}
function record(key) {
  const st = S();
  if (!st.plans) st.plans = {};
  if (!st.plans[key]) st.plans[key] = { word: "", feel: "", pri: [{ t: "", goal: "" }, { t: "", goal: "" }, { t: "", goal: "" }], datesNote: "", areas: {}, plan: {}, reflect: {} };
  const r = st.plans[key];
  r.pri = r.pri || []; while (r.pri.length < 3) r.pri.push({ t: "", goal: "" });
  r.areas = r.areas || {}; r.plan = r.plan || {}; r.reflect = r.reflect || {};
  return r;
}

// ---------- periods ----------
function monthPeriods() {
  const now = new Date();
  const y = ctx.planYear();
  const list = [];
  const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const end = new Date(y, 11, 1);
  for (let d = new Date(start); d <= end; d.setMonth(d.getMonth() + 1)) list.push(`${d.getFullYear()}-${MONTH_NAMES[d.getMonth()]}`);
  Object.keys(S().plans || {}).filter(k => k.startsWith("m:")).map(k => k.slice(2)).forEach(k => { if (!list.includes(k)) list.push(k); });
  return list.sort((a, b) => monthDate(a) - monthDate(b));
}
function monthDate(p) { const [y, m] = p.split("-"); return new Date(Number(y), MONTH_NAMES.indexOf(m), 1); }
function monthRange(p) { const s = monthDate(p); const e2 = new Date(s.getFullYear(), s.getMonth() + 1, 0); return [keyOf(s), keyOf(e2)]; }
function quarterRange(p) { const [y, q] = p.split("-"); const i = QS.indexOf(q); return [keyOf(new Date(Number(y), i * 3, 1)), keyOf(new Date(Number(y), i * 3 + 3, 0))]; }

function defaultMonth() {
  const now = new Date();
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const target = now.getDate() > last - 5 ? new Date(now.getFullYear(), now.getMonth() + 1, 1) : now;
  return `${target.getFullYear()}-${MONTH_NAMES[target.getMonth()]}`;
}
function defaultTab(range) {
  const today = keyOf(new Date());
  if (today < range[0]) return "plan";
  if (today > range[1]) return "reflect";
  const start = new Date(`${range[0]}T12:00`), end = new Date(`${range[1]}T12:00`), now = new Date(`${today}T12:00`);
  const len = (end - start) / 864e5, into = (now - start) / 864e5;
  return into >= len * 0.7 ? "reflect" : "plan";
}

// ---------- pieces ----------
function keyDates(range) {
  const events = ctx.getCalendarEvents().filter(ev => ev.occurrenceDate >= range[0] && ev.occurrenceDate <= range[1] && (["custom", "synced", "goal", undefined].includes(ev.source)) && !(ev.source === "synced" && ev.calWeek === false));
  const seen = new Set();
  return events.filter(ev => { const k = `${ev.title}|${ev.occurrenceDate}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate) || String(a.time || "").localeCompare(String(b.time || "")));
}
function shortDate(k) { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }); }

function goalOptions(selected) {
  const goals = S().goals.filter(g => !ctx.goalDone(g));
  return `<option value="">Link a goal (optional)</option>${goals.map(g => `<option value="${e(g.id)}" ${g.id === selected ? "selected" : ""}>${e(g.title)}</option>`).join("")}`;
}

function linkGoal(kind, period, goalId) {
  const goal = S().goals.find(g => g.id === goalId);
  if (!goal) return 0;
  let n = 0;
  ctx.goalSteps(goal).forEach(step => {
    if (step.done) return;
    if (kind === "m" && !step.due && !step.month) { step.month = period; n++; }
    if (kind === "q" && !step.quarter) { step.quarter = period.split("-")[1]; n++; }
  });
  return n;
}

function field(path, value, placeholder, rows = 3) {
  return `<textarea class="textarea-control rf-text" data-rf="${e(path)}" rows="${rows}" placeholder="${e(placeholder || "")}">${e(value || "")}</textarea>`;
}

function promptBlock(kind, set, key, rec, part) {
  const list = prompts(set);
  return `<div class="rf-prompts">${list.map((p, i) => `<div class="reset-field"><label for="rf-${set}-${i}"><span class="rf-num">${i + 1}</span> ${e(p.t)}</label><textarea id="rf-${set}-${i}" data-rf="${e(`${key}|${part}.${p.id}`)}" placeholder="Write what feels true…">${e(rec[part][p.id] || "")}</textarea></div>`).join("")}</div>
    <button class="link-button rf-edit-prompts" data-rf-prompts="${set}" type="button">✎ Edit these prompts</button>`;
}

function planTab(kind, period, key, rec, range) {
  const st = S();
  const dates = keyDates(range);
  const maxDates = kind === "m" ? 30 : 25;
  const pri = rec.pri.map((p, i) => {
    const goal = p.goal ? st.goals.find(g => g.id === p.goal) : null;
    const steps = goal ? ctx.goalSteps(goal).filter(s => !s.done).slice(0, 4) : [];
    return `<div class="rf-pri">
      <span class="day-pri-num">${i + 1}</span>
      <div class="rf-pri-body">
        <input class="text-control" data-rf="${e(`${key}|pri.${i}.t`)}" value="${e(p.t)}" placeholder="${["The most important result", "Second priority", "Third priority"][i]}" />
        <select class="select-control" data-rf-goal="${e(`${key}|${i}`)}" aria-label="Link priority ${i + 1} to a goal">${goalOptions(p.goal)}</select>
        ${goal ? `<div class="rf-steps">${steps.map(s => `<div class="ac-row"><button class="milestone-check" data-action="toggle-step" data-goal="${e(goal.id)}" data-id="${e(s.id)}" type="button" aria-label="Mark action step done"></button><span class="ac-title">${e(s.title)}${s.due ? ` <small>${e(shortDate(s.due))}</small>` : ""}</span></div>`).join("") || `<p class="day-empty">No open action steps. <button class="link-button" data-action="add-step" data-goal="${e(goal.id)}" type="button">Add one</button></p>`}</div>` : ""}
      </div>
    </div>`;
  }).join("");
  const checklist = kind === "q" ? (() => {
    const q = period.split("-")[1];
    const tasks = st.quarters[q] || [];
    return `<section class="content-card">
      <div class="card-header"><div><p class="section-kicker">${q} CHECKLIST</p><h3 class="card-title">Quarter priorities to check off</h3></div><span class="soft-chip">${tasks.filter(t => t.done).length}/${tasks.length}</span></div>
      <div class="quarter-list">${tasks.map((task, index) => `<div class="quarter-row"><label><input type="checkbox" data-action="toggle-quarter-task" data-quarter="${q}" data-id="${e(task.id)}" ${task.done ? "checked" : ""} /><span>${e(task.title)}</span></label>${ctx.listTools(`quarters:${q}`, task, index, tasks.length)}</div>`).join("")}</div>
      <button class="btn btn-soft btn-small" data-action="li-add" data-list="quarters:${q}" type="button" style="margin-top:8px">＋ Add priority</button>
    </section>`;
  })() : "";
  return `
    <div class="two-col rf-cols">
      <section class="content-card">
        <div class="card-header"><div><p class="section-kicker">INTENTION</p><h3 class="card-title">Set the tone</h3></div></div>
        <div class="settings-row"><label class="form-label">My word</label><input class="text-control rf-word" data-rf="${e(`${key}|word`)}" value="${e(rec.word)}" placeholder="One word or theme" /></div>
        <div class="settings-row"><label class="form-label">How I want it to feel</label>${field(`${key}|feel`, rec.feel, "Calm, focused, joyful…", 2)}</div>
      </section>
      <section class="content-card">
        <div class="card-header"><div><p class="section-kicker">TOP 3 PRIORITIES</p><h3 class="card-title">What matters most</h3></div></div>
        <p class="habit-footnote" style="margin-top:0">Link a goal and its open action steps get tagged to this ${kind === "m" ? "month" : "quarter"}, so they show in your Week view.</p>
        <div class="rf-pris">${pri}</div>
      </section>
    </div>
    <div class="rf-cols rf-stack">
      <section class="content-card">
        <div class="card-header"><div><p class="section-kicker">KEY DATES</p><h3 class="card-title">Already on the calendar</h3></div><span class="soft-chip">${dates.length}</span></div>
        <div class="rf-dates">${dates.slice(0, maxDates).map(ev => `<div class="rf-date"><b>${e(shortDate(ev.occurrenceDate))}</b><span>${ev.time ? `${e(ctx.formatEventTime(ev.time))} · ` : ""}${e(ev.title)}</span></div>`).join("") || `<p class="day-empty">Nothing scheduled yet.</p>`}${dates.length > maxDates ? `<p class="day-empty">+ ${dates.length - maxDates} more on your Calendar</p>` : ""}</div>
        <div class="settings-row" style="margin-top:10px"><label class="form-label">Other dates to remember</label>${field(`${key}|datesNote`, rec.datesNote, "Birthdays, launches, deadlines…", 2)}</div>
      </section>
      <section class="content-card">
        <div class="card-header"><div><p class="section-kicker">AREA PLANS</p><h3 class="card-title">One small plan for each area</h3></div></div>
        <div class="rf-areas">${AREAS.map(([k, l]) => `<div class="settings-row"><label class="form-label">${e(l)}</label>${field(`${key}|areas.${k}`, rec.areas[k], "", 2)}</div>`).join("")}</div>
      </section>
    </div>
    ${checklist}
    <section class="reset-card" style="margin-top:18px">
      <div class="reset-head"><div><p class="section-kicker">GUIDED PLANNING</p><h3 class="card-title">Think it through before it starts</h3></div></div>
      ${promptBlock(kind, kind === "m" ? "mPlan" : "qPlan", key, rec, "plan")}
    </section>`;
}

function reflectTab(kind, period, key, rec) {
  const st = S();
  let legacy = "";
  if (kind === "m") {
    const [y, m] = period.split("-");
    const old = Number(y) === ctx.planYear() ? st.reflections?.monthly?.[m] : null;
    if (old && LEGACY_MONTHLY.some(([k]) => (old[k] || "").trim())) {
      legacy = `<section class="content-card" style="margin-top:18px"><div class="card-header"><div><p class="section-kicker">EARLIER ANSWERS</p><h3 class="card-title">From your first monthly reset</h3></div></div>
        <div class="reset-grid">${LEGACY_MONTHLY.filter(([k]) => (old[k] || "").trim()).map(([k, l]) => `<div class="reset-field"><label>${e(l)}</label><textarea data-reflection="monthly" data-month="${e(m)}" data-field="${k}">${e(old[k])}</textarea></div>`).join("")}</div></section>`;
    }
  } else {
    const q = period.split("-")[1];
    const old = st.reflections?.quarterly?.[q];
    if (old && ((old.win || "").trim() || (old.next || "").trim())) {
      legacy = `<section class="content-card" style="margin-top:18px"><div class="card-header"><div><p class="section-kicker">EARLIER ANSWERS</p><h3 class="card-title">From your first quarterly reset</h3></div></div>
        <div class="reset-grid">${[["win", "Biggest win"], ["next", "Next-quarter adjustment"]].filter(([k]) => (old[k] || "").trim()).map(([k, l]) => `<div class="reset-field"><label>${e(l)}</label><textarea data-reflection="quarterly" data-quarter="${q}" data-field="${k}">${e(old[k])}</textarea></div>`).join("")}</div></section>`;
    }
  }
  const label = kind === "m" ? period.split("-").reverse().join(" ") : `${period.split("-")[1]} ${period.split("-")[0]}`;
  return `${ctx.wheelSection(period, label)}
    <section class="reset-card" style="margin-top:18px">
      <div class="reset-head"><div><p class="section-kicker">GUIDED REFLECTION</p><h3 class="card-title">Look back with kindness</h3></div><span class="soft-chip">A reset, not a report card</span></div>
      ${promptBlock(kind, kind === "m" ? "mReflect" : "qReflect", key, rec, "reflect")}
    </section>
    ${legacy}`;
}

export function renderReflectPage(kind, embedded = false) {
  const isM = kind === "m";
  let period;
  if (isM) { if (!monthSel) monthSel = defaultMonth(); period = monthSel; }
  else {
    if (!quarterSel) { const today = keyOf(new Date()); const y = ctx.planYear(); quarterSel = `${y}-${QS.find(q => today <= quarterRange(`${y}-${q}`)[1]) || "Q1"}`; if (today < `${y}-01-01`) quarterSel = `${y}-Q1`; }
    period = quarterSel;
  }
  const key = `${kind}:${period}`;
  const rec = record(key);
  const range = isM ? monthRange(period) : quarterRange(period);
  if (!tabSel[key]) tabSel[key] = defaultTab(range);
  const tab = tabSel[key];
  const label = isM ? period.split("-").reverse().join(" ") : `${period.split("-")[1]} ${period.split("-")[0]}`;
  const options = isM
    ? monthPeriods().map(p => `<option value="${e(p)}" ${p === period ? "selected" : ""}>${e(p.split("-").reverse().join(" "))}</option>`).join("")
    : QS.map(q => `${ctx.planYear()}-${q}`).map(p => `<option value="${e(p)}" ${p === period ? "selected" : ""}>${e(p.split("-")[1])} ${e(p.split("-")[0])}</option>`).join("");
  const sub = isM ? "Plan before the month begins, then look back with guided prompts. Come back every month, even after a messy one." : "Plan the season before it starts, then zoom out without judgment and keep the useful lessons.";
  const tabs = `<div class="calendar-view-toggle rf-tabs" role="tablist">${[["plan", "Plan"], ["reflect", "Reflect"]].map(([k, l]) => `<button class="calendar-view-button ${tab === k ? "active" : ""}" data-rf-tab="${k}" data-key="${e(key)}" type="button" role="tab" aria-selected="${tab === k}">${l}</button>`).join("")}</div>`;
  const wrap = embedded ? "div" : "section";
  return `
    <${wrap} class="${embedded ? "vision-sub" : "page"}">
      ${ctx.pageIntro(isM ? "PLAN IT, THEN LIVE IT" : "ZOOM OUT, THEN ZOOM IN", isM ? "Monthly reflection ☾" : "Quarterly reflection ✺", sub, `<div class="inline-actions"><select class="select-control" data-rf-period="${kind}" aria-label="Choose ${isM ? "month" : "quarter"}">${options}</select><button class="btn btn-secondary" data-action="print-page" type="button">🖨 Print</button></div>`)}
      <div class="rf-bar"><div><p class="section-kicker">${e(label.toUpperCase())}</p><h3 class="card-title">${tab === "plan" ? `Plan ${e(label)}` : `Reflect on ${e(label)}`}</h3></div>${tabs}</div>
      ${tab === "plan" ? planTab(kind, period, key, rec, range) : reflectTab(kind, period, key, rec)}
    </${wrap}>`;
}

// ---------- events ----------
function setPath(path, value) {
  const [key, sub] = path.split("|");
  const rec = record(key);
  const parts = sub.split(".");
  let obj = rec;
  for (let i = 0; i < parts.length - 1; i++) { const p = /^\d+$/.test(parts[i]) ? Number(parts[i]) : parts[i]; if (obj[p] == null) obj[p] = {}; obj = obj[p]; }
  obj[parts[parts.length - 1]] = value;
}
function onInput(event) {
  const t = event.target;
  if (!t.dataset || !t.dataset.rf) return;
  setPath(t.dataset.rf, t.value);
  ctx.quietSave();
}
function onChange(event) {
  const t = event.target;
  if (t.dataset?.rfPeriod) {
    if (t.dataset.rfPeriod === "m") monthSel = t.value; else quarterSel = t.value;
    ctx.render(); return;
  }
  if (t.dataset?.rfGoal) {
    const [key, i] = t.dataset.rfGoal.split("|");
    const rec = record(key);
    rec.pri[Number(i)].goal = t.value;
    if (t.value && !rec.pri[Number(i)].t) rec.pri[Number(i)].t = (S().goals.find(g => g.id === t.value) || {}).title || "";
    const [kind, period] = [key.slice(0, 1), key.slice(2)];
    const n = t.value ? linkGoal(kind, period, t.value) : 0;
    ctx.saveData(n ? `${n} action step${n === 1 ? "" : "s"} tagged to ${kind === "m" ? period.split("-").reverse().join(" ") : period.split("-")[1]}` : "Saved");
    ctx.render();
  }
}
function onClick(event) {
  const tabBtn = event.target.closest("[data-rf-tab]");
  if (tabBtn) { tabSel[tabBtn.dataset.key] = tabBtn.dataset.rfTab; ctx.render(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
  const pr = event.target.closest("[data-rf-prompts]");
  if (pr) {
    const set = pr.dataset.rfPrompts;
    const list = prompts(set);
    ctx.openModal({
      title: "Edit prompts", kicker: { mPlan: "MONTHLY PLAN", mReflect: "MONTHLY REFLECTION", qPlan: "QUARTERLY PLAN", qReflect: "QUARTERLY REFLECTION" }[set],
      submitLabel: "Save prompts",
      fields: [
        { name: "list", label: "One prompt per line. Your answers stay with each line.", type: "textarea", value: list.map(p => p.t).join("\n"), full: true },
        { type: "note", label: "Tip: to go back to the original prompts, clear the box and save." }
      ],
      onSubmit: values => {
        const lines = String(values.list || "").split("\n").map(s => s.trim()).filter(Boolean);
        const st = S();
        if (!lines.length) st.promptSets[set] = DEFAULT_PROMPTS[set].map((t, i) => ({ id: `${set}-${i}`, t }));
        else st.promptSets[set] = lines.map((t, i) => ({ id: list[i]?.id || `${set}-${Date.now().toString(36)}-${i}`, t }));
        ctx.saveData("Prompts saved"); ctx.closeModal(); ctx.render();
      }
    });
  }
}

// ---------- print ----------
export function reflectPrintParts(kind) {
  const isM = kind === "m";
  const period = isM ? (monthSel || defaultMonth()) : quarterSel;
  const key = `${kind}:${period}`;
  return { period, key, label: isM ? period.split("-").reverse().join(" ") : `${period.split("-")[1]} ${period.split("-")[0]}`, tab: tabSel[key] || "plan" };
}

export function reflectPrintHtml(kind, blank, part) {
  const isM = kind === "m";
  const { period, key, label } = reflectPrintParts(kind);
  const rec = record(key);
  const range = isM ? monthRange(period) : quarterRange(period);
  const ans = (v, lines = 3) => blank || !String(v || "").trim() ? `<div class="pr-lines" style="--n:${lines}"></div>` : `<p class="pr-answer">${e(v).replace(/\n/g, "<br />")}</p>`;
  const out = [];
  if (part !== "reflect") {
    const dates = keyDates(range).slice(0, isM ? 18 : 16);
    out.push(`<section class="pr-section">
      <h1 class="pr-title">${isM ? "Monthly plan" : "Quarterly plan"} · ${e(label)}</h1>
      <div class="pr-grid2">
        <div><h3>My word</h3>${ans(rec.word, 1)}<h3>How I want it to feel</h3>${ans(rec.feel, 2)}</div>
        <div><h3>Top 3 priorities</h3>${rec.pri.map((p, i) => `<div class="pr-pri"><b>${i + 1}</b>${blank || !p.t ? `<div class="pr-lines" style="--n:1"></div>` : `<span>${e(p.t)}${p.goal && (S().goals.find(g => g.id === p.goal) || {}).title !== p.t ? ` <small>· ${e((S().goals.find(g => g.id === p.goal) || {}).title || "")}</small>` : ""}</span>`}</div>`).join("")}</div>
      </div>
      <h3>Key dates</h3>
      ${blank ? `<div class="pr-lines" style="--n:5"></div>` : `<div class="pr-dates">${dates.map(ev => `<div><b>${e(shortDate(ev.occurrenceDate))}</b> ${ev.time ? e(ctx.formatEventTime(ev.time)) + " · " : ""}${e(ev.title)}</div>`).join("") || "<div>Nothing scheduled.</div>"}</div>${rec.datesNote ? `<p class="pr-answer">${e(rec.datesNote)}</p>` : ""}`}
      <h3>Area plans</h3>
      <div class="pr-grid2">${AREAS.map(([k, l]) => `<div><h4>${e(l)}</h4>${ans(rec.areas[k], 2)}</div>`).join("")}</div>
      <h2 class="pr-sub">Guided planning</h2>
      ${prompts(isM ? "mPlan" : "qPlan").map((p, i) => `<div class="pr-prompt"><h4>${i + 1}. ${e(p.t)}</h4>${ans(rec.plan[p.id], 3)}</div>`).join("")}
    </section>`);
  }
  if (part !== "plan") {
    const w = S().wheel?.[period]?.scores || {};
    out.push(`<section class="pr-section ${part === "both" ? "pr-break" : ""}">
      <h1 class="pr-title">${isM ? "Monthly reflection" : "Quarterly reflection"} · ${e(label)}</h1>
      <div class="pr-wheel">${ctx.wheelSvgFor(blank ? {} : w)}</div>
      ${blank ? `<div class="pr-wheel-blank">${["Health", "Career", "Money", "Relationships", "Family", "Fun", "Growth", "Environment"].map(a => `<span>${a}: ____ /10</span>`).join("")}</div>` : ""}
      ${prompts(isM ? "mReflect" : "qReflect").map((p, i) => `<div class="pr-prompt"><h4>${i + 1}. ${e(p.t)}</h4>${ans(rec.reflect[p.id], 3)}</div>`).join("")}
    </section>`);
  }
  return out.join("");
}

export function stepMonthKey(dateKey) {
  const [y, m] = dateKey.split("-").map(Number);
  return `${y}-${MONTH_NAMES[m - 1]}`;
}
