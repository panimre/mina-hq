// Fitness + Nutrition weekly planners. Stored in their own docs ("fitness", "nutrition")
// so everyday saves of the main HQ data stay small.
import { loadDoc, saveDoc, isNewer } from "./db.js";

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));
const pad = n => String(n).padStart(2, "0");
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
const shift = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return keyOf(d); };
const monday = k => shift(k, -((parse(k).getDay() + 6) % 7));
const dayName = k => parse(k).toLocaleDateString("en-US", { weekday: "short" });
const uid = p => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const WORKOUT_TYPES = ["Strength", "Cardio", "HIIT", "Walk", "Yoga / Pilates", "Stretch / Mobility", "Class", "Sport", "Rest day", "Other"];
const SLOTS = [["b", "Breakfast"], ["l", "Lunch"], ["d", "Dinner"], ["s", "Snacks"]];
const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const BUILTIN_EXERCISES = ["Back squat", "Front squat", "Goblet squat", "Romanian deadlift", "Deadlift", "Hip thrust", "Glute bridge", "Lunge", "Split squat", "Step-up", "Leg press", "Leg curl", "Leg extension", "Calf raise", "Bench press", "Incline dumbbell press", "Push-up", "Overhead press", "Dumbbell shoulder press", "Lateral raise", "Pull-up", "Lat pulldown", "Seated cable row", "Dumbbell row", "Bicep curl", "Tricep pushdown", "Overhead triceps extension", "Plank", "Dead bug", "Side plank", "Crunch", "Russian twist", "Hanging leg raise", "Burpee", "Jump rope", "Mountain climber", "Kettlebell swing", "Farmer's carry", "Rowing machine", "Treadmill run", "Stationary bike", "Elliptical", "Outdoor walk", "Yoga flow", "Hip flexor stretch", "Hamstring stretch"];
let tplPicked = [];

let ctx = { render: () => {}, openModal: () => {}, closeModal: () => {}, showToast: () => {}, onChange: () => {}, burstAt: () => {} };
let fitness = { goal: { workouts: 4, minutes: 150 }, days: {}, templates: [], repeats: [], myExercises: [] };
let nutrition = { days: {}, saved: [], grocery: {}, pantry: [] };
let pantryFilter = "all";
const PANTRY_CATS = ["Produce", "Dairy & eggs", "Meat & seafood", "Bread & grains", "Pantry staples", "Spices & sauces", "Frozen", "Snacks", "Drinks", "Household", "Other"];
const PSTAT = [["in", "In"], ["low", "Low"], ["out", "Out"]];
let loaded = false;
let week = "";
const timers = {};
const inFlight = { fitness: 0, nutrition: 0 };
const remoteAt = { fitness: "", nutrition: "" };

function blankDay() { return { type: "", time: "", mins: "", notes: "", done: false, exercises: [] }; }

function applyDoc(which, doc) {
  const d = doc?.data || null;
  if (which === "fitness" && d) fitness = { goal: { workouts: 4, minutes: 150, ...(d.goal || {}) }, days: d.days || {}, templates: d.templates || [], repeats: d.repeats || [], myExercises: d.myExercises || [] };
  if (which === "nutrition" && d) nutrition = { days: d.days || {}, saved: d.saved || [], grocery: d.grocery || {}, pantry: Array.isArray(d.pantry) ? d.pantry : [] };
  remoteAt[which] = doc?.updated_at || remoteAt[which];
}

export async function loadHealth() {
  try {
    const [fd, nd] = await Promise.all([loadDoc("fitness"), loadDoc("nutrition")]);
    applyDoc("fitness", fd);
    applyDoc("nutrition", nd);
  } catch (err) { console.warn("Health data not loaded", err); }
  loaded = true;
}
export function healthLoaded() { return loaded; }

// Pull fitness/nutrition changes made on another device. Skips a doc that has
// unsaved edits here, so an old copy never overwrites newer work. Returns true if anything changed.
export async function refreshHealth() {
  if (!loaded) return false;
  let changed = false;
  for (const which of ["fitness", "nutrition"]) {
    if (timers[which] || inFlight[which]) continue;
    try {
      const doc = await loadDoc(which);
      if (doc?.data && isNewer(doc.updated_at, remoteAt[which])) {
        applyDoc(which, doc);
        changed = true;
      }
    } catch (err) { /* keep the copy on this device */ }
  }
  return changed;
}

function persist(which) {
  clearTimeout(timers[which]);
  timers[which] = setTimeout(async () => {
    timers[which] = null;
    inFlight[which]++;
    try {
      remoteAt[which] = await saveDoc(which, which === "fitness" ? fitness : nutrition);
    } catch (err) {
      ctx.showToast("Couldn't save. Check your connection.");
    } finally { inFlight[which]--; }
  }, 600);
  ctx.onChange();
}

