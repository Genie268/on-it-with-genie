/* event-followup: Part 2 invite for every confirmed ticket of an event. Two versions (online / room).
   Button goes to /live/rsvp?pass=CODE, which records interest. Time shown in each person's own time zone
   (guessed from location/phone; the RSVP page shows the exact local time).
   Each person once (followup_sent_at). Requires x-cron-key.
   ?event=fwg-07  &preview=online|onsite  (returns HTML, sends nothing)  &test=email (sends one copy to that address)
   &stage=2h|30m  reminders to everyone who got the invite (followup_2h_at / followup_30m_at), only within 3h before start */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
const FROM = "Genie <genie@eugeneobo.com>";
const first = (n: string) => (n || "there").trim().split(" ")[0];
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const esc = (s: string) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

function zoneFor(location: string, phone: string): string {
  const l = (location || "").toLowerCase(), p = (phone || "").replace(/[^0-9+]/g, "");
  const has = (...w: string[]) => w.some(x => l.includes(x));
  if (has("nigeria", "lagos", "abuja", "port harcourt", "ibadan", "enugu", "kano")) return "Africa/Lagos";
  if (has("united kingdom", " uk", "england", "london", "leicester", "manchester", "birmingham", "scotland", "wales") || p.startsWith("+44")) return "Europe/London";
  if (has("ireland", "dublin") || p.startsWith("+353")) return "Europe/Dublin";
  if (has("gambia", "banjul") || p.startsWith("+220")) return "Africa/Banjul";
  if (has("ghana", "accra") || p.startsWith("+233")) return "Africa/Accra";
  if (has("uganda", "kampala") || p.startsWith("+256")) return "Africa/Kampala";
  if (has("kenya", "nairobi") || p.startsWith("+254")) return "Africa/Nairobi";
  if (has("south africa", "johannesburg", "cape town") || p.startsWith("+27")) return "Africa/Johannesburg";
  if (has("rwanda", "kigali") || p.startsWith("+250")) return "Africa/Kigali";
  if (has("canada", "toronto") ) return "America/Toronto";
  if (has("usa", "united states", "new york", "texas", "houston")) return "America/New_York";
  return "Africa/Lagos";
}
const clock = (d: Date, tz: string) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).replace(":00", "").replace(" AM", "am").replace(" PM", "pm");

