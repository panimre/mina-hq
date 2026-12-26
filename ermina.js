// Project Ermina 2027: identity, Wheel of Life, and the quarterly roadmap.
// Saved in its own private document ("ermina") so the main Vision data stays small.
import { loadDoc, saveDoc, isNewer } from "./db.js";

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));

export const ERMINA_AREAS = [
  { id: "discipline", name: "Personal discipline", short: "Discipline", start: 2, target: 9 },
  { id: "style", name: "Appearance and style", short: "Style", start: 2, target: 9 },
  { id: "career", name: "Career and leadership", short: "Career", start: 5, target: 9 },
  { id: "finance", name: "Financial management", short: "Finances", start: 1, target: 8 },
  { id: "business", name: "Business and entrepreneurship", short: "Business", start: 2, target: 8 },
  { id: "physical", name: "Physical wellness", short: "Wellness", start: 3, target: 8 },
  { id: "emotional", name: "Emotional well-being", short: "Emotional", start: 5, target: 9 },
  { id: "romance", name: "Romantic relationships", short: "Romance", start: 1, target: 8 },
  { id: "friends", name: "Friendships and social life", short: "Friends", start: 5, target: 8 },
  { id: "home", name: "Home and environment", short: "Home", start: 5, target: 9 }
];

export const ERMINA_QUARTERS = [
  { key: "q1", title: "Quarter 1", theme: "Rebuild", months: "January – March 2027", tasks: [
    "Establish reliable routines.", "Conduct a financial audit.", "Develop my signature appearance.",
    "Establish my professional leadership presence.", "Reduce unintentional screen time."] },
  { key: "q2", title: "Quarter 2", theme: "Elevate", months: "April – June 2027", tasks: [
    "Refine my executive presence.", "Establish consistent business marketing and sales.", "Maintain personal wellness routines.",
    "Selectively elevate my wardrobe.", "Strengthen my professional network."] },
  { key: "q3", title: "Quarter 3", theme: "Expand", months: "July – September 2027", tasks: [
    "Pursue leadership development.", "Expand business revenue opportunities.", "Strengthen meaningful friendships.",
    "Prioritize new experiences.", "Review progress toward annual goals."] },
  { key: "q4", title: "Quarter 4", theme: "Solidify", months: "October – December 2027", tasks: [
    "Complete outstanding priorities.", "Evaluate financial progress.", "Document accomplishments.",
    "Celebrate my transformation.", "Create my annual victory board."] }
];

export const CHECKIN_LABELS = ["Dec 2026", "Q1 2027", "Q2 2027", "Q3 2027", "Q4 2027"];

const uid = p => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

function baselineScores() {
  return Object.fromEntries(ERMINA_AREAS.map(a => [a.id, a.start]));
}

function defaults() {
  return {
    // Each Wheel check-in is kept as its own record. Earlier entries are never overwritten.
    checkins: [{ id: "baseline", label: "Starting baseline", at: "2026-12-26T00:00:00.000Z", scores: baselineScores() }],
    quarters: Object.fromEntries(ERMINA_QUARTERS.map(q => [q.key, { done: q.tasks.map(() => false), outcomes: [null, null, null] }])),
    reflections: [],
    victories: [],
    trackers: {},
    plans: {},
    bingo: {}
  };
}

let data = defaults();
let remoteAt = "";
let loaded = false;
let saveTimer = null;
let inFlight = 0;
let ctx = { render: () => {}, openModal: () => {}, closeModal: () => {}, showToast: () => {}, onChange: () => {}, imagePicker: () => {} };
let imgUrl = src => src || "";
// Remember which sections are open, so re-rendering after a save doesn't collapse them.
const openState = {};
const openAttr = (key, fallback = false) => (key in openState ? openState[key] : fallback) ? "open" : "";

function normalize(saved) {
  const base = defaults();
  const checkins = Array.isArray(saved?.checkins) && saved.checkins.length ? saved.checkins : base.checkins;
  const quarters = Object.fromEntries(ERMINA_QUARTERS.map(q => {
    const s = saved?.quarters?.[q.key] || {};
    const done = q.tasks.map((_, i) => Boolean(s.done?.[i]));
    const outcomes = [0, 1, 2].map(i => s.outcomes?.[i] || null);
    return [q.key, { done, outcomes }];
  }));
  const reflections = Array.isArray(saved?.reflections) ? saved.reflections : [];
  const victories = Array.isArray(saved?.victories) ? saved.victories : [];
  const trackers = saved?.trackers && typeof saved.trackers === "object" ? saved.trackers : {};
  const plans = saved?.plans && typeof saved.plans === "object" ? saved.plans : {};
  const bingo = saved?.bingo && typeof saved.bingo === "object" ? saved.bingo : {};
  return { checkins, quarters, reflections, victories, trackers, plans, bingo };
}

export async function loadErmina() {
  try {
    const doc = await loadDoc("ermina");
    if (doc?.data) { data = normalize(doc.data); remoteAt = doc.updated_at || ""; }
  } catch (err) { console.warn("Ermina data not loaded", err); }
  loaded = true;
}

// Pull changes made on another device. Skips while this device has unsaved edits.
export async function refreshErmina() {
  if (!loaded || saveTimer || inFlight) return false;
  try {
    const doc = await loadDoc("ermina");
    if (doc?.data && isNewer(doc.updated_at, remoteAt)) {
      data = normalize(doc.data);
      remoteAt = doc.updated_at;
      return true;
    }
  } catch (err) { /* keep the copy on this device */ }
  return false;
}

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    inFlight++;
    try {
      remoteAt = await saveDoc("ermina", data);
    } catch (err) {
      ctx.showToast("Couldn't save Ermina 2027. Check your connection.");
    } finally { inFlight--; }
  }, 600);
}

document.addEventListener("toggle", event => {
  const el = event.target;
  if (el?.tagName === "DETAILS" && el.dataset?.k) openState[el.dataset.k] = el.open;
}, true);

function changed() {
  persist();
  ctx.render();
}

// ---------- Wheel of Life ----------

const latestCheckin = () => data.checkins[data.checkins.length - 1];
const baseline = () => data.checkins[0];
const average = scores => {
  const vals = ERMINA_AREAS.map(a => Number(scores[a.id]) || 0);
  return vals.reduce((s, v) => s + v, 0) / vals.length;
};
const fmt1 = n => (Math.round(n * 10) / 10).toFixed(1);

function radarSvg() {
  const cx = 150, cy = 150, R = 105;
  const pt = (i, value) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / ERMINA_AREAS.length;
    const r = (value / 10) * R;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };
  const polygon = scoreOf => ERMINA_AREAS.map((a, i) => pt(i, scoreOf(a)).map(v => v.toFixed(1)).join(",")).join(" ");
  const rings = [2, 4, 6, 8, 10].map(v => `<polygon class="er-ring" points="${ERMINA_AREAS.map((_, i) => pt(i, v).map(x => x.toFixed(1)).join(",")).join(" ")}" />`).join("");
  const axes = ERMINA_AREAS.map((_, i) => { const [x, y] = pt(i, 10); return `<line class="er-axis" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" />`; }).join("");
  const labels = ERMINA_AREAS.map((a, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / ERMINA_AREAS.length;
    const x = cx + (R + 22) * Math.cos(angle), y = cy + (R + 22) * Math.sin(angle);
    const anchor = Math.abs(Math.cos(angle)) < 0.2 ? "middle" : Math.cos(angle) > 0 ? "start" : "end";
    return `<text class="er-label" x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${anchor}">${esc(a.short)}</text>`;
  }).join("");
  const latest = latestCheckin();
  return `
    <svg class="er-radar" viewBox="-60 -20 420 340" role="img" aria-label="Wheel of Life radar chart">
      ${rings}${axes}
      <polygon class="er-shape-target" points="${polygon(a => a.target)}" />
      <polygon class="er-shape-base" points="${polygon(a => baseline().scores[a.id])}" />
      <polygon class="er-shape-latest" points="${polygon(a => latest.scores[a.id])}" />
      ${labels}
    </svg>`;
}