// ---------- Public data for Today / Week / snapshot / print ----------
const tplById = id => (fitness.templates || []).find(t => t.id === id);
function templateToDay(t) {
  return { type: t.type || "", title: t.name, time: "", mins: t.mins || "", notes: t.notes || "", done: false, exercises: (t.exercises || []).map(x => ({ ...x })) };
}
// A saved workout that repeats on this date's weekday (Mon = 0 … Sun = 6).
function repeatTemplateFor(key) {
  const wd = (parse(key).getDay() + 6) % 7;
  const rep = (fitness.repeats || []).find(r => (r.days || []).includes(wd) && tplById(r.templateId));
  return rep ? tplById(rep.templateId) : null;
}
// The workout for a date: a saved day, or a repeat that fills it in (unless the day was cleared).
export function workoutOn(key) {
  const d = fitness.days[key];
  if (d?.skip) return null;
  if (d && (d.type || d.notes || (d.exercises || []).length)) return d;
  const t = repeatTemplateFor(key);
  return t ? { ...templateToDay(t), virtual: true } : null;
}
export function mealsOn(key) {
  const d = nutrition.days[key];
  return d && (d.b || d.l || d.d || d.s) ? d : null;
}
export function workoutLabel(d) {
  if (!d) return "";
  return `${d.title || d.type || "Workout"}${d.mins ? ` · ${d.mins} min` : ""}`;
}
export function toggleWorkoutDone(key) {
  if (!fitness.days[key] || fitness.days[key].skip) {
    const v = workoutOn(key); if (!v) return false;
    const { virtual, ...saved } = v; fitness.days[key] = saved;
  }
  const d = fitness.days[key];
  d.done = !d.done; persist("fitness"); return d.done;
}
export function healthWeekData(start) {
  const days = Array.from({ length: 7 }, (_, i) => shift(start, i));
  return {
    days,
    workouts: days.map(k => ({ key: k, w: workoutOn(k) })),
    meals: days.map(k => ({ key: k, m: mealsOn(k) })),
    grocery: nutrition.grocery[start] || [],
    goal: fitness.goal
  };
}
export function healthWeekStart() { if (!week) week = monday(keyOf(new Date())); return week; }

function weekHeader(kind) {
  const start = healthWeekStart();
  const end = shift(start, 6);
  const a = parse(start), b = parse(end);
  const label = `${a.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${b.toLocaleDateString("en-US", { month: a.getMonth() === b.getMonth() ? undefined : "short", day: "numeric" })}`;
  const isThis = start === monday(keyOf(new Date()));
  return `<div class="hp-week-head">
    <button class="calendar-nav-button" data-h="week" data-n="-7" type="button" aria-label="Previous week">‹</button>
    <div><p class="section-kicker">${isThis ? "THIS WEEK" : "WEEK OF"}</p><h3 class="card-title">${esc(label)}</h3></div>
    <button class="calendar-nav-button" data-h="week" data-n="7" type="button" aria-label="Next week">›</button>
    ${isThis ? "" : `<button class="btn btn-soft btn-small" data-h="this-week" type="button">This week</button>`}
    ${kind === "fitness" ? `<button class="btn btn-soft btn-small" data-h="copy-week" data-kind="fitness" type="button" title="Copy last week's plan into this week">↪ Copy last week</button>` : `<button class="btn btn-soft btn-small" data-h="copy-week" data-kind="nutrition" type="button" title="Copy last week's meals into this week">↪ Copy last week</button>`}
  </div>`;
}

// ---------- Fitness ----------
function dayList(days) { return [...(days || [])].sort((x, y) => x - y).map(i => WEEKDAY_SHORT[i]).join(", "); }

function libraryHtml() {
  const tpls = fitness.templates || [];
  const chips = tpls.map(t => `<button class="hp-chip" data-h="tpl-edit" data-id="${esc(t.id)}" type="button">${esc(t.name)}${t.mins ? ` <small>${esc(t.mins)} min</small>` : ""}</button>`).join("");
  const reps = (fitness.repeats || []).filter(r => tplById(r.templateId)).map(r => `<div class="hp-rep"><span><b>${esc(tplById(r.templateId).name)}</b> · repeats ${esc(dayList(r.days))}</span><button class="hm-link" data-h="rep-edit" data-id="${esc(r.id)}" type="button">Edit</button></div>`).join("");
  return `<div class="hp-library">
    <div class="hp-lib-head"><p class="section-kicker">MY WORKOUTS</p>
      <div class="inline-actions"><button class="btn btn-soft btn-small" data-h="rep-add" type="button">↻ Repeat weekly</button><button class="btn btn-primary btn-small" data-h="tpl-new" type="button">＋ New workout</button></div></div>
    <div class="hp-chips">${chips || `<p class="hm-hint">Save a workout once, then drop it onto any day or repeat it every week.</p>`}</div>
    ${reps ? `<div class="hp-reps">${reps}</div>` : ""}
  </div>`;
}

