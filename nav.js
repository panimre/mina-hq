// Sidebar: collapsible sections (remembered per device), favorites, due-today badges.
const OPEN_KEY = "mina-hq-nav";
const DEFAULT_OPEN = { dash: true, vision: true, build: true, brands: true, health: false, career: false };

let ctx = { getFavs: () => [], setFavs: () => {} };
let openState = { ...DEFAULT_OPEN };
const nav = () => document.getElementById("nav-list");

function itemKey(el) {
  if (el.dataset.route) return el.dataset.route + (el.dataset.brand ? `:${el.dataset.brand}` : "");
  const href = el.getAttribute("href") || "";
  return href.startsWith("http") ? `href:${new URL(href).hostname}${new URL(href).pathname}` : `href:${href}`;
}

function labelOf(el) {
  const clone = el.cloneNode(true);
  clone.querySelectorAll(".nav-badge, .nav-hint, span:first-child").forEach(x => x.remove());
  return clone.textContent.trim();
}

function applyOpen(sec, open) {
  const sub = nav().querySelector(`[data-sub="${sec}"]`);
  if (sub) sub.hidden = !open;
  nav().querySelectorAll(`.nav-caret[data-toggle="${sec}"]`).forEach(c => {
    c.textContent = open ? "▾" : "▸";
    c.setAttribute("aria-expanded", String(open));
  });
}

function save() { try { localStorage.setItem(OPEN_KEY, JSON.stringify(openState)); } catch (_) { /* private mode */ } }

export function initNav(context) {
  ctx = { ...ctx, ...context };
  try { openState = { ...DEFAULT_OPEN, ...(JSON.parse(localStorage.getItem(OPEN_KEY) || "{}")) }; } catch (_) { openState = { ...DEFAULT_OPEN }; }
  const list = nav();
  if (!list || list.dataset.ready) return;
  list.dataset.ready = "1";
  // Wrap each page link with a star + badge.
  list.querySelectorAll(".nav-item").forEach(el => {
    if (el.closest("#nav-favs")) return;
    const key = itemKey(el);
    el.dataset.navKey = key;
    const badge = document.createElement("b");
    badge.className = "nav-badge"; badge.dataset.badgeKey = key; badge.hidden = true;
    el.appendChild(badge);
    const row = document.createElement("div");
    row.className = "nav-row";
    el.parentNode.insertBefore(row, el);
    row.appendChild(el);
    const star = document.createElement("button");
    star.type = "button"; star.className = "nav-star"; star.dataset.fav = key;
    star.setAttribute("aria-label", `Add ${labelOf(el)} to favorites`);
    star.textContent = "☆";
    row.appendChild(star);
  });
  Object.keys(DEFAULT_OPEN).forEach(sec => applyOpen(sec, Boolean(openState[sec])));
  list.addEventListener("click", event => {
    const toggle = event.target.closest("[data-toggle]");
    if (toggle) {
      const sec = toggle.dataset.toggle;
      openState[sec] = !openState[sec];
      applyOpen(sec, openState[sec]);
      save();
      return;
    }
    const star = event.target.closest(".nav-star");
    if (star) {
      event.stopPropagation();
      const key = star.dataset.fav;
      const favs = [...ctx.getFavs()];
      const i = favs.indexOf(key);
      if (i >= 0) favs.splice(i, 1); else favs.push(key);
      ctx.setFavs(favs);
      renderFavs();
    }
  });
  renderFavs();
}

export function renderFavs() {
  const list = nav(); const box = document.getElementById("nav-favs");
  if (!list || !box) return;
  const favs = ctx.getFavs().filter(key => list.querySelector(`.nav-row > .nav-item[data-nav-key="${CSS.escape(key)}"]`));
  list.querySelectorAll(".nav-star").forEach(star => {
    const on = favs.includes(star.dataset.fav);
    star.textContent = on ? "★" : "☆";
    star.classList.toggle("on", on);
    star.setAttribute("aria-pressed", String(on));
  });
  box.innerHTML = "";
  box.hidden = !favs.length;
  if (!favs.length) return;
  const label = document.createElement("p");
  label.className = "nav-label"; label.textContent = "★ Favorites";
  box.appendChild(label);
  favs.forEach(key => {
    const src = list.querySelector(`.nav-row > .nav-item[data-nav-key="${CSS.escape(key)}"]`);
    const clone = src.cloneNode(true);
    clone.classList.remove("nav-subitem", "active");
    clone.classList.add("nav-fav-item");
    clone.querySelectorAll(".nav-hint").forEach(x => x.remove());
    box.appendChild(clone);
  });
}

// Open every section that contains the current page (not remembered).
export function openFor(route, brand = "") {
  const list = nav(); if (!list) return;
  const sel = brand ? `.nav-row > .nav-item[data-route="${route}"][data-brand="${CSS.escape(brand)}"]` : `.nav-row > .nav-item[data-route="${route}"]`;
  const el = list.querySelector(sel) || list.querySelector(`.nav-row > .nav-item[data-route="${route}"]`);
  if (!el) return;
  let sub = el.closest(".nav-sub");
  while (sub) {
    const sec = sub.dataset.sub;
    if (sub.hidden) applyOpen(sec, true);
    sub = sub.parentElement?.closest(".nav-sub");
  }
}

export function setBadges(counts) {
  const list = nav(); if (!list) return;
  list.querySelectorAll(".nav-badge").forEach(b => {
    const n = Number(counts[b.dataset.badgeKey] || 0);
    b.hidden = !n;
    b.textContent = n > 99 ? "99+" : String(n);
  });
}