function wheelHtml() {
  const latest = latestCheckin();
  const head = data.checkins.map(c => `<th scope="col">${esc(c.label)}</th>`).join("");
  const rows = ERMINA_AREAS.map(a => `
      <tr>
        <th scope="row">${esc(a.name)}</th>
        ${data.checkins.map(c => `<td>${c.scores[a.id] ?? "–"}</td>`).join("")}
        <td>${a.target}</td>
        <td class="er-delta">${latest.scores[a.id] - a.start >= 0 ? "+" : ""}${latest.scores[a.id] - a.start}</td>
      </tr>`).join("");
  return `
    <article class="er-card">
      <div class="er-card-head">
        <div><p class="section-kicker">WHEEL OF LIFE</p><h3>Life satisfaction, 1–10</h3></div>
        <button class="btn btn-primary btn-small" data-e="checkin" type="button">＋ New check-in</button>
      </div>
      <div class="er-wheel">
        <div class="er-radar-wrap">${radarSvg()}
          <div class="er-legend"><span class="er-key er-key-latest"></span>Latest (${esc(latest.label)}) · avg ${fmt1(average(latest.scores))}
            <span class="er-key er-key-base"></span>Baseline · avg ${fmt1(average(baseline().scores))}
            <span class="er-key er-key-target"></span>Dec 2027 target</div>
        </div>
        <div class="er-table-wrap">
          <table class="er-table">
            <thead><tr><th scope="col">Life area</th>${head}<th scope="col">Dec 2027 target</th><th scope="col">Change since start</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
      <p class="form-hint">Each check-in is kept, so you can compare quarters. Your original baseline is always the first column.</p>
    </article>`;
}

function checkinModal() {
  const latest = latestCheckin();
  const used = new Set(data.checkins.map(c => c.label));
  const nextLabel = CHECKIN_LABELS.find(l => !used.has(l)) || CHECKIN_LABELS[CHECKIN_LABELS.length - 1];
  ctx.openModal({
    title: "New Wheel check-in",
    kicker: "SCORE EACH AREA 1–10",
    submitLabel: "Save check-in",
    fields: [
      { name: "label", label: "Check-in", type: "select", options: CHECKIN_LABELS, value: nextLabel },
      ...ERMINA_AREAS.map(a => ({ name: `s_${a.id}`, label: `${a.name} (target ${a.target})`, type: "number", min: 1, max: 10, step: 1, value: latest.scores[a.id] }))
    ],
    onSubmit: values => {
      const scores = Object.fromEntries(ERMINA_AREAS.map(a => {
        const n = Math.round(Number(values[`s_${a.id}`]));
        return [a.id, Math.max(1, Math.min(10, Number.isFinite(n) ? n : latest.scores[a.id]))];
      }));
      data.checkins.push({ id: uid("checkin"), label: values.label, at: new Date().toISOString(), scores });
      ctx.closeModal();
      ctx.showToast(`Saved ${values.label} check-in`);
      changed();
    }
  });
}

// ---------- Quarterly roadmap ----------

function outcomeCard(q, outcome, i) {
  if (!outcome) {
    return `<button class="er-outcome er-outcome-empty" data-e="outcome" data-q="${q.key}" data-i="${i}" type="button">＋ Outcome ${i + 1}</button>`;
  }
  return `
    <div class="er-outcome ${outcome.done ? "is-done" : ""}">
      <div class="er-outcome-top">
        <strong>${esc(outcome.title)}</strong>
        <button class="btn btn-secondary btn-small" data-e="outcome" data-q="${q.key}" data-i="${i}" type="button">Edit</button>
      </div>
      <p class="form-hint">${outcome.done ? "Done" : "In progress"}${outcome.deadline ? ` · due ${esc(outcome.deadline)}` : ""}</p>
      ${outcome.evidence ? `<p class="er-evidence">Evidence: ${esc(outcome.evidence)}</p>` : ""}
    </div>`;
}

function quarterHtml(q) {
  const state = data.quarters[q.key];
  const doneCount = state.done.filter(Boolean).length;
  const outcomeDone = state.outcomes.filter(o => o?.done).length;
  const outcomeTotal = state.outcomes.filter(Boolean).length;
  return `
    <details class="er-quarter" data-k="q-${q.key}" ${openAttr(`q-${q.key}`, q.key === "q1")}>
      <summary>
        <span class="er-q-title">${esc(q.title)}: ${esc(q.theme)}</span>
        <span class="er-q-meta">${esc(q.months)} · ${doneCount}/${q.tasks.length} actions · ${outcomeDone}/${outcomeTotal || 0} outcomes done</span>
      </summary>
      <div class="er-q-body">
        <p class="section-kicker">THREE PRIMARY OUTCOMES</p>
        <div class="er-outcomes">${state.outcomes.map((o, i) => outcomeCard(q, o, i)).join("")}</div>
        <p class="section-kicker">ACTIONS</p>
        <ul class="er-tasks">
          ${q.tasks.map((t, i) => `<li><label class="check-row"><input type="checkbox" data-e="task" data-q="${q.key}" data-i="${i}" ${state.done[i] ? "checked" : ""} /><span class="${state.done[i] ? "is-done" : ""}">${esc(t)}</span></label></li>`).join("")}
        </ul>
      </div>
    </details>`;
}

function outcomeModal(q, index) {
  const existing = data.quarters[q.key].outcomes[index];
  ctx.openModal({
    title: existing ? "Edit outcome" : "New outcome",
    kicker: `${q.title.toUpperCase()} · ${q.theme.toUpperCase()}`,
    submitLabel: "Save outcome",
    fields: [
      { name: "title", label: "Outcome", value: existing?.title || "", full: true, placeholder: "What will be true when this is done?" },
      { name: "deadline", label: "Deadline", type: "date", value: existing?.deadline || "", required: false },
      { name: "status", label: "Status", type: "select", options: ["In progress", "Done"], value: existing?.done ? "Done" : "In progress" },
      { name: "evidence", label: "Evidence of completion", type: "textarea", value: existing?.evidence || "", full: true, required: false, placeholder: "Link, note, or where the proof lives" }
    ],
    onSubmit: values => {
      const title = String(values.title || "").trim();
      if (!title) { ctx.showToast("Give the outcome a name first."); return; }
      data.quarters[q.key].outcomes[index] = {
        id: existing?.id || uid("out"),
        title,
        deadline: values.deadline || "",
        done: values.status === "Done",
        evidence: String(values.evidence || "").trim()
      };
      ctx.closeModal();
      changed();
    }
  });
}

// ---------- Section ----------

const IDENTITY_TEXT = {
  era: "The Intentional Woman",
  word: "Execution",
  theme: "Vision. Discipline. Distinction.",
  philosophy: "Less consumption. More creation. Less planning. More completion.",
  affirmation: "My vision is my promise. My execution is my proof.",
  manifesto: [
    "I am a woman of vision, but more importantly, I am a woman of action. My ambition is reflected in my accomplishments. My confidence is rooted in competence. My elegance is intentional, and my discipline is an expression of self-love.",
    "I honor my commitments. I protect my peace. I require consistency. I finish what matters. I become the woman I envision through the decisions I make every day."
  ]
};

function identityHtml() {
  return `
    <article class="er-identity">
      <p class="section-kicker">PROJECT ERMINA · THE 2027 REINVENTION</p>
      <div class="er-identity-grid">
        <div><span class="er-tag">My era</span><h3>${esc(IDENTITY_TEXT.era)}</h3></div>
        <div><span class="er-tag">Word of the year</span><h3>${esc(IDENTITY_TEXT.word)}</h3></div>
      </div>
      <p class="er-theme">${esc(IDENTITY_TEXT.theme)}</p>
      <p class="er-philosophy">${esc(IDENTITY_TEXT.philosophy)}</p>
      <blockquote class="er-affirmation">${esc(IDENTITY_TEXT.affirmation)}</blockquote>
      <details class="er-manifesto">
        <summary>My personal manifesto</summary>
        ${IDENTITY_TEXT.manifesto.map(p => `<p>${esc(p)}</p>`).join("")}
      </details>
    </article>`;
}

// ---------- Personal CEO meetings ----------

