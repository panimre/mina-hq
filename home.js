// Home: recurring chores, a weekly cleaning grid, important contacts, and a household inventory.
// Shown on the Home page. Saved in its own private document ("home") so the other data stays small.
import { loadDoc, saveDoc, isNewer } from "./db.js";

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));
const uid = p => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const dateKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayKey = () => dateKey(new Date());
const addDays = (key, n) => { const [y, m, d] = key.split("-").map(Number); return dateKey(new Date(y, m - 1, d + n, 12)); };
const niceDate = key => key ? new Date(key + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
const weekStart = (key = todayKey()) => { const [y, m, d] = key.split("-").map(Number); const dt = new Date(y, m - 1, d, 12); dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7)); return dateKey(dt); };

export const CHORE_FREQUENCIES = [["daily", "Every day", 1], ["days", "Certain days", 1], ["weekly", "Every week", 7], ["monthly", "Every month", 30], ["quarterly", "Every quarter", 91]];
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
// Mon = 0 … Sun = 6, matching the weekday picker.
const weekdayIndex = key => { const [y, m, d] = key.split("-").map(Number); return (new Date(y, m - 1, d, 12).getDay() + 6) % 7; };

// Chores that fall on a given day: every-day chores, plus certain-days chores scheduled for that weekday.
export function dailyChoresOn(key) {
  return data.chores.filter(c => c.freq === "daily" || (c.freq === "days" && (c.days || []).includes(weekdayIndex(key))));
}
const FREQ_DAYS = Object.fromEntries(CHORE_FREQUENCIES.map(([k, , n]) => [k, n]));
const FREQ_LABEL = Object.fromEntries(CHORE_FREQUENCIES.map(([k, l]) => [k, l]));
const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DEFAULT_ROOMS = ["Kitchen", "Bathrooms", "Bedrooms", "Living room", "Laundry", "Entry"];
const INVENTORY_ROOMS = ["Kitchen", "Bathrooms", "Bedrooms", "Living room", "Laundry", "Garage / storage", "Other"];
const CONTACT_ROLES = ["Plumber", "Electrician", "HVAC", "Handyman", "Property manager", "Insurance", "Internet / cable", "Locksmith", "Other"];

function defaults() {
  return {
    chores: [],          // { id, title, freq, lastDone }
    cleaning: { rooms: DEFAULT_ROOMS.map(name => ({ id: uid("room"), name })), log: {} }, // log[date][roomId] = true
    contacts: [],        // { id, name, role, phone, email, notes }
    inventory: []        // { id, item, room, qty, value, bought, warranty, notes }
  };
}

let data = defaults();
let remoteAt = "";
let loaded = false;
let saveTimer = null;
let inFlight = 0;
let ctx = { render: () => {}, openModal: () => {}, closeModal: () => {}, showToast: () => {}, onChange: () => {} };

function normalize(saved) {
  const base = defaults();
  return {
    chores: Array.isArray(saved?.chores) ? saved.chores : [],
    cleaning: {
      rooms: Array.isArray(saved?.cleaning?.rooms) && saved.cleaning.rooms.length ? saved.cleaning.rooms : base.cleaning.rooms,
      log: saved?.cleaning?.log && typeof saved.cleaning.log === "object" ? saved.cleaning.log : {}
    },
    contacts: Array.isArray(saved?.contacts) ? saved.contacts : [],
    inventory: Array.isArray(saved?.inventory) ? saved.inventory : []
  };
}

export async function loadHome() {
  try {
    const doc = await loadDoc("home");
    if (doc?.data) { data = normalize(doc.data); remoteAt = doc.updated_at || ""; }
  } catch (err) { console.warn("Home data not loaded", err); }
  loaded = true;
}

// Pull changes made on another device. Skips while this device has unsaved edits.
export async function refreshHome() {
  if (!loaded || saveTimer || inFlight) return false;
  try {
    const doc = await loadDoc("home");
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
    try { remoteAt = await saveDoc("home", data); }
    catch (err) { ctx.showToast("Couldn't save Home. Check your connection."); }
    finally { inFlight--; }
  }, 600);
}

