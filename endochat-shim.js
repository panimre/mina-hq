// EndoChat Studio inside Mina HQ.
// The Studio was built for claude.ai, where it asked for window.claude.use("db" | "assets" | "downloads" | "sample").
// This file gives it the same four tools, backed by your private Supabase project:
//   db        -> table hq_endochat (one row per item, locked to your login)
//   assets    -> private Storage bucket "endochat" (your files, in a folder named after your user ID)
//   downloads -> normal browser downloads
//   sample    -> the private "claude" Edge Function (AI writing)
import { sb, configured, currentUser } from "./db.js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const APP_VERSION = "3";
const TABLE = "hq_endochat";
const BUCKET = "endochat";
const MAX_BYTES = 20 * 1024 * 1024;

const root = document.getElementById("root");
function gate(title, msg, link) {
  root.innerHTML = `<div class="hq-gate"><div><b>${title}</b>${msg}${link ? `<p><a href="index.html">${link}</a></p>` : ""}</div></div>`;
}

function err(code, message) { const e = new Error(message || code); e.code = code; return e; }
const isNetwork = e => !navigator.onLine || /fetch|network|Failed to fetch|Load failed/i.test(String(e && (e.message || e)));

/* ---------------- logo ---------------- */
const FALLBACK_LOGO = "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><circle cx="120" cy="120" r="120" fill="#E4603C"/><circle cx="120" cy="120" r="96" fill="none" stroke="#FAF3E0" stroke-width="6" opacity=".5"/><text x="120" y="138" font-family="Poppins,Arial,sans-serif" font-weight="700" font-size="64" fill="#FAF3E0" text-anchor="middle">EC</text></svg>`);
function tryImg(src) {
  return new Promise(res => { const i = new Image(); i.onload = () => res(src); i.onerror = () => res(null); i.src = src; });
}
async function pickLogo() {
  for (const f of ["endochat-logo.png", "endochat-logo.webp", "endochat-logo.jpg"]) {
    const ok = await tryImg(f + "?v=" + APP_VERSION);
    if (ok) return ok;
  }
  return FALLBACK_LOGO;
}

/* ---------------- data store ---------------- */
let uid = null;
const store = {};          // coll -> Map(id -> data)
const docSubs = {};        // "coll/id" -> [cb]
const collSubs = {};       // coll -> [cb]
const mapOf = c => (store[c] = store[c] || new Map());

async function loadAll() {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(TABLE).select("coll,id,data").range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  Object.keys(store).forEach(k => store[k].clear());
  rows.forEach(r => mapOf(r.coll).set(r.id, r.data || {}));
}
function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
function emitDoc(path) {
  const [c, id] = path.split("/");
  const d = mapOf(c).get(id);
  const snap = { exists: d !== undefined, data: () => clone(d) || {} };
  (docSubs[path] || []).forEach(cb => { try { cb(snap); } catch (e) { console.error(e); } });
}
function emitColl(c) {
  const docs = [...mapOf(c).entries()].map(([id, d]) => ({ id, data: () => clone(d) }));
  (collSubs[c] || []).forEach(cb => { try { cb({ docs }); } catch (e) { console.error(e); } });
}
function emitAll() {
  Object.keys(docSubs).forEach(emitDoc);
  Object.keys(collSubs).forEach(emitColl);
}
function emitFor(c, id) {
  emitDoc(c + "/" + id);
  if (collSubs[c]) emitColl(c);
}
async function upsertRow(c, id, data) {
  const { error } = await sb.from(TABLE).upsert(
    { user_id: uid, coll: c, id, data, updated_at: new Date().toISOString() },
    { onConflict: "user_id,coll,id" });
  if (error) throw isNetwork(error) ? err("unavailable") : err("write_failed", error.message);
}
const db = {
  doc(path) {
    const [c, id] = path.split("/");
    return {
      onSnapshot(cb) { (docSubs[path] = docSubs[path] || []).push(cb); setTimeout(() => emitDoc(path), 0); return () => {}; },
      async set(data) {
        const v = clone(data) || {};
        try { await upsertRow(c, id, v); } catch (e) { throw isNetwork(e) ? err("unavailable") : e; }
        mapOf(c).set(id, v); emitFor(c, id);
      },
      async update(data) {
        const v = Object.assign({}, mapOf(c).get(id) || {}, clone(data));
        try { await upsertRow(c, id, v); } catch (e) { throw isNetwork(e) ? err("unavailable") : e; }
        mapOf(c).set(id, v); emitFor(c, id);
      },
      async delete() {
        const { error } = await sb.from(TABLE).delete().eq("coll", c).eq("id", id);
        if (error) throw isNetwork(error) ? err("unavailable") : err("write_failed", error.message);
        mapOf(c).delete(id); emitFor(c, id);
      }
    };
  },
  collection(c) {
    return { onSnapshot(cb) { (collSubs[c] = collSubs[c] || []).push(cb); setTimeout(() => emitColl(c), 0); return () => {}; } };
  }
};
async function refresh() {
  try { await loadAll(); emitAll(); } catch (e) { console.warn("EndoChat refresh failed", e); }
}
window.__endoRefresh = refresh;
let lastRefresh = Date.now();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && Date.now() - lastRefresh > 15000) { lastRefresh = Date.now(); refresh(); }
});

