// Made by Mina: Inventory (blanks) and Orders, inside Mina HQ.
// Inventory is saved privately in hq_docs "mbm-inventory".
// Orders are shared with Content Studio's Made By Mina orders table (hq_docs "content-local", key "orders-mbm"),
// so editing in either place updates both.
import { loadDoc, saveDoc } from "./db.js";

const DEFAULT_CATS = ["Apparel", "Drinkware", "Bags & Accessories", "Home & Paper"];
const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
const REASONS = { use: "Used for order", restock: "Restock", count: "Count correction", damaged: "Damaged / misprint", new: "Added", remove: "Stopped carrying" };
const ORDER_STATUSES = ["Pending", "In Progress", "Done", "Shipped"];

let ctx = null;
let inv = null;            // { styles, cats, log }
let local = null;          // content-local doc (holds orders-mbm and Content Studio's other tables)
let loaded = false, loadingP = null;
let tab = "inventory", invView = "stock", invCat = "All", invQ = "", lowOnly = false, editingGrid = null;
let orderFilter = "open";
let invTimer = null, localTimer = null;

export function mountMbm(context) { ctx = context; }
const e = v => ctx.e(v);
const money = n => "$" + (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const key = (c, s) => c + "|" + s;
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/* ---------- data ---------- */
export async function loadMbm() {
  if (loaded) return;
  if (!loadingP) loadingP = (async () => {
    try { const d = await loadDoc("mbm-inventory"); inv = d?.data && Array.isArray(d.data.styles) ? d.data : null; } catch (_) { inv = null; }
    if (!inv) inv = { styles: [], cats: DEFAULT_CATS.slice(), log: [] };
    inv.cats = Array.isArray(inv.cats) && inv.cats.length ? inv.cats : DEFAULT_CATS.slice();
    inv.log = Array.isArray(inv.log) ? inv.log : [];
    try { const d = await loadDoc("content-local"); local = d?.data && typeof d.data === "object" ? d.data : {}; } catch (_) { local = {}; }
    loaded = true;
  })();
  return loadingP;
}
export async function refreshOrders() {
  try { const d = await loadDoc("content-local"); if (d?.data) local = d.data; } catch (_) {}
}
function saveInv(message) {
  ctx.setStatus("saving");
  clearTimeout(invTimer);
  invTimer = setTimeout(async () => { try { await saveDoc("mbm-inventory", inv); ctx.setStatus("synced"); } catch (_) { ctx.setStatus("offline"); setTimeout(() => saveInv(), 15000); } }, 600);
  if (message) ctx.showToast(message);
}
function saveLocal(message) {
  ctx.setStatus("saving");
  clearTimeout(localTimer);
  localTimer = setTimeout(async () => { try { await saveDoc("content-local", local); ctx.setStatus("synced"); } catch (_) { ctx.setStatus("offline"); setTimeout(() => saveLocal(), 15000); } }, 600);
  if (message) ctx.showToast(message);
}
const orders = () => (local && Array.isArray(local["orders-mbm"]) ? local["orders-mbm"] : []);
function ensureOrderIds() { orders().forEach(o => { if (!o.id) o.id = uid("o"); }); }

/* ---------- inventory helpers (same rules as the Blanks app) ---------- */
const cnt = (st, c, s) => { const v = (st.counts || {})[key(c, s)]; return typeof v === "number" ? v : null; };
const upOf = (st, s) => Number((st.upcharges || {})[s]) || 0;
const costOf = (st, s) => (Number(st.cost) || 0) + upOf(st, s);
const colorsOf = st => (st.colors && st.colors.length) ? st.colors : ["Standard"];
const sizesOf = st => (st.sizes && st.sizes.length) ? st.sizes : ["One size"];
const vLabel = (c, s) => [c !== "Standard" ? c : "", s !== "One size" ? s : ""].filter(Boolean).join(" · ") || "Standard";
const fullName = (st, c, s) => { const v = vLabel(c, s); return st.name + (v === "Standard" ? "" : " · " + v); };
const vStatus = (st, n) => n <= 0 ? "out" : (n <= (Number(st.threshold) || 0) ? "low" : "ok");
function variations(st) { const out = []; colorsOf(st).forEach(c => sizesOf(st).forEach(s => { const n = cnt(st, c, s); if (n !== null) out.push({ c, s, n }); })); return out; }
function totals(st) { let units = 0, value = 0, low = 0, out = 0, carried = 0; variations(st).forEach(v => { carried++; units += v.n; value += v.n * costOf(st, v.s); const k = vStatus(st, v.n); if (k === "low") low++; if (k === "out") out++; }); return { units, value, low, out, carried }; }
function sortSizes(list) { return list.slice().sort((a, b) => { const i = SIZE_ORDER.indexOf(a.toUpperCase()), j = SIZE_ORDER.indexOf(b.toUpperCase()); if (i < 0 && j < 0) return 0; if (i < 0) return 1; if (j < 0) return -1; return i - j; }); }
function parseList(str) { const seen = new Set(), out = []; String(str || "").split(",").map(x => x.trim()).filter(Boolean).forEach(x => { const k = x.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(x); } }); return out; }
function addLog(st, c, s, delta, reason, note, after) {
  inv.log.unshift({ id: uid("l"), itemId: st.id, itemName: fullName(st, c, s), delta, reason, note: note || "", after, at: new Date().toISOString() });
  if (inv.log.length > 400) inv.log.length = 400;
}
function allTotals() {
  let units = 0, value = 0, low = 0, out = 0, carried = 0;
  inv.styles.forEach(st => { const t = totals(st); units += t.units; value += t.value; low += t.low; out += t.out; carried += t.carried; });
  return { units, value, low, out, carried };
}