export function renderFitness() {
  const start = healthWeekStart();
  const today = keyOf(new Date());
  const days = Array.from({ length: 7 }, (_, i) => shift(start, i));
  let doneCount = 0, mins = 0, planned = 0;
  const cols = days.map(k => {
    const d = workoutOn(k);
    const has = Boolean(d);
    if (has && d.type !== "Rest day") planned++;
    if (has && d.done && d.type !== "Rest day") { doneCount++; mins += Number(d.mins) || 0; }
    const ex = has ? (d.exercises || []).map(x => `<li>${esc(x.name)}${x.sets || x.reps ? ` <small>${esc(x.sets || "")}${x.sets && x.reps ? "×" : ""}${esc(x.reps || "")}${x.weight ? ` @ ${esc(x.weight)}` : ""}</small>` : ""}</li>`).join("") : "";
    return `<div class="hp-day ${k === today ? "is-today" : ""} ${has && d.done ? "is-done" : ""}">
      <div class="hp-day-head"><span>${esc(dayName(k))}</span><strong>${parse(k).getDate()}</strong>
        ${has && d.type !== "Rest day" ? `<button class="milestone-check sm ${d.done ? "checked" : ""}" data-h="fit-done" data-day="${k}" type="button" aria-label="Mark workout done">${d.done ? "✓" : ""}</button>` : ""}</div>
      ${has ? `<button class="hp-plan" data-h="fit-edit" data-day="${k}" type="button">
          <b>${esc(d.title || d.type || "Workout")}</b>
          <small>${[d.time ? fmtTime(d.time) : "", d.mins ? `${esc(d.mins)} min` : "", d.virtual ? "↻ repeats" : ""].filter(Boolean).join(" · ")}</small>
          ${ex ? `<ul class="hp-ex">${ex}</ul>` : ""}
          ${d.notes ? `<em>${esc(d.notes)}</em>` : ""}
        </button>` : `<button class="hp-empty" data-h="fit-edit" data-day="${k}" type="button">＋ Plan</button>`}
    </div>`;
  }).join("");
  const g = fitness.goal;
  const pctW = g.workouts ? Math.min(100, Math.round(doneCount / g.workouts * 100)) : 0;
  const pctM = g.minutes ? Math.min(100, Math.round(mins / g.minutes * 100)) : 0;
  return `<section class="content-card hp-card" style="margin-top:18px">
    <div class="card-header"><div><p class="section-kicker">WORKOUT PLANNER</p><h3 class="card-title">Plan your training week</h3></div><button class="btn btn-soft btn-small" data-h="fit-goal" type="button">Weekly goal</button></div>
    ${libraryHtml()}
    ${weekHeader("fitness")}
    <div class="hp-grid">${cols}</div>
    <div class="hp-totals">
      <div><span>Workouts done</span><strong>${doneCount} / ${g.workouts || "–"}</strong><div class="progress-track"><div class="progress-fill" style="width:${pctW}%"></div></div><small>${planned} planned</small></div>
      <div><span>Minutes</span><strong>${mins} / ${g.minutes || "–"}</strong><div class="progress-track"><div class="progress-fill" style="width:${pctM}%"></div></div><small>counts finished workouts</small></div>
    </div>
  </section>`;
}

function fmtTime(t) {
  const [h, m] = String(t).split(":").map(Number);
  if (Number.isNaN(h)) return t;
  return `${((h + 11) % 12) + 1}:${pad(m || 0)} ${h < 12 ? "AM" : "PM"}`;
}

function exerciseText(list) {
  return (list || []).map(x => [x.name, [x.sets, x.reps].filter(Boolean).join("x"), x.weight].filter(Boolean).join(" | ")).join("\n");
}
function parseExercises(text) {
  return String(text || "").split("\n").map(l => l.trim()).filter(Boolean).map(line => {
    const parts = line.split("|").map(s => s.trim());
    const sr = (parts[1] || "").match(/^(\d+)\s*[x×]\s*(\d+\S*)$/i);
    return { name: parts[0], sets: sr ? sr[1] : (parts[1] || ""), reps: sr ? sr[2] : "", weight: parts[2] || "" };
  });
}

function fitnessModal(k) {
  const saved = workoutOn(k);
  const d = saved || blankDay();
  const tpls = fitness.templates || [];
  ctx.openModal({
    title: `${parse(k).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })} workout`,
    kicker: "FITNESS",
    submitLabel: "Save workout",
    fields: [
      { name: "template", label: "Start from a saved workout", type: "select", options: ["", ...tpls.map(t => t.name)], value: "", required: false },
      { name: "type", label: "Workout type", type: "select", options: ["", ...WORKOUT_TYPES], value: d.type || "", required: false },
      { name: "time", label: "Time (optional)", type: "time", value: d.time || "", required: false },
      { name: "mins", label: "Minutes", type: "number", min: 0, max: 600, value: d.mins || "", required: false },
      { name: "exercises", label: "Exercises: one per line, as name | sets x reps | weight (e.g. Squats | 3x10 | 95 lb)", type: "textarea", value: exerciseText(d.exercises), full: true, required: false },
      { name: "notes", label: "Notes (optional)", type: "textarea", value: d.notes || "", full: true, required: false }
    ],
    onSubmit: values => {
      const { virtual, done, ...base } = d;
      let rec = { ...base, type: values.type, time: values.time, mins: values.mins, notes: (values.notes || "").trim(), exercises: parseExercises(values.exercises), done: Boolean(done) };
      const chosen = tpls.find(t => t.name === values.template);
      if (chosen) rec = { ...rec, ...templateToDay(chosen), done: Boolean(done) };
      if (!rec.type && !rec.notes && !rec.exercises.length) {
        if (repeatTemplateFor(k)) fitness.days[k] = { skip: true }; else delete fitness.days[k];
      } else fitness.days[k] = rec;
      persist("fitness"); ctx.closeModal(); ctx.render();
    }
  });
  if (fitness.days[k] || repeatTemplateFor(k)) addDelete(() => {
    if (repeatTemplateFor(k)) fitness.days[k] = { skip: true }; else delete fitness.days[k];
    persist("fitness"); ctx.closeModal(); ctx.render();
  }, "Clear this day");
}

