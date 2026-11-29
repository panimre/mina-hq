// Mina HQ widgets for the Scriptable app (iPhone + iPad).
// One script, many widgets. Long-press a widget → Edit Widget → set Parameter to:
//   today     Top 3, to-dos, next events, action steps due, workout + meals   (default)
//   top3      ONLY today's Top 3 and to-dos (finished ones hidden)
//   week      the week at a glance, including synced calendars
//   goals     goal progress + Made by Mina orders/blanks + content posts due
//   fitness   this week's workouts, check marks and totals
//   meals     today's meals + grocery list
//   calendar  your next events from every calendar
//   business  Made by Mina open orders and low/out blanks
//   content   posts scheduled this week across your brands
//   money     upcoming bills by name and due date (no amounts)
// Works in Small, Medium, Large, Extra Large (iPad) and Lock Screen sizes.
// First time: open Scriptable, tap this script once and sign in with your Mina HQ email and password.
// Your login is kept in Apple's Keychain on this device.

const SUPABASE_URL = "https://yqdupjloqxmntkhbxxox.supabase.co";
const ANON_KEY = "sb_publishable_eXSgHwMlUlcuK3WJ6HlWfg_WN4kbNBP";
const SITE = "https://panimre.github.io/mina-hq/";
const KC_LOGIN = "minahq.login";
const KC_TOKEN = "minahq.token";
const CACHE_FILE = "minahq-snapshot.json";

// Pink, white & gold in Light Mode · black, gold & pink in Dark Mode.
const C = {
  ink: Color.dynamic(new Color("#2b2024"), new Color("#f6ede8")),
  soft: Color.dynamic(new Color("#7a6670"), new Color("#c2afb6")),
  bg: Color.dynamic(new Color("#fff5f7"), new Color("#121012")),
  accent: Color.dynamic(new Color("#9c7634"), new Color("#e8cb8f")),
  gold: Color.dynamic(new Color("#c9a15b"), new Color("#d9b26a")),
  blush: Color.dynamic(new Color("#b85c7a"), new Color("#e58fab")),
  track: Color.dynamic(new Color("#f6e1e8"), new Color("#33262c")),
  chip: Color.dynamic(new Color("#b85c7a"), new Color("#e58fab")),
  onChip: Color.dynamic(new Color("#ffffff"), new Color("#2a0f19")),
  late: Color.dynamic(new Color("#b4533f"), new Color("#f19a86"))
};
// Bigger text: every size in this script is multiplied by SCALE for the widget's size.
let SCALE = 1.3;

// ---------- Sign-in ----------
async function askLogin() {
  const a = new Alert();
  a.title = "Sign in to Mina HQ";
  a.message = "Use the same email and password as the Mina HQ website. Saved in this device's Keychain.";
  a.addTextField("Email", "");
  a.addSecureTextField("Password", "");
  a.addAction("Sign in");
  a.addCancelAction("Cancel");
  const i = await a.presentAlert();
  if (i === -1) return null;
  const login = { email: a.textFieldValue(0).trim(), password: a.textFieldValue(1) };
  Keychain.set(KC_LOGIN, JSON.stringify(login));
  if (Keychain.contains(KC_TOKEN)) Keychain.remove(KC_TOKEN);
  return login;
}

async function accessToken(interactive) {
  if (Keychain.contains(KC_TOKEN)) {
    try { const t = JSON.parse(Keychain.get(KC_TOKEN)); if (t.exp > Date.now() + 120000) return t.access; } catch (e) { /* refresh */ }
  }
  let login = Keychain.contains(KC_LOGIN) ? JSON.parse(Keychain.get(KC_LOGIN)) : null;
  if (!login && interactive) login = await askLogin();
  if (!login) throw new Error("NEEDS_LOGIN");
  const req = new Request(`${SUPABASE_URL}/auth/v1/token?grant_type=password`);
  req.method = "POST";
  req.headers = { apikey: ANON_KEY, "Content-Type": "application/json" };
  req.body = JSON.stringify({ email: login.email, password: login.password });
  const res = await req.loadJSON();
  if (!res.access_token) {
    if (interactive) {
      const a = new Alert(); a.title = "Couldn't sign in"; a.message = res.error_description || res.msg || "Check your email and password."; a.addAction("Try again"); a.addCancelAction("Cancel");
      if ((await a.presentAlert()) === 0) { Keychain.remove(KC_LOGIN); return accessToken(true); }
    }
    throw new Error("LOGIN_FAILED");
  }
  Keychain.set(KC_TOKEN, JSON.stringify({ access: res.access_token, exp: Date.now() + (res.expires_in || 3600) * 1000 }));
  return res.access_token;
}

