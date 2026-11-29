// Handwriting pages for Mina HQ (Apple Pencil, mouse, or finger).
// Each page is saved privately as its own document in hq_docs, key "ink:<page key>".
// Strokes are stored as simple numbers so pages stay small and load fast.
import { sb, loadDoc, saveDoc } from "./db.js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const W = 1000;                          // logical page width (all points use this scale)
const COLORS = [["#22342d", "Ink"], ["#3f705d", "Sage"], ["#c4452b", "Coral"], ["#355d6d", "Blue"], ["#7a4f8a", "Plum"]];
const HIGHLIGHT = ["#f4dd72", "#bfe3c9", "#f6c7cf"];
const SIZES = [["S", 2], ["M", 3.5], ["L", 6]];
const PAPERS = [["lined", "Lined"], ["dot", "Dot grid"], ["blank", "Blank"], ["cornell", "Cornell notes"], ["todo", "To-do list"], ["meeting", "Meeting notes"], ["weekly", "Weekly plan"]];

const pages = {};       // key -> page data (cached)
const loading = {};     // key -> promise
const timers = {};
let ctxApp = null;      // { showToast, setStatus }
let tool = "pen", color = COLORS[0][0], hcolor = HIGHLIGHT[0], sizeIdx = 1;
let finger = (() => { try { return localStorage.getItem("mina-hq-ink-finger") === "1"; } catch (_) { return false; } })();

export function initInk(app) { ctxApp = app; }

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const blankPage = (h = 1300, paper = "lined") => ({ v: 1, paper, h, strokes: [], text: "", updated: "" });

/* ---------- HTML placeholder; mountInk() turns it into a live page ---------- */
export function inkBlock(key, opts = {}) {
  const h = opts.height || 1300;
  return `<div class="ink" data-ink-key="${esc(key)}" data-ink-h="${h}" data-ink-paper="${esc(opts.paper || "lined")}" data-ink-notes="${opts.notesTarget ? "1" : ""}">
    <div class="ink-loading">Loading handwriting…</div></div>`;
}

export function mountInk(root) {
  root.querySelectorAll(".ink[data-ink-key]:not([data-ink-ready])").forEach(el => {
    el.dataset.inkReady = "1";
    const key = el.dataset.inkKey;
    getPage(key, Number(el.dataset.inkH) || 1300, el.dataset.inkPaper || "lined").then(page => build(el, key, page));
  });
}

async function getPage(key, h, paperKind = "lined") {
  if (pages[key]) return pages[key];
  if (!loading[key]) {
    loading[key] = loadDoc("ink:" + key).then(doc => {
      pages[key] = doc?.data && Array.isArray(doc.data.strokes) ? { ...blankPage(h), ...doc.data } : blankPage(h, paperKind);
      return pages[key];
    }).catch(() => { pages[key] = pages[key] || blankPage(h, paperKind); return pages[key]; });
  }
  return loading[key];
}

function scheduleSave(key) {
  const page = pages[key];
  page.updated = new Date().toISOString();
  ctxApp?.setStatus?.("saving");
  clearTimeout(timers[key]);
  timers[key] = setTimeout(async () => {
    try { await saveDoc("ink:" + key, page); ctxApp?.setStatus?.("synced"); }
    catch (_) { ctxApp?.setStatus?.("offline"); timers[key] = setTimeout(() => scheduleSave(key), 15000); }
  }, 1200);
}
export async function deleteInkPage(key) {
  delete pages[key];
  try { await sb.from("hq_docs").delete().eq("key", "ink:" + key); } catch (_) {}
}
export function hasInk(key) { return Boolean(pages[key]?.strokes?.length); }