export const REFLECTION_QUESTIONS = [
  "What did I commit to accomplishing?",
  "What did I actually accomplish?",
  "What evidence demonstrates my progress?",
  "What commitments did I fail to honor?",
  "What obstacles contributed to that?",
  "What am I eliminating or simplifying?",
  "What are my next three priorities?"
];
const MONTHS_2027 = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const PERIOD_OPTIONS = {
  monthly: ["December 2026", ...MONTHS_2027.map(m => `${m} 2027`)],
  quarterly: ["Q1 2027", "Q2 2027", "Q3 2027", "Q4 2027"]
};

function reflectionsHtml() {
  const list = [...data.reflections].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const rows = list.length ? list.map(r => `
      <button class="er-reflection" data-e="ref-open" data-id="${esc(r.id)}" type="button">
        <span class="er-tag">${r.type === "quarterly" ? "Quarterly" : "Monthly"} CEO meeting</span>
        <strong>${esc(r.period)}</strong>
        <span class="form-hint">Saved ${esc(new Date(r.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }))}</span>
      </button>`).join("") : `<p class="form-hint">No meetings yet. Your reflections are saved here, so you can look back at your growth.</p>`;
  return `
    <article class="er-card">
      <div class="er-card-head">
        <div><p class="section-kicker">PERSONAL CEO MEETINGS</p><h3>Reflect, then adjust</h3></div>
        <button class="btn btn-primary btn-small" data-e="ref-new" type="button">＋ New meeting</button>
      </div>
      <div class="er-reflections">${rows}</div>
    </article>`;
}

function reflectionModal(record = null) {
  const editing = Boolean(record);
  const periods = [...PERIOD_OPTIONS.monthly, ...PERIOD_OPTIONS.quarterly];
  const usedPeriods = new Set(data.reflections.map(r => r.period));
  const defaultPeriod = periods.find(p => !usedPeriods.has(p)) || periods[periods.length - 1];
  ctx.openModal({
    title: editing ? `${record.period} meeting` : "New CEO meeting",
    kicker: "REVIEW WHAT YOU COMMITTED TO",
    submitLabel: editing ? "Save meeting" : "Start meeting",
    fields: editing ? [
      { type: "note", label: `${record.type === "quarterly" ? "Quarterly" : "Monthly"} · ${record.period}. Earlier meetings are kept as they were.` },
      ...REFLECTION_QUESTIONS.map((q, i) => ({ name: `a${i}`, label: q, type: "textarea", value: record.answers[i] || "", full: true, required: false }))
    ] : [
      { name: "period", label: "Meeting for", type: "select", options: periods, value: defaultPeriod, hint: "Pick a month for a monthly meeting, or a quarter for a quarterly one." },
      ...REFLECTION_QUESTIONS.map((q, i) => ({ name: `a${i}`, label: q, type: "textarea", value: "", full: true, required: false }))
    ],
    onSubmit: values => {
      const answers = REFLECTION_QUESTIONS.map((_, i) => String(values[`a${i}`] || "").trim());
      if (editing) {
        Object.assign(record, { answers, editedAt: new Date().toISOString() });
      } else {
        data.reflections.push({
          id: uid("ref"),
          type: String(values.period).startsWith("Q") ? "quarterly" : "monthly",
          period: values.period,
          at: new Date().toISOString(),
          answers
        });
      }
      ctx.closeModal();
      ctx.showToast(editing ? "Meeting saved" : "Meeting started");
      changed();
    }
  });
}

// ---------- Victory board ----------

const VICTORY_CATEGORIES = ["Career", "Business", "Money", "Appearance", "Wellness", "Home", "Relationships", "Personal", "Other"];

function outcomeTitles() {
  return ERMINA_QUARTERS.flatMap(q => data.quarters[q.key].outcomes.filter(Boolean).map(o => o.title));
}

function victoryCard(v) {
  const url = v.photo ? imgUrl(v.photo) : "";
  const photo = v.photo
    ? `<div class="er-victory-photo">${url ? `<img src="${esc(url)}" alt="${esc(v.title)}" loading="lazy" />` : `<div class="img-missing">Loading photo…</div>`}</div>`
    : `<button class="er-victory-add-photo" data-e="vic-photo" data-id="${esc(v.id)}" type="button">📷 Add a photo or link</button>`;
  return `
    <article class="er-victory">
      ${photo}
      <div class="er-victory-body">
        <p class="section-kicker">${esc(v.category)} · ${esc(new Date(v.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }))}</p>
        <h4>${esc(v.title)}</h4>
        ${v.description ? `<p>${esc(v.description)}</p>` : ""}
        ${v.goal ? `<p class="er-evidence">Goal: ${esc(v.goal)}</p>` : ""}
        <div class="inline-actions">
          <button class="btn btn-secondary btn-small" data-e="vic-edit" data-id="${esc(v.id)}" type="button">Edit</button>
          ${v.photo ? `<button class="btn btn-secondary btn-small" data-e="vic-photo" data-id="${esc(v.id)}" type="button">Change photo</button>` : ""}
          <button class="btn btn-secondary btn-small" data-e="vic-del" data-id="${esc(v.id)}" type="button">Delete</button>
        </div>
      </div>
    </article>`;
}