function builderHtml() {
  const mine = (fitness.myExercises || []).filter(n => !BUILTIN_EXERCISES.includes(n));
  const opts = (mine.length ? `<optgroup label="My exercises">${mine.map(n => `<option>${esc(n)}</option>`).join("")}</optgroup>` : "")
    + `<optgroup label="Library">${BUILTIN_EXERCISES.map(n => `<option>${esc(n)}</option>`).join("")}</optgroup>`;
  const rows = tplPicked.map((x, i) => `<div class="tpl-row">
      <strong>${esc(x.name)}</strong>
      <input class="text-control" placeholder="Sets" value="${esc(x.sets || "")}" data-tpl-i="${i}" data-tpl-f="sets" aria-label="Sets for ${esc(x.name)}" />
      <input class="text-control" placeholder="Reps" value="${esc(x.reps || "")}" data-tpl-i="${i}" data-tpl-f="reps" aria-label="Reps for ${esc(x.name)}" />
      <input class="text-control" placeholder="Weight" value="${esc(x.weight || "")}" data-tpl-i="${i}" data-tpl-f="weight" aria-label="Weight for ${esc(x.name)}" />
      <button class="icon-text-button" data-h="tpl-ex-del" data-i="${i}" type="button" aria-label="Remove ${esc(x.name)}">✕</button>
    </div>`).join("");
  return `<div class="form-group full tpl-builder" id="tpl-builder">
    <span class="form-label">Exercises</span>
    <div class="tpl-add">
      <select class="select-control" id="tpl-pick"><option value="">Choose an exercise…</option>${opts}</select>
      <input class="text-control" id="tpl-custom" placeholder="Or type a new one" autocomplete="off" />
      <button class="btn btn-soft btn-small" data-h="tpl-ex-add" type="button">Add</button>
    </div>
    <div class="tpl-list">${rows || `<p class="hm-hint">No exercises yet. Pick or type one above.</p>`}</div>
  </div>`;
}
function drawBuilder() { const box = document.getElementById("tpl-builder"); if (box) box.outerHTML = builderHtml(); }

function templateModal(t = null) {
  tplPicked = (t?.exercises || []).map(x => ({ ...x }));
  ctx.openModal({
    title: t ? "Edit workout" : "New workout", kicker: "FITNESS", submitLabel: t ? "Save" : "Save workout",
    fields: [
      { name: "name", label: "Workout name", value: t?.name || "", placeholder: "e.g. Leg day", full: true },
      { name: "type", label: "Type", type: "select", options: ["", ...WORKOUT_TYPES], value: t?.type || "", required: false },
      { name: "mins", label: "Minutes", type: "number", min: 0, max: 600, value: t?.mins || "", required: false },
      { name: "notes", label: "Notes (optional)", type: "textarea", value: t?.notes || "", full: true, required: false }
    ],
    onSubmit: values => {
      const name = String(values.name || "").trim();
      if (!name) { ctx.showToast("Name the workout first."); return; }
      const rec = { name, type: values.type, mins: values.mins, notes: String(values.notes || "").trim(), exercises: tplPicked.filter(x => x.name) };
      if (t) Object.assign(t, rec); else fitness.templates.push({ id: uid("tpl"), ...rec });
      persist("fitness"); ctx.closeModal(); ctx.render();
    }
  });
  const form = document.querySelector("#modal-form");
  const wrap = document.createElement("div");
  wrap.innerHTML = builderHtml();
  const actions = form?.querySelector(".form-actions");
  if (actions) actions.before(wrap.firstElementChild); else form?.append(wrap.firstElementChild);
  if (t) addDelete(() => { fitness.templates = fitness.templates.filter(x => x !== t); fitness.repeats = fitness.repeats.filter(r => r.templateId !== t.id); persist("fitness"); ctx.closeModal(); ctx.render(); }, "Delete this workout");
}

function repeatModal(rep = null) {
  const tpls = fitness.templates || [];
  if (!tpls.length) { ctx.showToast("Save a workout first, then repeat it."); return; }
  const current = rep && tplById(rep.templateId);
  ctx.openModal({
    title: rep ? "Edit weekly repeat" : "New weekly repeat", kicker: "FITNESS", submitLabel: "Save repeat",
    fields: [
      { name: "template", label: "Saved workout", type: "select", options: tpls.map(t => t.name), value: current?.name || tpls[0].name },
      { name: "days", label: "Which days", type: "weekdays", value: rep?.days || [] }
    ],
    onSubmit: values => {
      const t = tpls.find(x => x.name === values.template);
      const days = [0, 1, 2, 3, 4, 5, 6].filter(i => values[`days_${i}`]);
      if (!t) return;
      if (!days.length) { ctx.showToast("Pick at least one day."); return; }
      if (rep) { rep.templateId = t.id; rep.days = days; }
      else fitness.repeats.push({ id: uid("rep"), templateId: t.id, days });
      persist("fitness"); ctx.closeModal(); ctx.render();
    }
  });
  if (rep) addDelete(() => { fitness.repeats = fitness.repeats.filter(r => r !== rep); persist("fitness"); ctx.closeModal(); ctx.render(); }, "Remove this repeat");
}

function addDelete(fn, label) {
  const actions = document.querySelector("#modal-form .form-actions");
  if (!actions) return;
  const del = document.createElement("button");
  del.type = "button"; del.className = "btn btn-soft"; del.textContent = label;
  del.addEventListener("click", fn);
  actions.prepend(del);
}

