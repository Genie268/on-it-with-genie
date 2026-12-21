/*
 * event-reminders: keeps Forward with Genie top of mind for ticket holders.
 * Runs every 5 minutes (pg_cron). For each confirmed, unreleased ticket of a published event:
 *   - 3 days before   (sent between 72h and 48h before)
 *   - the evening before (6pm) is already sent by events-api, with the pass attached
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

type Kind = "3d" | "2h" | "30m";
const STEPS: { kind: Kind; col: string; before: number; until: number }[] = [
  { kind: "3d", col: "reminded_3d", before: 72 * H, until: 48 * H },
  { kind: "2h", col: "reminded_2h", before: 2 * H, until: 0.75 * H },
  { kind: "30m", col: "reminded_30m", before: 0.5 * H, until: 0 },
];

function copy(kind: Kind, e: any, r: any, start: number) {
  const online = r.mode === "online", name = first(r.name), at = clock(start);
  const topic = e.theme ? `"${e.theme}"` : e.title;
  const where = online ? "online" : (e.venue_short || e.venue_area || "Abuja");
  const link = e.online_link ? `Join here: ${e.online_link}\nUse the email you bought your ticket with, so you get straight in.` : "Your join link is in your ticket email.";
  const goal = r.goal ? ` ("${r.goal}")` : "";
  if (kind === "3d") return {
    subject: `3 days to go: ${e.title}, ${day(start).split(",")[0]}`,
    text: `Hi ${name},\n\n${e.title}, Session ${e.session}: ${topic}.\n${day(start)}, ${at}, ${online ? "online" : where}.\n\nBlock the time now so nothing else takes it.\n\nBetween now and then, think about the one thing you keep pushing to next week${goal}. That's what we're working on.\n\nGenie`,
  };
  if (kind === "2h") return {
    subject: online ? `Today at ${at}: ${e.title} (online)` : `Today at ${at}: ${e.title}`,
    text: online
      ? `Hi ${name},\n\nWe go live at ${at} today.\n\n${link}\n\nFind a quiet spot and have something to write with.\n\nGenie`
      : `Hi ${name},\n\nSee you at ${at} today.\n\n${[e.venue, e.address].filter(Boolean).join(", ") || where}${e.maps ? `\nMap: ${e.maps}` : ""}\n\nYour pass: ${r.pass_code}. Leave early enough to arrive 10 minutes before we start.\n\nGenie`,
  };
  return {
    subject: online ? `30 minutes: ${e.title} goes live at ${at}` : `30 minutes: see you at ${at}`,
    text: online
      ? `Hi ${name},\n\nWe start at ${at}.\n\n${link}\n\nGenie`
      : `Hi ${name},\n\nWe start at ${at}. Have your pass ready at the door: ${r.pass_code}\n\n${e.maps ? `Map: ${e.maps}\n\n` : ""}Genie`,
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
      .select("id,name,email,mode,goal,pass_code,created_at,reminded_3d,reminded_2h,reminded_30m")
      .eq("event", e.code).eq("status", "confirmed").is("released_at", null);
    for (const r of regs ?? []) {
      const start = r.mode === "online" ? onStart : roomStart;
      for (const st of STEPS) {
        const at = start - st.before;
        if ((r as any)[st.col] || now < at || now >= start - st.until) continue;
        const patch: Record<string, string> = { [st.col]: new Date().toISOString() };
        const { data: claimed } = await sb.from("event_registrations").update(patch).eq("id", r.id).is(st.col, null).select("id");
        if (!claimed || !claimed.length) continue;
        if (Date.parse(r.created_at) >= at) continue; // got their ticket after this reminder's time
        const c = copy(st.kind, e, r, start);
        if (await send(r.email, c.subject, c.text)) sent++;
      }
    }
  }
  return new Response(JSON.stringify({ ok: true, sent }), { headers: { "Content-Type": "application/json" } });
});