function changed() { persist(); ctx.render(); }

// ---------- Recurring chores ----------

// Days left until a chore is due (negative = overdue). A chore never done is due right away.
function dueIn(chore) {
  if (chore.freq === "days" || !chore.lastDone) return 0;
  const due = addDays(chore.lastDone, FREQ_DAYS[chore.freq] || 7);
  const diff = Math.round((new Date(due + "T12:00:00") - new Date(todayKey() + "T12:00:00")) / 864e5);
  return diff;
}

function choreStatus(chore) {
  if (chore.freq === "days") {
    const sched = (chore.days || []).map(i => DAY_SHORT[i]).join(", ") || "no days set";
    if (chore.lastDone === todayKey()) return { cls: "", text: `Done today · ${sched}` };
    if ((chore.days || []).includes(weekdayIndex(todayKey()))) return { cls: "is-due", text: `Due today · ${sched}` };
    return { cls: "", text: `Next on ${sched}` };
  }
  const left = dueIn(chore);
  if (!chore.lastDone) return { cls: "is-due", text: "Not done yet" };
  if (left < 0) return { cls: "is-overdue", text: `${-left} day${-left === 1 ? "" : "s"} overdue` };
  if (left === 0) return { cls: "is-due", text: "Due today" };
  return { cls: "", text: `Next due ${niceDate(addDays(chore.lastDone, FREQ_DAYS[chore.freq]))}` };
}