// ---------- Nutrition ----------
export function renderNutrition() {
  const start = healthWeekStart();
  const today = keyOf(new Date());
  const days = Array.from({ length: 7 }, (_, i) => shift(start, i));
  const rows = days.map(k => {
    const d = nutrition.days[k] || {};
    return `<div class="np-day ${k === today ? "is-today" : ""}">
      <div class="np-day-head"><span>${esc(dayName(k))}</span><strong>${parse(k).getDate()}</strong>
        <button class="np-prep ${d.prep ? "on" : ""}" data-h="prep" data-day="${k}" type="button" aria-pressed="${Boolean(d.prep)}" title="Meal prep day">🍱 ${d.prep ? "Prep day" : "Prep?"}</button></div>
      ${SLOTS.map(([s, label]) => `<div class="np-slot"><label for="np-${k}-${s}">${label}</label><div class="np-input"><input id="np-${k}-${s}" class="text-control" data-meal="${k}" data-slot="${s}" value="${esc(d[s] || "")}" placeholder="—" list="np-saved" autocomplete="off" /></div></div>`).join("")}
    </div>`;
  }).join("");
  const saved = nutrition.saved.map(m => `<div class="np-saved-item"><button class="np-chip" data-h="saved-use" data-id="${esc(m.id)}" type="button" title="Add to a day">＋ ${esc(m.name)}</button><button class="li-btn" data-h="saved-edit" data-id="${esc(m.id)}" type="button" aria-label="Edit ${esc(m.name)}">✎</button></div>`).join("");
  const list = nutrition.grocery[start] || [];
  const groc = list.map(item => `<label class="np-groc ${item.done ? "done" : ""}"><input type="checkbox" data-h="groc-toggle" data-id="${esc(item.id)}" ${item.done ? "checked" : ""} /> <span>${esc(item.t)}</span><button class="li-btn" data-h="groc-del" data-id="${esc(item.id)}" type="button" aria-label="Remove ${esc(item.t)}">✕</button></label>`).join("");
  return `<section class="content-card hp-card" style="margin-top:18px">
    <div class="card-header"><div><p class="section-kicker">MEAL PLANNER</p><h3 class="card-title">Plan this week's meals</h3></div></div>
    ${weekHeader("nutrition")}
    <datalist id="np-saved">${nutrition.saved.map(m => `<option value="${esc(m.name)}"></option>`).join("")}</datalist>
    <div class="np-grid">${rows}</div>
  </section>
  <div class="two-col" style="margin-top:18px;align-items:start">
    <section class="content-card">
      <div class="card-header"><div><p class="section-kicker">SAVED MEALS</p><h3 class="card-title">Your go-to meals</h3></div><button class="btn btn-soft btn-small" data-h="saved-add" type="button">＋ Save a meal</button></div>
      <div class="np-saved">${saved || `<p class="day-empty">Save meals you make often, with their ingredients. Tap one to add it to any day, and its ingredients can go straight to your grocery list.</p>`}</div>
    </section>
    <section class="content-card">
      <div class="card-header"><div><p class="section-kicker">GROCERY LIST</p><h3 class="card-title">For this week</h3></div><span class="soft-chip">${list.filter(i => !i.done).length} to get</span></div>
      <div class="button-row" style="margin:0 0 10px"><button class="btn btn-soft btn-small" data-h="groc-fill" type="button">＋ From this week's meals</button>${list.some(i => i.done) ? `<button class="btn btn-soft btn-small" data-h="groc-clear" type="button">Clear checked</button>` : ""}</div>
      <div class="np-groc-list">${groc || `<p class="day-empty">Nothing yet. Fill it from your planned meals or add items below.</p>`}</div>
      <form class="day-add" data-h-form="groc"><input class="text-control" name="item" placeholder="Add an item and press Enter" autocomplete="off" /><button class="btn btn-primary btn-small" type="submit">Add</button></form>
      <p class="form-hint" style="margin-top:6px">Checking off an item marks it <b>In</b> in your pantry.</p>
    </section>
  </div>
  ${renderPantry()}`;
}