function victoryHtml() {
  const list = [...data.victories].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const cards = list.map(victoryCard).join("");
  return `
    <article class="er-card">
      <div class="er-card-head">
        <div><p class="section-kicker">MY VICTORY BOARD</p><h3>Evidence of what I've done</h3></div>
        <button class="btn btn-primary btn-small" data-e="vic-add" type="button">＋ Add victory</button>
      </div>
      ${list.length ? `<div class="er-victories">${cards}</div>` : `<p class="form-hint">Add a photo, document link, or milestone you've completed. This board is for proof, not plans.</p>`}
    </article>`;
}

function victoryModal(victory = null) {
  const editing = Boolean(victory);
  const goals = outcomeTitles();
  ctx.openModal({
    title: editing ? "Edit victory" : "New victory",
    kicker: "EVIDENCE OF PROGRESS",
    submitLabel: editing ? "Save victory" : "Add victory",
    fields: [
      { name: "title", label: "What did you accomplish?", value: victory?.title || "", full: true, placeholder: "Name the win" },
      { name: "date", label: "Date", type: "date", value: victory?.date || new Date().toISOString().slice(0, 10) },
      { name: "category", label: "Category", type: "select", options: VICTORY_CATEGORIES, value: victory?.category || "Personal" },
      { name: "goal", label: "Associated goal", value: victory?.goal || "", full: true, required: false, placeholder: goals.length ? "Pick from your outcomes or type your own" : "Which goal does this serve?", hint: goals.length ? `Your outcomes: ${goals.slice(0, 3).join(" · ")}${goals.length > 3 ? " …" : ""}` : "" },
      { name: "description", label: "Description", type: "textarea", value: victory?.description || "", full: true, required: false, placeholder: "What happened, and why it matters" }
    ],
    onSubmit: values => {
      const title = String(values.title || "").trim();
      if (!title) { ctx.showToast("Name the win first."); return; }
      const record = {
        ...(victory || {}),
        id: victory?.id || uid("vic"),
        title,
        date: values.date || new Date().toISOString().slice(0, 10),
        category: values.category,
        goal: String(values.goal || "").trim(),
        description: String(values.description || "").trim()
      };
      if (!editing) data.victories.push(record);
      else Object.assign(victory, record);
      ctx.closeModal();
      changed();
    }
  });
}

// ---------- Commandments ----------

export const COMMANDMENTS = [
  "I save before I splurge.",
  "I create before I consume.",
  "I finish before I start something new.",
  "I dress for the woman I am becoming.",
  "I choose consistency over chemistry alone.",
  "I earn more by maximizing what I already own.",
  "I enjoy my own company.",
  "I keep the promises I make to myself.",
  "I measure my progress by results.",
  "I review, adjust, and continue."
];

function commandmentsHtml() {
  return `
    <article class="er-card">
      <p class="section-kicker">MY PERSONAL COMMANDMENTS</p>
      <ol class="er-commandments">${COMMANDMENTS.map(c => `<li>${esc(c)}</li>`).join("")}</ol>
    </article>`;
}


// ---------- The four pillars ----------

const MONEY_FIELDS = new Set(["price", "owed", "amount", "revenue", "expenses", "target"]);
const BRAND_OPTIONS = ["Made by Mina", "Content creation", "EndoChat", "IB Unity", "Mina Tutors Me", "Bossy Fit By Mina", "Moments of Mina", "Master the Material"];

// kind: "list" (items), "log" (daily or weekly check-ins), "link" (opens an existing page), "priorities", "mission"
export const PILLARS = [
  { id: "polished", title: "The Polished Woman", trackers: [
    { id: "outfits", title: "Wardrobe and outfit planner", kind: "list", doneLabel: "Assembled", summary: "outfit", fields: [
      { name: "name", label: "Outfit" }, { name: "occasion", label: "Occasion", required: false },
      { name: "pieces", label: "Pieces", type: "textarea", full: true, required: false }] },
    { id: "skincare", title: "Morning and evening skincare", kind: "log", slots: [["am", "Morning"], ["pm", "Evening"]], daily: true },
    { id: "maintenance", title: "Personal maintenance schedule", kind: "list", doneLabel: "Done", summary: "item", fields: [
      { name: "task", label: "Maintenance" }, { name: "every", label: "How often", required: false },
      { name: "next", label: "Next due", type: "date", required: false }] },
    { id: "inspo", title: "Signature style inspiration", kind: "list", summary: "inspiration", fields: [
      { name: "title", label: "Inspiration" }, { name: "link", label: "Image or link", required: false, placeholder: "https://…" },
      { name: "note", label: "Notes", type: "textarea", full: true, required: false }] },
    { id: "wardrobeWish", title: "Wardrobe wish list", kind: "list", doneLabel: "Bought", summary: "piece", fields: [
      { name: "item", label: "Piece" }, { name: "price", label: "Price", type: "number", min: 0, step: "0.01", required: false },
      { name: "why", label: "Why it fits me", type: "textarea", full: true, required: false }] }
  ] },
  { id: "finance", title: "The Financially Disciplined Woman", trackers: [
    { id: "debts", title: "Debt and collections inventory", kind: "list", summary: "account", doneWhen: it => it.status === "Settled", fields: [
      { name: "name", label: "Account" }, { name: "owed", label: "Amount owed", type: "number", min: 0, step: "0.01" },
      { name: "due", label: "Next due", type: "date", required: false },
      { name: "status", label: "Status", type: "select", options: ["Open", "Paying", "Settled"] }] },
    { id: "creditGoals", title: "Credit improvement goals", kind: "list", doneLabel: "Achieved", summary: "goal", fields: [
      { name: "goal", label: "Goal" }, { name: "target", label: "Target date", type: "date", required: false },
      { name: "how", label: "Steps", type: "textarea", full: true, required: false }] },
    { id: "emergency", title: "Emergency savings tracker", kind: "list", sumField: "amount", target: true, summary: "deposit", fields: [
      { name: "date", label: "Date", type: "date" }, { name: "amount", label: "Amount added", type: "number", min: 0, step: "0.01" },
      { name: "note", label: "Note", required: false }] },
    { id: "weeklyReview", title: "Weekly financial review", kind: "log", slots: [["done", "This week's review"]], weekly: true },
    { id: "bnpl", title: "Buy now, pay later tracker", kind: "list", doneWhen: it => it.status === "Paid off", summary: "plan", fields: [
      { name: "item", label: "Purchase" }, { name: "amount", label: "Amount", type: "number", min: 0, step: "0.01" },
      { name: "due", label: "Next payment", type: "date", required: false },
      { name: "status", label: "Status", type: "select", options: ["Active", "Paid off"] }] },
    { id: "wish72", title: "72-hour purchase wish list", kind: "list", doneLabel: "Decided", summary: "wish", hint: "Wait 72 hours after you add something before you buy it.", fields: [
      { name: "item", label: "Item" }, { name: "price", label: "Price", type: "number", min: 0, step: "0.01", required: false },
      { name: "added", label: "Date added", type: "date" }] }
  ] },
  { id: "business", title: "The Profitable Entrepreneur", trackers: [
    { id: "mbmMarketing", title: "Made by Mina product marketing", kind: "list", doneLabel: "Launched", summary: "campaign", fields: [
      { name: "task", label: "Campaign or product" }, { name: "channel", label: "Channel", required: false },
      { name: "date", label: "Date", type: "date", required: false }] },
    { id: "calendar", title: "Marketing content calendar", kind: "list", doneLabel: "Posted", summary: "post", fields: [
      { name: "piece", label: "Content" }, { name: "brand", label: "Brand", type: "select", options: BRAND_OPTIONS },
      { name: "date", label: "Publish date", type: "date" }] },
    { id: "outreach", title: "Customer outreach tracker", kind: "list", doneLabel: "Replied", summary: "contact", fields: [
      { name: "contact", label: "Contact" }, { name: "channel", label: "Channel", type: "select", options: ["Email", "DM", "Phone", "In person", "Other"] },
      { name: "date", label: "Date", type: "date", required: false },
      { name: "note", label: "Notes", type: "textarea", full: true, required: false }] },
    { id: "orders", title: "Order tracker", kind: "link", route: "business", note: "Your Made by Mina orders are tracked on the Made by Mina page." },
    { id: "revenueGoals", title: "Revenue and expense goals", kind: "list", summary: "month", fields: [
      { name: "month", label: "Month" }, { name: "revenue", label: "Revenue goal", type: "number", min: 0, step: "0.01" },
      { name: "expenses", label: "Expense cap", type: "number", min: 0, step: "0.01" }] },
    { id: "brandContent", title: "Content creation tracker across my brands", kind: "list", doneLabel: "Created", summary: "piece", fields: [
      { name: "piece", label: "Piece" }, { name: "brand", label: "Brand", type: "select", options: BRAND_OPTIONS },
      { name: "date", label: "Date", type: "date", required: false }] }
  ] },
  { id: "finish", title: "The Woman Who Finishes", trackers: [
    { id: "priorities", title: "Three quarterly priorities (3-3-1)", kind: "priorities" },
    { id: "weekly", title: "Three weekly commitments (3-3-1)", kind: "list", weekly: true, cap: 3, doneLabel: "Done", summary: "commitment", fields: [
      { name: "text", label: "Commitment" }] },
    { id: "mission", title: "One daily mission (3-3-1)", kind: "mission" },
    { id: "sessions", title: "Focused execution sessions", kind: "list", summary: "session", fields: [
      { name: "date", label: "Date", type: "date" }, { name: "minutes", label: "Minutes", type: "number", min: 0, step: "5", required: false },
      { name: "focus", label: "What I worked on", required: false }] },
    { id: "habits", title: "Habit tracking", kind: "link", route: "habits", note: "Habits and streaks live on your Habits page." },
    { id: "unfinished", title: "Unfinished project management", kind: "list", doneLabel: "Finished", summary: "project", fields: [
      { name: "project", label: "Project" }, { name: "next", label: "Next step", full: true, required: false }] }
  ] },
  { id: "selective", title: "The Emotionally Selective Woman", private: true, trackers: [
    { id: "standards", title: "Relationship standards", kind: "list", summary: "standard", fields: [{ name: "text", label: "Standard", type: "textarea", full: true }] },
    { id: "boundaries", title: "Personal boundaries", kind: "list", summary: "boundary", fields: [{ name: "text", label: "Boundary", type: "textarea", full: true }] },
    { id: "solo", title: "Solo experiences", kind: "list", summary: "experience", fields: [
      { name: "date", label: "Date", type: "date", required: false }, { name: "text", label: "Experience", type: "textarea", full: true }] },
    { id: "reflection", title: "Emotional reflection", kind: "list", summary: "reflection", fields: [
      { name: "date", label: "Date", type: "date", required: false }, { name: "text", label: "Reflection", type: "textarea", full: true }] },
    { id: "connections", title: "Meaningful social connections", kind: "list", summary: "connection", fields: [
      { name: "name", label: "Person" }, { name: "lastContact", label: "Last time we connected", type: "date", required: false },
      { name: "note", label: "Notes", type: "textarea", full: true, required: false }] }
  ] }
];

const ROMANTIC_NONNEGOTIABLES = ["Words of affirmation", "Honesty", "Physical touch", "Communication", "Thoughtfulness and generosity"];

const TRACKER_BY_ID = Object.fromEntries(PILLARS.flatMap(p => p.trackers.map(t => [t.id, { ...t, pillar: p.id }])));

function tracker(id) {
  if (!data.trackers[id]) data.trackers[id] = { items: [], log: {} };
  return data.trackers[id];
}

const dateKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayKey = () => dateKey(new Date());
function weekKeyOf(key = todayKey()) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d, 12);
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
  return dateKey(dt);
}
const niceDate = key => key ? new Date(key + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";

function itemLines(t, item) {
  return t.fields.slice(1).map(f => {
    const v = item[f.name];
    if (v === undefined || v === "" || v === null) return "";
    const money = MONEY_FIELDS.has(f.name);
    const shown = f.type === "date" ? niceDate(v) : money && v !== "" ? `$${Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 })}` : v;
    return `<p class="er-line"><span class="er-line-label">${esc(f.label)}</span> ${esc(shown)}</p>`;
  }).join("");
}

function listItemHtml(t, item) {
  const title = item[t.fields[0].name] || "(untitled)";
  const done = t.doneLabel ? Boolean(item.done) : t.doneWhen ? t.doneWhen(item) : false;
  const check = t.doneLabel ? `<label class="check-row er-item-check"><input type="checkbox" data-e="tr-done" data-t="${t.id}" data-x="${esc(item.id)}" ${item.done ? "checked" : ""} /><span>${esc(t.doneLabel)}</span></label>` : "";
  const extra = t.id === "wish72" && item.added && !item.done ? `<p class="er-line"><span class="er-line-label">Wait until</span> ${esc(niceDate(addDays(item.added, 3)))} (${todayKey() >= addDays(item.added, 3) ? "eligible to decide" : "still waiting"})</p>` : "";
  const preview = t.id === "inspo" && item.link && /^https:\/\//.test(item.link) ? `<a class="er-link" href="${esc(item.link)}" target="_blank" rel="noopener noreferrer">Open link ↗</a>` : "";
  return `
    <li class="er-item ${done ? "is-done" : ""}">
      <div class="er-item-top"><strong class="${done && t.doneLabel ? "is-done-text" : ""}">${esc(title)}</strong>${t.doneWhen && done ? `<span class="er-badge">Done</span>` : ""}</div>
      ${itemLines(t, item)}${extra}${preview}
      <div class="er-item-foot">${check}
        <span class="er-item-tools">
          <button class="btn btn-secondary btn-small" data-e="tr-edit" data-t="${t.id}" data-x="${esc(item.id)}" type="button">Edit</button>
          <button class="btn btn-secondary btn-small" data-e="tr-del" data-t="${t.id}" data-x="${esc(item.id)}" type="button">Delete</button>
        </span>
      </div>
    </li>`;
}

function addDays(key, n) {
  const [y, m, d] = key.split("-").map(Number);
  return dateKey(new Date(y, m - 1, d + n, 12));
}

function listTrackerHtml(t) {
  const st = tracker(t.id);
  let items = st.items;
  let note = "";
  if (t.weekly) {
    const wk = weekKeyOf();
    items = items.filter(i => i.week === wk);
    note = `<p class="form-hint">This week (${niceDate(wk)} onward). ${items.length} of ${t.cap}.</p>`;
  }
  const sum = t.sumField ? st.items.reduce((s, i) => s + (Number(i[t.sumField]) || 0), 0) : null;
  const target = t.target ? st.target : undefined;
  const sumHtml = sum !== null ? `<p class="er-sum"><strong>${esc(`$${sum.toLocaleString("en-US", { maximumFractionDigits: 2 })}`)}</strong> saved so far${target ? ` of $${Number(target).toLocaleString("en-US")} target` : ""}
      <button class="btn btn-secondary btn-small" data-e="tr-target" data-t="${t.id}" type="button">${target ? "Change target" : "Set target"}</button></p>` : "";
  const count = t.sumField ? "" : t.doneLabel ? `${items.filter(i => i.done).length}/${items.length} ${esc(t.doneLabel.toLowerCase())}` : `${items.length} ${esc(t.summary || "item")}${items.length === 1 ? "" : "s"}`;
  const isFull = t.cap && items.length >= t.cap;
  return `
    <div class="er-tracker">
      <div class="er-tracker-head">
        <h4>${esc(t.title)}</h4>
        <span class="er-q-meta">${count}</span>
      </div>
      ${t.hint ? `<p class="form-hint">${esc(t.hint)}</p>` : ""}
      ${note}${sumHtml}
      <button class="btn btn-soft btn-small er-add" data-e="tr-add" data-t="${t.id}" type="button" ${isFull ? "disabled" : ""}>＋ Add${isFull ? " (3 this week)" : ""}</button>
      ${items.length ? `<ul class="er-items">${items.map(i => listItemHtml(t, i)).join("")}</ul>` : ""}
    </div>`;
}

function logTrackerHtml(t) {
  const st = tracker(t.id);
  const key = t.weekly ? weekKeyOf() : todayKey();
  const today = st.log[key] || {};
  const slots = t.slots.map(([k, label]) => `<button class="er-slot ${today[k] ? "on" : ""}" data-e="tr-slot" data-t="${t.id}" data-k="${k}" data-d="${key}" type="button" aria-pressed="${today[k] ? "true" : "false"}">${today[k] ? "✓ " : ""}${esc(label)}</button>`).join("");
  let stat;
  if (t.weekly) {
    const weeks = Object.keys(st.log).filter(k => st.log[k]?.done).length;
    stat = `${weeks} week${weeks === 1 ? "" : "s"} reviewed`;
  } else {
    const days = Array.from({ length: 30 }, (_, i) => addDays(todayKey(), -i));
    const full = days.filter(d => t.slots.every(([k]) => st.log[d]?.[k])).length;
    stat = `Last 30 days: ${full} of 30 full days`;
  }
  return `
    <div class="er-tracker">
      <div class="er-tracker-head"><h4>${esc(t.title)}</h4><span class="er-q-meta">${stat}</span></div>
      ${t.weekly ? `<p class="form-hint">This week, starting ${esc(niceDate(key))}</p>` : `<p class="form-hint">Today, ${esc(niceDate(key))}</p>`}
      <div class="er-slots">${slots}</div>
    </div>`;
}

function missionHtml(t) {
  const st = tracker(t.id);
  const m = st.log[todayKey()] || null;
  return `
    <div class="er-tracker">
      <div class="er-tracker-head"><h4>${esc(t.title)}</h4><span class="er-q-meta">${m ? (m.done ? "Done today" : "Set for today") : "Not set yet"}</span></div>
      ${m?.text ? `<p class="er-mission ${m.done ? "is-done-text" : ""}">${esc(m.text)}</p>` : `<p class="form-hint">Pick the one thing that would make today a win.</p>`}
      <div class="inline-actions">
        <button class="btn btn-soft btn-small" data-e="mission-set" type="button">${m?.text ? "Change mission" : "Set mission"}</button>
        ${m?.text ? `<button class="btn btn-secondary btn-small" data-e="mission-done" type="button">${m.done ? "Mark not done" : "Mark done"}</button>` : ""}
      </div>
    </div>`;
}

function prioritiesHtml() {
  const q1 = ERMINA_QUARTERS[0];
  const outcomes = data.quarters[q1.key].outcomes;
  const rows = outcomes.map((o, i) => o
    ? `<li class="er-item ${o.done ? "is-done" : ""}"><strong class="${o.done ? "is-done-text" : ""}">${esc(o.title)}</strong> <span class="form-hint">${o.done ? "Done" : "In progress"}</span></li>`
    : `<li class="er-item form-hint">Outcome ${i + 1} not set yet</li>`).join("");
  return `
    <div class="er-tracker">
      <div class="er-tracker-head"><h4>Three quarterly priorities (3-3-1)</h4><span class="er-q-meta">${q1.title}: ${q1.theme}</span></div>
      <ul class="er-items">${rows}</ul>
      <p class="form-hint">Set these in the Quarterly Transformation Roadmap above.</p>
    </div>`;
}

function linkTrackerHtml(t) {
  return `
    <div class="er-tracker">
      <div class="er-tracker-head"><h4>${esc(t.title)}</h4></div>
      <p class="form-hint">${esc(t.note)}</p>
      <button class="btn btn-secondary btn-small" data-route="${t.route}" type="button">Open ${esc(t.route === "habits" ? "habits" : "Made by Mina")} →</button>
    </div>`;
}

function trackerHtml(t) {
  if (t.kind === "log") return logTrackerHtml(t);
  if (t.kind === "link") return linkTrackerHtml(t);
  if (t.kind === "priorities") return prioritiesHtml();
  if (t.kind === "mission") return missionHtml(t);
  return listTrackerHtml(t);
}

function pillarsHtml() {
  return PILLARS.map(p => `
    <details class="er-pillar" data-k="p-${p.id}" ${openAttr(`p-${p.id}`)}>
      <summary>
        <span class="er-q-title">${esc(p.title)}</span>
        ${p.private ? `<span class="er-badge">Private</span>` : ""}
      </summary>
      <div class="er-pillar-body">
        ${p.trackers.map(trackerHtml).join("")}
        ${p.id === "selective" ? `<div class="er-tracker"><div class="er-tracker-head"><h4>My romantic nonnegotiables</h4></div><p>${esc(ROMANTIC_NONNEGOTIABLES.join(" · "))}</p></div>` : ""}
      </div>
    </details>`).join("");
}

function trackerModal(t, item = null) {
  const editing = Boolean(item);
  let fields = t.fields.map(f => ({ ...f, value: editing ? item[f.name] ?? "" : (f.type === "date" && f.name === "added" ? todayKey() : (f.type === "date" && (f.name === "date" || f.name === "lastContact") ? todayKey() : f.name === "brand" ? BRAND_OPTIONS[0] : f.type === "select" ? f.options[0] : "")) }));
  ctx.openModal({
    title: editing ? `Edit ${t.title.toLowerCase()}` : `New ${t.summary || "entry"}`,
    kicker: t.title.toUpperCase(),
    submitLabel: editing ? "Save" : "Add",
    fields,
    onSubmit: values => {
      const cleaned = {};
      t.fields.forEach(f => { cleaned[f.name] = f.type === "number" ? (values[f.name] === "" || values[f.name] === undefined ? "" : Number(values[f.name])) : String(values[f.name] ?? "").trim(); });
      if (!cleaned[t.fields[0].name]) { ctx.showToast("Add a name or title first."); return; }
      const st = tracker(t.id);
      if (editing) { Object.assign(item, cleaned); }
      else {
        if (t.weekly) {
          const wk = weekKeyOf();
          if (st.items.filter(i => i.week === wk).length >= (t.cap || 99)) { ctx.showToast(`That's all ${t.cap} for this week.`); return; }
          cleaned.week = wk;
        }
        st.items.push({ id: uid("it"), done: false, created: todayKey(), ...cleaned });
      }
      ctx.closeModal();
      changed();
    }
  });
}

