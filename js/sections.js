// Mina HQ sections that are joining in later phases, plus the dashboard "Your HQ" card.
// Each later phase replaces its placeholder here with the real section.

let ctx = { getState: () => ({}), e: value => String(value ?? ""), navigate: () => {} };

export function mountSections(context) {
  ctx = context;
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
  endochat: () => renderComingSoon("endochat"),
  content: () => renderComingSoon("content")
};

export function dashboardSectionsCard() {
  const state = ctx.getState();
  const e = ctx.e;
  const funds = state.funds || [];
  const saved = funds.reduce((sum, fund) => sum + Number(fund.saved || 0), 0);
  const target = funds.reduce((sum, fund) => sum + Number(fund.target || 0), 0);
  const money = value => new Intl.NumberFormat("en-US", { style: "currency", currency: state.settings?.currency || "USD", maximumFractionDigits: 0 }).format(value);
  const mbm = state.milestones?.business || [];
  const mbmDone = mbm.filter(item => item.done).length;

  const tile = ({ accent, icon, label, value, detail, route, href, soon }) => {
    const inner = `
      <span class="hq-tile-icon">${icon}</span>
      <span class="hq-tile-label">${e(label)}${soon ? ` <em class="nav-soon">Soon</em>` : ""}</span>
      <strong class="hq-tile-value">${e(value)}</strong>
      <span class="hq-tile-detail">${e(detail)}</span>`;
    return href
      ? `<a class="hq-tile ${accent}" href="${href}" target="_blank" rel="noopener">${inner}</a>`
      : `<button class="hq-tile ${accent}" data-route="${route}" type="button">${inner}</button>`;
  };

  return `
    <section class="content-card hq-card">
      <div class="card-header"><div><p class="section-kicker">YOUR HQ</p><h3 class="card-title">Everything at a glance</h3></div></div>
      <div class="hq-tiles">
        ${tile({ accent: "acc-money", icon: "◈", label: "Money", value: money(saved), detail: target ? `saved of ${money(target)} · weekly budget joins next` : "Weekly budget joins next", route: "money" })}
        ${tile({ accent: "acc-mbm", icon: "◆", label: "Made by Mina", value: `${mbmDone}/${mbm.length}`, detail: "milestones · inventory and orders join soon", route: "business" })}
        ${tile({ accent: "acc-endo", icon: "🎙", label: "EndoChat", value: "Studio", detail: "Episodes, scripts and guests", route: "endochat", soon: true })}
        ${tile({ accent: "acc-content", icon: "✎", label: "Content", value: "6 brands", detail: "One posting calendar", route: "content", soon: true })}
        ${tile({ accent: "acc-ib", icon: "↗", label: "IB Command Center", value: "Open", detail: "Opens in a new tab", href: IB_URL })}
      </div>
    </section>`;
}
