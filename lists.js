// Lists: Books, Shows & Movies, Gift Ideas, Places to Visit, Restaurants, and any lists you add.
import { createDocStore, esc, uid } from "./docstore.js";

export const STATUSES = [["want", "Want to"], ["doing", "In progress"], ["done", "Done"]];
const STATUS_LABEL = Object.fromEntries(STATUSES);
const NEXT_STATUS = { want: "doing", doing: "done", done: "want" };
const STARTER_LISTS = ["Books", "Shows & Movies", "Gift Ideas", "Places to Visit", "Restaurants"];

const defaults = () => ({ lists: STARTER_LISTS.map(name => ({ id: uid("list"), name, items: [] })) });
const normalize = saved => ({
  lists: Array.isArray(saved?.lists) ? saved.lists.map(l => ({ id: l.id, name: l.name, items: Array.isArray(l.items) ? l.items : [] })) : defaults().lists
});

const store = createDocStore("lists", defaults, normalize);
let ctx = { render: () => {}, openModal: () => {}, closeModal: () => {}, showToast: () => {} };

export const loadLists = () => store.load();
export const refreshLists = () => store.refresh();
const data = () => store.get();
const changed = () => { store.save(() => ctx.showToast("Couldn't save Lists. Check your connection.")); ctx.render(); };

function stars(n) {
  return n ? "★".repeat(n) + "☆".repeat(5 - n) : "";
}

function itemHtml(list, item) {
  return `
    <li class="ls-item ${item.status === "done" ? "is-done" : ""}">
      <button class="ls-status" data-ls="status" data-l="${esc(list.id)}" data-x="${esc(item.id)}" type="button" aria-label="Change status">${esc(STATUS_LABEL[item.status])}</button>
      <div class="ls-main">
        <strong class="${item.status === "done" ? "is-done-text" : ""}">${esc(item.title)}</strong>
        ${item.rating ? `<span class="ls-stars" aria-label="${item.rating} of 5">${stars(item.rating)}</span>` : ""}
        ${item.notes ? `<p class="ls-notes">${esc(item.notes)}</p>` : ""}
      </div>
      <span class="ls-tools">
        <button class="btn btn-secondary btn-small" data-ls="item-edit" data-l="${esc(list.id)}" data-x="${esc(item.id)}" type="button">Edit</button>
        <button class="btn btn-secondary btn-small" data-ls="item-del" data-l="${esc(list.id)}" data-x="${esc(item.id)}" type="button">Delete</button>
      </span>
    </li>`;
}

function listCardHtml(list) {
  const counts = STATUSES.map(([k, label]) => `${label}: ${list.items.filter(i => i.status === k).length}`).join(" · ");
  const groups = STATUSES.map(([k, label]) => {
    const rows = list.items.filter(i => i.status === k);
    return rows.length ? `<h4 class="ls-group">${label}</h4><ul class="ls-items">${rows.map(i => itemHtml(list, i)).join("")}</ul>` : "";
  }).join("");
  return `
    <article class="ls-card">
      <div class="ls-head">
        <div><h3>${esc(list.name)}</h3><p class="ls-meta">${list.items.length} item${list.items.length === 1 ? "" : "s"} · ${counts}</p></div>
        <span class="ls-head-tools">
          <button class="btn btn-soft btn-small" data-ls="item-add" data-l="${esc(list.id)}" type="button">＋ Add</button>
          <button class="btn btn-secondary btn-small" data-ls="list-edit" data-l="${esc(list.id)}" type="button">Rename</button>
          <button class="btn btn-secondary btn-small" data-ls="list-del" data-l="${esc(list.id)}" type="button">Delete list</button>
        </span>
      </div>
      ${groups || `<p class="ls-empty">Nothing here yet.</p>`}
    </article>`;
}

// The Lists page body.
export function listsPageHtml() {
  return `
    <div class="ls-grid">${data().lists.map(listCardHtml).join("")}</div>
    <button class="btn btn-primary ls-new" data-ls="list-add" type="button">＋ New list</button>`;
}

function itemModal(list, item = null) {
  const editing = Boolean(item);
  ctx.openModal({
    title: editing ? "Edit item" : `New in ${list.name}`, kicker: list.name.toUpperCase(), submitLabel: editing ? "Save" : "Add",
    fields: [
      { name: "title", label: "Title", value: item?.title || "", full: true },
      { name: "status", label: "Status", type: "select", options: STATUSES.map(s => s[1]), value: STATUS_LABEL[item?.status || "want"] },
      { name: "rating", label: "Rating", type: "select", options: ["No rating", "1", "2", "3", "4", "5"], value: item?.rating ? String(item.rating) : "No rating", required: false },
      { name: "notes", label: "Notes", type: "textarea", value: item?.notes || "", full: true, required: false, placeholder: "Who recommended it, where, why" }
    ],
    onSubmit: values => {
      const title = String(values.title || "").trim();
      if (!title) { ctx.showToast("Add a title first."); return; }
      const status = (STATUSES.find(s => s[1] === values.status) || STATUSES[0])[0];
      const rating = values.rating && values.rating !== "No rating" ? Number(values.rating) : 0;
      const rec = { title, status, rating, notes: String(values.notes || "").trim() };
      if (editing) Object.assign(item, rec); else list.items.push({ id: uid("li"), ...rec });
      ctx.closeModal(); changed();
    }
  });
}

function listModal(list = null) {
  const editing = Boolean(list);
  ctx.openModal({
    title: editing ? "Rename list" : "New list", kicker: "LISTS", submitLabel: editing ? "Save" : "Add list",
    fields: [{ name: "name", label: "List name", value: list?.name || "", full: true, placeholder: "e.g. Podcasts" }],
    onSubmit: values => {
      const name = String(values.name || "").trim();
      if (!name) { ctx.showToast("Name the list first."); return; }
      if (editing) list.name = name; else data().lists.push({ id: uid("list"), name, items: [] });
      ctx.closeModal(); changed();
    }
  });
}

export function mountLists(context) {
  ctx = { ...ctx, ...context };
  document.addEventListener("click", event => {
    const el = event.target.closest("[data-ls]");
    if (!el) return;
    const action = el.dataset.ls;
    const list = data().lists.find(l => l.id === el.dataset.l);
    const item = list?.items.find(i => i.id === el.dataset.x);
    if (action === "list-add") { listModal(); return; }
    if (action === "list-edit" && list) { listModal(list); return; }
    if (action === "list-del" && list) {
      if (!window.confirm(`Delete “${list.name}” and everything in it?`)) return;
      data().lists = data().lists.filter(l => l.id !== list.id); changed(); return;
    }
    if (action === "item-add" && list) { itemModal(list); return; }
    if (action === "item-edit" && item) { itemModal(list, item); return; }
    if (action === "item-del" && item) {
      if (!window.confirm("Delete this item?")) return;
      list.items = list.items.filter(i => i.id !== item.id); changed(); return;
    }
    if (action === "status" && item) { item.status = NEXT_STATUS[item.status] || "want"; changed(); return; }
  });
}

export const allLists = () => data().lists;