/* ---------- public summary for the dashboard and Day view ---------- */
export function mbmSummary() {
  if (!loaded) return null;
  const t = allTotals();
  const open = orders().filter(o => o.status !== "Done" && o.status !== "Shipped");
  const today = todayKey();
  return { units: t.units, low: t.low + t.out, open: open.length, overdue: open.filter(o => o.due && o.due < today).length, dueToday: open.filter(o => o.due === today).length };
}
export function mbmDetail() {
  if (!loaded) return null;
  const open = orders().filter(o => o.status !== "Done" && o.status !== "Shipped").sort((a, b) => String(a.due || "9").localeCompare(String(b.due || "9")));
  const low = [];
  inv.styles.forEach(st => variations(st).forEach(v => { const k = vStatus(st, v.n); if (k !== "ok") low.push({ t: fullName(st, v.c, v.s), n: v.n, out: k === "out" }); }));
  low.sort((a, b) => a.n - b.n);
  return { orders: open.slice(0, 10).map(o => ({ t: o.item || "Order", client: o.client || "", due: o.due || "", status: o.status || "Pending" })), low: low.slice(0, 10) };
}
export function ordersDueOn(dateKey) {
  if (!loaded) return null;
  return orders().filter(o => o.due === dateKey).map(o => ({ ...o }));
}

/* ---------- page ---------- */
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));

export function renderMbmPage(goalsHtml, heading = null) {
  if (!loaded) { loadMbm().then(() => ctx.isOpen() && ctx.render()); }
  const s = loaded ? mbmSummary() : null;
  const tabs = [["goals", "Goals & Milestones"], ["inventory", "Inventory"], ["orders", "Orders"]].map(([k, l]) => `<button class="filter-button ${tab === k ? "active" : ""}" data-mbm="tab" data-v="${k}" type="button">${l}${k === "inventory" && s && s.low ? ` <span class="mbm-badge">${s.low}</span>` : ""}${k === "orders" && s && s.open ? ` <span class="mbm-badge">${s.open}</span>` : ""}</button>`).join("");
  let body = "";
  if (tab === "goals") body = goalsHtml;
  else if (!loaded) body = `<section class="content-card"><p class="day-empty">Loading…</p></section>`;
  else if (tab === "inventory") body = renderInventory();
  else body = renderOrders();
  const action = tab === "inventory" ? `<button class="btn btn-primary" data-mbm="add-style" type="button">＋ Add style</button>` : tab === "orders" ? `<button class="btn btn-primary" data-mbm="add-order" type="button">＋ New order</button>` : `<div class="inline-actions">${heading ? `<button class="btn btn-secondary" data-action="edit-focus-heading" data-key="business" type="button">✎ Edit heading</button>` : ""}<button class="btn btn-primary" data-action="add-goal" data-category="Made by Mina" type="button">＋ Add goal</button></div>`;
  return `
    <section class="page mbm-page">
      ${ctx.pageIntro(heading ? heading.kicker : "CREATE WITH A BUSINESS RHYTHM", heading ? esc(heading.title) : "Made by Mina ◆", heading ? heading.subtitle : "Goals, blanks inventory and orders for your custom creative products.", action)}
      <div class="filter-row mbm-tabs">${tabs}</div>
      ${body}
    </section>`;
}