function targetModal(t) {
  const st = tracker(t.id);
  ctx.openModal({
    title: "Savings target", kicker: "YOUR NUMBER", submitLabel: "Save target",
    fields: [{ name: "target", label: "Target amount", type: "number", min: 0, step: "1", value: st.target ?? "" }],
    onSubmit: values => { const n = Number(values.target); st.target = n > 0 ? n : undefined; ctx.closeModal(); changed(); }
  });
}

function missionModal() {
  const st = tracker("mission");
  const m = st.log[todayKey()] || {};
  ctx.openModal({
    title: "Today's mission", kicker: "ONE THING TODAY", submitLabel: "Save mission",
    fields: [{ name: "text", label: "Mission", value: m.text || "", full: true, placeholder: "The one thing that makes today a win" }],
    onSubmit: values => {
      const text = String(values.text || "").trim();
      if (!text) { ctx.showToast("Write the mission first."); return; }
      st.log[todayKey()] = { text, done: Boolean(m.done) };
      ctx.closeModal(); changed();
    }
  });
}

function findItem(t, id) { return tracker(t).items.find(i => i.id === id); }


// ---------- Monthly execution dashboard ----------

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const PLAN_MONTHS = ["2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07", "2027-08", "2027-09", "2027-10", "2027-11", "2027-12"];
let planMonth = "2027-01";

