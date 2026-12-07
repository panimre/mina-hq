// Mina HQ · Money: Weekly Plan, Bills list, Savings funds, Balances.
// Everything is projected forward from your starting balances and your Bills list.
import { loadPrivate, savePrivate, currentUser, isNewer } from "./db.js";

const TABLE = "hq_money";
const KEYS = ["B", "E", "M", "S", "A", "C"];
const ACCOUNTS = {
  B: { name: "Bills", bank: "Capital One" },
  E: { name: "Everyday", bank: "Chase" },
  M: { name: "Mortgage", bank: "" },
  S: { name: "Savings", bank: "" },
  A: { name: "Additional pay", bank: "" },
  C: { name: "Barclaycard", bank: "owed", credit: true }
};
const KIND_LABEL = { income: "Money in", bill: "Bill", spending: "Spending", transfer: "Transfer / move" };
const FREQ_LABEL = { once: "One time", weekly: "Every week", biweekly: "Every 2 weeks", monthly: "Monthly", semimonthly: "Twice a month" };
const WEEKS_AHEAD = 26;

let ctx = null;
let data = null;
let tab = "week";
let weekIndex = null;
let cache = null; // projection cache
let syncTimer = null, syncing = false, again = false, dirty = false, cacheKey = "mina-hq-money-cache";
let remoteAt = "";

// ---------- starter Bills list (from the Nov 14 plan) ----------
const m = (id, name, amount, account, day, extra = {}) => ({ id, name, kind: "bill", amount, account, freq: "monthly", day, start: "2026-11-01", ...extra });
const once = (id, name, amount, account, date, extra = {}) => ({ id, name, kind: "bill", amount, account, freq: "once", start: date, ...extra });
const SEED_ITEMS = [
  { id: "inc-pay-bills", name: "Paycheck → Bills", kind: "income", amount: 1100, account: "B", freq: "biweekly", start: "2026-12-02", note: "Arrives Wednesday, 2 days early" },
  { id: "inc-pay-mort", name: "Paycheck → Mortgage", kind: "income", amount: 950, account: "M", freq: "biweekly", start: "2026-12-04" },
  { id: "inc-pay-every", name: "Paycheck → Everyday", kind: "income", amount: 262.76, account: "E", freq: "biweekly", start: "2026-12-04" },
  { id: "inc-addl", name: "Additional pay", kind: "income", amount: 400, account: "A", freq: "semimonthly", days: [15, 30], start: "2026-11-01" },
  { id: "tr-addl", name: "Move Additional pay → Bills", kind: "transfer", amount: 400, account: "A", to: "B", freq: "semimonthly", days: [15, 30], start: "2026-11-01", manual: true, note: "Same morning it lands" },
  { id: "tr-sweep", name: "Move extra Bills money → Savings", kind: "transfer", amount: 0, threshold: 500, account: "B", to: "S", freq: "monthly", day: 30, start: "2027-01-01", manual: true, note: "Everything above a $500 cushion, rounded down to $50" },
  { id: "tr-barclay-min", name: "Barclaycard $30 minimum", kind: "transfer", amount: 30, account: "E", to: "C", freq: "monthly", day: 6, start: "2026-12-01", end: "2027-01-06", manual: true, note: "Don't use the card" },
  { id: "tr-barclay-payoff", name: "Pay off the Barclaycard", kind: "transfer", amount: 431, account: "B", to: "C", freq: "once", start: "2027-01-29", manual: true, note: "About $431, check the app first" },
  { id: "sp-food", name: "Gas & food", kind: "spending", amount: 85, account: "E", freq: "weekly", start: "2026-11-29", allowance: true, note: "On the Everyday debit card" },
  m("b-klarna-bestbuy", "Klarna Best Buy", 49.5, "B", 1),
  { id: "b-verizon", name: "Verizon (half of the bill)", kind: "bill", amount: 178.3, account: "B", freq: "semimonthly", days: [2, 17], start: "2026-11-28", note: "Update when the normal bill is known" },
  m("b-apple-5", "Apple", 9.99, "B", 5),
  m("b-wayfair", "Afterpay Wayfair", 56.22, "B", 7, { end: "2027-04-07" }),
  m("b-fpl", "FPL", 225, "B", 10),
  m("b-apple-10", "Apple", 14.98, "B", 10),
  m("b-spotify", "Spotify", 7.91, "B", 11),
  m("b-grow-11", "Grow Therapy", 50, "B", 11),
  m("b-btu-12", "BTU Membership", 47.5, "B", 12),
  m("b-affirm-14", "Affirm $38.76", 38.76, "B", 14, { end: "2027-03-14" }),
  m("b-onemain", "OneMain", 104.55, "B", 15),
  m("b-rocket", "Rocket Money", 3, "B", 15),
  m("b-netflix", "Netflix", 22.62, "B", 17, { start: "2027-01-01" }),
  m("b-upstart2", "Upstart #2", 505, "B", 18, { note: "Ask Upstart to move the due date to the 18th" }),
  m("b-google", "Google One", 1.99, "B", 18),
  m("b-affirm-18", "Affirm $91.44", 91.44, "B", 18),
  m("b-affirm-20", "Affirm $18.33", 18.33, "B", 20),
  m("b-apple-22", "Apple", 21.04, "B", 22),
  m("b-btu-22", "BTU Membership", 47.5, "B", 22),
  m("b-prime", "Amazon Prime", 15.16, "B", 23),
  m("b-affirm-23", "Affirm $28.52", 28.52, "B", 23, { end: "2027-01-23" }),
  m("b-upstart1", "Upstart #1", 170.96, "B", 24, { start: "2026-12-03" }),
  m("b-grow-25", "Grow Therapy", 25, "B", 25),
  m("b-geico", "GEICO", 108.51, "B", 26, { start: "2026-12-03" }),
  m("b-affirm-26", "Affirm $57.16", 57.16, "B", 26),
  m("b-airbnb", "Klarna Airbnb", 74.48, "B", 26),
  m("b-chatgpt", "ChatGPT", 20, "B", 29),
  m("b-claude", "Claude", 20, "B", 30),
  m("b-afterpay-30", "Afterpay $46.83", 46.83, "B", 30, { end: "2027-05-30" }),
  m("b-hoa", "HOA", 281, "B", 10, { start: "2027-01-01", manual: true, note: "Due the 1st, 15-day grace period" }),
  m("m-mortgage", "Mortgage", 1857.67, "M", 23, { note: "Don't take money out of Mortgage" }),
  m("e-planet", "Planet Fitness", 10.7, "E", 17),
  m("e-jefferson", "Jefferson", 65.52, "E", 30),
  m("e-affirm-9", "Affirm $30.14", 30.14, "E", 9, { note: "New plan? Check it" }),
  { id: "e-tiktok", name: "Klarna TikTok Shop", kind: "bill", amount: 12.83, account: "E", freq: "biweekly", start: "2026-11-27", end: "2026-12-11" },
  m("c-interest", "Barclaycard interest (estimate)", 12, "C", 28, { end: "2027-01-28" }),
  once("o-afterpay-last", "Afterpay $13.38 (last payment)", 13.38, "B", "2026-11-28"),
  once("o-upstart1-grace", "Pay Upstart #1 (Nov 24 payment, inside grace)", 170.96, "B", "2026-12-02", { manual: true }),
  once("o-geico-nov", "GEICO (November payment)", 108.51, "B", "2026-12-02"),
  once("o-hoa-dec", "Pay HOA (December)", 281, "B", "2026-12-02", { manual: true }),
  once("o-hayt-dec", "Hayt Hayt & Landau", 242, "B", "2026-12-16", { manual: true, note: "Ask them to pause until Jan–Feb" }),
  once("o-cashapp2", "Repay Cash App loan #2", 210, "B", "2026-12-25", { manual: true }),
  once("o-hayt-payoff", "Pay off Hayt Hayt & Landau (about $233)", 233, "B", "2026-12-30", { manual: true, note: "Get the payoff letter first" })
];

