// Etsy codes: make, send and block unlock codes for "Dream It. Plan It. Live It. · The Life HQ Planner".
// Uses the same recipe as lifehq.js in the life-hq repo. If one changes, change both.
import { loadDoc, saveDoc } from "./db.js";

const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const RECIPE = "DPLL-2027|made-by-mina|dream-it-plan-it-live-it";
const LINK = "https://panimre.github.io/life-hq/";
const DOC = "etsy-codes";
const DEFAULT_TEMPLATE = `Hi {name}! Thank you so much for your order! 💗

Here is your personal unlock code for Dream It. Plan It. Live It.: The Life HQ Planner (2027 Edition):

{code}

To start:
1. Open {link} in Safari (iPhone/iPad) or Chrome (computer/Android).
2. Type your code and tap Unlock my planner.
3. Follow the 4 quick setup steps.

Your quick-start guide PDF is in your Etsy downloads. This code is just for you, so please don't share it.

Happy planning! ✨
Mina · Made By Mina`;

let ctx = null;
let data = null;
let loading = null;
let filter = "all";
let search = "";
let lastCopied = "";

const e = v => ctx.e(v);
const pretty = c => c.replace(/(.{4})(?=.)/g, "$1-");
const clean = raw => String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const fmtDate = iso => iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";