function renderInventory() {
  const t = allTotals();
  const stats = `
    <div class="mbm-stats">
      <article class="metric-card"><p class="metric-label">On hand</p><p class="metric-value">${t.units.toLocaleString()}</p><p class="metric-detail">${inv.styles.length} style${inv.styles.length === 1 ? "" : "s"} · ${t.carried} variations</p></article>
      <article class="metric-card"><p class="metric-label">Inventory value</p><p class="metric-value">${money(t.value)}</p><p class="metric-detail">At your cost</p></article>
      <article class="metric-card ${t.low ? "warn" : ""}"><p class="metric-label">Running low</p><p class="metric-value">${t.low}</p><p class="metric-detail">At or below reorder point</p></article>
      <article class="metric-card ${t.out ? "bad" : ""}"><p class="metric-label">Out of stock</p><p class="metric-value">${t.out}</p><p class="metric-detail">Variations at 0</p></article>
    </div>`;
  const views = [["stock", "Stock"], ["reorder", `Reorder${t.low + t.out ? ` (${t.low + t.out})` : ""}`], ["log", "History"]].map(([k, l]) => `<button class="calendar-view-button ${invView === k ? "active" : ""}" data-mbm="view" data-v="${k}" type="button">${l}</button>`).join("");
  let body = "";
  if (invView === "reorder") body = renderReorder();
  else if (invView === "log") body = renderLog();
  else body = renderStock();
  return `${stats}
    <div class="goal-toolbar" style="margin:14px 0 10px"><div class="calendar-view-toggle" role="group">${views}</div>
      <div class="inline-actions"><button class="btn btn-soft btn-small" data-mbm="import" type="button">⬆ Import Blanks backup</button></div></div>
    ${body}`;
}

function renderStock() {
  const counts = {}; inv.styles.forEach(s => counts[s.category] = (counts[s.category] || 0) + 1);
  const all = ["All", ...inv.cats, ...Object.keys(counts).filter(c => !inv.cats.includes(c))];
  const chips = all.map(c => `<button class="filter-button ${invCat === c ? "active" : ""}" data-mbm="cat" data-v="${e(c)}" type="button">${e(c)}${c !== "All" && counts[c] ? ` <span class="tab-count">${counts[c]}</span>` : ""}</button>`).join("");
  const toolbar = `
    <div class="mbm-filters">
      <input class="text-control" id="mbm-q" placeholder="Search name, supplier, color…" value="${e(invQ)}" />
      <button class="filter-button ${lowOnly ? "active" : ""}" data-mbm="low" type="button">Low & out only</button>
      <button class="btn btn-soft btn-small" data-mbm="cats" type="button">Manage categories</button>
    </div>
    <div class="filter-row" style="margin-bottom:12px">${chips}</div>`;
  if (!inv.styles.length) return toolbar + `<section class="content-card"><div class="empty-state"><div><div class="empty-icon">◆</div><h3>No blanks yet</h3><p>Add your first style, like a tee, tumbler or tote, then fill in a count for each color and size. Or bring over your Blanks app data with Import.</p><button class="btn btn-primary" data-mbm="add-style" type="button">＋ Add style</button></div></div></section>`;
  const q = invQ.trim().toLowerCase();
  const list = inv.styles.filter(st => {
    if (invCat !== "All" && st.category !== invCat) return false;
    if (lowOnly) { const t = totals(st); if (!t.low && !t.out) return false; }
    if (!q) return true;
    return [st.name, st.supplier, st.notes, st.category, ...colorsOf(st), ...sizesOf(st)].join(" ").toLowerCase().includes(q);
  });
  if (!list.length) return toolbar + `<section class="content-card"><p class="day-empty">Nothing matches. Try a different search or category.</p></section>`;
  const groups = {}; list.forEach(s => (groups[s.category || "Uncategorized"] ||= []).push(s));
  const order = [...inv.cats, ...Object.keys(groups).filter(c => !inv.cats.includes(c))].filter(c => groups[c]);
  return toolbar + order.map(c => {
    const g = groups[c].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    const u = g.reduce((a, s) => a + totals(s).units, 0);
    return `<div class="mbm-group"><span>✦ ${e(c)}</span><span>${u.toLocaleString()} on hand</span></div>` + g.map(styleCard).join("");
  }).join("");
}

