// Supabase Edge Function: "hq"
// Helpers for Mina HQ:
//   • ics          read a private Google / iCloud / Outlook calendar link (signed-in user only)
//   • key          the public key phones need to turn on notifications (created automatically)
//   • subscribe    save this device for notifications            • unsubscribe
//   • test         send a test notification to your devices
//   • tick         run every minute by the database scheduler: sends the reminders that are due
//
// Deploy with "Verify JWT" turned OFF (the scheduler has no login). Each action checks for itself:
// user actions need your Mina HQ login; "tick" needs the private scheduler key stored in the database.
// No secrets to add: it uses SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, which Supabase provides.

import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// ---------- Web Push (RFC 8291 aes128gcm + RFC 8292 VAPID), WebCrypto only ----------
const enc = new TextEncoder();
function b64u(bytes) {
  let s = "";
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64u(str) {
  const pad = "=".repeat((4 - (str.length % 4)) % 4);
  const raw = atob((str + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
function concat(...parts) {
  const len = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
async function hkdf(salt, ikm, info, length) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

export async function makeVapidKeys() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  return { publicKey: b64u(pub), privateJwk: jwk };
}

async function vapidHeader(endpoint, vapid, subject) {
  const aud = new URL(endpoint).origin;
  const header = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const key = await crypto.subtle.importKey("jwk", vapid.privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${header}.${payload}`)));
  return `vapid t=${header}.${payload}.${b64u(sig)}, k=${vapid.publicKey}`;
}

export async function encryptPayload(subscription, plaintext) {
  const uaPublic = unb64u(subscription.keys.p256dh);
  const authSecret = unb64u(subscription.keys.auth);
  const local = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, concat(enc.encode("WebPush: info\0"), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aesKey = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const data = concat(enc.encode(plaintext), new Uint8Array([2]));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, data));
  const rs = new Uint8Array(4); new DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

export async function sendPush(subscription, message, vapid, subject = "https://panimre.github.io/mina-hq/") {
  const body = await encryptPayload(subscription, JSON.stringify(message));
  const res = await fetch(subscription.endpoint, {
    method: "POST",
    headers: {
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "3600",
      Urgency: "high",
      Authorization: await vapidHeader(subscription.endpoint, vapid, subject),
    },
    body,
  });
  return res.status;
}

// ---------- Database helpers ----------
function admin() {
  return createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
}

async function getConfig(db) {
  const { data, error } = await db.from("hq_notify_config").select("*").eq("id", 1).maybeSingle();
  if (error) throw new Error("Run setup-phase6.sql first (" + error.message + ")");
  let row = data;
  if (!row) {
    await db.from("hq_notify_config").insert({ id: 1 });
    row = (await db.from("hq_notify_config").select("*").eq("id", 1).single()).data;
  }
  if (!row.vapid_public || !row.vapid_private) {
    const keys = await makeVapidKeys();
    await db.from("hq_notify_config").update({ vapid_public: keys.publicKey, vapid_private: keys.privateJwk }).eq("id", 1);
    row.vapid_public = keys.publicKey; row.vapid_private = keys.privateJwk;
  }
  return row;
}

async function userFromRequest(req) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await admin().auth.getUser(token);
  return data?.user || null;
}

async function sendToUser(db, cfg, userId, message) {
  const { data: subs } = await db.from("hq_push_subs").select("endpoint, sub").eq("user_id", userId);
  let sent = 0;
  for (const row of subs || []) {
    try {
      const status = await sendPush(row.sub, message, { publicKey: cfg.vapid_public, privateJwk: cfg.vapid_private });
      if (status === 404 || status === 410) await db.from("hq_push_subs").delete().eq("endpoint", row.endpoint);
      else if (status < 300) { sent++; await db.from("hq_push_subs").update({ last_ok: new Date().toISOString() }).eq("endpoint", row.endpoint); }
      else console.warn("push status", status, row.endpoint.slice(0, 40));
    } catch (err) { console.warn("push failed", String(err)); }
  }
  return sent;
}

// Block links that point inside a private network.
function safeCalendarUrl(raw) {
  let url;
  try { url = new URL(String(raw || "").trim().replace(/^webcals?:\/\//i, "https://")); } catch { return null; }
  if (url.protocol !== "https:") return null;
  const h = url.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h.includes(":") || /^\d+$/.test(h)) return null;
  return url;
}

async function fetchCalendar(raw) {
  const url = safeCalendarUrl(raw);
  if (!url) return { error: "That doesn't look like a calendar link. It should start with https:// or webcal://" };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url.href, { headers: { Accept: "text/calendar, text/plain, */*", "User-Agent": "MinaHQ/1.0" }, redirect: "follow", signal: ctrl.signal });
    if (res.status === 401 || res.status === 403) return { error: "The calendar service refused the link. It may be private or turned off." };
    if (res.status === 404) return { error: "Link not found. It may have been reset. Copy a fresh link." };
    if (!res.ok) return { error: `The calendar service answered ${res.status}.` };
    const text = await res.text();
    if (text.length > 8_000_000) return { error: "This calendar is too large to load." };
    if (!text.includes("BEGIN:VCALENDAR")) return { error: "That link didn't return a calendar. Use the iCal / .ics link, not the normal web link." };
    return { text };
  } catch (err) {
    return { error: err?.name === "AbortError" ? "The calendar took too long to answer." : "Couldn't reach that calendar." };
  } finally { clearTimeout(timer); }
}

async function tick(db, cfg) {
  const now = Date.now();
  const { data: subs } = await db.from("hq_push_subs").select("user_id");
  const users = [...new Set((subs || []).map((s) => s.user_id))];
  let total = 0;
  for (const userId of users) {
    const { data: doc } = await db.from("hq_docs").select("data").eq("user_id", userId).eq("key", "hq-snapshot").maybeSingle();
    const plan = Array.isArray(doc?.data?.notify) ? doc.data.notify : [];
    const due = plan.filter((p) => { const t = Date.parse(p.at); return t <= now + 30_000 && t > now - 20 * 60_000; }).slice(0, 8);
    if (!due.length) continue;
    const { data: fresh } = await db.from("hq_push_sent")
      .upsert(due.map((p) => ({ user_id: userId, id: String(p.id).slice(0, 200) })), { onConflict: "user_id,id", ignoreDuplicates: true })
      .select("id");
    const freshIds = new Set((fresh || []).map((r) => r.id));
    for (const p of due) {
      if (!freshIds.has(String(p.id).slice(0, 200))) continue;
      total += await sendToUser(db, cfg, userId, { title: String(p.title || "Mina HQ").slice(0, 120), body: String(p.body || "").slice(0, 400), url: p.url || "./", tag: String(p.id).slice(0, 60) });
    }
  }
  if (new Date(now).getUTCMinutes() === 7) await db.from("hq_push_sent").delete().lt("sent_at", new Date(now - 4 * 864e5).toISOString());
  return total;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  let body = {};
  try { body = await req.json(); } catch { /* empty */ }
  const action = String(body.action || "");
  const db = admin();

  try {
    if (action === "tick") {
      const cfg = await getConfig(db);
      if (!cfg.cron_key || req.headers.get("x-cron-key") !== cfg.cron_key) return json({ error: "Not allowed" }, 401);
      return json({ ok: true, sent: await tick(db, cfg) });
    }

    const user = await userFromRequest(req);
    if (!user) return json({ error: "Sign in first", code: "session_expired" }, 401);

    if (action === "ics") return json(await fetchCalendar(body.url));
    if (action === "key") { const cfg = await getConfig(db); return json({ publicKey: cfg.vapid_public }); }
    if (action === "subscribe") {
      const sub = body.subscription;
      if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) return json({ error: "Bad subscription" }, 400);
      const { error } = await db.from("hq_push_subs").upsert({ endpoint: sub.endpoint, user_id: user.id, sub, device: String(body.device || "").slice(0, 40), created_at: new Date().toISOString() }, { onConflict: "endpoint" });
      if (error) throw error;
      return json({ ok: true });
    }
    if (action === "unsubscribe") {
      await db.from("hq_push_subs").delete().eq("endpoint", String(body.endpoint || "")).eq("user_id", user.id);
      return json({ ok: true });
    }
    if (action === "test") {
      const cfg = await getConfig(db);
      const sent = await sendToUser(db, cfg, user.id, { title: "Mina HQ 🔔", body: "Notifications are working on this device.", url: "./#dashboard", tag: "test" });
      return json({ ok: true, sent });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: String(err?.message || err) }, 500);
  }
});
