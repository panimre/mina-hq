// Notebook: Notebooks (covers on a shelf) → Subjects (colored tabs) → Pages.
// Each page has an Apple Pencil canvas (saved by ink.js as "ink:nb:<pageId>") plus optional typed notes.
// Structure (names, order, typed notes, favorites) lives in the Vision doc as state.notebooks.
import { inkBlock, deleteInkPage } from "./ink.js";

const COVER_COLORS = [["#3f705d", "Sage"], ["#c4607a", "Rose"], ["#d4532a", "Coral"], ["#355d6d", "Ocean"], ["#7a4f8a", "Plum"], ["#b98512", "Gold"], ["#2e2a24", "Charcoal"], ["#e87dc8", "Pink"]];
const ICONS = ["📓", "✍︎", "🎙", "📚", "💡", "🏫", "💪", "🎨", "💼", "🌸", "▲", "🌍", "🗓", "💰", "🙏", "✈"];
const TAB_COLORS = ["#f4dd72", "#bfe3c9", "#f6c7cf", "#c9dcf2", "#e3d0f0", "#f8d2b4", "#d9e7c4", "#f2c9e4"];
export const TEMPLATES = [["lined", "Lined"], ["dot", "Dot grid"], ["blank", "Blank"], ["cornell", "Cornell notes"], ["todo", "To-do list"], ["meeting", "Meeting notes"], ["weekly", "Weekly plan"]];

let ctx = null;
let openNb = null, openSubject = null, openPage = null, query = "";
let dragPage = null;

export function mountNotebooks(context) { ctx = context; }
export function resetNotebookView() { openPage = null; }
const S = () => ctx.getState();
const e = v => ctx.e(v);
const now = () => new Date().toISOString();
const shortDate = iso => iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";

/* ---------- data helpers ---------- */
export function migrateNotebooks(saved) {
  if (Array.isArray(saved.notebooks)) return saved.notebooks;
  const flat = Array.isArray(saved.notebook) ? saved.notebook : [];
  if (!flat.length) return [];
  const t = now();
  return [{ id: "nb-main", name: "My Notebook", icon: "📓", color: COVER_COLORS[0][0], created: t, updated: t,
    subjects: [{ id: "sub-general", name: "General", color: TAB_COLORS[0], pages: flat.map(p => ({ id: p.id, title: p.title, created: p.created, updated: p.updated || p.created, notes: "", fav: false, template: "lined" })) }] }];
}
const books = () => (S().notebooks = S().notebooks || []);
const findBook = id => books().find(b => b.id === id);
function findPage(pageId) {
  for (const b of books()) for (const s of b.subjects) { const p = s.pages.find(x => x.id === pageId); if (p) return { book: b, subject: s, page: p }; }
  return null;
}
const pageCount = b => b.subjects.reduce((n, s) => n + s.pages.length, 0);
function touch(book, page) { const t = now(); if (page) page.updated = t; if (book) book.updated = t; }

/* ---------- views ---------- */
export function renderNotebooks() {
  if (openPage && findPage(openPage)) return pageView();
  openPage = null;
  if (openNb && findBook(openNb)) return bookView();
  openNb = null;
  return shelfView();
}

