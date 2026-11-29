// Satisfaction wheel: the classic 8 life areas, each rated 1–10.
export const WHEEL_AREAS = [
  { key: "health", label: "Health", color: "#6f9e83" },
  { key: "career", label: "Career", color: "#4f7ea8" },
  { key: "money", label: "Money", color: "#c9a227" },
  { key: "relationships", label: "Relationships", color: "#c86b85" },
  { key: "family", label: "Family", color: "#d08a4f" },
  { key: "fun", label: "Fun", color: "#9b6fc3" },
  { key: "growth", label: "Growth", color: "#3f9a9a" },
  { key: "environment", label: "Environment", color: "#7f8f45" }
];

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));

function polar(cx, cy, r, angle) {
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
}

function wedgePath(cx, cy, r, a0, a1) {
  if (r <= 0) return "";
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M${cx},${cy} L${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 0 1 ${x1.toFixed(2)},${y1.toFixed(2)} Z`;
}

export function wheelAverage(scores) {
  const vals = WHEEL_AREAS.map(a => Number(scores?.[a.key]) || 0).filter(v => v > 0);
  return vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length * 10) / 10 : 0;
}

// size: pixel box; labels: draw area names; compare: optional second score set drawn as an outline.
export function wheelSvg(scores = {}, { size = 320, labels = true, compare = null, title = "Satisfaction wheel" } = {}) {
  const pad = labels ? 62 : 4;
  const box = size;
  const cx = box / 2, cy = box / 2;
  const R = box / 2 - pad;
  const n = WHEEL_AREAS.length;
  const step = (Math.PI * 2) / n;
  const start = -Math.PI / 2 - step / 2;
  let rings = "";
  for (let i = 2; i <= 10; i += 2) rings += `<circle cx="${cx}" cy="${cy}" r="${(R * i / 10).toFixed(2)}" fill="none" stroke="currentColor" stroke-opacity="${i === 10 ? 0.28 : 0.12}" />`;
  let spokes = "", wedges = "", outline = "", text = "", glit = "";
  const pid = `wg${Math.random().toString(36).slice(2, 8)}`;
  WHEEL_AREAS.forEach((area, i) => {
    const a0 = start + i * step, a1 = a0 + step;
    const [sx, sy] = polar(cx, cy, R, a0);
    spokes += `<line x1="${cx}" y1="${cy}" x2="${sx.toFixed(2)}" y2="${sy.toFixed(2)}" stroke="currentColor" stroke-opacity=".14" />`;
    const v = Math.max(0, Math.min(10, Number(scores[area.key]) || 0));
    wedges += `<path d="${wedgePath(cx, cy, R * v / 10, a0, a1)}" fill="${area.color}" fill-opacity=".86" stroke="var(--card, #fff)" stroke-width="1.5"><title>${esc(area.label)}: ${v || "not rated"}</title></path>`;
    if (v) glit += `<path class="wheel-glit" d="${wedgePath(cx, cy, R * v / 10, a0, a1)}" fill="url(#${pid})" pointer-events="none" />`;
    if (compare) {
      const c = Math.max(0, Math.min(10, Number(compare[area.key]) || 0));
      if (c) {
        const r = R * c / 10;
        const [x0, y0] = polar(cx, cy, r, a0), [x1, y1] = polar(cx, cy, r, a1);
        outline += `<path d="M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 0 1 ${x1.toFixed(2)},${y1.toFixed(2)}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-dasharray="5 4" />`;
      }
    }
    if (labels) {
      const mid = a0 + step / 2;
      const [lx, ly] = polar(cx, cy, R + 16, mid);
      const anchor = Math.abs(Math.cos(mid)) < 0.3 ? "middle" : Math.cos(mid) > 0 ? "start" : "end";
      text += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle" font-size="12" font-weight="700" fill="${area.color}">${esc(area.label)}</text>`;
      text += `<text x="${lx.toFixed(1)}" y="${(ly + 14).toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle" font-size="11" fill="currentColor" fill-opacity=".7">${v || "–"}${compare && Number(compare[area.key]) ? ` (was ${Number(compare[area.key])})` : ""}</text>`;
    }
  });
  const defs = `<defs><pattern id="${pid}" patternUnits="userSpaceOnUse" width="128" height="128"><image href="glitter-gold.png" width="128" height="128" /></pattern></defs>`;
  return `<svg class="wheel-svg" viewBox="0 0 ${box} ${box}" width="100%" style="max-width:${box}px" role="img" aria-label="${esc(title)}">${defs}${rings}${spokes}${wedges}${glit}${outline}</svg>`.replace("</svg>", `${text}</svg>`);
}