// The commitments from the January plan. Each is counted from your activity where a tracker exists.
export const COMMITMENTS = [
  { id: "skincare", label: "Skincare consistency", target: 80, unit: "%", source: "skincare" },
  { id: "outfits", label: "Polished outfits assembled", target: 15, source: "outfits" },
  { id: "sessions", label: "Focused execution sessions", target: 20, source: "sessions" },
  { id: "bnpl", label: "New discretionary BNPL purchases", target: 0, source: "bnpl", lowerIsBetter: true },
  { id: "reviews", label: "Financial reviews", target: 4, source: "reviews" },
  { id: "mbmPosts", label: "Made by Mina marketing posts", target: 12, source: "mbmPosts" },
  { id: "contacts", label: "Potential customer contacts", target: 20, source: "contacts" },
  { id: "orders", label: "Made by Mina paid orders", target: 5, source: "manual" },
  { id: "episodes", label: "Pierre Has a Point episodes", target: 4, source: "manual" },
  { id: "solo", label: "Intentional solo experiences", target: 1, source: "solo" },
  { id: "ceo", label: "Monthly CEO reviews", target: 1, source: "ceo" }
];

const JAN_MISSIONS = [
  { label: "Prepare for the reset", range: "January 1–3" },
  { label: "Establish the systems", range: "January 4–10" },
  { label: "Build consistency", range: "January 11–17" },
  { label: "Generate momentum", range: "January 18–24" },
  { label: "Finish and reflect", range: "January 25–31" }
];

const monthLabel = mk => `${MONTH_NAMES[Number(mk.slice(5)) - 1]} ${mk.slice(0, 4)}`;
const daysIn = mk => new Date(Number(mk.slice(0, 4)), Number(mk.slice(5)), 0).getDate();
const inMonth = (key, mk) => typeof key === "string" && key.startsWith(mk);

function plan(mk) {
  if (!data.plans[mk]) {
    data.plans[mk] = {
      targets: Object.fromEntries(COMMITMENTS.map(c => [c.id, c.target])),
      manual: {},
      missions: mk === "2027-01" ? JAN_MISSIONS.map(m => ({ ...m, done: false, note: "" })) : []
    };
  }
  return data.plans[mk];
}

// Current value for one commitment in the chosen month.
function commitmentValue(c, mk, p) {
  const items = id => tracker(id).items;
  switch (c.source) {
    case "skincare": {
      const log = tracker("skincare").log;
      const full = Array.from({ length: daysIn(mk) }, (_, i) => `${mk}-${String(i + 1).padStart(2, "0")}`)
        .filter(d => log[d]?.am && log[d]?.pm).length;
      return { value: Math.round((full / daysIn(mk)) * 100), detail: `${full} of ${daysIn(mk)} full days` };
    }
    case "outfits": { const n = items("outfits").filter(i => i.done && inMonth(i.created, mk)).length; return { value: n }; }
    case "sessions": { const n = items("sessions").filter(i => inMonth(i.date, mk)).length; return { value: n }; }
    case "bnpl": { const n = items("bnpl").filter(i => inMonth(i.created, mk)).length; return { value: n }; }
    case "reviews": {
      const log = tracker("weeklyReview").log;
      const n = Object.keys(log).filter(wk => log[wk]?.done && inMonth(wk, mk)).length;
      return { value: n };
    }
    case "mbmPosts": { const n = items("calendar").filter(i => i.brand === "Made by Mina" && i.done && inMonth(i.date, mk)).length; return { value: n }; }
    case "contacts": { const n = items("outreach").filter(i => inMonth(i.date, mk)).length; return { value: n }; }
    case "solo": { const n = items("solo").filter(i => inMonth(i.date, mk)).length; return { value: n }; }
    case "ceo": { const n = data.reflections.filter(r => r.type === "monthly" && r.period === monthLabel(mk)).length; return { value: n }; }
    case "manual": return { value: Number(p.manual[c.id]) || 0 };
    default: return { value: 0 };
  }
}