async function loadSnapshot(interactive) {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.documentsDirectory(), CACHE_FILE);
  try {
    const token = await accessToken(interactive);
    const req = new Request(`${SUPABASE_URL}/rest/v1/hq_docs?key=eq.hq-snapshot&select=data,updated_at`);
    req.headers = { apikey: ANON_KEY, Authorization: `Bearer ${token}` };
    const rows = await req.loadJSON();
    if (Array.isArray(rows) && rows[0]?.data) {
      fm.writeString(path, JSON.stringify(rows[0].data));
      return rows[0].data;
    }
    if (Array.isArray(rows) && !rows.length) return { empty: true };
    if (req.response?.statusCode === 401) { Keychain.contains(KC_TOKEN) && Keychain.remove(KC_TOKEN); }
  } catch (e) {
    if (String(e.message).includes("NEEDS_LOGIN") || String(e.message).includes("LOGIN_FAILED")) {
      if (fm.fileExists(path)) return { ...JSON.parse(fm.readString(path)), stale: true };
      return { needsLogin: true };
    }
  }
  if (fm.fileExists(path)) return { ...JSON.parse(fm.readString(path)), stale: true };
  return { offline: true };
}

// ---------- Helpers ----------
const pad = n => String(n).padStart(2, "0");
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = key => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d, 12); };
function addDays(key, n) { const d = dateOf(key); d.setDate(d.getDate() + n); return keyOf(d); }
function time12(t) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}${m ? ":" + pad(m) : ""}${h < 12 ? "a" : "p"}`;
}
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WD1 = ["S", "M", "T", "W", "T", "F", "S"];

function txt(stack, s, size = 12, opts = {}) {
  const t = stack.addText(String(s));
  size = Math.round(size * SCALE);
  t.font = opts.serif ? new Font("Georgia-Bold", size) : opts.bold ? Font.boldSystemFont(size) : opts.semibold ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  t.minimumScaleFactor = opts.min || 0.7;
  t.textColor = opts.color || C.ink;
  t.lineLimit = opts.lines || 1;
  return t;
}

function bar(pct, w = 120, h = 6, color = C.gold) {
  const dc = new DrawContext();
  dc.size = new Size(w, h); dc.opaque = false; dc.respectScreenScale = true;
  const r = h / 2;
  let p = new Path(); p.addRoundedRect(new Rect(0, 0, w, h), r, r); dc.addPath(p); dc.setFillColor(C.track); dc.fillPath();
  const fw = Math.max(h, Math.min(w, w * (pct || 0) / 100));
  if (pct > 0) { p = new Path(); p.addRoundedRect(new Rect(0, 0, fw, h), r, r); dc.addPath(p); dc.setFillColor(color); dc.fillPath(); }
  return dc.getImage();
}

function header(w, label, right) {
  const row = w.addStack(); row.centerAlignContent();
  txt(row, "✦ " + label, 11, { bold: true, color: C.accent });
  row.addSpacer();
  if (right) txt(row, right, 11, { bold: true, color: C.blush });
  w.addSpacer(6);
}

function bullet(stack, s, opts = {}) {
  const row = stack.addStack(); row.centerAlignContent(); row.spacing = 5;
  txt(row, opts.mark || "•", opts.size || 12, { color: opts.markColor || C.soft });
  txt(row, s, opts.size || 12, { color: opts.color || C.ink, lines: opts.lines || 1, min: 0.8 });
  return row;
}

function sizes(family) {
  return {
    small: family === "small", medium: family === "medium",
    big: family === "large" || family === "extraLarge", xl: family === "extraLarge",
    lock: String(family).startsWith("accessory")
  };
}

// ---------- Widgets ----------
function todayWidget(w, snap, family) {
  const s = sizes(family);
  const today = keyOf(new Date());
  const d = (snap.days || {})[today] || { top3: [], todos: [], events: [], steps: [], orders: [], posts: [], bills: [] };
  const nowHM = `${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`;
  const upcoming = d.events.filter(e => !e.time || e.end >= nowHM || e.time >= nowHM);
  const nextTimed = d.events.find(e => e.time && e.time >= nowHM);
  const stepsOpen = d.steps.filter(x => !x.done);
  const overdue = snap.overdue || [];
  const dueCount = stepsOpen.length + d.bills.filter(b => !b.done).length + d.orders.filter(o => o.status !== "Done" && o.status !== "Shipped").length + d.posts.filter(p => p.status !== "Posted").length;
  w.url = SITE + "#today";

  if (family === "accessoryInline") { txt(w, nextTimed ? `${time12(nextTimed.time)} ${nextTimed.t}` : `${dueCount} due today`, 12); return; }
  if (family === "accessoryCircular") {
    const st = w.addStack(); st.layoutVertically(); st.centerAlignContent();
    txt(st, String(dueCount + overdue.length), 24, { bold: true }); txt(st, "due", 11, { bold: true }); return;
  }
  if (family === "accessoryRectangular") {
    txt(w, "TODAY", 10, { bold: true });
    txt(w, nextTimed ? `${time12(nextTimed.time)} ${nextTimed.t}` : (d.top3.find(x => !x.done)?.t || "No events left"), 13, { semibold: true, lines: 1 });
    txt(w, `${dueCount} due${overdue.length ? ` · ${overdue.length} overdue` : ""}`, 11);
    return;
  }

  const date = new Date();
  header(w, s.small ? "TODAY" : `TODAY · ${WD[date.getDay()].toUpperCase()} ${date.getDate()}`, s.small ? `${WD[date.getDay()]} ${date.getDate()}` : (dueCount ? `${dueCount} due` : ""));

  if (s.small) {
    const pris = d.top3.filter(x => !x.done).slice(0, 3);
    if (pris.length) pris.forEach((p, i) => bullet(w, p.t, { mark: String(i + 1), markColor: C.blush, size: 12, lines: 2 }));
    else if (upcoming.length) upcoming.slice(0, 3).forEach(e => bullet(w, `${e.time ? time12(e.time) + " " : ""}${e.t}`, { size: 12 }));
    else txt(w, "Nothing scheduled. Pick your Top 3 in HQ.", 12, { lines: 3, color: C.soft });
    w.addSpacer();
    txt(w, `${upcoming.length} event${upcoming.length === 1 ? "" : "s"} · ${stepsOpen.length} step${stepsOpen.length === 1 ? "" : "s"}`, 10, { color: C.soft });
    return;
  }

  const body = w.addStack(); body.spacing = 12;
  const left = body.addStack(); left.layoutVertically(); left.spacing = 3;
  const right = body.addStack(); right.layoutVertically(); right.spacing = 3;
  const limit = 3;

  txt(left, "TOP 3", 9, { bold: true, color: C.soft });
  if (d.top3.length) d.top3.forEach((p, i) => bullet(left, p.t, { mark: p.done ? "✓" : String(i + 1), markColor: C.accent, color: p.done ? C.soft : C.ink }));
  else txt(left, "Not set yet", 12, { color: C.soft });
  if (s.big) {
    left.addSpacer(6);
    txt(left, "TO-DO", 9, { bold: true, color: C.soft });
    const todos = d.todos.filter(t => !t.done);
    if (todos.length) todos.slice(0, limit).forEach(t => bullet(left, t.t, { mark: "☐" }));
    else txt(left, d.todos.length ? "All done ✓" : "No to-dos", 12, { color: C.soft });
    left.addSpacer(6);
    txt(left, "ACTION STEPS", 9, { bold: true, color: C.soft });
    overdue.slice(0, 2).forEach(x => bullet(left, x.t, { mark: "!", markColor: C.late }));
    if (stepsOpen.length) stepsOpen.slice(0, limit - Math.min(2, overdue.length)).forEach(x => bullet(left, x.t, { mark: "○", markColor: C.accent }));
    else if (!overdue.length) txt(left, "None due today", 12, { color: C.soft });
  }

  txt(right, "NEXT UP", 9, { bold: true, color: C.soft });
  if (upcoming.length) upcoming.slice(0, s.big ? limit : (d.workout && !d.workout.rest ? 1 : 2)).forEach(e => bullet(right, `${e.time ? time12(e.time) + " " : ""}${e.t}`, { mark: "●", markColor: e.color ? new Color(e.color) : C.blush }));
  else txt(right, "No more events", 12, { color: C.soft });
  if (d.workout && !d.workout.rest) bullet(right, d.workout.t, { mark: d.workout.done ? "✓" : "💪", markColor: C.gold, color: d.workout.done ? C.soft : C.ink });
  if (!s.big && stepsOpen.length) bullet(right, `${stepsOpen.length} action step${stepsOpen.length === 1 ? "" : "s"} due`, { mark: "○", markColor: C.accent });
  if (s.big) {
    right.addSpacer(6);
    const extras = [
      ...(d.meals || []).slice(0, 3).map(m => `🥗 ${m.slot}: ${m.t}`),
      ...d.bills.filter(b => !b.done).map(b => `◈ ${b.t}`),
      ...d.orders.filter(o => o.status !== "Done" && o.status !== "Shipped").map(o => `🧾 ${o.t}${o.client ? " · " + o.client : ""}`),
      ...d.posts.filter(p => p.status !== "Posted").map(p => `✎ ${p.t}`)
    ];
    txt(right, "ALSO DUE", 9, { bold: true, color: C.soft });
    if (extras.length) extras.slice(0, limit).forEach(x => txt(right, x, 12, { lines: 1, min: 0.8 }));
    else txt(right, "Nothing else", 12, { color: C.soft });
  }
  w.addSpacer();
}

function weekWidget(w, snap, family) {
  const s = sizes(family);
  const today = keyOf(new Date());
  const dow = (dateOf(today).getDay() + 6) % 7;
  const start = addDays(today, -dow);
  const keys = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const day = k => (snap.days || {})[k] || null;
  const items = k => { const d = day(k); if (!d) return []; return [...(d.workout && !d.workout.rest ? [{ t: `💪 ${d.workout.t}` }] : []), ...d.events.filter(e => e.wk !== false).map(e => ({ t: `${e.time ? time12(e.time) + " " : ""}${e.t}`, color: e.color })), ...d.steps.filter(x => !x.done).map(x => ({ t: `○ ${x.t}` })), ...d.orders.map(o => ({ t: `🧾 ${o.t}` })), ...d.posts.filter(p => p.status !== "Posted").map(p => ({ t: `✎ ${p.t}` }))]; };
  const total = keys.filter(k => k >= today).reduce((n, k) => n + items(k).length, 0);
  w.url = SITE + "#week";

  if (family === "accessoryInline") { txt(w, `This week: ${total} items left`, 12); return; }
  if (family === "accessoryCircular") { const st = w.addStack(); st.layoutVertically(); txt(st, String(total), 22, { bold: true }); txt(st, "week", 10); return; }
  if (family === "accessoryRectangular") {
    txt(w, "THIS WEEK", 10, { bold: true });
    const nextKey = keys.find(k => k > today && items(k).length);
    txt(w, nextKey ? `${WD[dateOf(nextKey).getDay()]}: ${items(nextKey)[0].t}` : "Clear week ahead", 12, { semibold: true });
    txt(w, `${total} items left`, 11);
    return;
  }

  const a = dateOf(start), b = dateOf(keys[6]);
  header(w, "THIS WEEK", `${a.toLocaleDateString("en-US", { month: "short", day: "numeric" })}–${b.getDate()}`);

  if (s.small) {
    const upcoming = keys.filter(k => k >= today).flatMap(k => items(k).map(x => ({ ...x, k }))).slice(0, 3);
    if (upcoming.length) upcoming.forEach(x => bullet(w, `${k2d(x.k, today)} ${x.t}`, { size: 11 }));
    else txt(w, "Nothing planned. Enjoy the space.", 12, { color: C.soft, lines: 3 });
    w.addSpacer();
    return;
  }

  // Day strip
  const strip = w.addStack(); strip.spacing = s.big ? 6 : 4;
  keys.forEach(k => {
    const col = strip.addStack(); col.layoutVertically(); col.centerAlignContent();
    const isToday = k === today;
    col.backgroundColor = isToday ? C.chip : C.track;
    col.cornerRadius = 10; col.setPadding(4, 4, 4, 4);
    const n = items(k).length;
    txt(col, WD1[dateOf(k).getDay()], 9, { bold: true, color: isToday ? C.onChip : C.soft });
    txt(col, String(dateOf(k).getDate()), 13, { bold: true, color: isToday ? C.onChip : C.ink });
    txt(col, n ? "•".repeat(Math.min(n, 3)) : " ", 9, { color: isToday ? C.onChip : C.gold });
  });
  w.addSpacer(8);

  const wk = snap.week || {};
  if (s.big) {
    const list = w.addStack(); list.layoutVertically(); list.spacing = 3;
    keys.filter(k => k >= today).forEach(k => {
      const it = items(k);
      const row = list.addStack(); row.spacing = 6;
      txt(row, `${WD[dateOf(k).getDay()]} ${dateOf(k).getDate()}`, 11, { bold: true, color: k === today ? C.accent : C.soft });
      txt(row, it.length ? it.slice(0, s.xl ? 2 : 1).map(x => x.t).join("  ·  ") : "—", 11, { lines: 1, min: 0.7 });
    });
    list.addSpacer(6);
  }
  if (wk.top3?.length) {
    txt(w, "WEEKLY TOP 3", 9, { bold: true, color: C.soft });
    wk.top3.slice(0, s.big ? 3 : 1).forEach((p, i) => bullet(w, p.t, { mark: p.done ? "✓" : String(i + 1), markColor: C.accent, color: p.done ? C.soft : C.ink, size: 11 }));
  } else {
    const next = keys.filter(k => k >= today).flatMap(k => items(k).map(x => ({ ...x, k })))[0];
    txt(w, next ? `Next: ${k2d(next.k, today)} ${next.t}` : "Set your weekly Top 3 in HQ", 11, { color: C.soft, lines: 2 });
  }
  w.addSpacer();
}

function k2d(k, today) { return k === today ? "Today" : WD[dateOf(k).getDay()]; }

function goalsWidget(w, snap, family) {
  const s = sizes(family);
  const goals = snap.goals || [];
  const biz = snap.business || null;
  const today = keyOf(new Date());
  const d = (snap.days || {})[today] || { posts: [], orders: [] };
  const postsDue = d.posts.filter(p => p.status !== "Posted");
  w.url = SITE + "#goals";

  if (family === "accessoryInline") { txt(w, biz ? `${biz.open} open orders${biz.low ? ` · ${biz.low} low` : ""}` : `${goals.length} goals in motion`, 12); return; }
  if (family === "accessoryCircular") { const st = w.addStack(); st.layoutVertically(); txt(st, biz ? String(biz.open) : String(goals.length), 22, { bold: true }); txt(st, biz ? "orders" : "goals", 10); return; }
  if (family === "accessoryRectangular") {
    txt(w, "GOALS & BUSINESS", 10, { bold: true });
    if (goals[0]) txt(w, `${goals[0].p}% ${goals[0].t}`, 12, { semibold: true });
    txt(w, `${biz ? `${biz.open} orders · ${biz.low} low · ` : ""}${postsDue.length} posts`, 11);
    return;
  }

  header(w, s.small ? "GOALS" : "GOALS & BUSINESS", s.small ? "" : `${goals.length} active`);
  const count = s.small ? 3 : s.big ? 4 : 2;
  const barW = s.small ? 120 : s.big ? 150 : 110;
  const main = w.addStack(); main.spacing = 14;
  const left = main.addStack(); left.layoutVertically(); left.spacing = s.big ? 6 : 4;
  if (!goals.length) txt(left, "No active goals.", 12, { color: C.soft });
  goals.slice(0, count).forEach(g => {
    const row = left.addStack(); row.spacing = 6; row.centerAlignContent();
    txt(row, `${g.p}%`, 11, { bold: true, color: C.accent });
    txt(row, g.t, 12, { lines: 1, min: 0.8 });
    left.addImage(bar(g.p, barW, 7, C.gold));
    if (s.big && g.next) txt(left, `Next: ${g.next}`, 10, { color: C.soft, lines: 1 });
  });
  if (!s.small) {
    const right = main.addStack(); right.layoutVertically(); right.spacing = 4;
    txt(right, "MADE BY MINA", 9, { bold: true, color: C.soft });
    if (biz) {
      txt(right, `${biz.open} open order${biz.open === 1 ? "" : "s"}`, 12, { semibold: true });
      if (biz.overdue) txt(right, `${biz.overdue} overdue`, 11, { color: C.late });
      txt(right, `${biz.low} blank${biz.low === 1 ? "" : "s"} low/out`, 11, { color: biz.low ? C.late : C.soft });
    } else txt(right, "Open HQ once to load", 11, { color: C.soft });
    right.addSpacer(6);
    txt(right, "CONTENT TODAY", 9, { bold: true, color: C.soft });
    if (postsDue.length) postsDue.slice(0, s.big ? 3 : 1).forEach(p => txt(right, `✎ ${p.t}`, 11, { lines: 1, min: 0.8 }));
    else txt(right, "Nothing to post", 11, { color: C.soft });
  }
  w.addSpacer();
}


// ---------- More widgets ----------
function lockLine(w, title, line1, line2) {
  txt(w, title, 10, { bold: true });
  if (line1) txt(w, line1, 13, { semibold: true });
  if (line2) txt(w, line2, 11);
}
function lockNum(w, n, label) { const st = w.addStack(); st.layoutVertically(); txt(st, String(n), 24, { bold: true }); txt(st, label, 11, { bold: true }); }
function counts(s, small, med, big) { return s.small ? small : s.big ? big : med; }

function top3Widget(w, snap, family) {
  const s = sizes(family);
  const today = keyOf(new Date());
  const d = (snap.days || {})[today] || { top3: [], todos: [] };
  const pris = d.top3.map((p, i) => ({ ...p, n: i + 1 })).filter(p => !p.done);
  const todos = d.todos.filter(t => !t.done);
  const left = pris.length + todos.length;
  w.url = SITE + "#today";
  if (family === "accessoryInline") { txt(w, left ? `${left} left today` : "All done ✨", 12); return; }
  if (family === "accessoryCircular") { lockNum(w, left, "left"); return; }
  if (family === "accessoryRectangular") { lockLine(w, "TODAY", pris[0]?.t || todos[0]?.t || "All done ✨", left > 1 ? `+ ${left - 1} more` : ""); return; }
  const date = new Date();
  header(w, "TODAY", `${WD[date.getDay()]} ${date.getDate()}`);
  if (!left) {
    w.addSpacer();
    txt(w, "All done ✨", 20, { bold: true, color: C.blush });
    txt(w, (d.top3.length || d.todos.length) ? "Everything's checked off." : "No Top 3 or to-dos set for today.", 12, { color: C.soft, lines: 2 });
    w.addSpacer();
    return;
  }
  const max = counts(s, 4, 4, 9);
  let shown = 0;
  if (pris.length) {
    if (!s.small) txt(w, "TOP 3", 9, { bold: true, color: C.soft });
    pris.forEach(p => { if (shown < max) { bullet(w, p.t, { mark: String(p.n), markColor: C.blush, size: 13, lines: s.small ? 2 : 1 }); shown++; } });
  }
  if (todos.length && shown < max) {
    w.addSpacer(4);
    if (!s.small) txt(w, "TO-DO", 9, { bold: true, color: C.soft });
    todos.forEach(t => { if (shown < max) { bullet(w, t.t, { mark: "☐", markColor: C.gold, size: 13 }); shown++; } });
  }
  if (left > shown) txt(w, `+ ${left - shown} more`, 10, { color: C.soft });
  w.addSpacer();
}

function fitnessWidget(w, snap, family) {
  const s = sizes(family);
  const f = snap.fitnessWeek || { days: [], goal: {}, done: 0, mins: 0 };
  const today = keyOf(new Date());
  const t = f.days.find(x => x.d === today);
  w.url = SITE + "#fitness";
  if (family === "accessoryInline") { txt(w, t && t.t ? `💪 ${t.t}` : `${f.done}/${f.goal.workouts || "–"} workouts`, 12); return; }
  if (family === "accessoryCircular") { lockNum(w, `${f.done}/${f.goal.workouts || 0}`, "workouts"); return; }
  if (family === "accessoryRectangular") { lockLine(w, "FITNESS", t && t.t ? `${t.done ? "✓ " : ""}${t.t}` : "No workout today", `${f.done}/${f.goal.workouts || "–"} done · ${f.mins} min`); return; }
  header(w, "FITNESS", `${f.done}/${f.goal.workouts || "–"} this week`);
  txt(w, t && t.t ? (t.rest ? "Rest day 😌" : `${t.done ? "✓ " : ""}${t.t}`) : "No workout planned today", s.small ? 15 : 14, { bold: true, color: t && t.done ? C.soft : C.ink, lines: 2 });
  w.addSpacer(6);
  if (!s.small) {
    const strip = w.addStack(); strip.spacing = 4;
    f.days.forEach(x => {
      const col = strip.addStack(); col.layoutVertically(); col.centerAlignContent();
      col.backgroundColor = x.d === today ? C.chip : C.track; col.cornerRadius = 10; col.setPadding(4, 4, 4, 4);
      txt(col, WD1[dateOf(x.d).getDay()], 9, { bold: true, color: x.d === today ? C.onChip : C.soft });
      txt(col, x.rest ? "😌" : x.done ? "✓" : x.t ? "•" : " ", 12, { bold: true, color: x.d === today ? C.onChip : C.gold });
    });
    w.addSpacer(6);
  }
  const barW = s.small ? 120 : s.big ? 280 : 200;
  txt(w, `${f.mins} / ${f.goal.minutes || "–"} min`, 11, { color: C.soft });
  w.addImage(bar(f.goal.minutes ? Math.round(f.mins / f.goal.minutes * 100) : 0, barW, 7));
  if (s.big) {
    w.addSpacer(8);
    f.days.filter(x => x.d >= today && x.t).slice(0, 5).forEach(x => bullet(w, `${WD[dateOf(x.d).getDay()]} · ${x.t}`, { mark: x.done ? "✓" : "○", markColor: C.gold, size: 12 }));
  }
  w.addSpacer();
}

function mealsWidget(w, snap, family) {
  const s = sizes(family);
  const today = keyOf(new Date());
  const d = (snap.days || {})[today] || {};
  const meals = d.meals || [];
  const g = snap.grocery || { left: 0, items: [] };
  w.url = SITE + "#nutrition";
  if (family === "accessoryInline") { txt(w, meals[0] ? `🥗 ${meals.find(m => m.slot === "Dinner")?.t || meals[0].t}` : `${g.left} groceries`, 12); return; }
  if (family === "accessoryCircular") { lockNum(w, g.left, "to buy"); return; }
  if (family === "accessoryRectangular") { lockLine(w, "MEALS", meals.find(m => m.slot === "Dinner") ? `Dinner: ${meals.find(m => m.slot === "Dinner").t}` : meals[0] ? `${meals[0].slot}: ${meals[0].t}` : "No meals planned", `${g.left} on grocery list`); return; }
  header(w, "TODAY'S MEALS", g.left ? `🛒 ${g.left}` : "");
  if (meals.length) meals.slice(0, s.small ? 3 : 4).forEach(m => {
    const row = w.addStack(); row.spacing = 6;
    txt(row, m.slot.slice(0, s.small ? 1 : 9), 10, { bold: true, color: C.accent });
    txt(row, m.t, 13, { lines: 1 });
  });
  else txt(w, "No meals planned for today.", 13, { color: C.soft, lines: 2 });
  if (s.big && g.items.length) {
    w.addSpacer(8);
    txt(w, "GROCERY LIST", 9, { bold: true, color: C.soft });
    g.items.slice(0, 6).forEach(i => bullet(w, i, { mark: "☐", markColor: C.gold, size: 12 }));
  }
  w.addSpacer();
}

function calendarWidget(w, snap, family) {
  const s = sizes(family);
  const today = keyOf(new Date());
  const nowHM = `${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`;
  const list = [];
  for (let i = 0; i < 14; i++) {
    const k = addDays(today, i); const d = (snap.days || {})[k]; if (!d) continue;
    d.events.forEach(e => { if (i === 0 && e.time && (e.end || e.time) < nowHM) return; list.push({ ...e, k }); });
  }
  w.url = SITE + "#calendar";
  const next = list[0];
  const lbl = e => `${k2d(e.k, today)}${e.time ? " " + time12(e.time) : ""}`;
  if (family === "accessoryInline") { txt(w, next ? `${lbl(next)} ${next.t}` : "No upcoming events", 12); return; }
  if (family === "accessoryCircular") { lockNum(w, list.filter(e => e.k === today).length, "today"); return; }
  if (family === "accessoryRectangular") { lockLine(w, "NEXT UP", next ? next.t : "Nothing coming up", next ? lbl(next) : ""); return; }
  header(w, "CALENDAR", `${list.filter(e => e.k === today).length} today`);
  if (!list.length) { txt(w, "Nothing coming up. Enjoy the space.", 13, { color: C.soft, lines: 2 }); w.addSpacer(); return; }
  list.slice(0, counts(s, 3, 3, 8)).forEach(e => {
    const row = w.addStack(); row.spacing = 6; row.centerAlignContent();
    txt(row, "●", 10, { color: e.color ? new Color(e.color) : C.blush });
    const col = row.addStack(); col.layoutVertically();
    txt(col, e.t, 13, { semibold: true, lines: 1 });
    txt(col, `${lbl(e)}${e.cal && !s.small ? " · " + e.cal : ""}`, 10, { color: C.soft });
    w.addSpacer(3);
  });
  w.addSpacer();
}

function businessWidget(w, snap, family) {
  const s = sizes(family);
  const b = snap.business;
  const today = keyOf(new Date());
  w.url = SITE + "#business";
  if (!b) { txt(w, "Made by Mina", 13, { bold: true, color: C.accent }); txt(w, "Open HQ once to load your orders.", 11, { color: C.soft, lines: 3 }); return; }
  if (family === "accessoryInline") { txt(w, `${b.open} orders${b.low ? ` · ${b.low} low` : ""}`, 12); return; }
  if (family === "accessoryCircular") { lockNum(w, b.open, "orders"); return; }
  if (family === "accessoryRectangular") { lockLine(w, "MADE BY MINA", `${b.open} open order${b.open === 1 ? "" : "s"}`, `${b.overdue ? b.overdue + " overdue · " : ""}${b.low} blanks low`); return; }
  header(w, "MADE BY MINA", b.overdue ? `${b.overdue} overdue` : "");
  const top = w.addStack(); top.spacing = 14;
  const a = top.addStack(); a.layoutVertically(); txt(a, String(b.open), 22, { bold: true, color: C.blush }); txt(a, "open orders", 10, { color: C.soft });
  const c = top.addStack(); c.layoutVertically(); txt(c, String(b.low), 22, { bold: true, color: b.low ? C.late : C.gold }); txt(c, "blanks low/out", 10, { color: C.soft });
  if (!s.small) {
    w.addSpacer(6);
    (b.orders || []).slice(0, s.big ? 4 : 2).forEach(o => bullet(w, `${o.t}${o.client ? " · " + o.client : ""}${o.due ? " · " + (o.due < today ? "overdue" : k2d(o.due, today) === "Today" ? "today" : dateOf(o.due).toLocaleDateString("en-US", { month: "short", day: "numeric" })) : ""}`, { mark: "🧾", size: 12, color: o.due && o.due < today ? C.late : C.ink }));
    if (s.big && (b.low || 0)) {
      w.addSpacer(6); txt(w, "RUNNING LOW", 9, { bold: true, color: C.soft });
      (b.lowItems || []).slice(0, 3).forEach(x => bullet(w, `${x.t}: ${x.n}`, { mark: x.out ? "✕" : "!", markColor: C.late, size: 12 }));
    }
  }
  w.addSpacer();
}

function contentWidget(w, snap, family) {
  const s = sizes(family);
  const today = keyOf(new Date());
  const dow = (dateOf(today).getDay() + 6) % 7;
  const start = addDays(today, -dow);
  const posts = [];
  for (let i = 0; i < 7; i++) { const k = addDays(start, i); ((snap.days || {})[k]?.posts || []).forEach(p => posts.push({ ...p, k })); }
  const left = posts.filter(p => p.status !== "Posted");
  const todayLeft = left.filter(p => p.k === today);
  w.url = SITE.replace(/\/$/, "") + "/content.html";
  if (family === "accessoryInline") { txt(w, todayLeft.length ? `✎ ${todayLeft.length} to post today` : `${left.length} posts left this week`, 12); return; }
  if (family === "accessoryCircular") { lockNum(w, todayLeft.length, "to post"); return; }
  if (family === "accessoryRectangular") { lockLine(w, "CONTENT", todayLeft[0] ? todayLeft[0].t : left[0] ? `${left[0].k < today ? "Late" : k2d(left[0].k, today)}: ${left[0].t}` : "All posted ✨", `${posts.length - left.length}/${posts.length} posted this week`); return; }
  header(w, "CONTENT", `${posts.length - left.length}/${posts.length} posted`);
  if (!left.length) { txt(w, posts.length ? "Everything's posted this week ✨" : "No posts scheduled this week.", 13, { color: C.soft, lines: 2 }); w.addSpacer(); return; }
  left.filter(p => p.k >= today).concat(left.filter(p => p.k < today)).slice(0, counts(s, 3, 3, 8)).forEach(p => {
    const row = w.addStack(); row.spacing = 6;
    txt(row, p.k < today ? "Late" : k2d(p.k, today), 10, { bold: true, color: p.k < today ? C.late : C.accent });
    txt(row, `${p.t}${!s.small && p.brand ? " · " + p.brand : ""}`, 12, { lines: 1 });
  });
  w.addSpacer();
}

function moneyWidget(w, snap, family) {
  const s = sizes(family);
  const today = keyOf(new Date());
  const bills = [];
  for (let i = 0; i < 14; i++) { const k = addDays(today, i); ((snap.days || {})[k]?.bills || []).forEach(b => { if (!b.done) bills.push({ ...b, k }); }); }
  w.url = SITE + "#money";
  const lbl = k => k === today ? "Today" : k === addDays(today, 1) ? "Tomorrow" : dateOf(k).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  if (family === "accessoryInline") { txt(w, bills[0] ? `◈ ${bills[0].t} · ${lbl(bills[0].k)}` : "No bills in the next 2 weeks", 12); return; }
  if (family === "accessoryCircular") { lockNum(w, bills.filter(b => b.k <= addDays(today, 6)).length, "bills"); return; }
  if (family === "accessoryRectangular") { lockLine(w, "BILLS", bills[0] ? bills[0].t : "Nothing due soon", bills[0] ? lbl(bills[0].k) : ""); return; }
  header(w, "BILLS", "next 2 weeks");
  if (!bills.length) { txt(w, "Nothing due in the next two weeks ✨", 13, { color: C.soft, lines: 2 }); w.addSpacer(); return; }
  bills.slice(0, counts(s, 3, 4, 9)).forEach(b => {
    const row = w.addStack(); row.spacing = 6;
    txt(row, lbl(b.k).replace(/, \w+ \d+$/, ""), 10, { bold: true, color: b.k === today ? C.late : C.accent });
    txt(row, b.t, 13, { lines: 1 });
  });
  w.addSpacer();
}

// ---------- Run ----------
async function build(kind, family) {
  SCALE = { small: 1.4, medium: 1.3, large: 1.35, extraLarge: 1.4, accessoryRectangular: 1.15, accessoryInline: 1, accessoryCircular: 1.2 }[family] || 1.3;
  const w = new ListWidget();
  const lock = String(family).startsWith("accessory");
  if (!lock) { w.backgroundColor = C.bg; w.setPadding(14, 15, 12, 15); }
  const snap = await loadSnapshot(!config.runsInWidget);
  if (snap.needsLogin) {
    txt(w, "Mina HQ", 13, { bold: true, color: C.accent });
    txt(w, "Open Scriptable and tap this script once to sign in.", 11, { lines: 4, color: C.soft });
    return w;
  }
  if (snap.empty || snap.offline) {
    txt(w, "Mina HQ", 13, { bold: true, color: C.accent });
    txt(w, snap.empty ? "Open Mina HQ once in Safari so it can share today's info." : "Can't reach Mina HQ right now.", 11, { lines: 4, color: C.soft });
    w.url = SITE;
    return w;
  }
  const fn = { week: weekWidget, goals: goalsWidget, top3: top3Widget, fitness: fitnessWidget, meals: mealsWidget, calendar: calendarWidget, business: businessWidget, content: contentWidget, money: moneyWidget }[kind] || todayWidget;
  fn(w, snap, family);
  if (!lock && snap.at) {
    const ageH = (Date.now() - Date.parse(snap.at)) / 36e5;
    if (ageH > 24) txt(w, `Last synced ${Math.round(ageH / 24)}d ago · open HQ to refresh`, 9, { color: C.soft });
  }
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  return w;
}

const kind = String(args.widgetParameter || "today").trim().toLowerCase();
if (config.runsInWidget) {
  Script.setWidget(await build(kind, config.widgetFamily));
} else {
  // Running in the app: sign in if needed, then show a preview.
  const pick = new Alert();
  pick.title = "Mina HQ widgets";
  pick.message = "Preview a widget (signs you in the first time).";
  const KINDS = [["today", "Today"], ["top3", "Top 3 + to-dos"], ["week", "This week"], ["goals", "Goals & business"], ["fitness", "Fitness"], ["meals", "Meals"], ["calendar", "Calendar"], ["business", "Made by Mina"], ["content", "Content"], ["money", "Bills"]];
  KINDS.forEach(x => pick.addAction(x[1]));
  pick.addDestructiveAction("Sign out of this device");
  pick.addCancelAction("Done");
  const i = await pick.presentSheet();
  if (i === KINDS.length) { if (Keychain.contains(KC_LOGIN)) Keychain.remove(KC_LOGIN); if (Keychain.contains(KC_TOKEN)) Keychain.remove(KC_TOKEN); }
  else if (i >= 0) {
    const k = KINDS[i][0];
    const size = new Alert(); size.title = "Size"; ["Small", "Medium", "Large"].forEach(x => size.addAction(x)); size.addCancelAction("Cancel");
    const s = await size.presentSheet();
    if (s >= 0) {
      const fam = ["small", "medium", "large"][s];
      const w = await build(k, fam);
      if (fam === "small") await w.presentSmall(); else if (fam === "medium") await w.presentMedium(); else await w.presentLarge();
    }
  }
}
Script.complete();
