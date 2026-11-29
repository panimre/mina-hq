// iPhone / iPad notifications (Web Push). Works when Mina HQ is added to the Home Screen.
import { callHq } from "./sync.js";

export const NOTIFY_DEFAULTS = {
  morning: true, morningTime: "07:00",
  events: true, eventLead: 15,
  due: true, dueTime: "16:00",
  weekly: true, weeklyDay: 0, weeklyTime: "18:00",
  resets: true
};

export function pushSupported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function isStandalone() {
  return window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
}

export async function registerSW() {
  if (!("serviceWorker" in navigator)) return null;
  try { return await navigator.serviceWorker.register("sw.js"); } catch (_) { return null; }
}

export async function deviceStatus() {
  if (!pushSupported()) return isStandalone() ? "unsupported" : "browser";
  if (Notification.permission === "denied") return "denied";
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    return sub ? "on" : "off";
  } catch (_) { return "off"; }
}

function b64urlToBytes(value) {
  const pad = "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob((value + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

function deviceName() {
  const ua = navigator.userAgent;
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/Android/.test(ua)) return "Android";
  if (/Mac/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  return "This device";
}

// Call straight from a tap: iOS only shows the permission prompt in response to one.
export async function enablePush(permissionPromise) {
  const permission = await (permissionPromise || Notification.requestPermission());
  if (permission !== "granted") throw new Error("Notifications weren't allowed. You can turn them on in iPhone Settings → Notifications → Mina HQ.");
  const reg = (await navigator.serviceWorker.getRegistration()) || (await registerSW());
  if (!reg) throw new Error("Couldn't start the notification helper on this device.");
  await navigator.serviceWorker.ready;
  const { publicKey } = await callHq({ action: "key" });
  let sub = await reg.pushManager.getSubscription();
  if (sub) {
    const current = sub.options?.applicationServerKey ? btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : publicKey;
    if (current !== publicKey) { await sub.unsubscribe(); sub = null; }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlToBytes(publicKey) });
  await callHq({ action: "subscribe", subscription: sub.toJSON(), device: deviceName() });
  return true;
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  try { await callHq({ action: "unsubscribe", endpoint }); } catch (_) { /* already gone */ }
}

export function sendTest() {
  return callHq({ action: "test" });
}