function build(r: any, start: Date) {
  const tz = zoneFor(r.location, r.phone);
  const ng = clock(start, "Africa/Lagos"), mine = clock(start, tz);
  const when = tz === "Africa/Lagos" || mine === ng ? `Today at ${ng}${tz === "Africa/Lagos" ? "" : " your time"}` : `Today at ${mine} your time (${ng} in Nigeria)`;
  const rsvp = `https://eugeneobo.com/live/rsvp?pass=${encodeURIComponent(r.pass_code)}`;
  const live = `https://eugeneobo.com/live?pass=${encodeURIComponent(r.pass_code)}`;
  const name = first(r.name);
  const online = r.mode === "online";
  const subject = online ? "Part 2 today: let's finish what we started" : "Part 2 today: let's set your goal";
  const open = online
    ? [`Thank you for showing up yesterday.`,
       `You waited over 30 minutes with nothing on your screen and no word from us. That should not have happened, and I'm sorry. We had setup problems, and once we started I chose to keep talking instead of fighting the screens. So the room got the talk, and you couldn't take part at all. We also never got to set your goal. That's on me.`,
       `So we're finishing it today, and this one is built for you.`]
    : [`Thank you for coming yesterday. The room was full of energy, and a lot of you said you wanted more time.`,
       `Here's what we didn't get to: setting your actual goal. The talk was the first half. The second half is where you write down what you'll do in 2027, and how you'll know you've done it.`,
       `So we're finishing it today, online.`];
  const lead = online ? `I'll start with the questions you sent in yesterday. Then, on your phone, you'll:` : `On your phone, you'll:`;
  const items = [`Answer 5 short questions that turn your 2027 goal into something you can measure`, `Leave with your Goal Card`,
    `Meet Flockr${online ? "" : " properly"}, the group of 3 people who keep you going after today. Your first month is covered by your ticket.`];

  const text = `Hi ${name},\n\n${open.join("\n\n")}\n\nForward 07, Part 2\n${when}, online, 45 minutes\n\n${lead}\n${items.map(i => "- " + i).join("\n")}\n\nAt start time, join here: ${live}\nSame pass as yesterday (${r.pass_code}). Nothing to pay.\n\nWill you be there? Tap here so I know to expect you: ${rsvp}\n\nCan't make it? I'll send you the replay.\n\nGenie`;

  const P = (s: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#2B2A28">${esc(s)}</p>`;
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#F4F2EC">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F2EC"><tr><td align="center" style="padding:24px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#FFFFFF;border-radius:16px">
<tr><td style="padding:28px 26px 8px;font-family:Helvetica,Arial,sans-serif">
${P(`Hi ${name},`)}${open.map(P).join("")}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0F0F10;border-radius:14px;margin:6px 0 20px"><tr><td style="padding:20px 22px;font-family:Helvetica,Arial,sans-serif">
<div style="font-size:11px;letter-spacing:3px;color:#8F8A80;text-transform:uppercase;font-weight:bold">Forward 07 · Part 2</div>
<div style="font-size:24px;line-height:1.25;color:#F4F2EC;font-weight:bold;margin-top:8px">${esc(when)}</div>
<div style="font-size:14px;color:#B9B3A8;margin-top:6px">Online · 45 minutes</div>
</td></tr></table>
${P(lead)}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px">${items.map(i => `<tr><td valign="top" style="padding:0 10px 10px 0;color:#D7401C;font-size:16px;font-weight:bold">&#10003;</td><td style="padding:0 0 10px;font-size:15px;line-height:1.5;color:#2B2A28;font-family:Helvetica,Arial,sans-serif">${esc(i)}</td></tr>`).join("")}</table>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#2B2A28">At start time, join here: <a href="${live}" style="color:#D7401C;font-weight:bold">eugeneobo.com/live</a><br>Same pass as yesterday (<b>${esc(r.pass_code)}</b>). Nothing to pay.</p>
<p style="margin:8px 0 14px;font-size:16px;line-height:1.6;color:#2B2A28;font-weight:bold">Will you be there? Tap below so I know to expect you.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 10px"><tr><td align="center" style="border-radius:12px;background:#D7401C">
<a href="${rsvp}" style="display:block;padding:17px 20px;font-family:Helvetica,Arial,sans-serif;font-size:17px;font-weight:bold;color:#FFFFFF;text-decoration:none;border-radius:12px;text-align:center">Yes, I'll be there</a>
</td></tr></table>
<p style="margin:0 0 22px;font-size:13px;line-height:1.5;color:#7A766F;text-align:center">You'll see the time where you are, and you can add it to your calendar.</p>
${P(`Can't make it? I'll send you the replay.`)}
<p style="margin:0 0 26px;font-size:16px;color:#2B2A28;font-weight:bold">Genie</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, text, html };
}


function reminder(r: any, start: Date, stage: string) {
  const tz = zoneFor(r.location, r.phone);
  const ng = clock(start, "Africa/Lagos"), mine = clock(start, tz);
  const at = tz === "Africa/Lagos" || mine === ng ? ng : `${mine} your time (${ng} in Nigeria)`;
  const live = `https://eugeneobo.com/live?pass=${encodeURIComponent(r.pass_code)}`;
  const name = first(r.name);
  const two = stage === "2h";
  const subject = two ? `Today at ${mine}: Forward 07, Part 2` : `Starting in 30 minutes: Forward 07, Part 2`;
  const lines = two
    ? [`Hi ${name},`, `Two hours to go. We start at ${at}.`, `Bring your phone, charged, and 45 quiet minutes. You'll set your 2027 goal with me, step by step.`]
    : [`Hi ${name},`, `We start in 30 minutes, at ${at}.`, `Open the page a few minutes early. If the video doesn't show, refresh the page.`];
  const btn = two ? `Join at ${mine}` : `Join now`;
  const text = `${lines.join("\n\n")}\n\nJoin here: ${live}\nYour pass: ${r.pass_code}\n\nGenie`;
  const P = (x: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#2B2A28">${esc(x)}</p>`;
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#F4F2EC">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F2EC"><tr><td align="center" style="padding:24px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#FFFFFF;border-radius:16px">
<tr><td style="padding:28px 26px 8px;font-family:Helvetica,Arial,sans-serif">
${lines.map(P).join("")}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 10px"><tr><td align="center" style="border-radius:12px;background:#D7401C">
<a href="${live}" style="display:block;padding:17px 20px;font-family:Helvetica,Arial,sans-serif;font-size:17px;font-weight:bold;color:#FFFFFF;text-decoration:none;border-radius:12px;text-align:center">${esc(btn)}</a>
</td></tr></table>
<p style="margin:0 0 22px;font-size:13px;line-height:1.5;color:#7A766F;text-align:center">Your pass: <b>${esc(r.pass_code)}</b></p>
<p style="margin:0 0 26px;font-size:16px;color:#2B2A28;font-weight:bold">Genie</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, text, html };
}