/* ---------- the live page ---------- */
function toolbarHtml(page) {
  return `
    <div class="ink-bar">
      <div class="ink-grp">
        <button type="button" class="ink-btn ${tool === "pen" ? "on" : ""}" data-ink="tool" data-v="pen" title="Pen">✎</button>
        <button type="button" class="ink-btn ${tool === "hl" ? "on" : ""}" data-ink="tool" data-v="hl" title="Highlighter">▰</button>
        <button type="button" class="ink-btn ${tool === "erase" ? "on" : ""}" data-ink="tool" data-v="erase" title="Eraser">⌫</button>
      </div>
      <div class="ink-grp">${(tool === "hl" ? HIGHLIGHT.map(c => [c, "Highlight"]) : COLORS).map(([c, n]) => `<button type="button" class="ink-swatch ${(tool === "hl" ? hcolor : color) === c ? "on" : ""}" style="background:${c}" data-ink="color" data-v="${c}" title="${n}" aria-label="${n}"></button>`).join("")}</div>
      <div class="ink-grp">${SIZES.map(([l], i) => `<button type="button" class="ink-btn sm ${sizeIdx === i ? "on" : ""}" data-ink="size" data-v="${i}" title="Size ${l}">${l}</button>`).join("")}</div>
      <div class="ink-grp">
        <button type="button" class="ink-btn" data-ink="undo" title="Undo">↶</button>
        <button type="button" class="ink-btn" data-ink="redo" title="Redo">↷</button>
      </div>
      <div class="ink-grp">
        <select class="ink-paper" data-ink="paper" aria-label="Paper">${PAPERS.map(([k, l]) => `<option value="${k}" ${page.paper === k ? "selected" : ""}>${l}</option>`).join("")}</select>
        <button type="button" class="ink-btn ${finger ? "on" : ""}" data-ink="finger" title="Let fingers draw too (off: fingers scroll, Pencil draws)">☝︎</button>
      </div>
      <div class="ink-grp ink-right">
        <button type="button" class="ink-btn wide" data-ink="convert" title="Turn handwriting into typed text">✨ To text</button>
        <button type="button" class="ink-btn" data-ink="more" title="Add more space">＋</button>
        <button type="button" class="ink-btn" data-ink="clear" title="Clear page">🗑</button>
      </div>
    </div>`;
}