function blank() {
  return { version: 1, start: null, items: JSON.parse(JSON.stringify(SEED_ITEMS)), entries: [], overrides: {}, done: {}, savingsFundId: "fund-peace" };
}

// ---------- dates ----------
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, mo, d] = String(s).split("-").map(Number); return new Date(y, (mo || 1) - 1, d || 1, 12); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const todayKey = () => iso(new Date());
const md = s => parse(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const dow = s => parse(s).toLocaleDateString("en-US", { weekday: "short" }) + " " + parse(s).getDate();
const r2 = n => Math.round(n * 100) / 100;
const fmt = n => (n < 0 ? "-" : "") + "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt0 = n => (n < 0 ? "-" : "") + "$" + Math.abs(Math.round(n)).toLocaleString("en-US");
const uid = p => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const sundayOf = d => addDays(d, -d.getDay());

function occurrences(item, fromKey, toKey) {
  const out = [];
  const start = item.start || fromKey;
  const lo = start > fromKey ? start : fromKey;
  const hi = item.end && item.end < toKey ? item.end : toKey;
  if (lo > hi) return out;
  const push = d => { const k = iso(d); if (k >= lo && k <= hi) out.push(k); };
  if (item.freq === "once") { push(parse(start)); return out; }
  if (item.freq === "weekly" || item.freq === "biweekly") {
    const step = item.freq === "weekly" ? 7 : 14;
    let d = parse(start);
    const loD = parse(lo);
    if (d < loD) { const skip = Math.floor((loD - d) / 86400000 / step); d = addDays(d, skip * step); }
    for (; iso(d) <= hi; d = addDays(d, step)) push(d);
    return out;
  }
  const days = item.freq === "semimonthly" ? (item.days || [15, 30]) : [item.day || 1];
  let y = parse(lo).getFullYear(), mo = parse(lo).getMonth();
  const endD = parse(hi);
  while (y < endD.getFullYear() || (y === endD.getFullYear() && mo <= endD.getMonth())) {
    const last = new Date(y, mo + 1, 0).getDate();
    [...new Set(days.map(day => Math.min(Number(day) || 1, last)))].sort((a, b) => a - b).forEach(day => push(new Date(y, mo, day, 12)));
    mo += 1; if (mo > 11) { mo = 0; y += 1; }
  }
  return out;
}

function deltaFor(kind, account, to, amount) {
  const ch = Object.fromEntries(KEYS.map(k => [k, 0]));
  const credit = k => ACCOUNTS[k]?.credit;
  if (kind === "income" || kind === "in") ch[account] += credit(account) ? -amount : amount;
  else if (kind === "transfer") { ch[account] += credit(account) ? amount : -amount; ch[to] += credit(to) ? -amount : amount; }
  else ch[account] += credit(account) ? amount : -amount;
  return ch;
}

const ORDER = { income: 0, in: 0, transfer: 1 };

function project() {
  if (cache) return cache;
  if (!data?.start) { cache = { rows: [], weeks: [], ready: false }; return cache; }
  const startKey = data.start.date;
  const firstWeek = sundayOf(parse(startKey));
  const endKey = iso(addDays(firstWeek, WEEKS_AHEAD * 7 - 1));
  const rows = [];
  (data.items || []).filter(item => item.active !== false).forEach(item => {
    occurrences(item, startKey, endKey).forEach(date => {
      const key = `${item.id}|${date}`;
      const ov = data.overrides?.[key];
      rows.push({ src: "item", item, key, origDate: date, date: ov?.date || date, amount: ov && !ov.skip ? Number(ov.amount) : Number(item.amount), skip: Boolean(ov?.skip), changed: Boolean(ov), kind: item.kind });
    });
  });
  (data.entries || []).filter(en => en.date >= startKey && en.date <= endKey).forEach(en => {
    rows.push({ src: "entry", entry: en, key: `entry|${en.id}`, date: en.date, amount: Number(en.amount), kind: en.kind === "spend" ? "spending" : en.kind === "in" ? "income" : en.kind });
  });
  rows.sort((a, b) => a.date.localeCompare(b.date) || (ORDER[a.kind] ?? 2) - (ORDER[b.kind] ?? 2) || (a.src === "entry") - (b.src === "entry"));
  const bal = { ...Object.fromEntries(KEYS.map(k => [k, 0])), ...(data.start.balances || {}) };
  rows.forEach(row => {
    const acct = row.src === "item" ? row.item.account : row.entry.from;
    const to = row.src === "item" ? row.item.to : row.entry.to;
    if (row.src === "item" && row.item.threshold && !row.changed) {
      row.amount = Math.max(0, Math.floor((bal[acct] - Number(row.item.threshold)) / 50) * 50);
    }
    if (row.skip || !(row.amount > 0)) { row.ch = null; row.after = { ...bal }; return; }
    row.ch = deltaFor(row.kind, acct, to, row.amount);
    KEYS.forEach(k => { bal[k] = r2(bal[k] + row.ch[k]); });
    row.after = { ...bal };
  });
  const weeks = [];
  for (let i = 0; i < WEEKS_AHEAD; i += 1) weeks.push(addDays(firstWeek, i * 7));
  cache = { rows, weeks, ready: true, startKey, endKey };
  return cache;
}

function balancesOn(dateKey) {
  const p = project();
  if (!p.ready) return null;
  let last = { ...Object.fromEntries(KEYS.map(k => [k, 0])), ...(data.start.balances || {}) };
  for (const row of p.rows) { if (row.date > dateKey) break; last = row.after; }
  return last;
}

// ---------- public API for the rest of Mina HQ ----------
export function linkedSaved(fundId) {
  if (!data?.start || !fundId || data.savingsFundId !== fundId) return null;
  return balancesOn(todayKey())?.S ?? null;
}
export function isLinkedFund(fundId) { return Boolean(data?.start && data.savingsFundId === fundId); }

export function moneySummary() {
  const p = project();
  if (!p.ready) return null;
  const t = todayKey();
  const wi = weekIdx(new Date());
  const ws = iso(p.weeks[wi]), we = iso(addDays(p.weeks[wi], 6));
  const rows = p.rows.filter(r => r.date >= ws && r.date <= we);
  const allowance = rows.filter(r => r.src === "item" && r.item.allowance && r.ch).reduce((s, r) => s + r.amount, 0);
  const spent = rows.filter(r => r.src === "entry" && r.entry.kind === "spend" && r.entry.from === "E").reduce((s, r) => s + r.amount, 0);
  const moves = rows.filter(r => r.src === "item" && r.item.manual && r.ch);
  const movesDone = moves.filter(r => data.done?.[r.key]).length;
  const ahead = p.rows.filter(r => r.date >= t);
  const negative = ahead.find(r => ["B", "E", "M"].some(k => r.after[k] < -0.005));
  return { allowance, left: Math.max(0, allowance - spent), moves: moves.length, movesDone, negative: negative ? { date: negative.date, account: ["B", "E", "M"].find(k => negative.after[k] < -0.005) } : null };
}

// Everything scheduled on one day, for the planner's Day view.
export function moneyOnDate(dateKey) {
  const p = project();
  if (!p.ready) return null;
  return p.rows.filter(r => r.date === dateKey && !r.skip && r.amount > 0).map(r => ({
    key: r.key,
    name: r.src === "item" ? r.item.name : (r.entry.desc || "Entry"),
    amount: r.amount,
    kind: r.kind,
    manual: r.src === "item" && Boolean(r.item.manual),
    allowance: r.src === "item" && Boolean(r.item.allowance),
    entry: r.src === "entry",
    done: Boolean(data.done?.[r.key]),
    label: KIND_LABEL[r.kind] || r.kind,
    amountText: fmt(r.amount)
  }));
}

export async function loadMoney() {
  const user = await currentUser().catch(() => null);
  cacheKey = `mina-hq-money-cache-${user?.id || "me"}`;
  try {
    const row = await loadPrivate(TABLE);
    data = row?.data && Array.isArray(row.data.items) ? normalize(row.data) : null;
    remoteAt = row?.updated_at || "";
    if (!data) { data = readCache() || blank(); await pushNow(); }
    writeCache();
  } catch (error) {
    console.warn("Money: using the copy on this device", error);
    data = readCache() || blank();
  }
  cache = null;
  weekIndex = null;
}

function normalize(saved) {
  const base = blank();
  return { ...base, ...saved, overrides: saved.overrides || {}, done: saved.done || {}, entries: saved.entries || [] };
}
function readCache() { try { const v = JSON.parse(localStorage.getItem(cacheKey)); return v && Array.isArray(v.items) ? normalize(v) : null; } catch { return null; } }
function writeCache() { try { localStorage.setItem(cacheKey, JSON.stringify(data)); } catch { /* full */ } }

function save(message) {
  cache = null;
  writeCache();
  dirty = true;
  ctx?.setStatus("saving");
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => { syncTimer = null; pushNow(); }, 700);
  if (message) ctx?.showToast(message);
  ctx?.render();
}
async function pushNow() {
  if (syncing) { again = true; return; }
  syncing = true; dirty = false;
  try { remoteAt = await savePrivate(TABLE, data); ctx?.setStatus(dirty ? "saving" : "synced"); }
  catch (error) { dirty = true; ctx?.setStatus("offline"); setTimeout(pushNow, 15000); }
  finally { syncing = false; if (again) { again = false; pushNow(); } }
}
window.addEventListener("beforeunload", event => { if (dirty) { pushNow(); event.preventDefault(); event.returnValue = ""; } });