function shelfView() {
  const list = books();
  const favs = [];
  list.forEach(b => b.subjects.forEach(s => s.pages.forEach(p => { if (p.fav) favs.push({ b, s, p }); })));
  const q = query.trim().toLowerCase();
  let results = "";
  if (q) {
    const hits = [];
    list.forEach(b => b.subjects.forEach(s => s.pages.forEach(p => {
      const hay = [p.title, p.notes, p.inkText, s.name, b.name].join(" ").toLowerCase();
      if (hay.includes(q)) hits.push({ b, s, p });
    })));
    results = `<section class="content-card"><div class="card-header"><div><p class="section-kicker">SEARCH</p><h3 class="card-title">${hits.length} page${hits.length === 1 ? "" : "s"} found</h3></div></div>
      ${hits.map(pageRow).join("") || `<p class="day-empty">Nothing matches “${e(query)}”. Search looks at page titles, typed notes and handwriting you've turned into text.</p>`}</section>`;
  }
  const covers = list.map(b => `
    <button class="nb-cover" style="--cover:${e(b.color)}" data-nb="open-book" data-id="${e(b.id)}" type="button">
      <span class="nb-cover-spine"></span>
      <span class="nb-cover-icon">${e(b.icon)}</span>
      <b>${e(b.name)}</b>
      <small>${b.subjects.length} subject${b.subjects.length === 1 ? "" : "s"} · ${pageCount(b)} page${pageCount(b) === 1 ? "" : "s"}</small>
    </button>`).join("");
  return `
    <section class="page">
      ${ctx.pageIntro("PEN TO PAPER", "Notebook ✍︎", "Your notebooks, subjects and pages. Write with your Apple Pencil, add typed notes, and turn handwriting into text.", `<button class="btn btn-primary" data-nb="new-book" type="button">＋ New notebook</button>`)}
      <div class="nb-search"><input class="text-control" id="nb-search" placeholder="Search all notebooks…" value="${e(query)}" autocomplete="off" /></div>
      ${results}
      ${!q && favs.length ? `<section class="content-card"><div class="card-header"><div><p class="section-kicker">FAVORITES</p><h3 class="card-title">Starred pages</h3></div></div>${favs.map(pageRow).join("")}</section>` : ""}
      ${q ? "" : `<div class="nb-shelf">${covers}<button class="nb-cover nb-cover-new" data-nb="new-book" type="button"><span class="nb-cover-icon">＋</span><b>New notebook</b><small>Pick a name, color and icon</small></button></div>`}
    </section>`;
}

function pageRow({ b, s, p }) {
  return `<div class="nb-row click-row" data-nb="open-page" data-id="${e(p.id)}">
    <span class="nb-row-tab" style="background:${e(s.color)}"></span>
    <div><b>${p.fav ? "★ " : ""}${e(p.title)}</b><small>${e(b.icon)} ${e(b.name)} › ${e(s.name)} · ${e(shortDate(p.updated))}</small></div>
  </div>`;
}

function bookView() {
  const b = findBook(openNb);
  if (!b.subjects.length) b.subjects.push({ id: ctx.uid("sub"), name: "General", color: TAB_COLORS[0], pages: [] });
  if (!b.subjects.some(s => s.id === openSubject)) openSubject = b.subjects[0].id;
  const s = b.subjects.find(x => x.id === openSubject);
  const tabs = b.subjects.map(x => `<button class="nb-tab ${x.id === openSubject ? "on" : ""}" style="--tab:${e(x.color)}" data-nb="subject" data-id="${e(x.id)}" type="button">${e(x.name)} <span>${x.pages.length}</span></button>`).join("");
  const pages = s.pages.map((p, i) => `
    <div class="nb-page-card" draggable="true" data-nb-drag="${e(p.id)}">
      <div class="nb-page-thumb ${e(p.template || "lined")}" data-nb="open-page" data-id="${e(p.id)}"></div>
      <div class="nb-page-info click-row" data-nb="open-page" data-id="${e(p.id)}"><b>${e(p.title)}</b><small>${e((TEMPLATES.find(t => t[0] === p.template) || TEMPLATES[0])[1])} · ${e(shortDate(p.updated))}</small></div>
      <div class="nb-page-act">
        <button class="nb-star ${p.fav ? "on" : ""}" data-nb="fav" data-id="${e(p.id)}" type="button" aria-label="${p.fav ? "Unstar" : "Star"} page">${p.fav ? "★" : "☆"}</button>
        <button class="icon-text-button" data-nb="up" data-id="${e(p.id)}" type="button" aria-label="Move up" ${i === 0 ? "disabled" : ""}>↑</button>
        <button class="icon-text-button" data-nb="down" data-id="${e(p.id)}" type="button" aria-label="Move down" ${i === s.pages.length - 1 ? "disabled" : ""}>↓</button>
      </div>
    </div>`).join("");
  return `
    <section class="page">
      <button class="icon-text-button back-link" data-nb="shelf" type="button">← All notebooks</button>
      <section class="nb-book-head" style="--cover:${e(b.color)}">
        <span class="nb-cover-icon">${e(b.icon)}</span>
        <div style="flex:1;min-width:180px"><p class="section-kicker">NOTEBOOK</p><h2>${e(b.name)}</h2><small>${b.subjects.length} subjects · ${pageCount(b)} pages</small></div>
        <button class="btn btn-soft btn-small" data-nb="edit-book" type="button">Edit notebook</button>
      </section>
      <div class="nb-tabs">${tabs}<button class="nb-tab add" data-nb="new-subject" type="button">＋ Subject</button></div>
      <section class="content-card nb-subject" style="--tab:${e(s.color)}">
        <div class="card-header"><div><p class="section-kicker">SUBJECT</p><h3 class="card-title">${e(s.name)}</h3></div>
          <div class="inline-actions"><button class="btn btn-soft btn-small" data-nb="edit-subject" type="button">Edit subject</button><button class="btn btn-primary btn-small" data-nb="new-page" type="button">＋ New page</button></div></div>
        <div class="nb-pages" data-nb-drop="1">${pages || `<div class="empty-state"><div><div class="empty-icon">✍︎</div><h3>No pages yet</h3><p>Add a page and pick a template: lined, dot grid, Cornell notes, to-do, meeting notes or a weekly plan.</p><button class="btn btn-primary" data-nb="new-page" type="button">＋ New page</button></div></div>`}</div>
        ${s.pages.length > 1 ? `<p class="habit-footnote">Drag pages to reorder on a computer, or use ↑ ↓.</p>` : ""}
      </section>
    </section>`;
}