async function send(to: string, m: { subject: string; text: string; html: string }) {
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: FROM, to, subject: m.subject, text: m.text, html: m.html }) });
  if (!r.ok) console.error("resend", to, r.status, await r.text());
  return r.ok;
}

Deno.serve(async (req) => {
  const { data: k } = await sb.from("private_settings").select("value").eq("key", "cron_key").maybeSingle();
  if (!k?.value || req.headers.get("x-cron-key") !== k.value) return new Response("forbidden", { status: 403 });
  const u = new URL(req.url), code = u.searchParams.get("event") || "fwg-07";
  const { data: g } = await sb.from("goalcard_events").select("opts").eq("slug", "live").maybeSingle();
  const start = new Date(g?.opts?.online_starts || "2026-12-29T18:00:00+01:00");
  const preview = u.searchParams.get("preview"), test = u.searchParams.get("test"), stage = u.searchParams.get("stage");
  if (stage === "2h" || stage === "30m") {
    const col = stage === "2h" ? "followup_2h_at" : "followup_30m_at";
    if (test) { const ok = await send(test, reminder({ name: "Genie", pass_code: "PRACTICE-TEST", location: "Abuja, Nigeria", phone: "" }, start, stage)); return new Response(JSON.stringify({ ok }), { headers: { "Content-Type": "application/json" } }); }
    const left = start.getTime() - Date.now();
    if (left < 0 || left > 3 * 3600000) return new Response(JSON.stringify({ ok: false, reason: "outside window" }), { headers: { "Content-Type": "application/json" } });
    const { data: regs } = await sb.from("event_registrations").select("id,name,email,mode,pass_code,location,phone").eq("event", code).eq("status", "confirmed").is("released_at", null).not("followup_sent_at", "is", null).is(col, null);
    let sent = 0, failed = 0;
    for (const r of regs ?? []) {
      const { data: claimed } = await sb.from("event_registrations").update({ [col]: new Date().toISOString() }).eq("id", r.id).is(col, null).select("id");
      if (!claimed || !claimed.length) continue;
      if (await send(r.email, reminder(r, start, stage))) sent++; else { failed++; await sb.from("event_registrations").update({ [col]: null }).eq("id", r.id); }
      await sleep(260);
    }
    return new Response(JSON.stringify({ ok: true, stage, sent, failed }), { headers: { "Content-Type": "application/json" } });
  }
  if (preview || test) {
    const mode = preview || u.searchParams.get("mode") || "online";
    const { data: one } = await sb.from("event_registrations").select("name,email,mode,pass_code,location,phone").eq("event", code).eq("status", "confirmed").eq("mode", mode).limit(1).maybeSingle();
    const sample = { ...(one || {}), name: "Genie", pass_code: "PRACTICE-TEST", mode };
    const m = build(sample, start);
    if (test) { const ok = await send(test, m); return new Response(JSON.stringify({ ok }), { headers: { "Content-Type": "application/json" } }); }
    return new Response(m.html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
  const { data: regs } = await sb.from("event_registrations").select("id,name,email,mode,pass_code,location,phone").eq("event", code).eq("status", "confirmed").is("released_at", null).is("followup_sent_at", null);
  let sent = 0, failed = 0;
  for (const r of regs ?? []) {
    const { data: claimed } = await sb.from("event_registrations").update({ followup_sent_at: new Date().toISOString() }).eq("id", r.id).is("followup_sent_at", null).select("id");
    if (!claimed || !claimed.length) continue;
    if (await send(r.email, build(r, start))) sent++; else { failed++; await sb.from("event_registrations").update({ followup_sent_at: null }).eq("id", r.id); }
    await sleep(260);
  }
  return new Response(JSON.stringify({ ok: true, sent, failed }), { headers: { "Content-Type": "application/json" } });
});