// ---------- rendering ----------
export function mountMoney(context) { ctx = context; }

// Pull money changes made on another device. Skips while this copy has unsaved edits.
// Returns true if the data changed.
export async function refreshMoney() {
  if (!data || dirty || syncing || syncTimer) return false;
  try {
    const row = await loadPrivate(TABLE);
    if (!row?.data || !Array.isArray(row.data.items) || !isNewer(row.updated_at, remoteAt)) return false;
    data = normalize(row.data);
    remoteAt = row.updated_at;
    writeCache();
    cache = null;
    weekIndex = null;
    return true;
  } catch (error) { return false; }
}

function weekIdx(day) {
  const p = project();
  if (!p.ready) return 0;
  const k = iso(day);
  let i = p.weeks.findIndex(w => k >= iso(w) && k <= iso(addDays(w, 6)));
  if (i < 0) i = k < iso(p.weeks[0]) ? 0 : p.weeks.length - 1;
  return i;
}

const esc = v => ctx.e(v);
const acctName = k => ACCOUNTS[k]?.name || k;
function acctLine(row) {
  const a = row.src === "item" ? row.item.account : row.entry.from;
  const t = row.src === "item" ? row.item.to : row.entry.to;
  return row.kind === "transfer" ? `${acctName(a)} → ${acctName(t)}` : acctName(a);
}

