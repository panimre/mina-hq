// Connected calendars: reads each calendar's private iCal link (Google, iCloud, Outlook)
// through the Supabase "hq" function and shows the events in Mina HQ. Read-only.
import { parseIcs, expandIcs } from "./ics.js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

export const CAL_COLORS = ["#4f7ea8", "#c86b85", "#6f9e83", "#d08a4f", "#9b6fc3", "#3f9a9a", "#c9a227", "#7f8f45"];
const CACHE_PREFIX = "mina-hq-ics-";
const REFRESH_MS = 30 * 60 * 1000;

let ctx = { getState: () => ({}), getToken: async () => "", onUpdate: () => {} };
const parsed = new Map();   // id -> events
const status = new Map();   // id -> { at, error, loading }
let memo = { key: "", list: [] };

export function initSync(context) {
  ctx = { ...ctx, ...context };
  (ctx.getState().calendars || []).forEach(cal => {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + cal.id);
      if (raw) { const c = JSON.parse(raw); if (c.url === cal.url) { parsed.set(cal.id, c.events || []); status.set(cal.id, { at: c.at }); } }
    } catch (_) { /* ignore */ }
  });
}

export function functionUrl() { return `${SUPABASE_URL}/functions/v1/hq`; }

export async function callHq(body) {
  const token = await ctx.getToken();
  const res = await fetch(functionUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify(body)
  });
  let data = null;
  try { data = await res.json(); } catch (_) { /* not json */ }
  if (res.status === 404) throw new Error("The “hq” function isn't deployed yet. See SETUP.md, step N2.");
  if (!res.ok || data?.error) throw new Error(data?.error || `Function error ${res.status}`);
  return data;
}

export function normalizeUrl(url) {
  return String(url || "").trim().replace(/^webcals?:\/\//i, "https://");
}

function keepRelevant(events) {
  const min = Date.now() - 400 * 864e5;
  return events.filter(ev => ev.rrule || ev.recurrenceId || !ev.start || (ev.start.allDay ? new Date(ev.start.y, ev.start.m - 1, ev.start.d).getTime() : ev.start.ms) >= min);
}

async function fetchOne(cal) {
  status.set(cal.id, { ...(status.get(cal.id) || {}), loading: true, error: "" });
  try {
    const data = await callHq({ action: "ics", url: normalizeUrl(cal.url) });
    const events = keepRelevant(parseIcs(data.text || ""));
    parsed.set(cal.id, events);
    const at = new Date().toISOString();
    status.set(cal.id, { at, error: "" });
    try { localStorage.setItem(CACHE_PREFIX + cal.id, JSON.stringify({ url: cal.url, at, events })); } catch (_) { /* full */ }
  } catch (error) {
    status.set(cal.id, { ...(status.get(cal.id) || {}), loading: false, error: error.message || "Couldn't load" });
  }
}

let refreshing = null;
export function refreshCalendars(force = false) {
  if (refreshing) return refreshing;
  const cals = (ctx.getState().calendars || []).filter(cal => cal.url);
  const due = cals.filter(cal => force || !status.get(cal.id)?.at || Date.now() - new Date(status.get(cal.id).at).getTime() > REFRESH_MS);
  if (!due.length) return Promise.resolve();
  refreshing = Promise.all(due.map(fetchOne)).finally(() => { refreshing = null; memo.key = ""; ctx.onUpdate(); });
  return refreshing;
}

export async function refreshOne(cal) {
  await fetchOne(cal);
  memo.key = "";
  ctx.onUpdate();
}

export function forgetCalendar(id) {
  parsed.delete(id); status.delete(id); memo.key = "";
  try { localStorage.removeItem(CACHE_PREFIX + id); } catch (_) { /* ignore */ }
}

export function calendarStatus(id) { return status.get(id) || {}; }

// Occurrences of every shown calendar between two date keys.
export function syncedOccurrences(fromKey, toKey, { includeHidden = false } = {}) {
  const cals = (ctx.getState().calendars || []).filter(cal => includeHidden || cal.show !== false);
  const sig = `${fromKey}|${toKey}|${cals.map(c => c.id + (c.show !== false) + c.color + c.name + (status.get(c.id)?.at || "")).join(",")}`;
  if (memo.key === sig) return memo.list;
  const list = [];
  cals.forEach(cal => {
    const events = parsed.get(cal.id);
    if (!events) return;
    try {
      expandIcs(events, fromKey, toKey).forEach((o, i) => list.push({ ...o, calId: cal.id, calName: cal.name || "Calendar", color: cal.color || CAL_COLORS[0], id: `sync-${cal.id}-${o.date}-${o.time}-${i}` }));
    } catch (_) { /* skip bad calendar */ }
  });
  list.sort((a, b) => a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || ""));
  memo = { key: sig, list };
  return list;
}