function renderPantry() {
  const items = nutrition.pantry || [];
  const counts = { in: 0, low: 0, out: 0 }; items.forEach(p => { counts[p.status] = (counts[p.status] || 0) + 1; });
  const shown = items.filter(p => pantryFilter === "all" || p.status === pantryFilter);
  const groups = PANTRY_CATS.map(cat => [cat, shown.filter(p => (p.cat || "Other") === cat).sort((a, b) => a.name.localeCompare(b.name))]).filter(([, list]) => list.length);
  const need = items.filter(p => p.status !== "in").length;
  const row = p => `<div class="pt-row st-${p.status}">
      <button class="pt-name" data-h="pantry-edit" data-id="${esc(p.id)}" type="button">${esc(p.name)}</button>
      <span class="pt-seg" role="group" aria-label="${esc(p.name)} status">${PSTAT.map(([k, l]) => `<button class="pt-st ${p.status === k ? "on" : ""} pt-${k}" data-h="pantry-set" data-id="${esc(p.id)}" data-st="${k}" type="button" aria-pressed="${p.status === k}">${l}</button>`).join("")}</span>
    </div>`;
  return `<section class="content-card" style="margin-top:18px" id="pantry">
    <div class="card-header"><div><p class="section-kicker">PANTRY</p><h3 class="card-title">What's in the kitchen</h3></div>
      <div class="inline-actions"><span class="soft-chip">${counts.in} in · ${counts.low} low · ${counts.out} out</span><button class="btn btn-primary btn-small" data-h="pantry-groc" type="button" ${need ? "" : "disabled"}>＋ Add Low & Out to grocery list${need ? ` (${need})` : ""}</button></div></div>
    <p class="card-subtitle">Tap In, Low or Out as things run low. When meals add ingredients to your grocery list, anything marked <b>In</b> is skipped.</p>
    <div class="pt-tools">
      <div class="calendar-view-toggle">${[["all", "All"], ["low", "Low"], ["out", "Out"], ["in", "In"]].map(([k, l]) => `<button class="calendar-view-button ${pantryFilter === k ? "active" : ""}" data-h="pantry-filter" data-f="${k}" type="button">${l}</button>`).join("")}</div>
      <form class="day-add pt-add" data-h-form="pantry"><input class="text-control" name="item" placeholder="Add a pantry item" autocomplete="off" /><select class="select-control" name="cat" aria-label="Category">${PANTRY_CATS.map(c => `<option>${esc(c)}</option>`).join("")}</select><button class="btn btn-primary btn-small" type="submit">Add</button></form>
    </div>
    ${items.length ? "" : `<div class="button-row" style="margin-top:10px"><button class="btn btn-soft btn-small" data-h="pantry-starter" type="button">Start with common staples</button></div>`}
    <div class="pt-groups">${groups.map(([cat, list]) => `<div class="pt-group"><h4>${esc(cat)} <small>${list.length}</small></h4>${list.map(row).join("")}</div>`).join("") || (items.length ? `<p class="day-empty">Nothing marked ${esc(pantryFilter)}.</p>` : `<p class="day-empty">Your pantry is empty. Add what you keep on hand, or start with common staples.</p>`)}</div>
  </section>`;
}
const STARTER_PANTRY = [["Eggs", "Dairy & eggs"], ["Milk", "Dairy & eggs"], ["Butter", "Dairy & eggs"], ["Cheese", "Dairy & eggs"], ["Bread", "Bread & grains"], ["Rice", "Bread & grains"], ["Pasta", "Bread & grains"], ["Oats", "Bread & grains"], ["Chicken breast", "Meat & seafood"], ["Ground turkey", "Meat & seafood"], ["Onions", "Produce"], ["Garlic", "Produce"], ["Bananas", "Produce"], ["Spinach", "Produce"], ["Olive oil", "Pantry staples"], ["Flour", "Pantry staples"], ["Sugar", "Pantry staples"], ["Canned beans", "Pantry staples"], ["Salt", "Spices & sauces"], ["Black pepper", "Spices & sauces"], ["Adobo", "Spices & sauces"], ["Hot sauce", "Spices & sauces"], ["Frozen vegetables", "Frozen"], ["Coffee", "Drinks"], ["Water", "Drinks"], ["Paper towels", "Household"], ["Dish soap", "Household"], ["Trash bags", "Household"]];
function pantryModal(p) {
  ctx.openModal({
    title: "Edit pantry item", kicker: "PANTRY", submitLabel: "Save",
    fields: [
      { name: "name", label: "Item", value: p.name, full: true },
      { name: "cat", label: "Category", type: "select", options: PANTRY_CATS, value: p.cat || "Other" },
      { name: "status", label: "Status", type: "select", options: PSTAT.map(x => x[1]), value: (PSTAT.find(x => x[0] === p.status) || PSTAT[0])[1] }
    ],
    onSubmit: v => { p.name = (v.name || "").trim() || p.name; p.cat = v.cat; p.status = (PSTAT.find(x => x[1] === v.status) || PSTAT[0])[0]; persist("nutrition"); ctx.closeModal(); ctx.render(); }
  });
  addDelete(() => { nutrition.pantry = nutrition.pantry.filter(x => x.id !== p.id); persist("nutrition"); ctx.closeModal(); ctx.render(); }, "Remove from pantry");
}

function savedModal(meal = null) {
  ctx.openModal({
    title: meal ? "Edit saved meal" : "Save a meal",
    kicker: "NUTRITION",
    submitLabel: "Save",
    fields: [
      { name: "name", label: "Meal name", value: meal?.name || "", full: true, placeholder: "Chicken & veggie bowl" },
      { name: "slot", label: "Usually for", type: "select", options: ["Any", ...SLOTS.map(s => s[1])], value: meal?.slot || "Any", required: false },
      { name: "ingredients", label: "Ingredients (one per line, for the grocery list)", type: "textarea", value: (meal?.ingredients || []).join("\n"), full: true, required: false }
    ],
    onSubmit: values => {
      const name = (values.name || "").trim(); if (!name) return;
      const rec = { id: meal?.id || uid("meal"), name, slot: values.slot, ingredients: String(values.ingredients || "").split("\n").map(s => s.trim()).filter(Boolean) };
      if (meal) nutrition.saved = nutrition.saved.map(m => m.id === meal.id ? rec : m); else nutrition.saved.push(rec);
      persist("nutrition"); ctx.closeModal(); ctx.render();
    }
  });
  if (meal) addDelete(() => { nutrition.saved = nutrition.saved.filter(m => m.id !== meal.id); persist("nutrition"); ctx.closeModal(); ctx.render(); }, "Delete");
}

function useSavedModal(meal) {
  const start = healthWeekStart();
  const days = Array.from({ length: 7 }, (_, i) => shift(start, i));
  const slotLabel = meal.slot && meal.slot !== "Any" ? meal.slot : "Dinner";
  ctx.openModal({
    title: `Add “${meal.name}”`,
    kicker: "NUTRITION",
    submitLabel: "Add",
    fields: [
      { name: "day", label: "Day", type: "select", options: days.map(k => parse(k).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })), value: "" },
      { name: "slot", label: "Meal", type: "select", options: SLOTS.map(s => s[1]), value: slotLabel },
      { name: "groc", label: "Add its ingredients to the grocery list", type: "checkbox", value: meal.ingredients?.length ? true : false, required: false }
    ],
    onSubmit: values => {
      const opts = days.map(k => parse(k).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }));
      const k = days[Math.max(0, opts.indexOf(values.day))];
      const s = (SLOTS.find(x => x[1] === values.slot) || SLOTS[2])[0];
      const d = nutrition.days[k] || (nutrition.days[k] = {});
      d[s] = d[s] ? `${d[s]}, ${meal.name}` : meal.name;
      let note = "";
      if (values.groc === "on" || values.groc === "1" || values.groc === true) { const n = addGroceries(meal.ingredients || [], { skipIn: true }); note = `${n} ingredient${n === 1 ? "" : "s"} added to the grocery list${skippedNote()}`; }
      persist("nutrition"); ctx.closeModal(); ctx.render(); if (note) ctx.showToast(note);
    }
  });
}