function styleCard(st) {
  const t = totals(st), editing = editingGrid === st.id;
  const colors = colorsOf(st), sizes = sizesOf(st);
  const pill = !t.carried ? `<span class="soft-chip">No variations yet</span>` : [t.out ? `<span class="mbm-pill out">${t.out} out</span>` : "", t.low ? `<span class="mbm-pill low">${t.low} low</span>` : ""].join(" ") || `<span class="mbm-pill ok">In stock</span>`;
  const head = `<tr><th></th>${sizes.map(s => `<th>${e(s === "One size" ? "Count" : s)}${upOf(st, s) ? `<small>+${money(upOf(st, s))}</small>` : ""}</th>`).join("")}</tr>`;
  const body = colors.map(c => `<tr><th>${e(c)}</th>${sizes.map(s => {
    const n = cnt(st, c, s);
    if (editing) return `<td><input class="mbm-gin" data-k="${e(key(c, s))}" type="number" min="0" step="1" inputmode="numeric" value="${n === null ? "" : n}" placeholder="—" aria-label="${e(vLabel(c, s))}"></td>`;
    const k = n === null ? "na" : vStatus(st, n);
    return `<td><button class="mbm-cell ${k}" data-mbm="cell" data-id="${e(st.id)}" data-c="${e(c)}" data-s="${e(s)}" type="button" aria-label="${e(vLabel(c, s))}: ${n === null ? "not carried" : n}">${n === null ? "—" : n}</button></td>`;
  }).join("")}</tr>`).join("");
  return `
    <article class="content-card mbm-style ${t.out ? "has-out" : t.low ? "has-low" : ""}">
      <div class="mbm-style-h">
        <div style="flex:1;min-width:200px"><h3>${e(st.name)}</h3><p class="mbm-sub">${st.supplier ? e(st.supplier) + " · " : ""}${money(st.cost)} each${Object.keys(st.upcharges || {}).length ? " · extra for " + e(Object.keys(st.upcharges).join(", ")) : ""}</p><div>${pill}</div></div>
        <div class="mbm-tots"><div><span>On hand</span><strong>${t.units}</strong></div><div><span>Value</span><strong>${money(t.value)}</strong></div></div>
        <div class="inline-actions">${editing ? "" : `<button class="btn btn-soft btn-small" data-mbm="edit-grid" data-id="${e(st.id)}" type="button">Edit counts</button>`}<button class="btn btn-secondary btn-small" data-mbm="edit-style" data-id="${e(st.id)}" type="button">Edit</button></div>
      </div>
      <div class="mbm-grid-wrap"><table class="mbm-grid">${head}${body}</table></div>
      ${editing ? `<div class="mbm-edit-bar"><span>Type the count for each box. Leave it empty if you don't carry it, or 0 if it's sold out.</span><div class="inline-actions"><button class="btn btn-secondary btn-small" data-mbm="cancel-grid" type="button">Cancel</button><button class="btn btn-primary btn-small" data-mbm="save-grid" data-id="${e(st.id)}" type="button">Save counts</button></div></div>` : ""}
    </article>`;
}

function renderReorder() {
  const need = [];
  inv.styles.forEach(st => variations(st).forEach(v => { const k = vStatus(st, v.n); if (k !== "ok") need.push({ st, ...v, k }); }));
  if (!need.length) return `<section class="content-card"><div class="empty-state"><div><div class="empty-icon">✓</div><h3>Nothing to reorder</h3><p>Every size and color is above its reorder point.</p></div></div></section>`;
  need.sort((a, b) => a.n - b.n || a.st.name.localeCompare(b.st.name));
  let est = 0;
  const rows = need.map(v => {
    const th = Number(v.st.threshold) || 0, suggest = Math.max(th * 2 - v.n, 1); est += suggest * costOf(v.st, v.s);
    const link = /^https?:\/\//i.test(v.st.link || "") ? `<a href="${e(v.st.link)}" target="_blank" rel="noopener">Reorder from ${e(v.st.supplier || "supplier")} ↗</a>` : `<span class="mbm-sub">${e(v.st.supplier || "No supplier saved")}</span>`;
    return `<div class="mbm-reorder-row"><div><b>${e(v.st.name)}</b><span class="mbm-sub">${e(vLabel(v.c, v.s))} <span class="mbm-pill ${v.k}">${v.k === "out" ? "Out" : "Low"}</span></span></div><div><span>On hand</span><strong>${v.n}</strong></div><div><span>Suggest</span><strong>+${suggest}</strong></div><div>${link}</div></div>`;
  }).join("");
  return `<section class="content-card">${rows}<div class="mbm-reorder-total"><span>Estimated restock cost</span><strong>${money(est)}</strong></div></section>`;
}