function pageView() {
  const { book: b, subject: s, page: p } = findPage(openPage);
  openNb = b.id; openSubject = s.id;
  const idx = s.pages.indexOf(p);
  const prev = s.pages[idx - 1], next = s.pages[idx + 1];
  return `
    <section class="page">
      <div class="nb-crumbs"><button class="icon-text-button" data-nb="shelf" type="button">Notebooks</button> › <button class="icon-text-button" data-nb="open-book" data-id="${e(b.id)}" type="button">${e(b.icon)} ${e(b.name)}</button> › <button class="icon-text-button" data-nb="subject" data-id="${e(s.id)}" data-back="1" type="button">${e(s.name)}</button></div>
      <section class="content-card nb-page-view" style="--tab:${e(s.color)}">
        <div class="nb-page-top">
          <input class="text-control nb-title" data-nb-title="${e(p.id)}" value="${e(p.title)}" aria-label="Page title" />
          <div class="inline-actions">
            <button class="nb-star ${p.fav ? "on" : ""}" data-nb="fav" data-id="${e(p.id)}" type="button" aria-label="${p.fav ? "Unstar" : "Star"}">${p.fav ? "★" : "☆"}</button>
            <button class="btn btn-soft btn-small" data-nb="move-page" data-id="${e(p.id)}" type="button">Move</button>
            <button class="btn btn-soft btn-small" data-nb="delete-page" data-id="${e(p.id)}" type="button">Delete</button>
          </div>
        </div>
        <p class="habit-footnote" style="margin:0 0 10px">Created ${e(shortDate(p.created))} · last edited ${e(shortDate(p.updated))}</p>
        <details class="nb-notes" ${p.notes ? "open" : ""}><summary>Typed notes${p.notes ? "" : " (optional)"}</summary>
          <textarea class="textarea-control" data-nb-notes="${e(p.id)}" placeholder="Type here, or use Scribble to write with your Pencil and turn it into text.">${e(p.notes || "")}</textarea>
        </details>
        ${inkBlock("nb:" + p.id, { height: 1400, paper: p.template || "lined" })}
        <div class="nb-pager">${prev ? `<button class="btn btn-soft btn-small" data-nb="open-page" data-id="${e(prev.id)}" type="button">← ${e(prev.title)}</button>` : "<span></span>"}${next ? `<button class="btn btn-soft btn-small" data-nb="open-page" data-id="${e(next.id)}" type="button">${e(next.title)} →</button>` : `<button class="btn btn-soft btn-small" data-nb="new-page" type="button">＋ Next page</button>`}</div>
      </section>
    </section>`;
}