export function renderMoneyPage() {
  const tabs = [["week", "This week"], ["list", "Bills list"], ["funds", "Savings funds"], ["balances", "Balances"]];
  const body = !data ? `<div class="empty-state"><div><h3>Loading…</h3></div></div>`
    : tab === "funds" ? ctx.renderFundsBody()
    : tab === "list" ? renderList()
    : !data.start ? renderSetup()
    : tab === "balances" ? renderBalances()
    : renderWeek();
  return `
    <section class="page acc-money money-page">
      ${ctx.pageIntro("MONEY WITH A PURPOSE", "Finances ◈", "Your weekly plan, every bill, and your savings, all in one place.")}
      <div class="money-tabs" role="tablist">${tabs.map(([k, l]) => `<button class="money-tab ${tab === k ? "on" : ""}" data-maction="tab" data-tab="${k}" type="button" role="tab" aria-selected="${tab === k}">${l}</button>`).join("")}</div>
      ${body}
    </section>`;
}

function renderSetup() {
  return `
    <section class="content-card money-setup">
      <p class="section-kicker">ONE-TIME SETUP</p>
      <h3 class="card-title">Start with today's balances</h3>
      <p class="card-subtitle">Open each bank app and type what's there right now. Your Bills list is already filled in from your Nov 14 plan, so the weekly plan appears as soon as you save. You can check the list in <b>Bills list</b> anytime.</p>
      <button class="btn btn-primary" data-maction="balances" type="button" style="margin-top:16px">Enter today's balances</button>
    </section>`;
}

function rowLi(row, opts = {}) {
  const e = esc;
  const isIn = row.kind === "income";
  const editAttr = row.src === "item" ? `data-maction="edit-occ" data-key="${e(row.key)}"` : `data-maction="edit-entry" data-id="${e(row.entry.id)}"`;
  const name = row.src === "item" ? row.item.name : row.entry.desc;
  const tag = row.skip ? `<span class="m-tag chg">Skipped</span>` : row.changed ? `<span class="m-tag chg">Changed</span>` : row.src === "entry" ? `<span class="m-tag">Added</span>` : "";
  const note = row.src === "item" && row.item.note ? ` · ${e(row.item.note)}` : "";
  const check = opts.check ? `<input class="m-check" type="checkbox" data-maction="done" data-key="${e(row.key)}" ${data.done?.[row.key] ? "checked" : ""} aria-label="Done: ${e(name)}" />` : "";
  const amt = row.skip ? "—" : (isIn ? "+" : "") + fmt(row.amount);
  return `<li class="m-row ${row.skip ? "skip" : ""} ${opts.check && data.done?.[row.key] ? "done" : ""} ${opts.check ? "has-check" : ""}">
    ${check}<span class="m-day">${e(dow(row.date))}</span>
    <span class="m-what">${e(name)}${tag}<button class="m-edit" ${editAttr} type="button">Edit</button><span class="m-acct">${e(acctLine(row))}${note}</span></span>
    <span class="m-amt ${isIn ? "in" : ""}">${amt}</span></li>`;
}