const norm = t => String(t || "").toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9& ]+/g, " ").replace(/\s+/g, " ").trim();
const singular = w => w.length > 3 && w.endsWith("es") && !w.endsWith("ses") ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w;
const wordsOf = t => norm(t).split(" ").filter(Boolean).map(singular);
// Finds the pantry item an ingredient refers to ("2 cups brown rice" → "Brown rice", "eggs" → "Eggs")
export function pantryMatch(text) {
  const iw = wordsOf(text); if (!iw.length) return null;
  const joined = " " + iw.join(" ") + " ";
  let best = null;
  (nutrition.pantry || []).forEach(p => {
    const pw = wordsOf(p.name); if (!pw.length) return;
    if (joined.includes(" " + pw.join(" ") + " ") && (!best || pw.length > wordsOf(best.name).length)) best = p;
  });
  return best;
}
function addGroceries(items, { skipIn = false } = {}) {
  const start = healthWeekStart();
  const list = nutrition.grocery[start] || (nutrition.grocery[start] = []);
  const have = new Set(list.map(i => i.t.toLowerCase()));
  let added = 0; const skipped = [];
  items.forEach(t => {
    const v = String(t).trim(); if (!v || have.has(v.toLowerCase())) return;
    const p = pantryMatch(v);
    if (skipIn && p && p.status === "in") { if (!skipped.includes(p.name)) skipped.push(p.name); return; }
    list.push({ id: uid("g"), t: v, done: false, ...(p ? { pantryId: p.id } : {}) }); have.add(v.toLowerCase()); added++;
  });
  addGroceries.lastSkipped = skipped;
  return added;
}
const skippedNote = () => { const s = addGroceries.lastSkipped || []; return s.length ? ` · skipped ${s.length} you have: ${s.slice(0, 4).join(", ")}${s.length > 4 ? "…" : ""}` : ""; };
function pantryToGrocery() {
  const start = healthWeekStart();
  const list = nutrition.grocery[start] || (nutrition.grocery[start] = []);
  const onList = new Set(list.filter(i => !i.done).map(i => i.pantryId).filter(Boolean));
  const names = new Set(list.filter(i => !i.done).map(i => i.t.toLowerCase()));
  let n = 0;
  (nutrition.pantry || []).filter(p => p.status !== "in" && !onList.has(p.id) && !names.has(p.name.toLowerCase())).forEach(p => { list.push({ id: uid("g"), t: p.name, done: false, pantryId: p.id }); n++; });
  return n;
}

function fillFromMeals() {
  const start = healthWeekStart();
  const items = [];
  for (let i = 0; i < 7; i++) {
    const d = nutrition.days[shift(start, i)] || {};
    SLOTS.forEach(([s]) => String(d[s] || "").split(",").map(x => x.trim()).filter(Boolean).forEach(name => {
      const saved = nutrition.saved.find(m => m.name.toLowerCase() === name.toLowerCase());
      if (saved && saved.ingredients?.length) items.push(...saved.ingredients); else items.push(name);
    }));
  }
  const n = addGroceries(items, { skipIn: true });
  persist("nutrition");
  ctx.showToast((n ? `${n} item${n === 1 ? "" : "s"} added` : "Nothing new to add") + skippedNote());
}

