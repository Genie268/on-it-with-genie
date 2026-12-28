/*
 * event-reminders: keeps Forward with Genie top of mind for ticket holders.
 * Runs every 5 minutes (pg_cron). For each confirmed, unreleased ticket of a published event:
 *   - 3 days before   (sent between 72h and 48h before)
 *   - the evening before (sent between 24h and 12h before the room starts; it also marks reminded_at,
 *     so the older evening reminder in events-api skips them)
 * events.help_line (e.g. "Lost on the way? Call Mercy: ...") is added to in-room emails when set.
 * events.live_link, when set, is what online people are told to open (with their pass code); online_link becomes the backup.
 *   - 2 hours before  (sent between 2h and 45 min before)
 *   - 30 minutes before (sent in the last 30 min)
 * Online tickets count from the online start time. Someone who got their ticket after a reminder's
 * time doesn't get that one (their pass email is fresher). Each reminder is sent once.
 * Requires header x-cron-key matching private_settings.cron_key.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
const FROM = "Genie <genie@eugeneobo.com>";
const H = 3600_000, LAGOS = H;

async function send(to: string, subject: string, text: string) {
  if (!RESEND || !to) return false;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: FROM, to, subject, text }) });
  if (!r.ok) console.error("resend", r.status, await r.text());
  return r.ok;
}
const first = (n: string) => (n || "there").trim().split(" ")[0];
function clock(ms: number) { const d = new Date(ms + LAGOS); let h = d.getUTCHours(); const m = String(d.getUTCMinutes()).padStart(2, "0"); const ap = h >= 12 ? "pm" : "am"; h = h % 12 || 12; return `${h}:${m}${ap}`; }
function day(ms: number) { return new Date(ms).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" }); }

type Kind = "3d" | "eve" | "2h" | "30m";
const STEPS: { kind: Kind; col: string; before: number; until: number }[] = [
  { kind: "3d", col: "reminded_3d", before: 72 * H, until: 48 * H },
  { kind: "eve", col: "reminded_eve", before: 24 * H, until: 12 * H },
  { kind: "2h", col: "reminded_2h", before: 2 * H, until: 0.75 * H },
  { kind: "30m", col: "reminded_30m", before: 0.5 * H, until: 0 },
];

function copy(kind: Kind, e: any, r: any, start: number) {
  const online = r.mode === "online", name = first(r.name), at = clock(start);
  const topic = e.theme ? `"${e.theme}"` : e.title;
  const where = online ? "online" : (e.venue_short || e.venue_area || "Abuja");
  // events.live_link (the live page with video + slides) is the main way in once it's set; online_link (Meet) is the backup
  const link = e.live_link
    ? `Tap this at ${clock(start)}: ${e.live_link}${e.live_link.includes('?') ? '&' : '?'}pass=${encodeURIComponent(r.pass_code)}\nIt opens with your pass already filled in. Your pass code, in case you need it: ${r.pass_code}\nThe video and the slides are on that one page. Keep it open.${e.online_link ? `\n\nIf the video won't play, join here instead: ${e.online_link}` : ""}`
    : e.online_link ? `Join here: ${e.online_link}\nUse the email you bought your ticket with, so you get straight in.` : "Your join link is in your ticket email.";
  const goal = r.goal ? ` ("${r.goal}")` : "";
  const help = !online && e.help_line ? `\n${e.help_line}` : "";
  const place = [e.venue, e.address].filter(Boolean).join(", ") || where;
  if (kind === "eve") return {
    subject: online ? `Tomorrow: ${e.title}, online at ${at}` : `Tomorrow: ${e.title}, ${at} in ${e.venue_area || "Abuja"}`,
    text: online
      ? `Hi ${name},\n\nTomorrow we plan 2027 properly.\n\n${day(start)}, ${at} (online)\nYour join link lands in your inbox two hours before we start.\n\nJoin from a laptop if you can, and keep your phone close. You'll use it during the session.\n\nBefore you sleep tonight, think of the one thing you'd regret not doing in 2027. Bring it with you.\n\nSee you tomorrow.\n\nGenie`
      : `Hi ${name},\n\nTomorrow we plan 2027 properly.\n\n${day(start)}, ${at}\n${place}${e.maps ? `\nMap: ${e.maps}` : ""}${help}\n\nYour pass: ${r.pass_code}. Come 10 minutes early so we start on time.\n\nBring your phone, charged. You'll use it during the session.\n\nBefore you sleep tonight, think of the one thing you'd regret not doing in 2027. Bring it with you.\n\nSee you tomorrow.\n\nGenie`,
  };
  if (kind === "3d") return {
    subject: `3 days to go: ${e.title}, ${day(start).split(",")[0]}`,
    text: `Hi ${name},\n\n${e.title}, Session ${e.session}: ${topic}.\n${day(start)}, ${at}, ${online ? "online" : where}.\n\nBlock the time now so nothing else takes it.\n\nBetween now and then, think about the one thing you keep pushing to next week${goal}. That's what we're working on.\n\nGenie`,
  };
  if (kind === "2h") return {
    subject: online ? `Today at ${at}: ${e.title} (online)` : `Today at ${at}: ${e.title}`,
    text: online
      ? `Hi ${name},\n\nWe go live at ${at} today.\n\n${link}\n\nFind a quiet spot and have something to write with.\n\nGenie`
      : `Hi ${name},\n\nSee you at ${at} today.\n\n${place}${e.maps ? `\nMap: ${e.maps}` : ""}${help}\n\nYour pass: ${r.pass_code}. Leave early enough to arrive 10 minutes before we start.\n\nGenie`,
  };
  return {
    subject: online ? `30 minutes: ${e.title} goes live at ${at}` : `30 minutes: see you at ${at}`,
    text: online
      ? `Hi ${name},\n\nWe start at ${at}.\n\n${link}\n\nGenie`
      : `Hi ${name},\n\nWe start at ${at}. Have your pass ready at the door: ${r.pass_code}\n\n${e.maps ? `Map: ${e.maps}\n` : ""}${e.help_line ? `${e.help_line}\n` : ""}\nGenie`,
  };
}

Deno.serve(async (req) => {
  const { data: k } = await sb.from("private_settings").select("value").eq("key", "cron_key").maybeSingle();
  if (!k?.value || req.headers.get("x-cron-key") !== k.value) return new Response("forbidden", { status: 403 });
  const now = Date.now();
  const { data: events } = await sb.from("events").select("*").eq("published", true)
    .gte("starts_at", new Date(now - 6 * H).toISOString()).lte("starts_at", new Date(now + 73 * H).toISOString());
  let sent = 0;
  for (const e of events ?? []) {
    const roomStart = Date.parse(e.starts_at);
    // online tickets count from the online start time on the same day, if one is set
    const onStart = e.online_start && /^\d{2}:\d{2}$/.test(e.online_start)
      ? Date.parse(`${new Date(roomStart + LAGOS).toISOString().slice(0, 10)}T${e.online_start}:00+01:00`) : roomStart;
    const { data: regs } = await sb.from("event_registrations")
      .select("id,name,email,mode,goal,pass_code,created_at,reminded_3d,reminded_eve,reminded_2h,reminded_30m")
      .eq("event", e.code).eq("status", "confirmed").is("released_at", null);
    for (const r of regs ?? []) {
      for (const st of STEPS) {
        // the evening-before email goes to everyone at the same time, counted from the room start
        const start = st.kind === "eve" || r.mode !== "online" ? roomStart : onStart;
        const at = start - st.before;
        if ((r as any)[st.col] || now < at || now >= start - st.until) continue;
        const patch: Record<string, string> = { [st.col]: new Date().toISOString() };
        if (st.kind === "eve") patch.reminded_at = patch[st.col];
        const { data: claimed } = await sb.from("event_registrations").update(patch).eq("id", r.id).is(st.col, null).select("id");
        if (!claimed || !claimed.length) continue;
        if (Date.parse(r.created_at) >= at) continue; // got their ticket after this reminder's time
        const c = copy(st.kind, e, r, r.mode === "online" ? onStart : roomStart);
        if (await send(r.email, c.subject, c.text)) sent++;
      }
    }
  }
  return new Response(JSON.stringify({ ok: true, sent }), { headers: { "Content-Type": "application/json" } });
});