function renderWeek() {
  const p = project();
  if (weekIndex === null) weekIndex = weekIdx(new Date());
  const ws = p.weeks[weekIndex], we = addDays(ws, 6), a = iso(ws), b = iso(we);
  const rows = p.rows.filter(r => r.date >= a && r.date <= b);
  const t = new Date(), isNow = t >= ws && t < addDays(ws, 7);
  const food = rows.filter(r => r.src === "item" && r.item.allowance && !r.skip);
  const allowance = food.reduce((s, r) => s + r.amount, 0);
  const spent = rows.filter(r => r.src === "entry" && r.entry.kind === "spend" && r.entry.from === "E").reduce((s, r) => s + r.amount, 0);
  const moves = rows.filter(r => r.src === "item" && r.item.manual);
  const done = moves.filter(r => data.done?.[r.key]).length;
  const added = rows.filter(r => r.src === "entry");
  const ins = rows.filter(r => r.src === "item" && r.kind === "income");
  const outs = rows.filter(r => r.src === "item" && !r.item.manual && !r.item.allowance && r.kind !== "income");
  const lastRow = p.rows.filter(r => r.date <= b).pop();
  const bal = lastRow ? lastRow.after : { ...Object.fromEntries(KEYS.map(k => [k, 0])), ...data.start.balances };
  const lowB = rows.length ? Math.min(...rows.map(r => r.after.B)) : bal.B;
  const tk = todayKey();
  let worst = null;
  p.rows.filter(r => r.date >= tk).forEach(r => ["B", "E", "M"].forEach(k => { if (r.after[k] < -0.005 && (!worst || r.after[k] < worst.v)) worst = { v: r.after[k], d: r.date, k }; }));
  const e = esc;
  const list = (items, empty, opts) => items.length ? `<ul class="m-list">${items.map(r => rowLi(r, opts)).join("")}</ul>` : `<p class="m-empty">${empty}</p>`;
  const sum = items => items.filter(r => !r.skip).reduce((s, r) => s + r.amount, 0);

  const byMonth = {};
  p.rows.forEach(r => { (byMonth[r.date.slice(0, 7)] = byMonth[r.date.slice(0, 7)] || []).push(r); });
  const months = Object.keys(byMonth).sort().map(k => {
    const rs = byMonth[k];
    const end = rs[rs.length - 1].after, lo = Math.min(...rs.map(r => r.after.B));
    return `<tr><td>${e(parse(k + "-01").toLocaleDateString("en-US", { month: "long", year: "numeric" }))}</td><td>${fmt0(end.B)}</td><td class="${lo < 0 ? "neg" : ""}">${fmt0(lo)}</td><td>${fmt0(end.S)}</td></tr>`;
  }).join("");

  return `
    <div class="m-week">
      <div class="m-nav">
        <button class="calendar-nav-button" data-maction="prev" type="button" aria-label="Previous week" ${weekIndex === 0 ? "disabled" : ""}>‹</button>
        <div class="m-wk"><strong>${e(md(a))} – ${e(md(b))}</strong><small>${isNow ? "This week" : ws > t ? "Coming up" : "Past week"}</small></div>
        <button class="calendar-nav-button" data-maction="next" type="button" aria-label="Next week" ${weekIndex === p.weeks.length - 1 ? "disabled" : ""}>›</button>
        <button class="btn btn-secondary btn-small" data-maction="today" type="button">This week</button>
      </div>
      <div class="m-grid">
        <div class="m-main">
          <section class="m-hero">
            <span class="m-hero-lbl">Gas & food this week</span>
            <strong>${fmt0(allowance)}</strong>
            <span>${allowance === 0 ? (spent > 0 ? `${fmt(spent)} logged on Everyday this week.` : "Nothing new this week.") : spent > 0 ? `${fmt(spent)} logged on Everyday · ${fmt(Math.max(0, allowance - spent))} left` : "On the Everyday debit card. Don't use the Barclaycard."}</span>
          </section>
          ${worst ? `<div class="m-alert">Heads up: ${e(acctName(worst.k))} drops to ${fmt(worst.v)} on ${e(md(worst.d))}. Move money, or change or skip a bill, so it stays above $0.</div>` : ""}
          <button class="btn btn-primary m-add" data-maction="add-entry" type="button">＋ Add a transaction</button>
          ${added.length ? `<section class="content-card m-sec"><h3 class="m-h">You added this week <span>${added.length}</span></h3>${list(added, "")}</section>` : ""}
          <section class="content-card m-sec"><h3 class="m-h">Your moves <span>${moves.length ? `${done} of ${moves.length} done` : ""}</span></h3>${list(moves, "Nothing to move this week. Stick to your gas & food money.", { check: true })}</section>
          <section class="content-card m-sec"><h3 class="m-h">Money coming in <span class="in">${ins.length ? "+" + fmt(sum(ins)) : ""}</span></h3>${list(ins, "No deposits this week.")}</section>
          <section class="content-card m-sec"><h3 class="m-h">Bills coming out on their own <span>${outs.length ? fmt(sum(outs)) : ""}</span></h3>${list(outs, "Nothing automatic this week.")}</section>
        </div>
        <aside class="m-side">
          <section class="content-card m-sec">
            <h3 class="m-h">Balances at the end of ${e(we.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }))}</h3>
            <div class="m-bal">${KEYS.map(k => `<div class="m-chip ${bal[k] < 0 && !ACCOUNTS[k].credit ? "neg" : ""}"><span>${e(acctName(k))}${ACCOUNTS[k].credit ? " owed" : ""}</span><strong>${fmt(bal[k])}</strong></div>`).join("")}</div>
            <div class="m-low ${lowB < 0 ? "bad" : lowB < 150 ? "warn" : "ok"}"><span>${lowB < 0 ? "Bills goes negative this week" : lowB < 150 ? "Bills gets tight this week" : "Lowest Bills balance this week"}</span><b>${fmt(lowB)}</b></div>
          </section>
          <details class="content-card m-sec m-months"><summary>Month by month</summary><table><thead><tr><th>Month</th><th>Bills end</th><th>Bills low</th><th>Savings</th></tr></thead><tbody>${months}</tbody></table></details>
        </aside>
      </div>
    </div>`;
}

