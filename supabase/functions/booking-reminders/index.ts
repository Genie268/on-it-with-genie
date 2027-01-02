/*
 * booking-reminders: every reminder for every one-on-one call, for the client AND for Genie.
 * Runs every minute (pg_cron). For each confirmed booking (clarity calls and coaching):
 *   - morning of the call (from 7am Lagos)   - 30 minutes before
 *   - 5 minutes before                       - at the start time
 * Client gets emails. Genie gets emails plus a phone notification on devices where he turned
 * notifications on in Capture. (His Google Calendar alerts are separate.)
 * Also keeps the client's calendar right: sends a real calendar invite once per booking, and
 * takes the session off both calendars if it is cancelled.
 * Each message is sent once. Requires header x-cron-key matching private_settings.cron_key.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
const FROM = "Genie <genie@eugeneobo.com>";
const OFFSET_MS = 60 * 60 * 1000; // Lagos
const MORNING_HOUR = 7;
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
const longDate = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" });
const lagosDay = (ms: number) => new Date(ms + OFFSET_MS).toISOString().slice(0, 10);
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function send(to: string, subject: string, text: string, ics?: string) {
  if (!RESEND || !to) return false;
  const body: Record<string, unknown> = { from: FROM, to, subject, text };
  if (ics) body.attachments = [{ filename: "invite.ics", content: btoa(unescape(encodeURIComponent(ics))) }];
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (r.ok) return true;
      console.error("resend", r.status, await r.text());
      if (r.status !== 429 && r.status < 500) return false;
    } catch (e) { console.error("resend failed", e); }
    await pause(1200);
  }
  return false;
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
const firstName = (b: any) => (b.name || "there").split(" ")[0];

/* Calendar file. Same UID as the one booking-api sends, so calendars update one entry instead of adding two. */
function calendar(b: any, method: "REQUEST" | "CANCEL", attendee: string, title: string, meet: string) {
  const f = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const alarm = (t: string) => ["BEGIN:VALARM", `TRIGGER:${t}`, "ACTION:DISPLAY", `DESCRIPTION:${esc(title)}`, "END:VALARM"];
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//with Genie//Bookings//EN", `METHOD:${method}`,
    "BEGIN:VEVENT", `UID:${b.id}@eugeneobo.com`, `DTSTAMP:${f(new Date().toISOString())}`, `SEQUENCE:${method === "CANCEL" ? 2 : 1}`,
    `DTSTART:${f(b.starts_at)}`, `DTEND:${f(b.ends_at)}`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc("Join: " + (meet || "link in your email"))}`, `LOCATION:${esc(meet || "Google Meet")}`,
    "ORGANIZER;CN=Genie:mailto:genie@eugeneobo.com",
    `ATTENDEE;RSVP=FALSE;PARTSTAT=ACCEPTED:mailto:${attendee}`,
    `STATUS:${method === "CANCEL" ? "CANCELLED" : "CONFIRMED"}`,
    ...(method === "CANCEL" ? [] : ["-PT12H", "-PT30M", "-PT5M", "PT0M"].flatMap(alarm)),
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}

type Stage = "day" | "30" | "5" | "live";
const COLS: Record<Stage, { client: string; genie: string }> = {
  day: { client: "reminded_day", genie: "reminded_genie_day" },
  "30": { client: "reminded_30", genie: "reminded_genie_30" },
  "5": { client: "reminded_10", genie: "reminded_genie" }, // older column names, both mean "5 minutes"
  live: { client: "reminded_live", genie: "reminded_genie_live" },
};
function stageFor(b: any, now: number): Stage | null {
  const start = Date.parse(b.starts_at), mins = (start - now) / 60_000;
  if (mins > -3 && mins <= 0.5) return "live";
  if (mins > 0.5 && mins <= 5.5) return "5";
  if (mins > 5.5 && mins <= 30) return "30";
  // morning of the call; skipped if they only just booked (they have the confirmation)
  if (mins > 45 && lagosDay(start) === lagosDay(now) && new Date(now + OFFSET_MS).getUTCHours() >= MORNING_HOUR
    && now - Date.parse(b.created_at) > 3 * 3600_000) return "day";
  return null;
}

function clientCopy(stage: Stage, b: any, meet: string) {
  const first = firstName(b), at = label(Date.parse(b.starts_at)), w = what(b);
  const link = meet || "the link in your confirmation email";
  if (stage === "day") return {
    subject: `Today at ${at}: your ${w} with Genie`,
    text: `Hi ${first},\n\nYour ${w} with me is today at ${at} (Lagos time).\n\nJoin here: ${link}\n\nBefore then, write down the one thing you most want to get out of it.\n\nI'll remind you again 30 minutes before.\n\nGenie`,
  };
  if (stage === "30") return {
    subject: `In 30 minutes: your ${w} with Genie`,
    text: `Hi ${first},\n\nYour ${w} with me starts at ${at} (Lagos time).\n\nJoin here: ${link}\n\nFind a quiet spot and have your camera ready. Bring the one thing you most want to get out of the session.\n\nGenie`,
  };
  if (stage === "5") return {
    subject: `5 minutes: join your ${w} with Genie`,
    text: `Hi ${first},\n\nWe start at ${at}. Join now so we use every minute:\n${link}\n\nGenie`,
  };
  return {
    subject: `Starting now: your ${w} with Genie`,
    text: `Hi ${first},\n\nIt's ${at}. Join me here:\n${link}\n\nGenie`,
  };
}

