// Shared helper for a private section that saves to its own document (for example "lists" or "travel").
// It keeps saves from overwriting newer data on another device, and only applies remote data that is newer.
import { loadDoc, saveDoc, isNewer } from "./db.js";

export function createDocStore(key, makeDefaults, normalize) {
  let data = makeDefaults();
  let remoteAt = "";
  let loaded = false;
  let saveTimer = null;
  let inFlight = 0;
  let onSaveError = () => {};

  return {
    get: () => data,
    set: value => { data = value; },
    async load() {
      try {
        const doc = await loadDoc(key);
        if (doc?.data) { data = normalize(doc.data); remoteAt = doc.updated_at || ""; }
      } catch (err) { console.warn(`${key} data not loaded`, err); }
      loaded = true;
    },
    async refresh() {
      if (!loaded || saveTimer || inFlight) return false;
      try {
        const doc = await loadDoc(key);
        if (doc?.data && isNewer(doc.updated_at, remoteAt)) {
          data = normalize(doc.data);
          remoteAt = doc.updated_at;
          return true;
        }
      } catch (err) { /* keep the copy on this device */ }
      return false;
    },
    save(onError) {
      if (onError) onSaveError = onError;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(async () => {
        saveTimer = null;
        inFlight++;
        try { remoteAt = await saveDoc(key, data); }
        catch (err) { onSaveError(); }
        finally { inFlight--; }
      }, 600);
    }
  };
}

export const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));
export const uid = p => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
export const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const niceDate = key => key ? new Date(key + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
export const money = n => `$${Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
