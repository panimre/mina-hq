// Content Studio inside Mina HQ: sign-in, private saving, AI captions and EndoChat posts.
// Content Studio's own code (in content.html) calls window.__HQ for these.
import { sb, configured, currentUser, loadDoc, saveDoc } from "./db.js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const gate = (title, msg) => {
  const g = document.getElementById("hqGate");
  if (g) g.innerHTML = `<div><b>${title}</b><span>${msg}</span><p><a href="index.html">← Back to Mina HQ</a></p></div>`;
};

async function token() {
  const { data } = await sb.auth.getSession();
  const t = data.session?.access_token;
  if (!t) { (window.hqTop || (u => location.replace(u)))("index.html?next=content"); throw new Error("Signed out"); }
  return t;
}

// EndoChat Studio posts, shown on the Content calendar (read-only; tap opens EndoChat Studio).
const STATUS = p => p.publishing === "Posted (you confirmed)" ? "Posted" : p.date && p.publishing === "Scheduled (internal)" ? "Scheduled" : "Drafted";
async function endoPosts() {
  const { data, error } = await sb.from("hq_endochat").select("id,data").eq("coll", "posts");
  if (error) return [];
  return (data || []).filter(r => r.data && r.data.date).map(({ id, data: p }) => ({
    id: "endo-" + id,
    _endo: true,
    brand: "endo",
    platforms: [p.platform === "shorts" || p.platform === "youtube" ? "youtube" : p.platform].filter(x => ["instagram", "tiktok", "facebook", "linkedin", "threads", "youtube", "pinterest", "twitter"].includes(x)),
    post_type: p.category || "Post",
    topic: (p.title || "EndoChat post") + " · EndoChat Studio",
    caption: p.caption || "",
    status: STATUS(p),
    scheduled_date: `${p.date}T${p.time || "09:00"}:00`,
    created_at: p.createdAt || null
  }));
}

async function ai(prompt) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/claude`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}`, apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify({ prompt, max_tokens: 600 })
  });
  let body = {}; try { body = await res.json(); } catch (_) {}
  if (res.status === 404) throw new Error("AI captions aren't set up yet. Follow Phase 4, Step 4 in SETUP.md.");
  if (res.status === 429) throw new Error("Too many requests. Try again in a minute.");
  if (!res.ok) throw new Error(body.error || "Could not generate right now.");
  return body;
}

async function start() {
  if (!configured) { gate("Mina HQ isn't connected yet", "Finish the Supabase setup first."); return; }
  let user = null;
  try { user = await currentUser(); } catch (_) {}
  if (!user) { (window.hqTop || (u => location.replace(u)))("index.html?next=content"); return; }
  sb.auth.onAuthStateChange((ev, session) => { if (ev === "SIGNED_OUT" || !session) (window.hqTop || (u => location.replace(u)))("index.html"); });

  // Quick check that the Phase 5 database step has run.
  const probe = await sb.from("content_posts").select("id").limit(1);
  if (probe.error) {
    gate("Content Studio couldn't load", /relation|does not exist|schema cache/i.test(probe.error.message)
      ? "Your content tables aren't set up yet. Run setup-phase5.sql in Supabase (see SETUP.md, Phase 5)."
      : "Check your connection, then reload this page.");
    return;
  }
  let local = {};
  try { const doc = await loadDoc("content-local"); if (doc?.data && typeof doc.data === "object") local = doc.data; } catch (_) {}

  window.__HQ = {
    uid: user.id,
    token,
    ai,
    endoPosts,
    saveLocal: data => saveDoc("content-local", data)
  };
  window.__contentBoot({ url: SUPABASE_URL, key: SUPABASE_ANON_KEY, local });
}
start();
