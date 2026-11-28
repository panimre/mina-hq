// Scheduled posts from Content Studio (and EndoChat Studio) for the rest of Mina HQ:
// Calendar, Today/Day view and the dashboard tile.
import { sb } from "./db.js";

export const CONTENT_BRANDS = {
  mom: ["Moments of Mina", "🌸"], bossy: ["Bossy Fit", "💪"], endo: ["EndoChat", "🎙"],
  mtm: ["Mina Tutors Me", "📚"], ib: ["IB Unity", "🌍"], mat: ["Master The Material", "▲"], mbm: ["Made By Mina", "🎨"]
};
let cache = null, loading = null, loadedAt = 0;
const listeners = new Set();
export function onContentChange(fn) { listeners.add(fn); }
const emit = () => listeners.forEach(fn => { try { fn(); } catch (_) {} });

function pad(n) { return String(n).padStart(2, "0"); }
function splitDate(value) {
  if (!value) return ["", ""];
  const d = new Date(value);
  if (isNaN(d)) return [String(value).slice(0, 10), ""];
  return [`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, `${pad(d.getHours())}:${pad(d.getMinutes())}`];
}

export function contentPosts() { return cache; }

export async function loadContent(force = false) {
  if (loading) return loading;
  if (!force && cache && Date.now() - loadedAt < 3 * 60 * 1000) return cache;
  loading = (async () => {
    const out = [];
    try {
      const { data, error } = await sb.from("content_posts").select("id,brand,platforms,topic,caption,status,scheduled_date,post_type").order("scheduled_date", { ascending: true });
      if (!error) (data || []).forEach(p => {
        const [date, time] = splitDate(p.scheduled_date);
        if (!date) return;
        const [name, icon] = CONTENT_BRANDS[p.brand] || [p.brand, "✦"];
        out.push({ id: p.id, source: "content", brand: p.brand, brandName: name, icon, title: p.topic || p.post_type || "Post", platforms: p.platforms || [], status: p.status || "Drafted", date, time, href: "content.html#queue" });
      });
    } catch (_) {}
    try {
      const { data, error } = await sb.from("hq_endochat").select("id,data").eq("coll", "posts");
      if (!error) (data || []).forEach(({ id, data: p }) => {
        if (!p || !p.date) return;
        out.push({ id: "endo-" + id, source: "endochat", brand: "endo", brandName: "EndoChat", icon: "🎙", title: p.title || "EndoChat post", platforms: [p.platform].filter(Boolean), status: p.publishing === "Posted (you confirmed)" ? "Posted" : p.publishing === "Scheduled (internal)" ? "Scheduled" : (p.approval || "Drafted"), date: p.date, time: p.time || "", href: "endochat.html#marketing" });
      });
    } catch (_) {}
    cache = out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    loadedAt = Date.now();
    loading = null;
    emit();
    return cache;
  })();
  return loading;
}

export async function markContentPosted(id) {
  const post = cache?.find(p => p.id === id);
  if (!post || post.source !== "content") return false;
  const { error } = await sb.from("content_posts").update({ status: "Posted" }).eq("id", id);
  if (error) return false;
  post.status = "Posted";
  emit();
  return true;
}