async function checkPart(body) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${RECIPE}|${body}`)));
  return Array.from(bytes.slice(0, 4), b => ALPH[b % 32]).join("");
}
async function makeCode() {
  const r = crypto.getRandomValues(new Uint8Array(8));
  const body = Array.from(r, b => ALPH[b % 32]).join("");
  return body + await checkPart(body);
}

export function mountCodes(context) {
  ctx = context;
  document.addEventListener("click", onClick);
  document.addEventListener("input", onInput);
}

async function load() {
  if (data) return;
  if (!loading) loading = (async () => {
    try { const d = await loadDoc(DOC); data = d?.data && Array.isArray(d.data.codes) ? d.data : null; } catch (_) { data = null; }
    if (!data) data = { codes: [], template: DEFAULT_TEMPLATE };
    if (!data.template) data.template = DEFAULT_TEMPLATE;
    if (ctx.isOpen() && location.hash === "#etsy") ctx.render();
  })();
  return loading;
}
let saveTimer = null;
function save(now = false) {
  clearTimeout(saveTimer);
  const go = async () => { try { ctx.setStatus("saving"); await saveDoc(DOC, data); ctx.setStatus("synced"); } catch (_) { ctx.setStatus("offline"); ctx.showToast("Couldn't save codes. Check your connection."); } };
  if (now) return go();
  saveTimer = setTimeout(go, 700);
}

const counts = () => {
  const c = { ready: 0, sent: 0, blocked: 0 };
  (data?.codes || []).forEach(x => { c[x.status] = (c[x.status] || 0) + 1; });
  return c;
};
const nextReady = () => (data?.codes || []).find(x => x.status === "ready");
const fillTemplate = (code, name = "") => data.template.replaceAll("{code}", pretty(code)).replaceAll("{link}", LINK).replaceAll("{name}", name || "there").replace("Hi there!", "Hi!");

export function codesSummary() {
  if (!data) { load(); return null; }
  return counts();
}

export function renderCodesPage() {
  if (!data) {
    load();
    return `<section class="page">${ctx.pageIntro("MADE BY MINA · ETSY", "Etsy codes 🔑", "Loading your codes…")}</section>`;
  }
  const c = counts();
  const next = nextReady();
  const q = clean(search);
  const rows = data.codes
    .filter(x => filter === "all" || x.status === filter)
    .filter(x => !q || x.code.includes(q) || clean(x.order).includes(q) || String(x.buyer || "").toUpperCase().includes(search.trim().toUpperCase()))
    .slice().reverse();
  const statusChip = s => ({ ready: `<span class="ec-chip ec-ready">Ready</span>`, sent: `<span class="ec-chip ec-sent">Sent</span>`, blocked: `<span class="ec-chip ec-blocked">Blocked</span>` }[s]);
  return `
    <section class="page ec-page">
      ${ctx.pageIntro("MADE BY MINA · ETSY", "Etsy codes 🔑", "Each Life HQ buyer gets one code. Copy the message, paste it into their Etsy order message, then mark it sent.", `<button class="btn btn-secondary" data-route="settings" type="button">← Settings</button>`)}

      <div class="ec-stats">
        <div class="ec-stat"><b>${c.ready}</b><span>Ready to send</span></div>
        <div class="ec-stat"><b>${c.sent}</b><span>Sent</span></div>
        <div class="ec-stat"><b>${c.blocked}</b><span>Blocked</span></div>
      </div>

      <section class="content-card ec-next">
        <p class="section-kicker">NEW ORDER? DO THIS</p>
        ${next ? `
          <div class="ec-next-code">${pretty(next.code)}</div>
          <div class="ec-fields">
            <label class="form-group"><span class="form-label">Buyer's first name (optional)</span><input class="text-control" id="ec-buyer" maxlength="40" placeholder="e.g. Jasmine" /></label>
            <label class="form-group"><span class="form-label">Etsy order number (optional)</span><input class="text-control" id="ec-order" maxlength="20" placeholder="e.g. 3412345678" inputmode="numeric" /></label>
          </div>
          <ol class="ec-steps">
            <li><button class="btn btn-primary" data-ec="copy-msg" data-code="${next.code}" type="button">Copy message with code</button></li>
            <li>Paste it into the buyer's Etsy order message and send.</li>
            <li><button class="btn btn-secondary" data-ec="mark-next" data-code="${next.code}" type="button">Mark sent ✓</button></li>
          </ol>
          <p class="form-hint">Just need the code? <button class="auth-link" data-ec="copy-code" data-code="${next.code}" type="button">Copy code only</button></p>
          ${c.ready <= 5 ? `<p class="ec-warn">Only ${c.ready} code${c.ready === 1 ? "" : "s"} left. Make more below.</p>` : ""}
        ` : `<p class="card-subtitle">No codes ready. Tap <b>Make 25 codes</b> to start.</p>`}
        <div class="button-row" style="margin-top:12px"><button class="btn ${next ? "btn-soft" : "btn-primary"}" data-ec="make" type="button">＋ Make 25 codes</button></div>
      </section>

      <section class="content-card">
        <div class="ec-list-head">
          <h3 class="card-title">All codes</h3>
          <div class="ec-filters">${[["all", "All"], ["ready", "Ready"], ["sent", "Sent"], ["blocked", "Blocked"]].map(([k, l]) => `<button class="calendar-view-button ${filter === k ? "active" : ""}" data-ec="filter" data-f="${k}" type="button">${l}</button>`).join("")}</div>
        </div>
        <input class="text-control ec-search" id="ec-search" value="${e(search)}" placeholder="Search a code, order number or name" />
        <div class="ec-table">
          ${rows.length ? rows.map(x => `
            <div class="ec-row ${x.status}">
              <code>${pretty(x.code)}</code>
              ${statusChip(x.status)}
              <small>${x.status === "sent" || x.status === "blocked" ? [x.buyer, x.order ? "#" + e(x.order) : "", fmtDate(x.sentAt)].filter(Boolean).map(v => e(v)).join(" · ") : "Made " + fmtDate(x.made)}${x.status === "blocked" && x.blockedAt ? ` · blocked ${fmtDate(x.blockedAt)}` : ""}</small>
              <span class="ec-actions">
                <button class="icon-text-button" data-ec="copy-code" data-code="${x.code}" type="button">Copy</button>
                ${x.status === "ready" ? `<button class="icon-text-button" data-ec="mark" data-code="${x.code}" type="button">Mark sent</button>` : ""}
                ${x.status === "sent" ? `<button class="icon-text-button" data-ec="unsend" data-code="${x.code}" type="button">Undo sent</button>` : ""}
                ${x.status !== "blocked" ? `<button class="icon-text-button ec-danger" data-ec="block" data-code="${x.code}" type="button">Block</button>` : `<button class="icon-text-button" data-ec="unblock" data-code="${x.code}" type="button">Unblock</button>`}
              </span>
            </div>`).join("") : `<p class="day-empty">No codes here.</p>`}
        </div>
      </section>

      <section class="content-card">
        <h3 class="card-title">Blocking a code</h3>
        <p class="card-subtitle">Block a code if it was shared, refunded or posted online. It stops working in Life HQ once you upload the new blocked list.</p>
        <ol class="ec-howto">
          <li>Tap <b>Block</b> next to the code above.</li>
          <li>Tap <b>Download blocked list</b>. A file named <b>blocked.json</b> downloads.</li>
          <li>On GitHub, open <b>panimre/life-hq</b> → <b>Add file</b> → <b>Upload files</b>, drag in <b>blocked.json</b> and tap <b>Commit changes</b>. It replaces the old one.</li>
        </ol>
        <div class="button-row"><button class="btn btn-secondary" data-ec="download-blocked" type="button">↓ Download blocked list (${c.blocked})</button></div>
      </section>

      <section class="content-card">
        <h3 class="card-title">Message template</h3>
        <p class="card-subtitle">This is what gets copied. <b>{code}</b> becomes the code, <b>{name}</b> the buyer's name and <b>{link}</b> the planner link. Changes save on their own.</p>
        <textarea class="textarea-control ec-template" id="ec-template" rows="18">${e(data.template)}</textarea>
        <div class="button-row" style="margin-top:8px"><button class="btn btn-soft btn-small" data-ec="reset-template" type="button">Use the original message</button></div>
      </section>
    </section>`;
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (_) {
    const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (_) {} t.remove(); return ok;
  }
}
const find = code => data.codes.find(x => x.code === code);

async function onClick(ev) {
  const b = ev.target.closest("[data-ec]");
  if (!b || !data) return;
  const act = b.dataset.ec, code = b.dataset.code;
  if (act === "make") {
    const have = new Set(data.codes.map(x => x.code));
    const made = new Date().toISOString();
    let n = 0;
    while (n < 25) { const c = await makeCode(); if (!have.has(c)) { have.add(c); data.codes.push({ code: c, status: "ready", made }); n++; } }
    await save(true); ctx.showToast("25 new codes made"); ctx.render(); return;
  }
  if (act === "copy-msg") {
    const name = document.getElementById("ec-buyer")?.value.trim() || "";
    const ok = await copy(fillTemplate(code, name)); lastCopied = code;
    ctx.showToast(ok ? "Message copied. Paste it in Etsy, then tap Mark sent." : "Couldn't copy. Try again."); return;
  }
  if (act === "copy-code") { const ok = await copy(pretty(code)); ctx.showToast(ok ? `Copied ${pretty(code)}` : "Couldn't copy"); return; }
  if (act === "mark-next" || act === "mark") {
    const x = find(code); if (!x) return;
    if (act === "mark-next" && lastCopied !== code && !window.confirm("You haven't copied this code yet. Mark it sent anyway?")) return;
    x.status = "sent"; x.sentAt = new Date().toISOString();
    if (act === "mark-next") { x.buyer = document.getElementById("ec-buyer")?.value.trim() || ""; x.order = document.getElementById("ec-order")?.value.trim() || ""; }
    await save(true); ctx.showToast(`${pretty(code)} marked sent`); ctx.render(); return;
  }
  if (act === "unsend") { const x = find(code); if (x) { x.status = "ready"; delete x.sentAt; delete x.buyer; delete x.order; await save(true); ctx.render(); } return; }
  if (act === "block") {
    const x = find(code); if (!x) return;
    if (!window.confirm(`Block ${pretty(code)}? It will stop working after you upload the new blocked list.`)) return;
    x.prev = x.status; x.status = "blocked"; x.blockedAt = new Date().toISOString();
    await save(true); ctx.showToast("Blocked. Now download the blocked list and upload it to life-hq."); ctx.render(); return;
  }
  if (act === "unblock") { const x = find(code); if (x) { x.status = x.prev === "ready" ? "ready" : "sent"; delete x.blockedAt; await save(true); ctx.showToast("Unblocked. Upload a new blocked list to finish."); ctx.render(); } return; }
  if (act === "download-blocked") {
    const list = data.codes.filter(x => x.status === "blocked").map(x => x.code);
    const blob = new Blob([JSON.stringify({ updated: new Date().toISOString(), blocked: list }, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "blocked.json"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    ctx.showToast("blocked.json downloaded. Upload it to the life-hq repo."); return;
  }
  if (act === "filter") { filter = b.dataset.f; ctx.render(); return; }
  if (act === "reset-template") { if (!window.confirm("Replace your message with the original?")) return; data.template = DEFAULT_TEMPLATE; save(); ctx.render(); return; }
}

function onInput(ev) {
  if (!data) return;
  if (ev.target.id === "ec-template") { data.template = ev.target.value; save(); }
  if (ev.target.id === "ec-search") {
    search = ev.target.value;
    const pos = ev.target.selectionStart;
    ctx.render();
    const s = document.getElementById("ec-search"); if (s) { s.focus(); s.setSelectionRange(pos, pos); }
  }
}