function choresHtml() {
  const rows = data.chores.map(c => {
    const st = choreStatus(c);
    return `
      <li class="hm-item ${st.cls}">
        <div class="hm-item-main"><strong>${esc(c.title)}</strong><span class="hm-meta">${esc(FREQ_LABEL[c.freq] || c.freq)} · ${esc(st.text)}</span></div>
        <div class="hm-item-tools">
          <button class="btn btn-soft btn-small" data-hm="chore-done" data-id="${esc(c.id)}" type="button">Done today</button>
          <button class="btn btn-secondary btn-small" data-hm="chore-edit" data-id="${esc(c.id)}" type="button">Edit</button>
          <button class="btn btn-secondary btn-small" data-hm="chore-del" data-id="${esc(c.id)}" type="button">Delete</button>
        </div>
      </li>`;
  }).join("");
  const overdue = data.chores.filter(c => c.lastDone && dueIn(c) < 0).length + data.chores.filter(c => !c.lastDone).length;
  return `
    <article class="hm-card">
      <div class="hm-head">
        <div><p class="section-kicker">RECURRING CHORES</p><h3>What comes back around</h3></div>
        <div class="hm-head-right"><span class="hm-meta">${overdue ? `${overdue} need attention` : "All caught up"}</span>
        <button class="btn btn-primary btn-small" data-hm="chore-add" type="button">＋ Add chore</button></div>
      </div>
      ${data.chores.length ? `<ul class="hm-list">${rows}</ul>` : `<p class="hm-hint">Add the chores that repeat, like trash day, filters, or the rental check-in. Each one shows when it's next due.</p>`}
    </article>`;
}

function choreModal(chore = null) {
  const editing = Boolean(chore);
  ctx.openModal({
    title: editing ? "Edit chore" : "New chore", kicker: "COMES BACK ON ITS OWN", submitLabel: editing ? "Save" : "Add chore",
    fields: [
      { name: "title", label: "Chore", value: chore?.title || "", full: true, placeholder: "e.g. Change HVAC filter" },
      { name: "freq", label: "How often", type: "select", options: CHORE_FREQUENCIES.map(([k]) => k), value: chore?.freq || "weekly" },
      { name: "days", label: "Which days (for \"Certain days\")", type: "weekdays", value: chore?.days || [] },
      { name: "lastDone", label: "Last done", type: "date", value: chore?.lastDone || "", required: false, hint: "Leave blank if it's not been done yet." }
    ],
    onSubmit: values => {
      const title = String(values.title || "").trim();
      if (!title) { ctx.showToast("Name the chore first."); return; }
      const days = [0, 1, 2, 3, 4, 5, 6].filter(i => values[`days_${i}`]);
      if (values.freq === "days" && !days.length) { ctx.showToast("Pick at least one day."); return; }
      const rec = { title, freq: values.freq, lastDone: values.lastDone || "", days: values.freq === "days" ? days : [] };
      if (editing) Object.assign(chore, rec); else data.chores.push({ id: uid("chore"), ...rec });
      ctx.closeModal(); changed();
    }
  });
}

// ---------- Cleaning grid ----------

function weekCleaningHtml() {
  const wk = weekStart();
  const days = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
  const head = WEEK_DAYS.map((d, i) => `<th scope="col" class="${days[i] === todayKey() ? "is-today" : ""}">${d}<small>${esc(niceDate(days[i]))}</small></th>`).join("");
  const rows = data.cleaning.rooms.map(room => `
      <tr>
        <th scope="row"><span>${esc(room.name)}</span>
          <button class="hm-link" data-hm="room-del" data-id="${esc(room.id)}" type="button" aria-label="Remove ${esc(room.name)}">✕</button></th>
        ${days.map(day => {
          const on = Boolean(data.cleaning.log[day]?.[room.id]);
          return `<td><button class="hm-tick ${on ? "on" : ""}" data-hm="clean" data-day="${day}" data-room="${esc(room.id)}" type="button" aria-pressed="${on ? "true" : "false"}" aria-label="${esc(room.name)} ${niceDate(day)}">${on ? "✓" : ""}</button></td>`;
        }).join("")}
      </tr>`).join("");
  const doneThisWeek = days.reduce((n, day) => n + data.cleaning.rooms.filter(r => data.cleaning.log[day]?.[r.id]).length, 0);
  const possible = days.length * data.cleaning.rooms.length;
  return `
    <article class="hm-card">
      <div class="hm-head">
        <div><p class="section-kicker">CLEANING GRID</p><h3>This week</h3></div>
        <div class="hm-head-right"><span class="hm-meta">${doneThisWeek} of ${possible} room-days</span>
        <button class="btn btn-soft btn-small" data-hm="room-add" type="button">＋ Add room</button></div>
      </div>
      <div class="hm-table-wrap"><table class="hm-grid"><thead><tr><th scope="col">Room</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>
      <p class="hm-hint">Tick a room on the day you cleaned it. The grid starts fresh each Monday, and past weeks stay saved.</p>
    </article>`;
}

// ---------- Important contacts ----------

function contactsHtml() {
  const rows = data.contacts.map(c => `
      <li class="hm-item">
        <div class="hm-item-main">
          <strong>${esc(c.name)}</strong>
          <span class="hm-meta">${esc(c.role || "")}${c.phone ? ` · <a href="tel:${esc(c.phone.replace(/[^\d+]/g, ""))}">${esc(c.phone)}</a>` : ""}${c.email ? ` · <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ""}</span>
          ${c.notes ? `<p class="hm-line">${esc(c.notes)}</p>` : ""}
        </div>
        <div class="hm-item-tools">
          <button class="btn btn-secondary btn-small" data-hm="contact-edit" data-id="${esc(c.id)}" type="button">Edit</button>
          <button class="btn btn-secondary btn-small" data-hm="contact-del" data-id="${esc(c.id)}" type="button">Delete</button>
        </div>
      </li>`).join("");
  return `
    <article class="hm-card">
      <div class="hm-head">
        <div><p class="section-kicker">IMPORTANT CONTACTS</p><h3>Who to call</h3></div>
        <button class="btn btn-primary btn-small" data-hm="contact-add" type="button">＋ Add contact</button>
      </div>
      ${data.contacts.length ? `<ul class="hm-list">${rows}</ul>` : `<p class="hm-hint">Keep the plumber, electrician, property manager, and insurance agent in one place.</p>`}
    </article>`;
}

