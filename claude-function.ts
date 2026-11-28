// Supabase Edge Function: "claude"
// Private AI writing (Claude first, ChatGPT as an optional backup) for Mina HQ (EndoChat Studio now, Content Studio later).
// Only a signed-in Mina HQ user can call it. Your Anthropic API key stays in Supabase secrets,
// never in the website.
//
// Secrets (Supabase dashboard -> Edge Functions -> Secrets):
//   ANTHROPIC_API_KEY  (required)  your key from console.anthropic.com
//   CLAUDE_MODEL       (optional)  defaults to claude-sonnet-5-5
//   OPENAI_API_KEY     (optional)  backup: used only when Claude fails (out of credit, outage, overloaded)
//   OPENAI_MODEL       (optional)  defaults to chat-latest

import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  // Who is asking? Reject anyone who isn't signed in to Mina HQ.
  const auth = req.headers.get("Authorization") || "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: "Sign in first", code: "session_expired" }, 401);

  let body: { prompt?: string; max_tokens?: number; system?: string; image?: string; image_type?: string };
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const prompt = String(body.prompt || "").slice(0, 60000);
  if (!prompt.trim()) return json({ error: "Empty prompt" }, 400);
  const max_tokens = Math.min(Math.max(Number(body.max_tokens) || 1500, 100), 4000);
  const system = body.system ? String(body.system).slice(0, 20000) : "";
  // Optional picture (e.g. a handwritten page), sent as base64 PNG/JPEG. Max ~5 MB.
  const image = body.image ? String(body.image).replace(/^data:[^,]+,/, "") : "";
  if (image.length > 7_000_000) return json({ error: "Image too large" }, 413);
  const imageType = ["image/png", "image/jpeg", "image/webp"].includes(String(body.image_type)) ? String(body.image_type) : "image/png";
  const claudeContent = image
    ? [{ type: "image", source: { type: "base64", media_type: imageType, data: image } }, { type: "text", text: prompt }]
    : prompt;
  const openaiContent = image
    ? [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: `data:${imageType};base64,${image}` } }]
    : prompt;

  // 1) Claude first.
  let claudeError = "ANTHROPIC_API_KEY secret is missing";
  let claudeStatus = 500;
  const aKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (aKey) {
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": aKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({
          model: Deno.env.get("CLAUDE_MODEL") || "claude-sonnet-5-5",
          max_tokens,
          ...(system ? { system } : {}),
          messages: [{ role: "user", content: claudeContent }],
        }),
      });
      const out = await r.json().catch(() => ({}));
      if (r.ok) {
        const text = (out.content || []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
        // A refusal is an answer, not an outage, so it is not sent to the backup.
        return json({ text, truncated: out.stop_reason === "max_tokens", refused: out.stop_reason === "refusal", provider: "Claude" });
      }
      claudeStatus = r.status;
      claudeError = out?.error?.message || `Claude error ${r.status}`;
    } catch (e) {
      claudeError = String(e);
      claudeStatus = 502;
    }
  }

  // 2) Backup: ChatGPT (only if you added OPENAI_API_KEY).
  const oKey = Deno.env.get("OPENAI_API_KEY");
  if (oKey) {
    try {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${oKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: Deno.env.get("OPENAI_MODEL") || "chat-latest",
          max_completion_tokens: max_tokens,
          messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content: openaiContent }],
        }),
      });
      const out = await r.json().catch(() => ({}));
      if (r.ok) {
        const choice = (out.choices || [])[0] || {};
        return json({ text: choice.message?.content || "", truncated: choice.finish_reason === "length", refused: !!choice.message?.refusal, provider: "ChatGPT", fallbackReason: claudeError });
      }
      return json({ error: `Claude: ${claudeError} · ChatGPT: ${out?.error?.message || r.status}`, code: r.status === 429 && claudeStatus === 429 ? "rate_limited" : "failed" }, 502);
    } catch (e) {
      return json({ error: `Claude: ${claudeError} · ChatGPT: ${String(e)}`, code: "failed" }, 502);
    }
  }

  return json({ error: claudeError, code: !aKey ? "sampling_disabled" : claudeStatus === 429 ? "rate_limited" : "failed" }, claudeStatus === 429 ? 429 : 502);
});