function build(el, key, page) {
  if (!el.isConnected) return;
  const redo = [];
  el.innerHTML = `${toolbarHtml(page)}
    <div class="ink-paperwrap"><canvas class="ink-canvas"></canvas></div>
    <div class="ink-foot"><span class="ink-hint">${finger ? "Fingers and Pencil both draw." : "Pencil or mouse draws · fingers scroll."}</span><span class="ink-saved">${page.updated ? "Saved " + new Date(page.updated).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""}</span></div>
    <div class="ink-text" ${page.text ? "" : "hidden"}>
      <label>Typed version <span>(edit freely)</span></label>
      <textarea class="textarea-control" data-ink-text>${esc(page.text)}</textarea>
      <div class="inline-actions"><button type="button" class="btn btn-soft btn-small" data-ink="copy">Copy</button>${el.dataset.inkNotes ? `<button type="button" class="btn btn-soft btn-small" data-ink="tonotes">Add to Notes</button>` : ""}</div>
    </div>`;
  const canvas = el.querySelector("canvas");
  const g = canvas.getContext("2d");
  let scale = 1, dpr = 1;

  function size() {
    const cssW = el.querySelector(".ink-paperwrap").clientWidth || 600;
    scale = cssW / W; dpr = window.devicePixelRatio || 1;
    canvas.style.width = cssW + "px"; canvas.style.height = page.h * scale + "px";
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(page.h * scale * dpr);
    draw();
  }
  function paper() {
    g.fillStyle = "#fffdf9"; g.fillRect(0, 0, W, page.h);
    if (page.paper === "lined") {
      g.strokeStyle = "#e3ddd2"; g.lineWidth = 1.2;
      for (let y = 80; y < page.h; y += 44) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.strokeStyle = "#f0c9c9"; g.beginPath(); g.moveTo(70, 0); g.lineTo(70, page.h); g.stroke();
    } else if (page.paper === "cornell") {
      g.strokeStyle = "#e3ddd2"; g.lineWidth = 1.2;
      const summaryTop = Math.max(500, page.h - 260);
      for (let y = 120; y < summaryTop; y += 44) { g.beginPath(); g.moveTo(290, y); g.lineTo(W, y); g.stroke(); }
      g.strokeStyle = "#c9b8a6"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, 80); g.lineTo(W, 80); g.stroke();
      g.beginPath(); g.moveTo(270, 80); g.lineTo(270, summaryTop); g.stroke();
      g.beginPath(); g.moveTo(0, summaryTop); g.lineTo(W, summaryTop); g.stroke();
      label("TOPIC / DATE", 20, 40); label("CUES & QUESTIONS", 20, 110); label("NOTES", 300, 110); label("SUMMARY", 20, summaryTop + 34);
    } else if (page.paper === "todo") {
      label("TO-DO", 30, 46);
      g.strokeStyle = "#e3ddd2"; g.lineWidth = 1.2;
      for (let y = 120; y < page.h - 20; y += 56) {
        g.beginPath(); g.moveTo(90, y); g.lineTo(W - 30, y); g.stroke();
        g.strokeStyle = "#b9ab9a"; g.lineWidth = 2; g.strokeRect(36, y - 34, 30, 30); g.strokeStyle = "#e3ddd2"; g.lineWidth = 1.2;
      }
    } else if (page.paper === "meeting") {
      g.strokeStyle = "#c9b8a6"; g.lineWidth = 1.6;
      [["MEETING", 50], ["DATE", 110], ["WITH", 170]].forEach(([l, y]) => { label(l, 30, y - 8); g.beginPath(); g.moveTo(160, y); g.lineTo(W - 30, y); g.stroke(); });
      label("AGENDA", 30, 240); g.strokeRect(30, 255, W - 60, 220);
      label("NOTES", 30, 520);
      g.strokeStyle = "#e3ddd2"; g.lineWidth = 1.2;
      const actTop = Math.max(800, page.h - 300);
      for (let y = 580; y < actTop - 20; y += 44) { g.beginPath(); g.moveTo(30, y); g.lineTo(W - 30, y); g.stroke(); }
      g.strokeStyle = "#c9b8a6"; label("ACTION ITEMS", 30, actTop + 10); g.strokeRect(30, actTop + 25, W - 60, page.h - actTop - 50);
    } else if (page.paper === "weekly") {
      const days = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY", "NOTES"];
      const cols = 2, rows = 4, top = 70, cw = (W - 60) / cols, ch = (page.h - top - 30) / rows;
      label("WEEK OF", 30, 44);
      g.strokeStyle = "#c9b8a6"; g.lineWidth = 1.6;
      days.forEach((d, i) => { const x = 30 + (i % cols) * cw, y = top + Math.floor(i / cols) * ch; g.strokeRect(x + 6, y + 6, cw - 12, ch - 12); label(d, x + 20, y + 34); });
    } else if (page.paper === "dot") {
      g.fillStyle = "#d7d0c4";
      for (let y = 40; y < page.h; y += 36) for (let x = 36; x < W; x += 36) { g.beginPath(); g.arc(x, y, 1.6, 0, Math.PI * 2); g.fill(); }
    }
  }
  function label(text, x, y) { g.save(); g.fillStyle = "#a99583"; g.font = "700 18px 'DM Sans', system-ui, sans-serif"; g.fillText(text, x, y); g.restore(); }
  function strokePath(s) {
    const p = s.p; if (p.length < 3) return;
    g.save();
    g.lineCap = "round"; g.lineJoin = "round";
    if (s.t === "hl") { g.globalAlpha = 0.35; g.strokeStyle = s.c; g.lineWidth = s.w * 5; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 3; i < p.length; i += 3) g.lineTo(p[i], p[i + 1]); g.stroke(); g.restore(); return; }
    g.strokeStyle = s.c;
    if (p.length === 3) { g.fillStyle = s.c; g.beginPath(); g.arc(p[0], p[1], s.w * 0.6, 0, Math.PI * 2); g.fill(); g.restore(); return; }
    for (let i = 3; i < p.length; i += 3) {
      const pr = (p[i + 2] || 50) / 100;
      g.lineWidth = s.w * (0.45 + pr * 1.1);
      g.beginPath(); g.moveTo(p[i - 3], p[i - 2]);
      const mx = (p[i - 3] + p[i]) / 2, my = (p[i - 2] + p[i + 1]) / 2;
      g.quadraticCurveTo(p[i - 3], p[i - 2], mx, my); g.lineTo(p[i], p[i + 1]); g.stroke();
    }
    g.restore();
  }
  function draw() {
    g.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    paper();
    page.strokes.forEach(strokePath);
  }
  size();
  const ro = new ResizeObserver(() => { if (el.isConnected) size(); else ro.disconnect(); });
  ro.observe(el.querySelector(".ink-paperwrap"));

  /* ----- pointer input ----- */
  let cur = null, scrollY = null, erasing = false;
  const pt = ev => { const r = canvas.getBoundingClientRect(); return [Math.round((ev.clientX - r.left) / scale), Math.round((ev.clientY - r.top) / scale), Math.round((ev.pressure || 0.5) * 100)]; };
  const canDraw = ev => ev.pointerType === "pen" || ev.pointerType === "mouse" || finger;
  function eraseAt(x, y) {
    const r = 14;
    const before = page.strokes.length;
    page.strokes = page.strokes.filter(s => { for (let i = 0; i < s.p.length; i += 3) { if (Math.abs(s.p[i] - x) < r + s.w && Math.abs(s.p[i + 1] - y) < r + s.w) return false; } return true; });
    if (page.strokes.length !== before) { draw(); return true; }
    return false;
  }
  canvas.addEventListener("pointerdown", ev => {
    if (!canDraw(ev)) { scrollY = ev.clientY; canvas.setPointerCapture(ev.pointerId); return; }
    ev.preventDefault(); canvas.setPointerCapture(ev.pointerId);
    const [x, y, pr] = pt(ev);
    if (tool === "erase") { erasing = true; if (eraseAt(x, y)) scheduleSave(key); return; }
    cur = { t: tool === "hl" ? "hl" : "pen", c: tool === "hl" ? hcolor : color, w: SIZES[sizeIdx][1], p: [x, y, pr] };
    page.strokes.push(cur); redo.length = 0; draw();
  });
  canvas.addEventListener("pointermove", ev => {
    if (scrollY !== null && !cur && !erasing) { window.scrollBy(0, scrollY - ev.clientY); scrollY = ev.clientY; return; }
    if (erasing) { const [x, y] = pt(ev); if (eraseAt(x, y)) scheduleSave(key); return; }
    if (!cur) return;
    ev.preventDefault();
    const list = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [ev];
    list.forEach(e2 => { const [x, y, pr] = pt(e2); const n = cur.p.length; if (Math.abs(cur.p[n - 3] - x) + Math.abs(cur.p[n - 2] - y) >= 1) cur.p.push(x, y, pr); });
    draw();
  });
  const end = () => {
    scrollY = null;
    if (erasing) { erasing = false; return; }
    if (!cur) return;
    if (cur.t === "pen" && cur.p.length === 3) cur.p.push(cur.p[0] + 1, cur.p[1], cur.p[2]);
    cur = null; scheduleSave(key);
    const saved = el.querySelector(".ink-saved"); if (saved) saved.textContent = "Saving…";
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener("touchstart", ev => { if (ev.touches.length > 1) return; }, { passive: true });

  /* ----- toolbar ----- */
  el.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-ink]"); if (!b || b.tagName === "SELECT") return;
    const a = b.dataset.ink;
    const rebar = () => { el.querySelector(".ink-bar").outerHTML = toolbarHtml(page); };
    if (a === "tool") { tool = b.dataset.v; rebar(); }
    if (a === "color") { if (tool === "hl") hcolor = b.dataset.v; else { color = b.dataset.v; if (tool === "erase") tool = "pen"; } rebar(); }
    if (a === "size") { sizeIdx = Number(b.dataset.v); rebar(); }
    if (a === "undo") { const s = page.strokes.pop(); if (s) { redo.push(s); draw(); scheduleSave(key); } }
    if (a === "redo") { const s = redo.pop(); if (s) { page.strokes.push(s); draw(); scheduleSave(key); } }
    if (a === "more") { page.h += 650; size(); scheduleSave(key); }
    if (a === "finger") { finger = !finger; try { localStorage.setItem("mina-hq-ink-finger", finger ? "1" : "0"); } catch (_) {} rebar(); el.querySelector(".ink-hint").textContent = finger ? "Fingers and Pencil both draw." : "Pencil or mouse draws · fingers scroll."; }
    if (a === "clear") { if (page.strokes.length && window.confirm("Clear this whole page? You can't undo this.")) { page.strokes = []; redo.length = 0; draw(); scheduleSave(key); } }
    if (a === "copy") { try { await navigator.clipboard.writeText(page.text || ""); ctxApp?.showToast?.("Copied"); } catch (_) { ctxApp?.showToast?.("Copy was blocked"); } }
    if (a === "tonotes") { el.dispatchEvent(new CustomEvent("ink-to-notes", { bubbles: true, detail: { text: page.text || "" } })); }
    if (a === "convert") {
      if (!page.strokes.length) { ctxApp?.showToast?.("Write something first"); return; }
      b.disabled = true; b.textContent = "Reading…";
      try {
        page.text = await convert(page);
        scheduleSave(key);
        el.dispatchEvent(new CustomEvent("ink-text", { bubbles: true, detail: { key, text: page.text } }));
        const box = el.querySelector(".ink-text"); box.hidden = false; box.querySelector("textarea").value = page.text;
        ctxApp?.showToast?.("Turned into text. Edit it below.");
      } catch (err) { ctxApp?.showToast?.(err.message || "Couldn't read the handwriting"); }
      finally { b.disabled = false; b.textContent = "✨ To text"; }
    }
  });
  el.addEventListener("change", ev => {
    if (ev.target.dataset.ink === "paper") { page.paper = ev.target.value; draw(); scheduleSave(key); }
  });
  el.addEventListener("input", ev => {
    if (ev.target.matches("[data-ink-text]")) { page.text = ev.target.value; scheduleSave(key); el.dispatchEvent(new CustomEvent("ink-text", { bubbles: true, detail: { key, text: page.text } })); }
  });
}