function renderLog() {
  if (!inv.log.length) return `<section class="content-card"><p class="day-empty">No changes yet. Use, restock or recount a blank and it shows up here.</p></section>`;
  const fmt = ts => { const d = new Date(ts); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " · " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); };
  return `<section class="content-card">${inv.log.slice(0, 200).map(l => `
    <div class="mbm-log-row"><span class="mbm-sub">${e(fmt(l.at))}</span><div><span class="soft-chip">${e(REASONS[l.reason] || l.reason)}</span> <b>${e(l.itemName)}</b>${l.note ? `<span class="mbm-sub"> · ${e(l.note)}</span>` : ""}</div><strong class="${l.delta > 0 ? "plus" : l.delta < 0 ? "minus" : ""}">${l.delta > 0 ? "+" : ""}${l.delta}</strong><span class="mbm-sub">→ ${l.after}</span></div>`).join("")}</section>`;
}

/* ---------- orders ---------- */
function renderOrders() {
  ensureOrderIds();
  const today = todayKey();
  const all = orders();
  const isOpen = o => o.status !== "Done" && o.status !== "Shipped";
  const filters = [["open", "Open"], ["all", "All"], ...ORDER_STATUSES.map(s => [s, s])].map(([k, l]) => `<button class="filter-button ${orderFilter === k ? "active" : ""}" data-mbm="ofilter" data-v="${e(k)}" type="button">${e(l)}${k === "open" ? ` <span class="tab-count">${all.filter(isOpen).length}</span>` : ""}</button>`).join("");
  const list = all.filter(o => orderFilter === "all" ? true : orderFilter === "open" ? isOpen(o) : o.status === orderFilter)
    .sort((a, b) => String(a.due || "9999").localeCompare(String(b.due || "9999")));
  const open = all.filter(isOpen);
  const revenue = all.filter(o => o.status === "Done" || o.status === "Shipped").reduce((s, o) => s + (Number(o.price) || 0), 0);
  const fmtDue = d => d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "No due date";
  return `
    <div class="mbm-stats">
      <article class="metric-card"><p class="metric-label">Open orders</p><p class="metric-value">${open.length}</p><p class="metric-detail">Pending or in progress</p></article>
      <article class="metric-card ${open.some(o => o.due && o.due < today) ? "bad" : ""}"><p class="metric-label">Overdue</p><p class="metric-value">${open.filter(o => o.due && o.due < today).length}</p><p class="metric-detail">Past their due date</p></article>
      <article class="metric-card"><p class="metric-label">Due this week</p><p class="metric-value">${open.filter(o => o.due && o.due >= today && o.due <= addDaysKey(today, 7)).length}</p><p class="metric-detail">Next 7 days</p></article>
      <article class="metric-card"><p class="metric-label">Completed sales</p><p class="metric-value">${money(revenue)}</p><p class="metric-detail">Done or shipped (from prices you enter)</p></article>
    </div>
    <div class="filter-row" style="margin:14px 0 10px">${filters}</div>
    <section class="content-card">
      ${list.length ? list.map(o => `
        <div class="mbm-order ${o.due && o.due < today && isOpen(o) ? "late" : ""}">
          <div class="mbm-order-main click-row" data-mbm="edit-order" data-id="${e(o.id)}"><b>${e(o.item || "Untitled order")}</b><span class="mbm-sub">${e(o.client || "No client")} · ${o.due && o.due < today && isOpen(o) ? `<span class="late">Overdue · ${e(fmtDue(o.due))}</span>` : e(fmtDue(o.due))}${o.price ? " · " + money(o.price) : ""}${o.paid ? " · Paid" : ""}</span>${o.notes ? `<span class="mbm-sub">${e(o.notes)}</span>` : ""}</div>
          <select class="select-control mbm-ostatus" data-mbm-ostatus="${e(o.id)}" aria-label="Status">${ORDER_STATUSES.map(s => `<option ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>
        </div>`).join("") : `<div class="empty-state"><div><div class="empty-icon">🧾</div><h3>${all.length ? "No orders here" : "No orders yet"}</h3><p>Add custom orders to track who it's for, what's due and what's done. These also show in Content Studio's Made By Mina tab.</p><button class="btn btn-primary" data-mbm="add-order" type="button">＋ New order</button></div></div>`}
    </section>
    <p class="habit-footnote">Orders sync with Content Studio's Made By Mina orders table. Orders due on a day also show in Today.</p>`;
}
function addDaysKey(k, n) { const d = new Date(k + "T12:00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

function orderModal(order = null) {
  const editing = Boolean(order);
  ctx.openModal({
    title: editing ? "Edit order" : "New order", kicker: "MADE BY MINA", submitLabel: editing ? "Save order" : "Add order",
    fields: [
      { name: "item", label: "What are you making?", value: order?.item || "", full: true, placeholder: "e.g. 2 custom birthday tees" },
      { name: "client", label: "Client", value: order?.client || "", required: false },
      { name: "due", label: "Due date", type: "date", value: order?.due || "", required: false },
      { name: "price", label: "Price ($)", type: "number", min: 0, step: "0.01", value: order?.price ?? "", required: false },
      { name: "status", label: "Status", type: "select", options: ORDER_STATUSES, value: order?.status || "Pending" },
      { name: "paid", label: "Paid", type: "checkbox", value: order?.paid },
      { name: "notes", label: "Notes", type: "textarea", value: order?.notes || "", full: true, required: false, placeholder: "Sizes, colors, design details, pickup or shipping" }
    ],
    onSubmit: v => {
      const rec = { ...(order || {}), id: order?.id || uid("o"), item: v.item.trim(), client: v.client.trim(), due: v.due, price: v.price === "" ? "" : Number(v.price), status: v.status, paid: v.paid === "1", notes: v.notes.trim() };
      if (!local["orders-mbm"]) local["orders-mbm"] = [];
      if (editing) local["orders-mbm"] = orders().map(o => o.id === order.id ? rec : o); else local["orders-mbm"].push(rec);
      saveLocal(editing ? "Order updated" : "Order added");
      ctx.closeModal(); ctx.render();
    }
  });
  if (editing) addDeleteButton("Delete order", () => {
    if (!window.confirm(`Delete “${order.item || "this order"}”?`)) return;
    local["orders-mbm"] = orders().filter(o => o.id !== order.id);
    saveLocal("Order deleted"); ctx.closeModal(); ctx.render();
  });
}
function addDeleteButton(label, fn) {
  const actions = document.querySelector("#modal-form .form-actions"); if (!actions) return;
  const b = document.createElement("button"); b.type = "button"; b.className = "btn btn-soft"; b.textContent = label; b.addEventListener("click", fn);
  actions.prepend(b);
}

/* ---------- inventory modals ---------- */
function cellModal(st, c, s) {
  const cur = cnt(st, c, s), carried = cur !== null;
  const modes = carried ? ["Used for an order", "Damaged / misprint", "Restocked", "Recount (set exact number)", "Stop carrying this one"] : ["Start carrying (set count)"];
  ctx.openModal({
    title: carried ? "Adjust count" : "Start carrying", kicker: `${st.name} · ${vLabel(c, s)}${carried ? ` · ${cur} on hand` : ""}`.toUpperCase().slice(0, 80), submitLabel: "Save",
    fields: [
      { name: "mode", label: "What happened?", type: "select", options: modes, value: modes[0] },
      { name: "n", label: "How many (or the new count for a recount)", type: "number", min: 0, step: 1, value: carried ? 1 : 0 },
      { name: "note", label: "Note (optional)", value: "", full: true, required: false, placeholder: "e.g. Order for Tasha, custom birthday tee" }
    ],
    onSubmit: v => {
      const n = Math.max(0, parseInt(v.n) || 0);
      const counts = { ...(st.counts || {}) };
      let after, reason;
      if (v.mode.startsWith("Stop")) { delete counts[key(c, s)]; st.counts = counts; if (cur) addLog(st, c, s, -cur, "remove", v.note, 0); saveInv(`${vLabel(c, s)} removed`); ctx.closeModal(); ctx.render(); return; }
      if (v.mode.startsWith("Used")) { after = (cur || 0) - n; reason = "use"; }
      else if (v.mode.startsWith("Damaged")) { after = (cur || 0) - n; reason = "damaged"; }
      else if (v.mode.startsWith("Restocked")) { after = (cur || 0) + n; reason = "restock"; }
      else { after = n; reason = carried ? "count" : "new"; }
      if (after < 0) { ctx.showToast("That's more than you have on hand."); return; }
      const delta = after - (cur || 0);
      counts[key(c, s)] = after; st.counts = counts; st.updatedAt = new Date().toISOString();
      if (delta || !carried) addLog(st, c, s, delta, reason, v.note.trim(), after);
      saveInv(`${vLabel(c, s)} set to ${after}`);
      ctx.closeModal(); ctx.render();
    }
  });
}

function styleModal(st = null) {
  const isNew = !st;
  const s0 = st || { name: "", category: invCat !== "All" ? invCat : inv.cats[0], colors: [], sizes: [], counts: {}, upcharges: {}, threshold: 2, cost: "", supplier: "", link: "", notes: "" };
  const upStr = Object.entries(s0.upcharges || {}).map(([k, v]) => `${k}: ${v}`).join(", ");
  ctx.openModal({
    title: isNew ? "Add a style" : "Edit style", kicker: "ONE STYLE PER PRODUCT · ITS COLORS AND SIZES BECOME THE GRID", submitLabel: isNew ? "Add style" : "Save changes",
    fields: [
      { name: "name", label: "Style name", value: s0.name, full: true, placeholder: "e.g. Gildan Adult T-Shirt" },
      { name: "category", label: "Category", type: "select", options: [...new Set([...inv.cats, s0.category].filter(Boolean))], value: s0.category },
      { name: "threshold", label: "Reorder at or below", type: "number", min: 0, step: 1, value: s0.threshold ?? 0 },
      { name: "colors", label: "Colors (separate with commas)", value: (s0.colors || []).filter(c => c !== "Standard").join(", "), full: true, required: false, placeholder: "e.g. Black, White, Light Pink" },
      { name: "sizes", label: "Sizes (commas; leave empty for one size)", value: (s0.sizes || []).filter(s => s !== "One size").join(", "), full: true, required: false, placeholder: "e.g. S, M, L, XL, 2XL, 3XL or 20 oz, 30 oz" },
      { name: "cost", label: "Cost per blank ($)", type: "number", min: 0, step: "0.01", value: s0.cost, required: false },
      { name: "supplier", label: "Supplier", value: s0.supplier || "", required: false, placeholder: "e.g. Michael's" },
      { name: "upcharges", label: "Extra cost for certain sizes (optional)", value: upStr, full: true, required: false, placeholder: "e.g. 2XL: 2, 3XL: 3.50" },
      { name: "link", label: "Reorder link", value: s0.link || "", full: true, required: false, placeholder: "https://" },
      { name: "notes", label: "Notes", type: "textarea", value: s0.notes || "", full: true, required: false, placeholder: "Fit, print method that works best, etc." }
    ],
    onSubmit: v => {
      const name = v.name.trim(); if (!name) return;
      const colors = parseList(v.colors), sizes = sortSizes(parseList(v.sizes));
      const C = colors.length ? colors : ["Standard"], S = sizes.length ? sizes : ["One size"];
      const counts = {}; for (const c of C) for (const s of S) { const x = (s0.counts || {})[key(c, s)]; if (typeof x === "number") counts[key(c, s)] = x; }
      const upcharges = {}; String(v.upcharges || "").split(",").forEach(p => { const [k, val] = p.split(":").map(x => (x || "").trim()); const f = parseFloat(val); if (k && f > 0 && S.includes(k)) upcharges[k] = Math.round(f * 100) / 100; });
      const next = { ...s0, id: s0.id || uid("s"), name, category: v.category, colors: C, sizes: S, counts, upcharges, threshold: Math.max(0, parseInt(v.threshold) || 0), cost: Math.max(0, parseFloat(v.cost) || 0), supplier: v.supplier.trim(), link: v.link.trim(), notes: v.notes.trim(), updatedAt: new Date().toISOString() };
      if (isNew) { inv.styles.push(next); editingGrid = next.id; } else inv.styles = inv.styles.map(x => x.id === next.id ? next : x);
      saveInv(isNew ? "Style added. Now fill in your counts." : "Saved");
      ctx.closeModal(); ctx.render();
    }
  });
  if (!isNew) addDeleteButton("Delete style", () => {
    if (!window.confirm(`Delete “${st.name}” and all its counts?`)) return;
    inv.styles = inv.styles.filter(x => x.id !== st.id);
    saveInv("Style deleted"); ctx.closeModal(); ctx.render();
  });
}

function catsModal() {
  ctx.openModal({
    title: "Manage categories", kicker: "ONE PER LINE · ORDER MATTERS", submitLabel: "Save categories",
    fields: [
      { name: "list", label: "Categories", type: "textarea", value: inv.cats.join("\n"), full: true },
      { type: "note", label: "To rename, write it as Old name → New name (for example: Home & Paper → Home Goods). Styles in a removed category move to the first one." }
    ],
    onSubmit: v => {
      const lines = String(v.list || "").split("\n").map(x => x.trim()).filter(Boolean);
      const renames = {}; const names = [];
      lines.forEach(line => { const [a, b] = line.split(/→|->/).map(x => x && x.trim()); if (b) { renames[a] = b; names.push(b); } else names.push(a); });
      const unique = [...new Set(names)];
      if (!unique.length) { ctx.showToast("Keep at least one category"); return; }
      inv.styles.forEach(st => { if (renames[st.category]) st.category = renames[st.category]; if (!unique.includes(st.category)) st.category = unique[0]; });
      inv.cats = unique;
      if (invCat !== "All" && !unique.includes(invCat)) invCat = renames[invCat] || "All";
      saveInv("Categories saved"); ctx.closeModal(); ctx.render();
    }
  });
}

function saveGrid(id) {
  const st = inv.styles.find(x => x.id === id); if (!st) return;
  const counts = { ...(st.counts || {}) }; let changes = 0;
  document.querySelectorAll(".mbm-gin").forEach(inp => {
    const k = inp.dataset.k, raw = inp.value.trim(), old = typeof counts[k] === "number" ? counts[k] : null;
    const nv = raw === "" ? null : Math.max(0, parseInt(raw) || 0);
    if (nv === old) return;
    if (nv === null) delete counts[k]; else counts[k] = nv;
    const [c, s] = k.split("|"); changes++;
    addLog(st, c, s, (nv || 0) - (old || 0), old === null ? "new" : nv === null ? "remove" : "count", "Edited in grid", nv || 0);
  });
  st.counts = counts; st.updatedAt = new Date().toISOString(); editingGrid = null;
  if (changes) saveInv(`Saved ${changes} count${changes === 1 ? "" : "s"}`);
  ctx.render();
}

function importFile() {
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const styles = Array.isArray(data.styles) ? data.styles : [];
      if (!styles.length) { ctx.showToast("No styles found in that file"); return; }
      let added = 0;
      styles.forEach(st => { if (!st.id) st.id = uid("s"); if (!inv.styles.some(x => x.id === st.id)) { inv.styles.push(st); added++; } });
      (Array.isArray(data.log) ? data.log : []).forEach(l => { if (!inv.log.some(x => x.id === l.id)) inv.log.push(l); });
      inv.log.sort((a, b) => String(b.at).localeCompare(String(a.at)));
      if (Array.isArray(data.cats) && data.cats.length) inv.cats = [...new Set([...inv.cats, ...data.cats])];
      saveInv(`Imported ${added} style${added === 1 ? "" : "s"}`); ctx.render();
    } catch (_) { ctx.showToast("That file couldn't be read"); }
  };
  inp.click();
}

