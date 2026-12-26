// Travel: trips with itinerary, packing list, bookings, a budget tied to the "Travel and joy" fund (view only), and a journal.
import { createDocStore, esc, uid, money, niceDate } from "./docstore.js";

const PACKING_STARTER = ["Passport or ID", "Chargers and power bank", "Medications", "Toiletries", "Sunscreen", "Outfits for each day", "Swimsuit", "Comfortable shoes", "Headphones", "Travel documents and confirmations"];

const SECTIONS = {
  itinerary: { title: "Itinerary", add: "Add to itinerary", fields: [
    { name: "date", label: "Date", type: "date" }, { name: "time", label: "Time", required: false, placeholder: "e.g. 9:30 AM" },
    { name: "text", label: "What's happening", full: true }] },
  packing: { title: "Packing list", add: "Add item", fields: [{ name: "item", label: "Item", full: true }] },
  bookings: { title: "Bookings", add: "Add booking", fields: [
    { name: "type", label: "Type", type: "select", options: ["Flight", "Hotel", "Rental car", "Tour or activity", "Resort pass", "Train or transfer", "Other"] },
    { name: "provider", label: "Provider", required: false },
    { name: "confirmation", label: "Confirmation number", required: false },
    { name: "date", label: "Date", type: "date", required: false },
    { name: "cost", label: "Cost", type: "number", min: 0, step: "0.01", required: false }] },
  expenses: { title: "Spending", add: "Add spending", fields: [
    { name: "text", label: "What for", full: true }, { name: "amount", label: "Amount", type: "number", min: 0, step: "0.01" }] },
  journal: { title: "Trip journal", add: "Add entry", fields: [
    { name: "date", label: "Date", type: "date" }, { name: "text", label: "Entry", type: "textarea", full: true }] }
};
const MONEY_KEYS = new Set(["cost", "amount"]);

const defaults = () => ({ trips: [] });
const normalize = saved => ({
  trips: Array.isArray(saved?.trips) ? saved.trips.map(t => ({
    id: t.id, name: t.name || "Trip", place: t.place || "", start: t.start || "", end: t.end || "", budget: Number(t.budget) || 0,
    itinerary: t.itinerary || [], packing: t.packing || [], bookings: t.bookings || [], expenses: t.expenses || [], journal: t.journal || []
  })) : []
});

const store = createDocStore("travel", defaults, normalize);
let ctx = { render: () => {}, openModal: () => {}, closeModal: () => {}, showToast: () => {} };

export const loadTravel = () => store.load();
export const refreshTravel = () => store.refresh();
const data = () => store.get();
const changed = () => { store.save(() => ctx.showToast("Couldn't save Travel. Check your connection.")); ctx.render(); };

// Remember which trips are open, so a re-render does not close them.
const openState = {};
const openAttr = key => (key in openState ? openState[key] : false) ? "open" : "";
document.addEventListener("toggle", event => {
  const el = event.target;
  if (el?.tagName === "DETAILS" && el.dataset?.k) openState[el.dataset.k] = el.open;
}, true);

const tripById = id => data().trips.find(t => t.id === id);
const spentOn = trip => trip.bookings.reduce((s, b) => s + (Number(b.cost) || 0), 0) + trip.expenses.reduce((s, x) => s + (Number(x.amount) || 0), 0);

