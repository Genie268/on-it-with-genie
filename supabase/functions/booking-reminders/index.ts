/*
 * booking-reminders: two reminders before every call, for the client AND for Genie.
 * Runs every minute (pg_cron). For each confirmed booking (clarity calls and coaching):
 *   - 30 minutes before: the primer   (client email; Genie email + phone notification)
 *   -  5 minutes before: the activator (client email; Genie email + phone notification)
 * Genie's phone notification goes to the devices where he turned on notifications in Capture.
 * Each reminder is sent once. Someone who books late only gets the reminders still ahead of them.
 * Requires header x-cron-key matching private_settings.cron_key.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
const FROM = "Genie <genie@eugeneobo.com>";
const OFFSET_MS = 60 * 60 * 1000; // Lagos
const VAPID_PUB = Deno.env.get("VAPID_PUBLIC_KEY") || "";
const VAPID_PRIV = Deno.env.get("VAPID_PRIVATE_KEY") || "";
if (VAPID_PUB && VAPID_PRIV) webpush.setVapidDetails("mailto:oboeugene@gmail.com", VAPID_PUB, VAPID_PRIV);

function label(ms: number) {
  const d = new Date(ms + OFFSET_MS);
  let h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, "0");
  const ap = h >= 12 ? "pm" : "am";
  h = h % 12 || 12;
  return `${h}:${m}${ap}`;
}

async function send(to: string, subject: string, text: string) {
  if (!RESEND || !to) return false;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to, subject, text }),
  });
  if (!r.ok) console.error("resend", r.status, await r.text());
  return r.ok;
}

// Genie's phone: the push subscriptions from his Capture app
async function pushGenie(title: string, body: string, url: string, tag: string) {
  if (!VAPID_PUB || !VAPID_PRIV) return 0;
  const { data: subs } = await sb.from("capture_push").select("*");
  let n = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title, body, url, tag, requireInteraction: true }));
      n++;
    } catch (e: any) {
      console.error("push", e?.statusCode);
      if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from("capture_push").delete().eq("endpoint", s.endpoint);
    }
  }
  return n;
}

const what = (b: any) => b.service === "free_call" ? "clarity session" : "coaching session";

function clientCopy(kind: "30" | "5", b: any, meet: string) {
  const first = (b.name || "there").split(" ")[0];
  const at = label(Date.parse(b.starts_at));
  const link = meet || "the link in your confirmation email";
  if (kind === "30") return {
    subject: `In 30 minutes: your ${what(b)} with Genie`,
    text: `Hi ${first},\n\nYour ${what(b)} with me starts at ${at} (Lagos time).\n\nJoin here: ${link}\n\nFind a quiet spot and have your camera ready. Bring the one thing you most want to get out of the session.\n\nGenie`,
  };
  return {
    subject: `5 minutes: join your ${what(b)} with Genie`,
    text: `Hi ${first},\n\nWe start at ${at}. Join now so we use every minute:\n${link}\n\nGenie`,
  };
}

Deno.serve(async (req) => {
  const { data: rows } = await sb.from("private_settings").select("key,value").in("key", ["cron_key", "meet_link", "notify_email"]);
  const s: Record<string, string> = {};
  (rows ?? []).forEach((r: any) => (s[r.key] = r.value));
  if (!s.cron_key || req.headers.get("x-cron-key") !== s.cron_key) return new Response("forbidden", { status: 403 });

  const now = Date.now();
  const meet = s.meet_link || "";
  const { data: due } = await sb.from("slot_bookings")
    .select("id,service,name,email,phone,note,minutes,starts_at,reminded_30,reminded_10,reminded_genie_30,reminded_genie")
    .eq("status", "confirmed")
    .gte("starts_at", new Date(now - 2 * 60_000).toISOString())
    .lte("starts_at", new Date(now + 31 * 60_000).toISOString());

  let sent = 0;
  const stamp = () => new Date().toISOString();
  // claim a reminder first so an overlapping run can't send it twice
  const claim = async (id: string, col: string, patch: Record<string, string>) => {
    const { data } = await sb.from("slot_bookings").update(patch).eq("id", id).is(col, null).select("id");
    return !!(data && data.length);
  };

  for (const b of due ?? []) {
    const mins = (Date.parse(b.starts_at) - now) / 60_000;
    const at = label(Date.parse(b.starts_at));
    const len = b.service === "free_call" ? "10 min" : `${b.minutes ?? 60} min`;

    // ---- Genie: primer at 30, activator at 5 ----
    if (mins > 5.5 && mins <= 30 && !b.reminded_genie_30) {
      if (await claim(b.id, "reminded_genie_30", { reminded_genie_30: stamp() })) {
        const body = `${b.name}, ${what(b)} at ${at} (${len}). Wants to talk about: ${b.note || "-"}`;
        if (s.notify_email) await send(s.notify_email, `In 30 min: ${b.name} at ${at}`,
          `${b.name} at ${at}, ${what(b)} (${len}).\n\nWants to talk about: ${b.note || "-"}\n\nJoin: ${meet}\nPhone: ${b.phone || "-"}\nEmail: ${b.email}`);
        await pushGenie(`In 30 min: ${b.name}`, body, meet || "/app", "bk30-" + b.id);
        sent++;
      }
    } else if (mins <= 5.5 && mins > -2 && !b.reminded_genie) {
      if (await claim(b.id, "reminded_genie", { reminded_genie: stamp(), reminded_genie_30: b.reminded_genie_30 ?? stamp() })) {
        if (s.notify_email) await send(s.notify_email, `5 min: join ${b.name} now`,
          `${b.name} at ${at}. Wrap up and join.\n\n${meet}\n\n${what(b)} (${len})\nWants to talk about: ${b.note || "-"}\nPhone: ${b.phone || "-"}`);
        await pushGenie(`5 min: join ${b.name}`, `Wrap up and join. ${what(b)} at ${at}.`, meet || "/app", "bk5-" + b.id);
        sent++;
      }
    }

    // ---- Client: primer at 30, activator at 5 (reminded_10 column holds the 5-minute one) ----
    let kind: "30" | "5" | null = null, col = "", patch: Record<string, string> = {};
    if (mins > 5.5 && mins <= 30 && !b.reminded_30) { kind = "30"; col = "reminded_30"; patch = { reminded_30: stamp() }; }
    else if (mins <= 5.5 && mins > -2 && !b.reminded_10) { kind = "5"; col = "reminded_10"; patch = { reminded_10: stamp(), reminded_30: b.reminded_30 ?? stamp() }; }
    if (kind && await claim(b.id, col, patch)) {
      const c = clientCopy(kind, b, meet);
      if (await send(b.email, c.subject, c.text)) sent++;
    }
  }
  return new Response(JSON.stringify({ ok: true, checked: (due ?? []).length, sent }), { headers: { "Content-Type": "application/json" } });
});
