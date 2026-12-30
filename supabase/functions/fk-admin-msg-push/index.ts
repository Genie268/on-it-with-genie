/* Flockr copy of admin-msg-push, made by tools/make-flockr.py */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY")!;
const VAPID_SUBJECT = (() => { const v = Deno.env.get("VAPID_SUBJECT") || ""; return v.startsWith("mailto:") ? v : "mailto:oboeugene@gmail.com"; })();
webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey" } });
  try {
    const { secret, challenger_name, message, voice } = await req.json();
    const { data: setting } = await sb.from("app_settings").select("value").eq("key", "webhook_secret").single();
    if (!setting || setting.value !== secret) return new Response("Unauthorized", { status: 401 });
    const { data: subs } = await sb.from("fk_push_subscriptions").select("endpoint, p256dh, auth").eq("role", "admin").eq("is_active", true);
    const body = voice && !message ? `${challenger_name || "Challenger"} sent a voice note` : `${challenger_name || "Challenger"}: ${(message || "").slice(0, 100)}`;
    const payload = JSON.stringify({ title: "Flockr", body, url: "/flockr/admin", tag: "flockr" });
    let sent = 0, failed = 0; const expired: string[] = [];
    await Promise.all((subs ?? []).map(async (s: { endpoint: string; p256dh: string; auth: string }) => {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload); sent++; }
      catch (err: unknown) { const c = (err as { statusCode?: number }).statusCode; if (c === 410 || c === 404) expired.push(s.endpoint); failed++; }
    }));
    if (expired.length) await sb.from("fk_push_subscriptions").update({ is_active: false }).in("endpoint", expired);
    return new Response(JSON.stringify({ sent, failed }), { headers: { "Content-Type": "application/json" } });
  } catch (err) { return new Response(JSON.stringify({ error: String(err) }), { status: 500 }); }
});
