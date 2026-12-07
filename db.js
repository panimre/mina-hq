// Supabase connection, sign-in, and the per-section document store.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

export const configured = !SUPABASE_URL.includes("YOUR-PROJECT") && !SUPABASE_ANON_KEY.includes("PASTE-");
export const sb = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true }
}) : null;

export async function currentUser() {
  const { data } = await sb.auth.getSession();
  return data.session?.user || null;
}

export async function signIn(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signOut() {
  await sb.auth.signOut();
}

export async function sendReset(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  if (error) throw error;
}

export async function setPassword(password) {
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw error;
}

// hq_docs holds one JSON document per section (e.g. "vision").
export async function loadDoc(key) {
  const { data, error } = await sb.from("hq_docs").select("data, updated_at").eq("key", key).maybeSingle();
  if (error) throw error;
  return data; // null when nothing saved yet
}

export async function saveDoc(key, value) {
  const user = await currentUser();
  if (!user) throw new Error("Signed out");
  const updated_at = new Date().toISOString();
  const { error } = await sb.from("hq_docs").upsert({ user_id: user.id, key, data: value, updated_at }, { onConflict: "user_id,key" });
  if (error) throw error;
  return updated_at;
}

// Single-document private tables (e.g. hq_money): one row per user.
export async function loadPrivate(table) {
  const { data, error } = await sb.from(table).select("data, updated_at").maybeSingle();
  if (error) throw error;
  return data;
}

export async function savePrivate(table, value) {
  const user = await currentUser();
  if (!user) throw new Error("Signed out");
  const updated_at = new Date().toISOString();
  const { error } = await sb.from(table).upsert({ user_id: user.id, data: value, updated_at }, { onConflict: "user_id" });
  if (error) throw error;
  return updated_at;
}

// True when timestamp a is later than b. Compares parsed dates, since Postgres and
// JavaScript write the same instant in different text formats.
const toMs = v => Date.parse(String(v || "").replace(/(\.\d{3})\d+/, "$1"));
export function isNewer(a, b) {
  const ta = toMs(a), tb = toMs(b);
  if (Number.isNaN(ta)) return false;
  return Number.isNaN(tb) || ta > tb;
}