function commitmentRow(c, mk, p) {
  const target = Number(p.targets[c.id] ?? c.target);
  const { value, detail } = commitmentValue(c, mk, p);
  let pct, ok, text;
  if (c.lowerIsBetter) {
    ok = value <= target;
    pct = ok ? 100 : 0;
    text = `${value} (keep at ${target} or fewer)`;
  } else {
    pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 100;
    ok = value >= target;
    text = c.unit === "%" ? `${value}% of ${target}%` : `${value} of ${target}`;
  }
  const manual = c.source === "manual" ? `<button class="btn btn-secondary btn-small" data-e="manual-set" data-m="${c.id}" type="button">Update</button>` : "";
  return `
    <div class="er-commit ${ok ? "is-met" : ""}">
      <div class="er-commit-top"><strong>${esc(c.label)}</strong><span class="er-q-meta">${esc(text)}${detail ? ` · ${esc(detail)}` : ""}</span></div>
      <div class="er-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
      ${manual}
    </div>`;
}

function missionRow(m, i) {
  return `
    <li class="er-item ${m.done ? "is-done" : ""}">
      <div class="er-item-top"><strong class="${m.done ? "is-done-text" : ""}">${esc(m.label)}</strong><span class="form-hint">${esc(m.range || "")}</span></div>
      ${m.note ? `<p class="er-line">${esc(m.note)}</p>` : ""}
      <div class="er-item-foot">
        <label class="check-row er-item-check"><input type="checkbox" data-e="mission-toggle" data-i="${i}" ${m.done ? "checked" : ""} /><span>Complete</span></label>
        <span class="er-item-tools">
          <button class="btn btn-secondary btn-small" data-e="mission-edit" data-i="${i}" type="button">Edit</button>
          <button class="btn btn-secondary btn-small" data-e="mission-del" data-i="${i}" type="button">Delete</button>
        </span>
      </div>
    </li>`;
}

function januaryHtml() {
  const mk = planMonth;
  const p = plan(mk);
  const monthSelect = `<select class="select-control" data-e="plan-month" aria-label="Plan month">${PLAN_MONTHS.map(m => `<option value="${m}" ${m === mk ? "selected" : ""}>${monthLabel(m)}</option>`).join("")}</select>`;
  const done = p.missions.filter(m => m.done).length;
  return `
    <article class="er-card er-dashboard">
      <div class="er-card-head">
        <div><p class="section-kicker">MONTHLY EXECUTION DASHBOARD</p><h3>${esc(monthLabel(mk))} plan</h3></div>
        <div class="inline-actions">${monthSelect}<button class="btn btn-secondary btn-small" data-e="targets-edit" type="button">Edit targets</button></div>
      </div>
      <p class="form-hint">Bars fill from what you've logged in your trackers. Items with no tracker use a manual count.</p>
      <div class="er-commits">${COMMITMENTS.map(c => commitmentRow(c, mk, p)).join("")}</div>
      <p class="section-kicker">MISSIONS · ${done}/${p.missions.length} COMPLETE</p>
      ${p.missions.length ? `<ul class="er-items">${p.missions.map(missionRow).join("")}</ul>` : `<p class="form-hint">No missions for ${esc(monthLabel(mk))} yet.</p>`}
      <button class="btn btn-soft btn-small er-add" data-e="mission-add" type="button">＋ Add mission</button>
    </article>`;
}

function targetsModal() {
  const p = plan(planMonth);
  ctx.openModal({
    title: `${monthLabel(planMonth)} targets`, kicker: "SET YOUR NUMBERS", submitLabel: "Save targets",
    fields: COMMITMENTS.map(c => ({ name: c.id, label: c.label, type: "number", min: 0, step: "1", value: p.targets[c.id] ?? c.target })),
    onSubmit: values => {
      COMMITMENTS.forEach(c => { const n = Number(values[c.id]); if (Number.isFinite(n) && n >= 0) p.targets[c.id] = n; });
      ctx.closeModal(); changed();
    }
  });
}

function manualModal(id) {
  const c = COMMITMENTS.find(x => x.id === id);
  const p = plan(planMonth);
  ctx.openModal({
    title: c.label, kicker: "MANUAL COUNT", submitLabel: "Save",
    fields: [{ name: "value", label: "Count so far this month", type: "number", min: 0, step: "1", value: p.manual[id] ?? 0 }],
    onSubmit: values => { const n = Math.max(0, Math.round(Number(values.value) || 0)); p.manual[id] = n; ctx.closeModal(); changed(); }
  });
}

function planMissionModal(index = null) {
  const p = plan(planMonth);
  const m = index === null ? null : p.missions[index];
  ctx.openModal({
    title: m ? "Edit mission" : "New mission", kicker: monthLabel(planMonth).toUpperCase(), submitLabel: m ? "Save" : "Add",
    fields: [
      { name: "label", label: "Mission", value: m?.label || "", full: true, placeholder: "What this stretch is for" },
      { name: "range", label: "Dates", value: m?.range || "", required: false, placeholder: "e.g. January 4–10" },
      { name: "note", label: "Notes", type: "textarea", value: m?.note || "", full: true, required: false }
    ],
    onSubmit: values => {
      const label = String(values.label || "").trim();
      if (!label) { ctx.showToast("Name the mission first."); return; }
      const rec = { label, range: String(values.range || "").trim(), note: String(values.note || "").trim(), done: m?.done || false };
      if (m) Object.assign(m, rec); else p.missions.push(rec);
      ctx.closeModal(); changed();
    }
  });
}

export const BINGO_BOARDS = [
  {
    "id": "yearly",
    "title": "2027 Bingo",
    "subtitle": "Yearly goals",
    "rows": [
      [
        "Listen to at least 4 audiobooks",
        "Do at least 24 orders for MBM",
        "Update work portfolio",
        "Bring credit score above 650",
        "Go on at least two trips"
      ],
      [
        "Post weekly to all social medias",
        "Launch itsmadebymina website and IG",
        "Keep LinkedIn updated",
        "Buy a house",
        "Consistently complete skin care routine"
      ],
      [
        "Book 4 resort passes (1 per quarter)",
        "Have at least $2000 in side business revenue",
        "FREE",
        "Remove all items from collections",
        "Do at least 3 community events"
      ],
      [
        "Become PMP certified",
        "Make at least 12 TPT products",
        "Complete a work wardrobe refresh",
        "Pay off all credit cards",
        "Go on at least 4 solo day dates"
      ],
      [
        "Complete at least 4 Coursera certifications",
        "Create the MTM canvas page",
        "Declutter home (closet and restroom)",
        "Have at least $2000 emergency savings",
        "Entertain at least one meaningful relationship"
      ]
    ]
  },
  {
    "id": "q1",
    "title": "Quarter One Bingo",
    "subtitle": "January – March 2027",
    "rows": [
      [
        "Launch EndoChat Substack",
        "Do at least one resort pass",
        "Complete 1 Coursera course",
        "Create a consistent meal plan schedule/plan",
        "Post to YouTube 2 times per month"
      ],
      [
        "Complete MBM website",
        "Go on a solo lunch date",
        "Create 3 TPT products",
        "Go on at least 3 dates",
        "Batch content once a week"
      ],
      [
        "Complete 9 orders for MBM",
        "Take an outdoor walk in a park",
        "FREE",
        "Plan 2 girlfriend outings",
        "Log 50 miles of running"
      ],
      [
        "Consistent weekly post to MBM Instagram",
        "Attend one community event",
        "Create 5 listings on Etsy",
        "Go out on one solo trip during Spring Break",
        "Stretch / log 12 workouts"
      ],
      [
        "Complete MTM canvas page",
        "Complete 1 audiobook",
        "Create MTM canvas page",
        "Establish skincare routine",
        "Complete quarterly reflection and planning for next quarter"
      ]
    ]
  }
];

const BINGO_COLS = ["B", "I", "N", "G", "O"];
const BINGO_LINES = [
  ...[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4].map(c => r * 5 + c)),
  ...[0, 1, 2, 3, 4].map(c => [0, 1, 2, 3, 4].map(r => r * 5 + c)),
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20]
];

