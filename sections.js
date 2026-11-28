import { contentPosts } from "./content-data.js";
import { mbmSummary } from "./mbm.js";
// Mina HQ sections that are joining in later phases, plus the dashboard "Your HQ" card.
// Each later phase replaces its placeholder here with the real section.

import { mountMoney, renderMoneyPage, moneySummary } from "./money.js";

let ctx = { getState: () => ({}), e: value => String(value ?? ""), navigate: () => {} };

export function mountSections(context) {
  ctx = context;
  mountMoney(context);
}

const IB_URL = "https://panimre.github.io/ib-command-center/";

const comingSoon = {
  endochat: {
    accent: "acc-endo",
    icon: "🎙",
    kicker: "LET'S GET ENDO IT",
    title: "EndoChat Studio",
    phase: 4,
    lines: ["Season roadmap and every episode", "Script Studio and teleprompter", "Guests, launch checklist and marketing", "AI drafts through your private Claude connection"]
  },
  content: {
    accent: "acc-content",
    icon: "✎",
    kicker: "ALL SIX BRANDS",
    title: "Content Studio",
    phase: 5,
    lines: ["One posting calendar for every brand", "Composer with best times to post", "Ideas bank, queue and posting streaks", "Your existing posts and ideas, already saved"]
  }
};

function renderComingSoon(key) {
  const s = comingSoon[key];
  const e = ctx.e;
  return `
    <section class="page ${s.accent}">
      <header class="page-intro">
        <div>
          <p class="section-kicker">${e(s.kicker)}</p>
          <h2 class="page-title">${e(s.title)} ${s.icon}</h2>
          <p class="page-subtitle">This section moves into Mina HQ in phase ${s.phase}.</p>
        </div>
      </header>
      <section class="content-card section-soon">
        <p class="section-kicker">WHAT'S COMING HERE</p>
        <ul>${s.lines.map(line => `<li>${e(line)}</li>`).join("")}</ul>
        <p class="card-subtitle">Until then, keep using the original app. Everything in it will be brought over.</p>
      </section>
    </section>`;
}

export const sectionRoutes = {
  money: () => renderMoneyPage(),
  endochat: () => { location.href = "endochat.html"; return `<section class="content-card"><p>Opening EndoChat Studio…</p></section>`; },
  content: () => { location.href = "content.html"; return `<section class="content-card"><p>Opening Content Studio…</p></section>`; }
};

export function dashboardSectionsCard() {
  const state = ctx.getState();
  const e = ctx.e;
  const money = value => new Intl.NumberFormat("en-US", { style: "currency", currency: state.settings?.currency || "USD", maximumFractionDigits: 0 }).format(value);
  const mbm = state.milestones?.business || [];
  const mbmDone = mbm.filter(item => item.done).length;

  const tile = ({ accent, icon, label, value, detail, route, href, soon, self }) => {
    const inner = `
      <span class="hq-tile-icon">${icon}</span>
      <span class="hq-tile-label">${e(label)}${soon ? ` <em class="nav-soon">Soon</em>` : ""}</span>
      <strong class="hq-tile-value">${e(value)}</strong>
      <span class="hq-tile-detail">${e(detail)}</span>`;
    return href
      ? `<a class="hq-tile ${accent}" href="${href}"${self ? "" : ` target="_blank" rel="noopener"`}>${inner}</a>`
      : `<button class="hq-tile ${accent}" data-route="${route}" type="button">${inner}</button>`;
  };

  return `
    <section class="content-card hq-card">
      <div class="card-header"><div><p class="section-kicker">YOUR HQ</p><h3 class="card-title">Everything at a glance</h3></div></div>
      <div class="hq-tiles">
        ${(() => {
          const ms = moneySummary();
          if (!ms) return tile({ accent: "acc-money", icon: "◈", label: "Money", value: "Set up", detail: "Enter today's balances to start your weekly plan", route: "money" });
          const detail = ms.negative ? `Heads up: ${ms.negative.account === "B" ? "Bills" : ms.negative.account === "E" ? "Everyday" : "Mortgage"} dips below $0 on ${new Date(ms.negative.date + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : `gas & food left · ${ms.movesDone}/${ms.moves} moves done this week`;
          return tile({ accent: "acc-money" + (ms.negative ? " is-warn" : ""), icon: "◈", label: "Money", value: money(ms.left), detail, route: "money" });
        })()}
        ${(() => { const m = mbmSummary(); return tile({ accent: "acc-mbm", icon: "◆", label: "Made by Mina", value: m ? `${m.open} open order${m.open === 1 ? "" : "s"}` : `${mbmDone}/${mbm.length}`, detail: m ? `${m.units} blanks on hand${m.low ? ` · ${m.low} low or out` : ""}${m.overdue ? ` · ${m.overdue} overdue` : ""}` : "milestones", route: "business" }); })()}
        ${tile({ accent: "acc-endo", icon: "🎙", label: "EndoChat", value: "Studio", detail: "Episodes, scripts, guests and marketing", href: "endochat.html", self: true })}
        ${(() => {
          const list = contentPosts();
          if (!list) return tile({ accent: "acc-content", icon: "✎", label: "Content", value: "…", detail: "Loading your posting calendar", href: "content.html", self: true });
          const now = new Date(); const pad = n => String(n).padStart(2, "0"); const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
          const today = key(now); const sun = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay()); const sat = new Date(sun.getFullYear(), sun.getMonth(), sun.getDate() + 6);
          const week = list.filter(p => p.date >= key(sun) && p.date <= key(sat));
          const dueToday = list.filter(p => p.date === today && p.status !== "Posted").length;
          const posted = week.filter(p => p.status === "Posted").length;
          return tile({ accent: "acc-content", icon: "✎", label: "Content", value: `${week.length} this week`, detail: `${posted} posted · ${dueToday ? dueToday + " due today" : "nothing due today"}`, href: "content.html", self: true });
        })()}
        ${tile({ accent: "acc-ib", icon: "↗", label: "IB Command Center", value: "Open", detail: "Opens in a new tab", href: IB_URL })}
      </div>
    </section>`;
}
