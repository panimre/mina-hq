// Fitness + Nutrition weekly planners. Stored in their own docs ("fitness", "nutrition")
// so everyday saves of the main HQ data stay small.
import { loadDoc, saveDoc } from "./db.js";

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

let ctx = { render: () => {}, openModal: () => {}, closeModal: () => {}, showToast: () => {}, onChange: () => {}, burstAt: () => {} };
let fitness = { goal: { workouts: 4, minutes: 150 }, days: {} };
let nutrition = { days: {}, saved: [], grocery: {} };
let loaded = false;
let week = "";
const timers = {};

function blankDay() { return { type: "", time: "", mins: "", notes: "", done: false, exercises: [] }; }

export async function loadHealth() {
  try {
    const [fd, nd] = await Promise.all([loadDoc("fitness"), loadDoc("nutrition")]);
    const f = fd?.data || null, n = nd?.data || null;
    if (f) fitness = { goal: { workouts: 4, minutes: 150, ...(f.goal || {}) }, days: f.days || {} };
    if (n) nutrition = { days: n.days || {}, saved: n.saved || [], grocery: n.grocery || {} };
  } catch (err) { console.warn("Health data not loaded", err); }
  loaded = true;
}
export function healthLoaded() { return loaded; }

function persist(which) {
  clearTimeout(timers[which]);
  timers[which] = setTimeout(() => {
    saveDoc(which, which === "fitness" ? fitness : nutrition).catch(err => ctx.showToast("Couldn't save. Check your connection."));
  }, 600);
  ctx.onChange();
}

// ---------- Public data for Today / Week / snapshot / print ----------
export function workoutOn(key) {
  const d = fitness.days[key];
  return d && (d.type || d.notes || (d.exercises || []).length) ? d : null;
}
export function mealsOn(key) {
  const d = nutrition.days[key];
  return d && (d.b || d.l || d.d || d.s) ? d : null;
}
export function workoutLabel(d) {
  if (!d) return "";
  return `${d.type || "Workout"}${d.mins ? ` · ${d.mins} min` : ""}`;
}
export function toggleWorkoutDone(key) {
  const d = fitness.days[key]; if (!d) return false;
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
export function renderFitness() {
  const start = healthWeekStart();
  const today = keyOf(new Date());
  const days = Array.from({ length: 7 }, (_, i) => shift(start, i));
  let doneCount = 0, mins = 0, planned = 0;
  const cols = days.map(k => {
    const d = fitness.days[k];
    const has = d && (d.type || d.notes || (d.exercises || []).length);
    if (has && d.type !== "Rest day") planned++;
    if (has && d.done && d.type !== "Rest day") { doneCount++; mins += Number(d.mins) || 0; }
    const ex = has ? (d.exercises || []).map(x => `<li>${esc(x.name)}${x.sets || x.reps ? ` <small>${esc(x.sets || "")}${x.sets && x.reps ? "×" : ""}${esc(x.reps || "")}${x.weight ? ` @ ${esc(x.weight)}` : ""}</small>` : ""}</li>`).join("") : "";
    return `<div class="hp-day ${k === today ? "is-today" : ""} ${has && d.done ? "is-done" : ""}">
      <div class="hp-day-head"><span>${esc(dayName(k))}</span><strong>${parse(k).getDate()}</strong>
        ${has && d.type !== "Rest day" ? `<button class="milestone-check sm ${d.done ? "checked" : ""}" data-h="fit-done" data-day="${k}" type="button" aria-label="Mark workout done">${d.done ? "✓" : ""}</button>` : ""}</div>
      ${has ? `<button class="hp-plan" data-h="fit-edit" data-day="${k}" type="button">
          <b>${esc(d.type || "Workout")}</b>
          <small>${[d.time ? fmtTime(d.time) : "", d.mins ? `${esc(d.mins)} min` : ""].filter(Boolean).join(" · ")}</small>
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
  const d = fitness.days[k] || blankDay();
  ctx.openModal({
    title: `${parse(k).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })} workout`,
    kicker: "FITNESS",
    submitLabel: "Save workout",
    fields: [
      { name: "type", label: "Workout type", type: "select", options: ["", ...WORKOUT_TYPES], value: d.type || "", required: false },
      { name: "time", label: "Time (optional)", type: "time", value: d.time || "", required: false },
      { name: "mins", label: "Minutes", type: "number", min: 0, max: 600, value: d.mins || "", required: false },
      { name: "exercises", label: "Exercises: one per line, as name | sets x reps | weight (e.g. Squats | 3x10 | 95 lb)", type: "textarea", value: exerciseText(d.exercises), full: true, required: false },
      { name: "notes", label: "Notes (optional)", type: "textarea", value: d.notes || "", full: true, required: false }
    ],
    onSubmit: values => {
      const rec = { ...d, type: values.type, time: values.time, mins: values.mins, notes: (values.notes || "").trim(), exercises: parseExercises(values.exercises) };
      if (!rec.type && !rec.notes && !rec.exercises.length) delete fitness.days[k]; else fitness.days[k] = rec;
      persist("fitness"); ctx.closeModal(); ctx.render();
    }
  });
  if (fitness.days[k]) addDelete(() => { delete fitness.days[k]; persist("fitness"); ctx.closeModal(); ctx.render(); }, "Clear this day");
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
    </section>
  </div>`;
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
      if (values.groc === "on" || values.groc === true) addGroceries(meal.ingredients || []);
      persist("nutrition"); ctx.closeModal(); ctx.render();
    }
  });
}

function addGroceries(items) {
  const start = healthWeekStart();
  const list = nutrition.grocery[start] || (nutrition.grocery[start] = []);
  const have = new Set(list.map(i => i.t.toLowerCase()));
  let added = 0;
  items.forEach(t => { const v = String(t).trim(); if (v && !have.has(v.toLowerCase())) { list.push({ id: uid("g"), t: v, done: false }); have.add(v.toLowerCase()); added++; } });
  return added;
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
  const n = addGroceries(items);
  persist("nutrition");
  ctx.showToast(n ? `${n} item${n === 1 ? "" : "s"} added` : "Everything's already on the list");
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
        if (from && !src[to]) { src[to] = JSON.parse(JSON.stringify({ ...from, done: false })); n++; }
      }
      persist(el.dataset.kind); ctx.showToast(n ? `Copied ${n} day${n === 1 ? "" : "s"} from last week` : "Nothing to copy (or those days are already planned)"); ctx.render(); return;
    }
    if (h === "fit-edit") { fitnessModal(el.dataset.day); return; }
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
    if (h === "groc-clear") { const s = healthWeekStart(); nutrition.grocery[s] = (nutrition.grocery[s] || []).filter(i => !i.done); persist("nutrition"); ctx.render(); return; }
    if (h === "groc-del") { const s = healthWeekStart(); nutrition.grocery[s] = (nutrition.grocery[s] || []).filter(i => i.id !== el.dataset.id); persist("nutrition"); ctx.render(); return; }
  });
  document.addEventListener("change", event => {
    const t = event.target;
    if (t.dataset.h === "groc-toggle") {
      const item = (nutrition.grocery[healthWeekStart()] || []).find(i => i.id === t.dataset.id);
      if (item) { item.done = t.checked; persist("nutrition"); t.closest(".np-groc")?.classList.toggle("done", t.checked); }
    }
    if (t.dataset.meal) {
      const d = nutrition.days[t.dataset.meal] || (nutrition.days[t.dataset.meal] = {});
      d[t.dataset.slot] = t.value.trim();
      persist("nutrition");
    }
  });
  document.addEventListener("submit", event => {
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