/* ---------- events ---------- */
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-mbm]"); if (!b || !ctx) return;
  const a = b.dataset.mbm, st = b.dataset.id ? inv?.styles.find(x => x.id === b.dataset.id) : null;
  if (a === "tab") { tab = b.dataset.v; if (tab === "orders") refreshOrders().then(() => ctx.render()); ctx.render(); }
  if (a === "view") { invView = b.dataset.v; ctx.render(); }
  if (a === "cat") { invCat = b.dataset.v; ctx.render(); }
  if (a === "low") { lowOnly = !lowOnly; ctx.render(); }
  if (a === "cats") catsModal();
  if (a === "add-style") { tab = "inventory"; styleModal(null); }
  if (a === "edit-style" && st) styleModal(st);
  if (a === "edit-grid" && st) { editingGrid = st.id; ctx.render(); }
  if (a === "cancel-grid") { editingGrid = null; ctx.render(); }
  if (a === "save-grid") saveGrid(b.dataset.id);
  if (a === "cell" && st) cellModal(st, b.dataset.c, b.dataset.s);
  if (a === "import") importFile();
  if (a === "ofilter") { orderFilter = b.dataset.v; ctx.render(); }
  if (a === "add-order") { tab = "orders"; orderModal(null); }
  if (a === "edit-order") { const o = orders().find(x => x.id === b.dataset.id); if (o) orderModal(o); }
});
document.addEventListener("input", ev => {
  if (ev.target.id === "mbm-q") {
    invQ = ev.target.value; const pos = ev.target.selectionStart; ctx.render();
    const i = document.getElementById("mbm-q"); if (i) { i.focus(); i.setSelectionRange(pos, pos); }
  }
});
document.addEventListener("change", ev => {
  const id = ev.target.dataset?.mbmOstatus; if (!id) return;
  const o = orders().find(x => x.id === id); if (!o) return;
  o.status = ev.target.value; saveLocal(`Order: ${o.status}`); ctx.render();
});