// ---------- Events ----------
export function mountHealth(context) {
  ctx = { ...ctx, ...context };
  document.addEventListener("click", event => {
    const el = event.target.closest("[data-h]");
    if (!el || el.tagName === "INPUT") return;
    const h = el.dataset.h;
    if (h === "week") { week = shift(healthWeekStart(), Number(el.dataset.n)); ctx.render(); return; }
    if (h === "this-week") { week = monday(keyOf(new Date())); ctx.render(); return; }
    if (h === "copy-week") {
      const start = healthWeekStart(); let n = 0;
      const src = el.dataset.kind === "fitness" ? fitness.days : nutrition.days;
      for (let i = 0; i < 7; i++) {
        const from = src[shift(start, i - 7)], to = shift(start, i);
        if (from && !from.skip && !src[to]) { src[to] = JSON.parse(JSON.stringify({ ...from, done: false })); n++; }
      }
      persist(el.dataset.kind); ctx.showToast(n ? `Copied ${n} day${n === 1 ? "" : "s"} from last week` : "Nothing to copy (or those days are already planned)"); ctx.render(); return;
    }
    if (h === "fit-edit") { fitnessModal(el.dataset.day); return; }
    if (h === "tpl-new") { templateModal(); return; }
    if (h === "tpl-edit") { const t = tplById(el.dataset.id); if (t) templateModal(t); return; }
    if (h === "rep-add") { repeatModal(); return; }
    if (h === "rep-edit") { repeatModal((fitness.repeats || []).find(r => r.id === el.dataset.id)); return; }
    if (h === "tpl-ex-add") {
      const custom = (document.getElementById("tpl-custom")?.value || "").trim();
      const pick = document.getElementById("tpl-pick")?.value || "";
      const name = custom || pick;
      if (!name) return;
      if (!BUILTIN_EXERCISES.includes(name) && !(fitness.myExercises || []).includes(name)) { fitness.myExercises.push(name); persist("fitness"); }
      tplPicked.push({ name, sets: "", reps: "", weight: "" });
      drawBuilder(); return;
    }
    if (h === "tpl-ex-del") { tplPicked.splice(Number(el.dataset.i), 1); drawBuilder(); return; }
    if (h === "fit-done") { const done = toggleWorkoutDone(el.dataset.day); if (done) ctx.burstAt(el); ctx.render(); return; }
    if (h === "fit-goal") {
      ctx.openModal({ title: "Weekly fitness goal", kicker: "FITNESS", submitLabel: "Save", fields: [
        { name: "workouts", label: "Workouts per week", type: "number", min: 0, max: 21, value: fitness.goal.workouts },
        { name: "minutes", label: "Minutes per week", type: "number", min: 0, max: 3000, value: fitness.goal.minutes }
      ], onSubmit: v => { fitness.goal = { workouts: Number(v.workouts) || 0, minutes: Number(v.minutes) || 0 }; persist("fitness"); ctx.closeModal(); ctx.render(); } });
      return;
    }
    if (h === "prep") { const d = nutrition.days[el.dataset.day] || (nutrition.days[el.dataset.day] = {}); d.prep = !d.prep; persist("nutrition"); ctx.render(); return; }
    if (h === "saved-add") { savedModal(); return; }
    if (h === "saved-edit") { savedModal(nutrition.saved.find(m => m.id === el.dataset.id)); return; }
    if (h === "saved-use") { const m = nutrition.saved.find(x => x.id === el.dataset.id); if (m) useSavedModal(m); return; }
    if (h === "groc-fill") { fillFromMeals(); ctx.render(); return; }
    if (h === "pantry-set") { const p = (nutrition.pantry || []).find(x => x.id === el.dataset.id); if (p) { p.status = el.dataset.st; persist("nutrition"); ctx.render(); } return; }
    if (h === "pantry-filter") { pantryFilter = el.dataset.f; ctx.render(); return; }
    if (h === "pantry-edit") { const p = (nutrition.pantry || []).find(x => x.id === el.dataset.id); if (p) pantryModal(p); return; }
    if (h === "pantry-groc") { const n = pantryToGrocery(); persist("nutrition"); ctx.showToast(n ? `${n} item${n === 1 ? "" : "s"} added to this week's grocery list` : "Those are already on the list"); ctx.render(); return; }
    if (h === "pantry-starter") { STARTER_PANTRY.forEach(([name, cat]) => nutrition.pantry.push({ id: uid("p"), name, cat, status: "in" })); persist("nutrition"); ctx.showToast("Starter pantry added. Remove anything you don't keep."); ctx.render(); return; }
    if (h === "groc-clear") { const s = healthWeekStart(); nutrition.grocery[s] = (nutrition.grocery[s] || []).filter(i => !i.done); persist("nutrition"); ctx.render(); return; }
    if (h === "groc-del") { const s = healthWeekStart(); nutrition.grocery[s] = (nutrition.grocery[s] || []).filter(i => i.id !== el.dataset.id); persist("nutrition"); ctx.render(); return; }
  });
  document.addEventListener("input", event => {
    const t = event.target;
    if (t.dataset.tplI !== undefined && tplPicked[Number(t.dataset.tplI)]) tplPicked[Number(t.dataset.tplI)][t.dataset.tplF] = t.value;
  });
  document.addEventListener("change", event => {
    const t = event.target;
    if (t.dataset.h === "groc-toggle") {
      const item = (nutrition.grocery[healthWeekStart()] || []).find(i => i.id === t.dataset.id);
      if (item) {
        item.done = t.checked;
        const p = (item.pantryId && (nutrition.pantry || []).find(x => x.id === item.pantryId)) || pantryMatch(item.t);
        if (p && t.checked) { item.prevStatus = p.status; p.status = "in"; }
        else if (p && !t.checked && item.prevStatus) { p.status = item.prevStatus; delete item.prevStatus; }
        persist("nutrition"); t.closest(".np-groc")?.classList.toggle("done", t.checked);
        if (p) ctx.render();
      }
    }
    if (t.dataset.meal) {
      const d = nutrition.days[t.dataset.meal] || (nutrition.days[t.dataset.meal] = {});
      d[t.dataset.slot] = t.value.trim();
      persist("nutrition");
    }
  });
  document.addEventListener("submit", event => {
    const pf = event.target.closest?.("[data-h-form='pantry']");
    if (pf) {
      event.preventDefault();
      const v = (pf.item.value || "").trim(); if (!v) return;
      if ((nutrition.pantry || []).some(p => p.name.toLowerCase() === v.toLowerCase())) { ctx.showToast("That's already in your pantry"); return; }
      nutrition.pantry.push({ id: uid("p"), name: v, cat: pf.cat.value, status: "in" }); persist("nutrition"); ctx.render();
      requestAnimationFrame(() => { const i = document.querySelector("[data-h-form='pantry'] input"); if (i) { i.focus(); } const sel = document.querySelector("[data-h-form='pantry'] select"); if (sel) sel.value = pf.cat.value; });
      return;
    }
    const form = event.target.closest?.("[data-h-form='groc']");
    if (!form) return;
    event.preventDefault();
    const v = (form.item.value || "").trim(); if (!v) return;
    addGroceries([v]); persist("nutrition"); ctx.render();
    requestAnimationFrame(() => document.querySelector("[data-h-form='groc'] input")?.focus());
  });
}

export const HEALTH_SLOTS = SLOTS;
export { fmtTime as fmtWorkoutTime };