function budgetLine(trip, fund) {
  const spent = spentOn(trip);
  const pct = trip.budget ? Math.min(100, Math.round((spent / trip.budget) * 100)) : 0;
  return `
    <div class="tv-budget">
      <div class="tv-row"><span>Planned</span><strong>${money(trip.budget)}</strong></div>
      <div class="tv-row"><span>Spent so far</span><strong>${money(spent)}</strong></div>
      ${trip.budget ? `<div class="tv-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>` : `<p class="tv-hint">Set a planned budget to see how much is left.</p>`}
      ${fund ? `<p class="tv-hint">Travel and joy fund: ${money(fund.saved)} of ${money(fund.target)} saved (view only, shown for reference).</p>` : ""}
    </div>`;
}

function rowHtml(trip, key, row) {
  const f = SECTIONS[key].fields;
  const main = key === "packing" ? row.item : key === "expenses" ? row.text : key === "bookings" ? `${row.type}${row.provider ? ` · ${row.provider}` : ""}` : key === "journal" ? niceDate(row.date) : key === "itinerary" ? `${row.time ? `${row.time} · ` : ""}${row.text}` : "";
  const sub = key === "itinerary" ? niceDate(row.date) : key === "bookings" ? [row.confirmation && `Conf. ${row.confirmation}`, row.date && niceDate(row.date), row.cost && money(row.cost)].filter(Boolean).join(" · ") : key === "expenses" ? money(row.amount) : key === "journal" ? row.text : "";
  const check = key === "packing" ? `<label class="check-row tv-check"><input type="checkbox" data-tr="pack-toggle" data-t="${esc(trip.id)}" data-x="${esc(row.id)}" ${row.packed ? "checked" : ""} /><span class="${row.packed ? "is-done-text" : ""}">Packed</span></label>` : "";
  return `
    <li class="tv-row-item ${key === "packing" && row.packed ? "is-done" : ""}">
      <div class="tv-main"><strong class="${key === "packing" && row.packed ? "is-done-text" : ""}">${esc(main)}</strong>${sub ? `<span class="tv-meta">${esc(sub)}</span>` : ""}</div>
      <span class="tv-tools">${check}
        <button class="btn btn-secondary btn-small" data-tr="row-edit" data-t="${esc(trip.id)}" data-s="${key}" data-x="${esc(row.id)}" type="button">Edit</button>
        <button class="btn btn-secondary btn-small" data-tr="row-del" data-t="${esc(trip.id)}" data-s="${key}" data-x="${esc(row.id)}" type="button">Delete</button>
      </span>
    </li>`;
}

function sectionHtml(trip, key) {
  const sec = SECTIONS[key];
  const rows = trip[key];
  const starter = key === "packing" && !rows.length ? `<button class="btn btn-soft btn-small" data-tr="pack-starter" data-t="${esc(trip.id)}" type="button">Start from a packing list</button>` : "";
  const sorted = key === "itinerary" ? [...rows].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)) : rows;
  return `
    <div class="tv-section">
      <div class="tv-section-head"><h4>${sec.title}${rows.length ? ` <span class="tv-meta">${rows.length}</span>` : ""}</h4>
        <span class="tv-tools">${starter}<button class="btn btn-soft btn-small" data-tr="row-add" data-t="${esc(trip.id)}" data-s="${key}" type="button">＋ ${sec.add}</button></span></div>
      ${sorted.length ? `<ul class="tv-list">${sorted.map(r => rowHtml(trip, key, r)).join("")}</ul>` : `<p class="tv-hint">Nothing here yet.</p>`}
    </div>`;
}

function tripHtml(trip, fund) {
  const dates = trip.start ? `${niceDate(trip.start)}${trip.end && trip.end !== trip.start ? ` – ${niceDate(trip.end)}` : ""}` : "Dates not set";
  return `
    <details class="tv-trip" data-k="trip-${esc(trip.id)}" ${openAttr(`trip-${trip.id}`)}>
      <summary>
        <span class="tv-trip-title">${esc(trip.name)}</span>
        <span class="tv-meta">${esc(trip.place || "")}${trip.place ? " · " : ""}${esc(dates)}</span>
      </summary>
      <div class="tv-trip-body">
        <div class="tv-trip-tools">
          <button class="btn btn-secondary btn-small" data-tr="trip-edit" data-t="${esc(trip.id)}" type="button">Edit trip</button>
          <button class="btn btn-secondary btn-small" data-tr="trip-del" data-t="${esc(trip.id)}" type="button">Delete trip</button>
        </div>
        ${budgetLine(trip, fund)}
        ${["itinerary", "packing", "bookings", "expenses", "journal"].map(k => sectionHtml(trip, k)).join("")}
      </div>
    </details>`;
}

// fund: { name, saved, target } for the "Travel and joy" fund, or null.
export function travelHtml(fund = null) {
  const trips = [...data().trips].sort((a, b) => String(a.start || "9999").localeCompare(String(b.start || "9999")));
  return `
    <section class="tv-section-wrap" aria-label="Trips">
      <article class="tv-card">
        <div class="tv-head">
          <div><p class="section-kicker">TRIPS</p><h3>Plan the trip, then enjoy it</h3></div>
          <button class="btn btn-primary btn-small" data-tr="trip-add" type="button">＋ New trip</button>
        </div>
        ${trips.length ? trips.map(t => tripHtml(t, fund)).join("") : `<p class="tv-hint">Add a trip to plan its itinerary, packing list, bookings, and budget. Your Travel and joy fund shows here for reference.</p>`}
      </article>
    </section>`;
}

function tripModal(trip = null) {
  const editing = Boolean(trip);
  ctx.openModal({
    title: editing ? "Edit trip" : "New trip", kicker: "TRAVEL", submitLabel: editing ? "Save" : "Add trip",
    fields: [
      { name: "name", label: "Trip name", value: trip?.name || "", full: true, placeholder: "e.g. Spring Break" },
      { name: "place", label: "Where", value: trip?.place || "", required: false },
      { name: "start", label: "Start", type: "date", value: trip?.start || "", required: false },
      { name: "end", label: "End", type: "date", value: trip?.end || "", required: false },
      { name: "budget", label: "Planned budget", type: "number", min: 0, step: "0.01", value: trip?.budget || "", required: false }
    ],
    onSubmit: values => {
      const name = String(values.name || "").trim();
      if (!name) { ctx.showToast("Name the trip first."); return; }
      const rec = { name, place: String(values.place || "").trim(), start: values.start || "", end: values.end || "", budget: Number(values.budget) || 0 };
      if (editing) Object.assign(trip, rec);
      else data().trips.push({ id: uid("trip"), ...rec, itinerary: [], packing: [], bookings: [], expenses: [], journal: [] });
      ctx.closeModal(); changed();
    }
  });
}

function rowModal(trip, key, row = null) {
  const sec = SECTIONS[key];
  const editing = Boolean(row);
  ctx.openModal({
    title: editing ? `Edit ${sec.title.toLowerCase()}` : sec.add, kicker: trip.name.toUpperCase(), submitLabel: editing ? "Save" : "Add",
    fields: sec.fields.map(f => {
      const value = editing ? (row[f.name] ?? "") : (f.type === "date" ? (f.name === "date" ? (trip.start || "") : "") : f.type === "select" ? f.options[0] : "");
      return { ...f, value };
    }),
    onSubmit: values => {
      const rec = {};
      sec.fields.forEach(f => {
        const v = values[f.name];
        rec[f.name] = MONEY_KEYS.has(f.name) ? (v === "" || v === undefined ? 0 : Number(v)) : String(v ?? "").trim();
      });
      const firstField = sec.fields[0].name;
      if (!rec[firstField] && key !== "bookings") { ctx.showToast("Fill in the first field."); return; }
      if (editing) Object.assign(row, rec);
      else trip[key].push({ id: uid(key), ...(key === "packing" ? { packed: false } : {}), ...rec });
      ctx.closeModal(); changed();
    }
  });
}

const PACKING_KEYS = ["itinerary", "packing", "bookings", "expenses", "journal"];

export function mountTravel(context) {
  ctx = { ...ctx, ...context };
  document.addEventListener("click", event => {
    const el = event.target.closest("[data-tr]");
    if (!el || el.tagName === "INPUT") return;
    const action = el.dataset.tr;
    const trip = tripById(el.dataset.t);
    const key = el.dataset.s;
    if (action === "trip-add") { tripModal(); return; }
    if (action === "trip-edit" && trip) { tripModal(trip); return; }
    if (action === "trip-del" && trip) {
      if (!window.confirm(`Delete “${trip.name}” and everything in it?`)) return;
      data().trips = data().trips.filter(t => t.id !== trip.id); changed(); return;
    }
    if (action === "row-add" && trip && PACKING_KEYS.includes(key)) { rowModal(trip, key); return; }
    if (action === "row-edit" && trip && PACKING_KEYS.includes(key)) {
      const row = trip[key].find(r => r.id === el.dataset.x);
      if (row) rowModal(trip, key, row);
      return;
    }
    if (action === "row-del" && trip && PACKING_KEYS.includes(key)) {
      if (!window.confirm("Delete this?")) return;
      trip[key] = trip[key].filter(r => r.id !== el.dataset.x); changed(); return;
    }
    if (action === "pack-starter" && trip) {
      trip.packing = PACKING_STARTER.map(item => ({ id: uid("pack"), item, packed: false }));
      changed(); return;
    }
  });
  document.addEventListener("change", event => {
    const el = event.target;
    if (el.dataset?.tr !== "pack-toggle") return;
    const trip = tripById(el.dataset.t);
    const row = trip?.packing.find(r => r.id === el.dataset.x);
    if (row) { row.packed = el.checked; changed(); }
  });
}

export const allTrips = () => data().trips;