/* ---------------- private files ---------------- */
const urlCache = {};   // path -> {url, exp}
const pending = {};
function fillDom(id, url) {
  document.querySelectorAll(`img[data-blob="${CSS.escape(id)}"]`).forEach(img => { if (img.getAttribute("src") !== url) img.src = url; });
}
async function signed(id) {
  const c = urlCache[id];
  if (c && c.exp > Date.now()) return c.url;
  if (!pending[id]) {
    pending[id] = sb.storage.from(BUCKET).createSignedUrl(id, 60 * 60 * 6).then(({ data, error }) => {
      delete pending[id];
      if (error || !data) return "";
      urlCache[id] = { url: data.signedUrl, exp: Date.now() + 1000 * 60 * 60 * 5 };
      return data.signedUrl;
    }).catch(() => { delete pending[id]; return ""; });
  }
  return pending[id];
}
window.__blob = id => {
  const c = urlCache[id];
  if (c && c.exp > Date.now()) return c.url;
  signed(id).then(u => { if (u) fillDom(id, u); });
  return "";
};
window.__blobAsync = signed;
// Fill any newly drawn images that still need a link.
new MutationObserver(() => {
  document.querySelectorAll("img[data-blob]:not([src]), img[data-blob][src='']").forEach(img => {
    const id = img.dataset.blob; signed(id).then(u => { if (u) img.src = u; });
  });
}).observe(document.documentElement, { childList: true, subtree: true });

const assets = {
  async upload(file, opt) {
    if (!file) throw err("no_file");
    if (file.size > MAX_BYTES) throw err("too_large");
    const type = (opt && opt.type) || file.type || "application/octet-stream";
    const name = ((opt && opt.name) || file.name || "file").replace(/[^A-Za-z0-9._-]+/g, "-").slice(-80);
    const rand = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
    const path = `${uid}/${rand}-${name}`;
    const { error } = await sb.storage.from(BUCKET).upload(path, file, { contentType: type, upsert: false });
    if (error) {
      if (/size|too large|exceed/i.test(error.message)) throw err("too_large");
      if (/mime|type/i.test(error.message)) throw err("unsupported_type");
      throw err("upload_failed", error.message);
    }
    return { id: path, contentType: type, sizeBytes: file.size };
  },
  async delete(id) {
    if (!id) return;
    const { error } = await sb.storage.from(BUCKET).remove([id]);
    if (error) throw err("delete_failed", error.message);
    delete urlCache[id];
  }
};

/* ---------------- downloads ---------------- */
const downloads = {
  async save({ filename, data }) {
    const blob = data instanceof Blob ? data : new Blob([data]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename || "download"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return { status: "saved" };
  }
};

/* ---------------- AI writing (claude Edge Function) ---------------- */
async function sample(prompt, opts = {}) {
  const { data: s } = await sb.auth.getSession();
  const token = s.session && s.session.access_token;
  if (!token) throw err("session_expired");
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/claude`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, apikey: SUPABASE_ANON_KEY },
      body: JSON.stringify({ prompt, max_tokens: opts.maxTokens || 1500 }),
      signal: opts.signal
    });
  } catch (e) {
    if (e && e.name === "AbortError") throw err("cancelled");
    throw err("network");
  }
  let body = {};
  try { body = await res.json(); } catch (_) {}
  if (!res.ok) {
    if (res.status === 404) throw err("sampling_disabled");
    if (res.status === 401) throw err("session_expired");
    if (res.status === 429) throw err("rate_limited");
    throw err(body.code || "failed", body.error || "AI request failed");
  }
  if (body.refused) throw err("refused");
  const text = body.text || "";
  if (opts.onText) { try { opts.onText({ text }); } catch (_) {} }
  return { text, truncated: !!body.truncated, provider: body.provider || "Claude" };
}

/* ---------------- start ---------------- */
async function start() {
  if (!configured) { gate("Mina HQ isn't connected yet", "<p>Finish the Supabase setup first.</p>", "← Back to Mina HQ"); return; }
  let user = null;
  try { user = await currentUser(); } catch (_) {}
  if (!user) { (window.hqTop || (u => location.replace(u)))("index.html?next=endochat"); return; }
  uid = user.id;
  sb.auth.onAuthStateChange((ev, session) => { if (ev === "SIGNED_OUT" || !session) (window.hqTop || (u => location.replace(u)))("index.html"); });

  let dbReady;
  try { await loadAll(); dbReady = db; }
  catch (e) {
    console.error(e);
    const missing = /relation|does not exist|schema cache/i.test(String(e.message || e));
    gate("EndoChat Studio couldn't load",
      missing ? "<p>The EndoChat table isn't set up yet. Run <b>setup-phase4.sql</b> in Supabase (see SETUP.md, Phase 4).</p>"
              : "<p>Check your connection, then reload this page.</p>", "← Back to Mina HQ");
    return;
  }
  window.__ENDO_LOGO = await pickLogo();
  window.claude = {
    use(name) {
      if (name === "db") return Promise.resolve(dbReady);
      if (name === "assets") return Promise.resolve(assets);
      if (name === "downloads") return Promise.resolve(downloads);
      if (name === "sample") return Promise.resolve(sample);
      return Promise.reject(err("unknown"));
    }
  };
  const s = document.createElement("script");
  s.src = "endochat-app.js?v=" + APP_VERSION;
  document.body.appendChild(s);
}
start();