function freqText(item) {
  if (item.freq === "once") return `One time · ${md(item.start)}`;
  if (item.freq === "monthly") return `Monthly on the ${ordinal(item.day)}`;
  if (item.freq === "semimonthly") return `On the ${(item.days || []).map(ordinal).join(" & ")}`;
  return `${FREQ_LABEL[item.freq]} · from ${md(item.start)}`;
}
function ordinal(n) { n = Number(n); const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

function renderList() {
  const e = esc;
  const groups = [
    ["Money coming in", i => i.kind === "income"],
    ["Your moves", i => i.manual && i.kind !== "income"],
    ["Gas & food", i => i.allowance],
    ["From Bills", i => i.account === "B" && !i.manual && i.kind !== "income" && !i.allowance],
    ["From Everyday", i => i.account === "E" && !i.manual && i.kind !== "income" && !i.allowance],
    ["From Mortgage", i => i.account === "M" && !i.manual && i.kind !== "income"],
    ["Other accounts", i => !["B", "E", "M"].includes(i.account) && !i.manual && i.kind !== "income"]
  ];
  const t = todayKey();
  const html = groups.map(([title, test]) => {
    const items = data.items.filter(test).sort((x, y) => (x.freq === "once" ? x.start : String(x.day || x.days?.[0] || 0).padStart(2, "0")).localeCompare(y.freq === "once" ? y.start : String(y.day || y.days?.[0] || 0).padStart(2, "0")));
    if (!items.length) return "";
    const total = items.filter(i => i.freq === "monthly" && (!i.end || i.end >= t) && i.active !== false).reduce((s, i) => s + Number(i.amount), 0);
    return `<section class="content-card m-sec"><h3 class="m-h">${e(title)} <span>${total ? fmt(total) + "/month" : ""}</span></h3><ul class="m-list">${items.map(i => {
      const ended = i.end && i.end < t, past = i.freq === "once" && i.start < t;
      const amount = i.threshold ? `Above ${fmt0(i.threshold)}` : fmt(i.amount);
      return `<li class="m-row ${ended || past || i.active === false ? "skip" : ""}"><span class="m-what">${e(i.name)}${i.active === false ? `<span class="m-tag chg">Paused</span>` : ended || past ? `<span class="m-tag">Done</span>` : ""}<button class="m-edit" data-maction="edit-item" data-id="${e(i.id)}" type="button">Edit</button><span class="m-acct">${e(freqText(i))} · ${e(i.kind === "transfer" ? acctName(i.account) + " → " + acctName(i.to) : acctName(i.account))}${i.end ? ` · ends ${e(md(i.end))}` : ""}${i.note ? ` · ${e(i.note)}` : ""}</span></span><span class="m-amt ${i.kind === "income" ? "in" : ""}">${amount}</span></li>`;
    }).join("")}</ul></section>`;
  }).join("");
  return `<div class="inline-actions" style="justify-content:space-between;margin-bottom:14px"><p class="card-subtitle" style="margin:0">Every paycheck, bill, plan and move. Change one here and the weekly plan updates everywhere.</p><button class="btn btn-primary btn-small" data-maction="add-item" type="button">＋ Add to the list</button></div>${html}`;
}

function renderBalances() {
  const e = esc;
  const now = balancesOn(todayKey());
  const fundOpts = (ctx.getState().funds || []).map(f => `<option value="${e(f.id)}" ${data.savingsFundId === f.id ? "selected" : ""}>${e(f.name)}</option>`).join("");
  return `
    <div class="settings-grid">
      <section class="settings-card">
        <h3>Balances today</h3><p>Projected from the balances you entered on ${e(md(data.start.date))} plus everything since.</p>
        <div class="m-bal">${KEYS.map(k => `<div class="m-chip ${now[k] < 0 && !ACCOUNTS[k].credit ? "neg" : ""}"><span>${e(acctName(k))}${ACCOUNTS[k].credit ? " owed" : ""}</span><strong>${fmt(now[k])}</strong></div>`).join("")}</div>
        <p class="card-subtitle" style="margin-top:14px">If these drift from your bank apps, enter the real numbers. The plan restarts from today.</p>
        <button class="btn btn-primary btn-small" data-maction="balances" type="button" style="margin-top:10px">Update balances</button>
      </section>
      <section class="settings-card">
        <h3>Savings link</h3><p>Your Savings account balance counts toward this fund.</p>
        <select class="select-control" data-maction="fund-link"><option value="">Don't link a fund</option>${fundOpts}</select>
      </section>
    </div>`;
}

// ---------- modals ----------
const acctOptions = credit => KEYS.filter(k => credit || !ACCOUNTS[k].credit).map(k => `${k}`);
const ACCT_LABELS = Object.fromEntries(KEYS.map(k => [k, ACCOUNTS[k].name]));

function selectField(name, label, value, keys) {
  return { name, label, type: "select", options: keys.map(k => ACCT_LABELS[k]), value: ACCT_LABELS[value] };
}
const keyFromLabel = label => KEYS.find(k => ACCT_LABELS[k] === label) || "B";

function balancesModal() {
  const cur = data.start ? balancesOn(todayKey()) : null;
  ctx.openModal({
    title: "Today's balances",
    kicker: "WHAT YOUR BANK APPS SAY RIGHT NOW",
    submitLabel: "Save balances",
    fields: [
      { type: "note", label: "Count anything that already came out today. For the Barclaycard, enter what you owe." },
      ...KEYS.map(k => ({ name: k, label: `${ACCOUNTS[k].name}${ACCOUNTS[k].bank ? ` (${ACCOUNTS[k].bank})` : ""}`, type: "number", step: "0.01", value: cur ? cur[k] : "", required: k !== "A" && k !== "S" }))
    ],
    onSubmit: values => {
      const balances = Object.fromEntries(KEYS.map(k => [k, r2(Number(values[k]) || 0)]));
      data.start = { date: todayKey(), balances };
      weekIndex = null;
      ctx.closeModal();
      save("Balances saved. Your plan starts today.");
    }
  });
}

function itemModal(item = null) {
  const editing = Boolean(item);
  const it = item || { kind: "bill", account: "B", to: "S", freq: "monthly", day: new Date().getDate(), start: todayKey(), amount: "" };
  ctx.openModal({
    title: editing ? `Edit: ${it.name}` : "Add to your Bills list",
    kicker: "BILLS LIST",
    submitLabel: editing ? "Save changes" : "Add",
    fields: [
      { name: "name", label: "Name", value: it.name || "", full: true, placeholder: "e.g. Car insurance" },
      { name: "kind", label: "Type", type: "select", options: Object.values(KIND_LABEL), value: KIND_LABEL[it.kind] },
      { name: "amount", label: "Amount", type: "number", step: "0.01", min: 0, value: it.amount ?? "", required: !it.threshold },
      selectField("account", "Account (where it comes from, or lands for money in)", it.account, KEYS),
      selectField("to", "To (transfers only)", it.to || "S", KEYS),
      { name: "freq", label: "How often", type: "select", options: Object.values(FREQ_LABEL), value: FREQ_LABEL[it.freq] },
      { name: "day", label: "Day of the month (monthly)", type: "number", min: 1, max: 31, value: it.day ?? "", required: false },
      { name: "days", label: "Days (twice a month), e.g. 15, 30", value: (it.days || []).join(", "), required: false },
      { name: "start", label: "Date (one time) or first date", type: "date", value: it.start || todayKey() },
      { name: "end", label: "Last payment (optional)", type: "date", value: it.end || "", required: false },
      { name: "threshold", label: "Move everything above this amount (optional)", type: "number", step: "1", min: 0, value: it.threshold ?? "", required: false, hint: "Leave blank for a fixed amount" },
      { name: "note", label: "Note (optional)", value: it.note || "", full: true, required: false },
      { name: "manual", label: "I do this myself (shows in Your moves)", type: "checkbox", value: it.manual },
      { name: "allowance", label: "Counts as gas & food money", type: "checkbox", value: it.allowance },
      { name: "paused", label: "Paused (keep it on the list but leave it out of the plan)", type: "checkbox", value: it.active === false }
    ],
    onSubmit: values => {
      const kind = Object.keys(KIND_LABEL).find(k => KIND_LABEL[k] === values.kind) || "bill";
      const freq = Object.keys(FREQ_LABEL).find(k => FREQ_LABEL[k] === values.freq) || "monthly";
      const account = keyFromLabel(values.account), to = keyFromLabel(values.to);
      if (!values.name.trim()) { ctx.showToast("Add a name"); return; }
      if (kind === "transfer" && account === to) { ctx.showToast("Pick two different accounts"); return; }
      const days = String(values.days || "").split(/[^0-9]+/).map(Number).filter(n => n >= 1 && n <= 31);
      if (freq === "semimonthly" && days.length < 2) { ctx.showToast("Add two days, like 15, 30"); return; }
      const rec = {
        ...(item || {}), id: item?.id || uid("item"), name: values.name.trim(), kind, amount: r2(Number(values.amount) || 0), account,
        freq, start: values.start || todayKey(), day: Number(values.day) || parse(values.start || todayKey()).getDate(),
        manual: Boolean(values.manual), allowance: Boolean(values.allowance), note: (values.note || "").trim()
      };
      if (kind === "transfer") rec.to = to; else delete rec.to;
      if (freq === "semimonthly") rec.days = days; else delete rec.days;
      if (values.end) rec.end = values.end; else delete rec.end;
      if (values.threshold !== "" && values.threshold !== undefined && kind === "transfer") rec.threshold = Number(values.threshold); else delete rec.threshold;
      if (values.paused) rec.active = false; else delete rec.active;
      if (!rec.threshold && !(rec.amount > 0)) { ctx.showToast("Enter an amount above $0"); return; }
      data.items = editing ? data.items.map(x => x.id === item.id ? rec : x) : [...data.items, rec];
      ctx.closeModal();
      save(editing ? "Bills list updated" : "Added to your Bills list");
    }
  });
  if (editing) appendDelete(() => {
    if (!window.confirm(`Delete "${item.name}" from your Bills list?`)) return;
    data.items = data.items.filter(x => x.id !== item.id);
    ctx.closeModal();
    save("Removed from your Bills list");
  }, "Delete");
}

function occModal(key) {
  const row = project().rows.find(r => r.key === key);
  if (!row) return;
  const ov = data.overrides[key];
  ctx.openModal({
    title: `Change: ${row.item.name}`,
    kicker: `JUST THIS ONE · ${md(row.origDate).toUpperCase()}`,
    submitLabel: "Save",
    fields: [
      { name: "amount", label: "Amount", type: "number", step: "0.01", min: 0, value: ov && !ov.skip ? ov.amount : row.amount, required: false },
      { name: "date", label: "Date", type: "date", value: ov?.date || row.origDate },
      { name: "skip", label: "Skip it this time (it won't come out)", type: "checkbox", value: ov?.skip },
      { type: "note", label: "To change every time, edit it in Bills list." }
    ],
    onSubmit: values => {
      const amount = r2(Number(values.amount) || 0);
      if (!values.skip && !(amount > 0)) { ctx.showToast("Enter an amount above $0, or skip it"); return; }
      data.overrides[key] = { amount, date: values.date || row.origDate, skip: Boolean(values.skip) };
      ctx.closeModal();
      save("Changed for this week");
    }
  });
  if (ov) appendDelete(() => { delete data.overrides[key]; ctx.closeModal(); save("Change undone"); }, "Undo change");
}

const ENTRY_KINDS = { spend: "Spent", in: "Money in", bill: "Bill", transfer: "Transfer" };
function entryModal(entry = null) {
  const en = entry || { kind: "spend", from: "E", to: "C", date: todayKey(), amount: "", desc: "" };
  ctx.openModal({
    title: entry ? "Edit transaction" : "Add a transaction",
    kicker: "LOG IT SO THE PLAN STAYS TRUE",
    submitLabel: "Save",
    fields: [
      { name: "kind", label: "Type", type: "select", options: Object.values(ENTRY_KINDS), value: ENTRY_KINDS[en.kind] },
      { name: "desc", label: "What was it", value: en.desc, placeholder: "e.g. Publix, Zelle from client" },
      { name: "amount", label: "Amount", type: "number", step: "0.01", min: 0.01, value: en.amount },
      { name: "date", label: "Date", type: "date", value: en.date, min: data.start?.date },
      selectField("from", "Account (paid from, or money into)", en.from, KEYS),
      selectField("to", "To (transfers only)", en.to || "C", KEYS)
    ],
    onSubmit: values => {
      const kind = Object.keys(ENTRY_KINDS).find(k => ENTRY_KINDS[k] === values.kind) || "spend";
      const from = keyFromLabel(values.from), to = keyFromLabel(values.to);
      const amount = r2(Number(values.amount) || 0);
      if (!values.desc.trim()) { ctx.showToast("Add a short description"); return; }
      if (!(amount > 0)) { ctx.showToast("Enter an amount above $0"); return; }
      if (kind === "transfer" && from === to) { ctx.showToast("Pick two different accounts"); return; }
      const rec = { id: entry?.id || uid("en"), kind, desc: values.desc.trim(), amount, date: values.date, from, to: kind === "transfer" ? to : null };
      data.entries = entry ? data.entries.map(x => x.id === entry.id ? rec : x) : [...data.entries, rec];
      ctx.closeModal();
      save(entry ? "Transaction updated" : "Transaction added");
    }
  });
  if (entry) appendDelete(() => { data.entries = data.entries.filter(x => x.id !== entry.id); ctx.closeModal(); save("Transaction deleted"); }, "Delete");
}

function appendDelete(onClick, label) {
  const actions = document.querySelector("#modal-form .form-actions");
  if (!actions) return;
  const b = document.createElement("button");
  b.type = "button"; b.className = "btn btn-danger"; b.textContent = label; b.style.marginRight = "auto";
  b.addEventListener("click", onClick);
  actions.prepend(b);
}

// ---------- events ----------
document.addEventListener("click", ev => {
  const el = ev.target.closest("[data-maction]");
  if (!el || !data || el.tagName === "SELECT") return;
  const a = el.dataset.maction;
  if (a === "done") return; // handled on change
  if (a === "tab") { tab = el.dataset.tab; ctx.render(); }
  if (a === "prev" && weekIndex > 0) { weekIndex -= 1; ctx.render(); }
  if (a === "next" && weekIndex < WEEKS_AHEAD - 1) { weekIndex += 1; ctx.render(); }
  if (a === "today") { weekIndex = weekIdx(new Date()); ctx.render(); }
  if (a === "balances") balancesModal();
  if (a === "add-item") itemModal();
  if (a === "edit-item") itemModal(data.items.find(x => x.id === el.dataset.id));
  if (a === "edit-occ") occModal(el.dataset.key);
  if (a === "add-entry") entryModal();
  if (a === "edit-entry") entryModal(data.entries.find(x => x.id === el.dataset.id));
});
document.addEventListener("change", ev => {
  const el = ev.target.closest("[data-maction]");
  if (!el || !data) return;
  if (el.dataset.maction === "done") {
    if (el.checked) data.done[el.dataset.key] = true; else delete data.done[el.dataset.key];
    save("");
  }
  if (el.dataset.maction === "fund-link") { data.savingsFundId = el.value || null; save(el.value ? "Savings fund linked" : "Savings fund unlinked"); }
});