function genieCopy(stage: Stage, b: any, meet: string) {
  const at = label(Date.parse(b.starts_at)), w = what(b);
  const len = b.service === "free_call" ? "10 min" : `${b.minutes ?? 60} min`;
  const info = `${w} (${len})\nWants to talk about: ${b.note || "-"}\nPhone: ${b.phone || "-"}\nEmail: ${b.email}`;
  const subject = stage === "day" ? `Today at ${at}: ${b.name}`
    : stage === "30" ? `In 30 min: ${b.name} at ${at}`
    : stage === "5" ? `5 min: join ${b.name} now`
    : `NOW: ${b.name} is on`;
  const lead = stage === "day" ? `You have ${b.name} today at ${at}.`
    : stage === "30" ? `${b.name} at ${at}.`
    : stage === "5" ? `${b.name} at ${at}. Wrap up and join.`
    : `It's ${at}. Your call with ${b.name} starts now.`;
  return { subject, text: `${lead}\n\nJoin: ${meet}\n\n${info}`, push: stage === "30" || stage === "day" ? `${w} at ${at} (${len}). ${b.note || ""}`.trim() : `Join now. ${w} at ${at}.` };
}

Deno.serve(async (req) => {
  const { data: rows } = await sb.from("private_settings").select("key,value").in("key", ["cron_key", "meet_link", "notify_email"]);
  const s: Record<string, string> = {};
  (rows ?? []).forEach((r: any) => (s[r.key] = r.value));
  if (!s.cron_key || req.headers.get("x-cron-key") !== s.cron_key) return new Response("forbidden", { status: 403 });

  const now = Date.now();
  const meet = s.meet_link || "";
  const stamp = () => new Date().toISOString();
  let sent = 0, failed = 0;
  const count = (ok: boolean) => { ok ? sent++ : failed++; return ok; };
  // claim a message first so an overlapping run can't send it twice
  const claim = async (id: string, col: string) => {
    const { data } = await sb.from("slot_bookings").update({ [col]: stamp() }).eq("id", id).is(col, null).select("id");
    return !!(data && data.length);
  };

  // ---- Reminders ----
  const { data: due, error } = await sb.from("slot_bookings").select("*")
    .eq("status", "confirmed")
    .gte("starts_at", new Date(now - 3 * 60_000).toISOString())
    .lte("starts_at", new Date(now + 24 * 3600_000).toISOString())
    .order("starts_at");
  if (error) console.error("bookings", error.message);

  for (const b of due ?? []) {
    const stage = stageFor(b, now);
    if (!stage) continue;
    const col = COLS[stage];
    if (!b[col.genie] && await claim(b.id, col.genie)) {
      const c = genieCopy(stage, b, meet);
      if (s.notify_email) count(await send(s.notify_email, c.subject, c.text));
      await pushGenie(c.subject, c.push, meet || "/app", `bk-${stage}-${b.id}`);
    }
    if (!b[col.client] && await claim(b.id, col.client)) {
      const c = clientCopy(stage, b, meet);
      // a client who hasn't had the calendar invite yet gets it with the morning email
      const invite = stage === "day" && !b.client_invited_at && await claim(b.id, "client_invited_at");
      count(await send(b.email, c.subject, c.text, invite ? calendar(b, "REQUEST", b.email, `${b.service === "free_call" ? "Clarity" : "Coaching"} session with Genie`, meet) : undefined));
    }
  }

  // ---- Calendar invite for the client, once per booking ----
  const { data: fresh } = await sb.from("slot_bookings").select("*")
    .eq("status", "confirmed").is("client_invited_at", null)
    .gt("starts_at", new Date(now + 10 * 60_000).toISOString()).limit(10);
  for (const b of fresh ?? []) {
    if (!b.email || !(await claim(b.id, "client_invited_at"))) continue;
    const t = Date.parse(b.starts_at), title = `${b.service === "free_call" ? "Clarity" : "Coaching"} session with Genie`;
    count(await send(b.email, `Calendar invite: ${title}, ${longDate(t)} at ${label(t)}`,
      `Hi ${firstName(b)},\n\nThis puts our session on your calendar: ${longDate(t)} at ${label(t)} (Lagos time). If it isn't there already, open the attached invite and tap add.\n\nJoin here: ${meet || "the link in your confirmation email"}\n\nI'll also email you that morning, 30 minutes before, 5 minutes before, and when we start.\n\nGenie`,
      calendar(b, "REQUEST", b.email, title, meet)));
  }

  // ---- Cancelled sessions come off both calendars ----
  const { data: gone } = await sb.from("slot_bookings").select("*")
    .eq("status", "cancelled").is("cal_cancelled_at", null)
    .gt("starts_at", new Date(now).toISOString()).limit(10);
  for (const b of gone ?? []) {
    if (!(await claim(b.id, "cal_cancelled_at"))) continue;
    const t = Date.parse(b.starts_at), when = `${longDate(t)} at ${label(t)}`, kind = b.service === "free_call" ? "Clarity" : "Coaching";
    if (s.notify_email) count(await send(s.notify_email, `Off your calendar: ${b.name}, ${when}`,
      `${b.name}'s ${what(b)} on ${when} was cancelled. This takes it off your calendar.`,
      calendar(b, "CANCEL", s.notify_email, `${kind}: ${b.name}`, meet)));
    if (b.client_invited_at && b.email) count(await send(b.email, `Off your calendar: ${kind} session with Genie, ${when}`,
      `Hi ${firstName(b)},\n\nOur session on ${when} (Lagos time) is cancelled. This takes it off your calendar.\n\nGenie`,
      calendar(b, "CANCEL", b.email, `${kind} session with Genie`, meet)));
  }

  return new Response(JSON.stringify({ ok: true, checked: (due ?? []).length, sent, failed }), { headers: { "Content-Type": "application/json" } });
});