/* ---------- modals ---------- */
function bookModal(book = null) {
  const editing = Boolean(book);
  ctx.openModal({
    title: editing ? "Edit notebook" : "New notebook", kicker: "YOUR SHELF", submitLabel: editing ? "Save" : "Create notebook",
    fields: [
      { name: "name", label: "Notebook name", value: book?.name || "", full: true, placeholder: "e.g. EndoChat, MTM Clients, Journal" },
      { name: "color", label: "Cover color", type: "select", options: COVER_COLORS.map(c => c[1]), value: (COVER_COLORS.find(c => c[0] === book?.color) || COVER_COLORS[books().length % COVER_COLORS.length])[1] },
      { name: "icon", label: "Icon", type: "select", options: ICONS, value: book?.icon || "📓" },
      ...(editing ? [] : [{ name: "subjects", label: "Starting subjects (one per line)", type: "textarea", value: "General", full: true, required: false }])
    ],
    onSubmit: v => {
      const color = (COVER_COLORS.find(c => c[1] === v.color) || COVER_COLORS[0])[0];
      if (editing) { book.name = v.name.trim() || book.name; book.color = color; book.icon = v.icon; touch(book); ctx.saveData("Notebook updated"); }
      else {
        const t = now();
        const names = String(v.subjects || "General").split("\n").map(x => x.trim()).filter(Boolean);
        const nb = { id: ctx.uid("nb"), name: v.name.trim() || "Notebook", icon: v.icon, color, created: t, updated: t,
          subjects: (names.length ? names : ["General"]).map((n, i) => ({ id: ctx.uid("sub"), name: n, color: TAB_COLORS[i % TAB_COLORS.length], pages: [] })) };
        books().push(nb); openNb = nb.id; openSubject = nb.subjects[0].id;
        ctx.saveData("Notebook created");
      }
      ctx.closeModal(); ctx.render();
    }
  });
  if (editing) addDelete("Delete notebook", () => {
    const n = pageCount(book);
    if (!window.confirm(`Delete “${book.name}”${n ? ` and all ${n} pages in it` : ""}? This can't be undone.`)) return;
    book.subjects.forEach(s => s.pages.forEach(p => deleteInkPage("nb:" + p.id)));
    S().notebooks = books().filter(x => x.id !== book.id);
    openNb = null; ctx.saveData("Notebook deleted"); ctx.closeModal(); ctx.render();
  });
}
function subjectModal(book, subject = null) {
  const editing = Boolean(subject);
  const order = editing ? book.subjects.indexOf(subject) + 1 : book.subjects.length + 1;
  ctx.openModal({
    title: editing ? "Edit subject" : "New subject", kicker: book.name.toUpperCase(), submitLabel: editing ? "Save" : "Add subject",
    fields: [
      { name: "name", label: "Subject name", value: subject?.name || "", full: true, placeholder: "e.g. Season 1A, Clients, Ideas" },
      { name: "color", label: "Tab color", type: "select", options: ["Yellow", "Mint", "Pink", "Blue", "Lavender", "Peach", "Green", "Rose"], value: ["Yellow", "Mint", "Pink", "Blue", "Lavender", "Peach", "Green", "Rose"][Math.max(0, TAB_COLORS.indexOf(subject?.color ?? TAB_COLORS[book.subjects.length % TAB_COLORS.length]))] },
      ...(editing ? [{ name: "pos", label: "Tab position", type: "select", options: book.subjects.map((_, i) => String(i + 1)), value: String(order) }] : [])
    ],
    onSubmit: v => {
      const color = TAB_COLORS[["Yellow", "Mint", "Pink", "Blue", "Lavender", "Peach", "Green", "Rose"].indexOf(v.color)] || TAB_COLORS[0];
      if (editing) {
        subject.name = v.name.trim() || subject.name; subject.color = color;
        const to = Number(v.pos) - 1, from = book.subjects.indexOf(subject);
        if (to !== from) { book.subjects.splice(from, 1); book.subjects.splice(to, 0, subject); }
      } else { const sub = { id: ctx.uid("sub"), name: v.name.trim() || "Subject", color, pages: [] }; book.subjects.push(sub); openSubject = sub.id; }
      touch(book); ctx.saveData(editing ? "Subject updated" : "Subject added"); ctx.closeModal(); ctx.render();
    }
  });
  if (editing) addDelete("Delete subject", () => {
    if (book.subjects.length === 1) { ctx.showToast("A notebook needs at least one subject"); return; }
    if (!window.confirm(`Delete “${subject.name}”${subject.pages.length ? ` and its ${subject.pages.length} pages` : ""}?`)) return;
    subject.pages.forEach(p => deleteInkPage("nb:" + p.id));
    book.subjects = book.subjects.filter(x => x !== subject); openSubject = null;
    touch(book); ctx.saveData("Subject deleted"); ctx.closeModal(); ctx.render();
  });
}
function newPageModal(book, subject) {
  const n = subject.pages.length + 1;
  ctx.openModal({
    title: "New page", kicker: `${book.name} › ${subject.name}`.toUpperCase(), submitLabel: "Create page",
    fields: [
      { name: "title", label: "Page title", value: `${subject.name} · ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })}${n > 1 ? "" : ""}`, full: true },
      { name: "template", label: "Template", type: "select", options: TEMPLATES.map(t => t[1]), value: "Lined" }
    ],
    onSubmit: v => {
      const t = now();
      const page = { id: ctx.uid("nbp"), title: v.title.trim() || "Untitled page", created: t, updated: t, notes: "", fav: false, template: (TEMPLATES.find(x => x[1] === v.template) || TEMPLATES[0])[0] };
      subject.pages.push(page); touch(book);
      openPage = page.id; ctx.saveData("Page created"); ctx.closeModal(); ctx.render(); window.scrollTo({ top: 0 });
    }
  });
}
function moveModal(found) {
  const options = [];
  books().forEach(b => b.subjects.forEach(s => options.push([`${b.id}|${s.id}`, `${b.name} › ${s.name}`])));
  ctx.openModal({
    title: "Move page", kicker: found.page.title.toUpperCase().slice(0, 60), submitLabel: "Move",
    fields: [{ name: "to", label: "Move to", type: "select", options: options.map(o => o[1]), value: `${found.book.name} › ${found.subject.name}`, full: true }],
    onSubmit: v => {
      const [bid, sid] = (options.find(o => o[1] === v.to) || [])[0]?.split("|") || [];
      const tb = findBook(bid), ts = tb?.subjects.find(x => x.id === sid);
      if (!ts || ts === found.subject) { ctx.closeModal(); return; }
      found.subject.pages = found.subject.pages.filter(p => p !== found.page);
      ts.pages.push(found.page); touch(tb, found.page); touch(found.book);
      openNb = tb.id; openSubject = ts.id;
      ctx.saveData(`Moved to ${tb.name} › ${ts.name}`); ctx.closeModal(); ctx.render();
    }
  });
}
function addDelete(label, fn) {
  const actions = document.querySelector("#modal-form .form-actions"); if (!actions) return;
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "btn btn-soft"; btn.textContent = label; btn.addEventListener("click", fn);
  actions.prepend(btn);
}