function contactModal(contact = null) {
  const editing = Boolean(contact);
  ctx.openModal({
    title: editing ? "Edit contact" : "New contact", kicker: "IMPORTANT CONTACT", submitLabel: editing ? "Save" : "Add contact",
    fields: [
      { name: "name", label: "Name or company", value: contact?.name || "", full: true },
      { name: "role", label: "Role", type: "select", options: CONTACT_ROLES, value: contact?.role || CONTACT_ROLES[0] },
      { name: "phone", label: "Phone", value: contact?.phone || "", required: false },
      { name: "email", label: "Email", type: "email", value: contact?.email || "", required: false },
      { name: "notes", label: "Notes", type: "textarea", value: contact?.notes || "", full: true, required: false, placeholder: "Account number, hours, the best time to reach them" }
    ],
    onSubmit: values => {
      const name = String(values.name || "").trim();
      if (!name) { ctx.showToast("Add a name first."); return; }
      const rec = { name, role: values.role, phone: String(values.phone || "").trim(), email: String(values.email || "").trim(), notes: String(values.notes || "").trim() };
      if (editing) Object.assign(contact, rec); else data.contacts.push({ id: uid("contact"), ...rec });
      ctx.closeModal(); changed();
    }
  });
}

// ---------- Household inventory ----------