/* ---------- handwriting -> text (uses the private "claude" function) ---------- */
function pageImage(page) {
  // Crop to the written area so the image is small and clear.
  let minY = Infinity, maxY = 0;
  page.strokes.forEach(s => { for (let i = 1; i < s.p.length; i += 3) { minY = Math.min(minY, s.p[i]); maxY = Math.max(maxY, s.p[i]); } });
  const top = Math.max(0, minY - 30), bottom = Math.min(page.h, maxY + 30), h = Math.max(100, bottom - top);
  const k = Math.min(1, 1500 / h);
  const c = document.createElement("canvas"); c.width = Math.round(W * k); c.height = Math.round(h * k);
  const g = c.getContext("2d");
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, c.width, c.height);
  g.setTransform(k, 0, 0, k, 0, -top * k);
  g.lineCap = "round"; g.lineJoin = "round";
  page.strokes.forEach(s => {
    if (s.t === "hl") return;
    g.strokeStyle = "#000"; g.lineWidth = Math.max(2.5, s.w * 1.2);
    g.beginPath(); g.moveTo(s.p[0], s.p[1]); for (let i = 3; i < s.p.length; i += 3) g.lineTo(s.p[i], s.p[i + 1]); g.stroke();
  });
  return c.toDataURL("image/png").split(",")[1];
}
async function convert(page) {
  const { data: s } = await sb.auth.getSession();
  const token = s.session?.access_token;
  if (!token) throw new Error("Sign in again first");
  const res = await fetch(`${SUPABASE_URL}/functions/v1/claude`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify({
      prompt: "Transcribe this handwritten note into plain text. Keep the writer's line breaks, lists and order. Use '- ' for bullet points and '[ ]' / '[x]' for checkboxes if you see them. If a word is unreadable, write [?]. Output only the transcription, nothing else.",
      image: pageImage(page), image_type: "image/png", max_tokens: 2000
    })
  });
  let body = {}; try { body = await res.json(); } catch (_) {}
  if (res.status === 404) throw new Error("Turn on the AI function first (Phase 4, Step 4 in SETUP.md)");
  if (!res.ok) throw new Error(body.error || "Couldn't read the handwriting");
  return (body.text || "").trim();
}