function bingoState(boardId) {
  if (!data.bingo[boardId]) data.bingo[boardId] = { marks: {} };
  return data.bingo[boardId];
}

function bingoCount(board) {
  const st = bingoState(board.id);
  const squares = board.rows.flat();
  const done = squares.filter((t, i) => t !== "FREE" && st.marks[i]?.done).length;
  const total = squares.filter(t => t !== "FREE").length;
  const isDone = i => squares[i] === "FREE" || Boolean(st.marks[i]?.done);
  const lines = BINGO_LINES.filter(line => line.every(isDone));
  return { done, total, lines, litSquares: new Set(lines.flat()) };
}

function bingoBoardHtml(board) {
  const st = bingoState(board.id);
  const { done, total, lines, litSquares } = bingoCount(board);
  const cells = board.rows.flat().map((text, i) => {
    if (text === "FREE") return `<div class="er-bingo-cell is-free ${litSquares.has(i) ? "is-lit" : ""}">FREE</div>`;
    const mark = st.marks[i];
    return `<button class="er-bingo-cell ${mark?.done ? "is-done" : ""} ${litSquares.has(i) ? "is-lit" : ""}" data-e="bingo-square" data-b="${board.id}" data-i="${i}" type="button" aria-pressed="${mark?.done ? "true" : "false"}">
        <span>${esc(text)}</span>${mark?.done && mark.date ? `<small>${esc(niceDate(mark.date))}</small>` : ""}
      </button>`;
  }).join("");
  const header = BINGO_COLS.map(c => `<div class="er-bingo-head">${c}</div>`).join("");
  return `
    <article class="er-card">
      <div class="er-card-head">
        <div><p class="section-kicker">${esc(board.subtitle.toUpperCase())}</p><h3>${esc(board.title)}</h3></div>
        <span class="er-q-meta">${done}/${total} done${lines.length ? ` · ${lines.length} line${lines.length === 1 ? "" : "s"} · BINGO!` : ""}</span>
      </div>
      <div class="er-bingo">${header}${cells}</div>
    </article>`;
}

function bingoHtml() {
  return `
    <section class="er-bingos" aria-label="2027 bingo boards">
      <p class="section-kicker">2027 BINGO BOARDS</p>
      ${BINGO_BOARDS.map(bingoBoardHtml).join("")}
    </section>`;
}

function bingoSquareModal(boardId, index) {
  const board = BINGO_BOARDS.find(b => b.id === boardId);
  const text = board.rows.flat()[index];
  const mark = bingoState(boardId).marks[index] || {};
  ctx.openModal({
    title: text, kicker: board.title.toUpperCase(), submitLabel: "Save",
    fields: [
      { name: "status", label: "Status", type: "select", options: ["Not yet", "Done"], value: mark.done ? "Done" : "Not yet" },
      { name: "date", label: "Date completed", type: "date", value: mark.date || todayKey(), required: false },
      { name: "note", label: "Proof or notes", type: "textarea", full: true, value: mark.note || "", required: false, placeholder: "Link, receipt, or where the proof lives" }
    ],
    onSubmit: values => {
      const st = bingoState(boardId);
      st.marks[index] = { done: values.status === "Done", date: values.date || "", note: String(values.note || "").trim() };
      ctx.closeModal(); changed();
    }
  });
}

// The whole Ermina 2027 block, placed inside the Vision page.
export function erminaHtml(resolveImage = src => src || "") {
  imgUrl = resolveImage;
  return `
    <section class="er-section" aria-label="Project Ermina 2027">
      ${identityHtml()}
      ${wheelHtml()}
      <div class="er-quarters">
        <p class="section-kicker">QUARTERLY TRANSFORMATION ROADMAP</p>
        ${ERMINA_QUARTERS.map(quarterHtml).join("")}
      </div>
      ${reflectionsHtml()}
      ${victoryHtml()}
      <div class="er-pillars"><p class="section-kicker">FOUR TRANSFORMATION PILLARS</p>${pillarsHtml()}</div>
      ${januaryHtml()}
      ${bingoHtml()}
      ${commandmentsHtml()}
    </section>`;
}

// Wire up clicks and attach the context from app.js. Call once at startup.
export function mountErmina(context) {
  ctx = { ...ctx, ...context };
  document.addEventListener("click", event => {
    const el = event.target.closest("[data-e]");
    if (!el || el.tagName === "INPUT") return;
    const action = el.dataset.e;
    if (action === "checkin") { checkinModal(); return; }
    if (action === "outcome") { outcomeModal(ERMINA_QUARTERS.find(q => q.key === el.dataset.q), Number(el.dataset.i)); return; }
    if (action === "tr-add") { const t = TRACKER_BY_ID[el.dataset.t]; if (t) trackerModal(t); return; }
    if (action === "tr-edit") { const t = TRACKER_BY_ID[el.dataset.t]; const item = t && findItem(t.id, el.dataset.x); if (item) trackerModal(t, item); return; }
    if (action === "tr-del") {
      const st = tracker(el.dataset.t); const item = st.items.find(i => i.id === el.dataset.x);
      if (!item || !window.confirm("Delete this entry?")) return;
      st.items = st.items.filter(i => i.id !== item.id); changed(); return;
    }
    if (action === "tr-target") { const t = TRACKER_BY_ID[el.dataset.t]; if (t) targetModal({ id: t.id }); return; }
    if (action === "tr-slot") {
      const st = tracker(el.dataset.t); const day = st.log[el.dataset.d] || {};
      day[el.dataset.k] = !day[el.dataset.k]; st.log[el.dataset.d] = day; changed(); return;
    }
    if (action === "mission-set") { missionModal(); return; }
    if (action === "bingo-square") { bingoSquareModal(el.dataset.b, Number(el.dataset.i)); return; }
    if (action === "targets-edit") { targetsModal(); return; }
    if (action === "manual-set") { manualModal(el.dataset.m); return; }
    if (action === "mission-add") { planMissionModal(); return; }
    if (action === "mission-edit") { planMissionModal(Number(el.dataset.i)); return; }
    if (action === "mission-del") {
      const p = plan(planMonth); const i = Number(el.dataset.i);
      if (!window.confirm("Delete this mission?")) return;
      p.missions.splice(i, 1); changed(); return;
    }
    if (action === "mission-done") {
      const st = tracker("mission"); const m = st.log[todayKey()]; if (!m) return;
      m.done = !m.done; changed(); return;
    }
    if (action === "ref-new") { reflectionModal(); return; }
    if (action === "ref-open") { reflectionModal(data.reflections.find(r => r.id === el.dataset.id)); return; }
    if (action === "vic-add") { victoryModal(); return; }
    if (action === "vic-edit") { victoryModal(data.victories.find(v => v.id === el.dataset.id)); return; }
    if (action === "vic-photo") {
      const victory = data.victories.find(v => v.id === el.dataset.id);
      if (!victory) return;
      ctx.imagePicker({ title: "Victory photo", kicker: "VICTORY BOARD", current: victory.photo || "", onDone: src => { victory.photo = src; changed(); } });
      return;
    }
    if (action === "vic-del") {
      const victory = data.victories.find(v => v.id === el.dataset.id);
      if (!victory || !window.confirm(`Delete “${victory.title}” from your victory board?`)) return;
      data.victories = data.victories.filter(v => v.id !== victory.id);
      changed();
      return;
    }
  });
  document.addEventListener("change", event => {
    const el = event.target;
    if (el.dataset?.e === "plan-month") { planMonth = el.value; ctx.render(); return; }
    if (el.dataset?.e === "mission-toggle") {
      const p = plan(planMonth); const m = p.missions[Number(el.dataset.i)];
      if (m) { m.done = el.checked; changed(); }
      return;
    }
    if (el.dataset?.e === "tr-done") {
      const item = findItem(el.dataset.t, el.dataset.x);
      if (item) { item.done = el.checked; changed(); }
      return;
    }
    if (el.dataset?.e !== "task") return;
    const q = data.quarters[el.dataset.q];
    if (!q) return;
    q.done[Number(el.dataset.i)] = el.checked;
    changed();
  });
}

// Used by tests and by the app when it needs the saved data.
export function erminaData() { return data; }