/* ---------- events ---------- */
document.addEventListener("click", ev => {
  const t = ev.target.closest("[data-nb]"); if (!t || !ctx) return;
  const a = t.dataset.nb, id = t.dataset.id;
  const book = findBook(openNb), subject = book?.subjects.find(x => x.id === openSubject);
  if (a === "shelf") { openNb = null; openPage = null; ctx.render(); }
  if (a === "open-book") { openNb = id; openPage = null; openSubject = null; ctx.render(); window.scrollTo({ top: 0 }); }
  if (a === "subject") { openSubject = id; openPage = null; ctx.render(); }
  if (a === "open-page") { openPage = id; ctx.render(); window.scrollTo({ top: 0 }); }
  if (a === "new-book") bookModal(null);
  if (a === "edit-book" && book) bookModal(book);
  if (a === "new-subject" && book) subjectModal(book, null);
  if (a === "edit-subject" && book && subject) subjectModal(book, subject);
  if (a === "new-page") { const f = openPage && findPage(openPage); const b = f ? f.book : book, s = f ? f.subject : subject; if (b && s) newPageModal(b, s); }
  if (a === "fav") { const f = findPage(id); if (f) { f.page.fav = !f.page.fav; ctx.saveData(f.page.fav ? "Starred ★" : "Unstarred"); ctx.render(); } }
  if ((a === "up" || a === "down") && subject) {
    const i = subject.pages.findIndex(p => p.id === id), j = i + (a === "up" ? -1 : 1);
    if (i < 0 || j < 0 || j >= subject.pages.length) return;
    [subject.pages[i], subject.pages[j]] = [subject.pages[j], subject.pages[i]];
    ctx.saveData(""); ctx.render();
  }
  if (a === "move-page") { const f = findPage(id); if (f) moveModal(f); }
  if (a === "delete-page") {
    const f = findPage(id); if (!f) return;
    if (!window.confirm(`Delete “${f.page.title}”? The handwriting on it is deleted too.`)) return;
    f.subject.pages = f.subject.pages.filter(p => p !== f.page);
    deleteInkPage("nb:" + f.page.id); touch(f.book);
    openPage = null; ctx.saveData("Page deleted"); ctx.render();
  }
});
document.addEventListener("input", ev => {
  const t = ev.target; if (!ctx) return;
  if (t.id === "nb-search") { query = t.value; const pos = t.selectionStart; ctx.render(); const i = document.getElementById("nb-search"); if (i) { i.focus(); i.setSelectionRange(pos, pos); } return; }
  if (t.dataset.nbTitle) { const f = findPage(t.dataset.nbTitle); if (f) { f.page.title = t.value || "Untitled page"; touch(f.book, f.page); ctx.quietSave(); } return; }
  if (t.dataset.nbNotes) { const f = findPage(t.dataset.nbNotes); if (f) { f.page.notes = t.value; touch(f.book, f.page); ctx.quietSave(); } return; }
});
// Handwriting turned into text becomes searchable.
document.addEventListener("ink-text", ev => {
  const key = ev.detail?.key || ""; if (!key.startsWith("nb:") || !ctx) return;
  const f = findPage(key.slice(3)); if (f) { f.page.inkText = ev.detail.text || ""; ctx.quietSave(); }
});
// Drag to reorder (computer)
document.addEventListener("dragstart", ev => { const c = ev.target.closest?.("[data-nb-drag]"); if (c) { dragPage = c.dataset.nbDrag; c.classList.add("dragging"); } });
document.addEventListener("dragend", ev => { ev.target.closest?.("[data-nb-drag]")?.classList.remove("dragging"); });
document.addEventListener("dragover", ev => { if (dragPage && ev.target.closest?.("[data-nb-drop]")) ev.preventDefault(); });
document.addEventListener("drop", ev => {
  if (!dragPage || !ctx) return;
  const zone = ev.target.closest?.("[data-nb-drop]"); if (!zone) { dragPage = null; return; }
  ev.preventDefault();
  const book = findBook(openNb), subject = book?.subjects.find(x => x.id === openSubject);
  const over = ev.target.closest("[data-nb-drag]")?.dataset.nbDrag;
  if (subject) {
    const from = subject.pages.findIndex(p => p.id === dragPage);
    const to = over ? subject.pages.findIndex(p => p.id === over) : subject.pages.length - 1;
    if (from >= 0 && to >= 0 && from !== to) { const [p] = subject.pages.splice(from, 1); subject.pages.splice(to, 0, p); ctx.saveData("Pages reordered"); ctx.render(); }
  }
  dragPage = null;
});