function inventoryHtml() {
  const byRoom = INVENTORY_ROOMS.map(room => ({ room, items: data.inventory.filter(i => (i.room || "Other") === room) })).filter(g => g.items.length);
  const groups = byRoom.map(g => `
      <div class="hm-room">
        <h4>${esc(g.room)} <span class="hm-meta">${g.items.length} item${g.items.length === 1 ? "" : "s"}</span></h4>
        <ul class="hm-list">${g.items.map(i => `
          <li class="hm-item">
            <div class="hm-item-main"><strong>${esc(i.item)}</strong>
              <span class="hm-meta">${i.qty ? `Qty ${esc(i.qty)}` : ""}${i.value ? ` · $${esc(Number(i.value).toLocaleString("en-US", { maximumFractionDigits: 2 }))}` : ""}${i.bought ? ` · bought ${esc(niceDate(i.bought))}` : ""}${i.warranty ? ` · warranty to ${esc(niceDate(i.warranty))}` : ""}</span>
              ${i.notes ? `<p class="hm-line">${esc(i.notes)}</p>` : ""}
            </div>
            <div class="hm-item-tools">
              <button class="btn btn-secondary btn-small" data-hm="inv-edit" data-id="${esc(i.id)}" type="button">Edit</button>
              <button class="btn btn-secondary btn-small" data-hm="inv-del" data-id="${esc(i.id)}" type="button">Delete</button>
            </div>
          </li>`).join("")}</ul>
      </div>`).join("");
  const total = data.inventory.reduce((s, i) => s + (Number(i.value) || 0), 0);
  return `
    <article class="hm-card">
      <div class="hm-head">
        <div><p class="section-kicker">HOUSEHOLD INVENTORY</p><h3>What's in the house</h3></div>
        <div class="hm-head-right"><span class="hm-meta">${data.inventory.length} item${data.inventory.length === 1 ? "" : "s"}${total ? ` · about $${Math.round(total).toLocaleString("en-US")}` : ""}</span>
        <button class="btn btn-primary btn-small" data-hm="inv-add" type="button">＋ Add item</button></div>
      </div>
      ${groups || `<p class="hm-hint">Record what you own, where it is, and when it's covered by a warranty. Useful for insurance and moving.</p>`}
    </article>`;
}

function inventoryModal(item = null) {
  const editing = Boolean(item);
  ctx.openModal({
    title: editing ? "Edit item" : "New item", kicker: "HOUSEHOLD INVENTORY", submitLabel: editing ? "Save" : "Add item",
    fields: [
      { name: "item", label: "Item", value: item?.item || "", full: true },
      { name: "room", label: "Room", type: "select", options: INVENTORY_ROOMS, value: item?.room || INVENTORY_ROOMS[0] },
      { name: "qty", label: "Quantity", type: "number", min: 1, step: "1", value: item?.qty || 1, required: false },
      { name: "value", label: "Approximate value", type: "number", min: 0, step: "0.01", value: item?.value || "", required: false },
      { name: "bought", label: "Bought", type: "date", value: item?.bought || "", required: false },
      { name: "warranty", label: "Warranty ends", type: "date", value: item?.warranty || "", required: false },
      { name: "notes", label: "Notes", type: "textarea", value: item?.notes || "", full: true, required: false, placeholder: "Model number, serial, where the receipt is" }
    ],
    onSubmit: values => {
      const name = String(values.item || "").trim();
      if (!name) { ctx.showToast("Name the item first."); return; }
      const rec = { item: name, room: values.room, qty: Number(values.qty) || 1, value: values.value === "" ? "" : Number(values.value), bought: values.bought || "", warranty: values.warranty || "", notes: String(values.notes || "").trim() };
      if (editing) Object.assign(item, rec); else data.inventory.push({ id: uid("inv"), ...rec });
      ctx.closeModal(); changed();
    }
  });
}

// ---------- Section ----------

export function homeHtml() {
  return `
    <section class="hm-section" aria-label="Home">
      ${choresHtml()}
      ${weekCleaningHtml()}
      ${contactsHtml()}
      ${inventoryHtml()}
    </section>`;
}

// Wire up clicks and changes. Call once at startup.
export function mountHome(context) {
  ctx = { ...ctx, ...context };
  document.addEventListener("click", event => {
    const el = event.target.closest("[data-hm]");
    if (!el || el.tagName === "INPUT") return;
    const action = el.dataset.hm;
    const id = el.dataset.id;
    if (action === "chore-add") { choreModal(); return; }
    if (action === "chore-edit") { choreModal(data.chores.find(c => c.id === id)); return; }
    if (action === "chore-done") {
      const c = data.chores.find(x => x.id === id); if (!c) return;
      c.lastDone = todayKey(); changed(); return;
    }
    if (action === "chore-del") {
      if (!window.confirm("Delete this chore?")) return;
      data.chores = data.chores.filter(c => c.id !== id); changed(); return;
    }
    if (action === "clean") {
      const day = el.dataset.day, room = el.dataset.room;
      const log = data.cleaning.log;
      log[day] = log[day] || {};
      log[day][room] = !log[day][room];
      changed(); return;
    }
    if (action === "room-add") {
      ctx.openModal({
        title: "New room", kicker: "CLEANING GRID", submitLabel: "Add room",
        fields: [{ name: "name", label: "Room or area", value: "", full: true, placeholder: "e.g. Guest room" }],
        onSubmit: values => {
          const name = String(values.name || "").trim();
          if (!name) { ctx.showToast("Name the room first."); return; }
          data.cleaning.rooms.push({ id: uid("room"), name }); ctx.closeModal(); changed();
        }
      });
      return;
    }
    if (action === "room-del") {
      if (!window.confirm("Remove this room from the grid? Past weeks keep their ticks.")) return;
      data.cleaning.rooms = data.cleaning.rooms.filter(r => r.id !== id); changed(); return;
    }
    if (action === "contact-add") { contactModal(); return; }
    if (action === "contact-edit") { contactModal(data.contacts.find(c => c.id === id)); return; }
    if (action === "contact-del") {
      if (!window.confirm("Delete this contact?")) return;
      data.contacts = data.contacts.filter(c => c.id !== id); changed(); return;
    }
    if (action === "inv-add") { inventoryModal(); return; }
    if (action === "inv-edit") { inventoryModal(data.inventory.find(i => i.id === id)); return; }
    if (action === "inv-del") {
      if (!window.confirm("Delete this item?")) return;
      data.inventory = data.inventory.filter(i => i.id !== id); changed(); return;
    }
  });
}

// For tests and the app when it needs the saved data.
export function homeData() { return data; }

// Tick a chore as done on the given day (or untick it if it's already done that day).
export function toggleDailyChore(id, key) {
  const c = data.chores.find(x => x.id === id);
  if (!c) return;
  c.lastDone = c.lastDone === key ? addDays(key, -1) : key;
  changed();
}
