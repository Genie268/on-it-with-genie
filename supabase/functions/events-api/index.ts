/*
 * events-api: free passes for in-person events (Forward with Genie).
 *
 * GET  ?event=fwg-07                 -> { ok, left, full, open }
 * POST { action:"register", event, name, email, phone, location, goal?, ref?, invited_by? }
 *      location: the city/country they live in (asked of everyone, online included).
 *      ref comes from an invite link (eugeneobo.com/events?ref=tobi); invited_by is typed on the form.
 *      -> { ok, pass:{ code, name }, already? }   or { ok:false, error:"full" }
 *      Same email twice returns the same pass. Emails the pass (PDF + .ics), tells Genie.
 * POST { action:"release", token }    Frees a seat (link in the reminder email), alerts the waitlist.
 * POST { action:"waitlist", event, name, email }   Wants a seat if one opens / the next session.
 * POST { action:"cron" } + x-cron-key  Every 15 min: day-before reminder (6pm the evening before),
 *      follow-up email 4h after the end to people Genie checked in at the door,
 *      and one email to anyone who reached checkout 1h ago and didn't pay (only checkouts started after
 *      private_settings nudge_since; empty = off; switched in Admin > Bookings > Event).
 *
 * Scary goal: optional at register (scary:{fear, level 1-10, proof, by}); people now set it after paying (set_goal).
 *
 * Paid tickets: an event with price_onsite / price_online above 0 charges through Paystack.
 *   register {..., mode:"onsite"|"online"} -> { ok, pay:{ reference, amount_kobo, email } } (a pending row)
 *   POST { action:"confirm", reference } re-checks with Paystack, confirms the seat, sends the pass.
 *   paystack-webhook also calls confirm for FWG_ references, so a closed tab still gets its pass.
 *   Only confirmed in-room tickets count toward capacity. Online has no cap.
 *
 * Sponsored seats: anyone can pay for extra in-room seats that Genie gives to people who can't afford one.
 *   register {..., sponsor_seats:N}            adds N seats to their own ticket (one payment)
 *   register {..., mode:"sponsor", sponsor_seats:N}   pays for seats only, no ticket for themselves
 *   sponsor_mode:"onsite"|"online" picks which kind of seat they pay for (online ones don't use room seats).
 *   sponsor_public:false keeps their name off the sponsor wall (first names only are ever shown).
 *   Seats live in event_sponsorships. Room seats hold capacity from the moment they're paid.
 * Guests ("Bringing someone?"): register {..., guests:[{name,email,phone?}] (max 5), guest_mode?}
 *   buys tickets for friends in the same payment. Guests get the buyer's ticket type (guest_mode when the
 *   buyer isn't coming: mode:"sponsor"). The order sits in event_guest_orders under the same pay_ref; once
 *   paid, each guest gets their own pass by email (ref = the buyer's invite code, so they count as brought).
 * POST { action:"partner", event, name, organization, email, phone, message }   A business that wants to sponsor/partner.
 * POST { action:"request_seat", event, name, email, phone, location, reason }   Asks Genie for a sponsored seat.
 * POST { action:"give_seat", token, event, request_id? | name,email,phone,location }   Admin only: hands out a
 *      sponsored seat (a free pass marked sponsored) and emails it to that person.
 *
 * Invites: every ticket (and sponsorship) gets its own invite code (first name + 4 characters).
 *   eugeneobo.com/events?ref=CODE  -> GET ?event=..&ref=CODE gives the inviter's first name for the page.
 *   GET ?event=..&pass=PASSCODE      -> the exact venue, for someone holding a ticket (events.venue_private hides it
 *                                      from the public page; the pass, the emails and this call still carry it).
 *   GET ?event=..&mine=CODE         -> how many people that person has brought (all their codes), plus the
 *                                      Inner Circle settings (public_settings "circle": threshold, name, perks).
 * POST { action:"set_goal", event, code, goal, scary }   The scary thing, set after paying (code = pass code).
 *
 * Early price: events.price_change_at + price_onsite_late / price_online_late. After that moment every new
 *   checkout is charged the later price (the page shows "until <date>, then <price>").
 * POST { action:"add_ticket", token, event, name, email, phone?, location?, mode, amount }   Admin only: a ticket paid
 *      outside Paystack (MoMo, transfer). Confirms it and emails the pass like any other ticket.
 *
 * Events (date, venue, capacity, theme, prices, passes open or not) live in the events table and are
 * edited in Admin > Bookings > Event. Nothing about a session is hardcoded here.
 * Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, PAYSTACK_SECRET_KEY
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
const FROM = "Genie <genie@eugeneobo.com>";
const SITE = "https://eugeneobo.com";
const PAYSTACK = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";

type Ev = { code: string; title: string; session: string; start: string; end: string; when: string; short: string; time: string; venue: string; venueShort: string; address: string; maps: string; capacity: number; open: boolean; venuePrivate: boolean; area: string; theme: string; subtitle: string; priceOnsite: number; priceOnline: number; onlineLink: string; onlineTime: string; onlineStart: string; onlineEnd: string };
const fmtT = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Lagos" }).replace(" ", "").toLowerCase();
function toEv(r: any): Ev {
  const st = new Date(r.starts_at), en = new Date(r.ends_at);
  const d = (o: Intl.DateTimeFormatOptions) => st.toLocaleDateString("en-GB", { timeZone: "Africa/Lagos", ...o });
  const time = `${fmtT(st)} to ${fmtT(en)}`;
  return { code: r.code, title: r.title || "Forward with Genie", session: r.session, start: st.toISOString(), end: en.toISOString(),
    when: `${d({ weekday: "long", day: "numeric", month: "long" })}, ${time}`, short: d({ weekday: "short", day: "numeric", month: "short" }).replace(",", ""), time,
    venue: r.venue || r.venue_short || "Venue to be announced", venueShort: r.venue_short || r.venue || "Abuja", address: r.address || "Abuja", maps: r.maps || "",
    capacity: Number(r.capacity) > 0 ? Number(r.capacity) : 15, open: r.registration_open !== false, venuePrivate: r.venue_private === true, area: r.venue_area || "Abuja",
    theme: r.theme || "", subtitle: r.subtitle || "", ...prices(r), onlineLink: r.online_link || "", ...onlineWin(r, st, time) };
}
/* the price right now: the later price once price_change_at has passed */
function prices(r: any) {
  const late = r.price_change_at && Date.now() >= Date.parse(r.price_change_at);
  const on = Math.max(0, Number(r.price_onsite) || 0), off = Math.max(0, Number(r.price_online) || 0);
  return { priceOnsite: late && Number(r.price_onsite_late) > 0 ? Number(r.price_onsite_late) : on, priceOnline: late && Number(r.price_online_late) > 0 ? Number(r.price_online_late) : off };
}
/* the hour online people join (online_start/online_end "HH:MM" Lagos); falls back to the whole session */
function onlineWin(r: any, st: Date, time: string) {
  if (!r.online_start || !r.online_end) return { onlineTime: time, onlineStart: st.toISOString(), onlineEnd: new Date(r.ends_at).toISOString() };
  const day = st.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  const a = new Date(`${day}T${r.online_start}:00+01:00`), b = new Date(`${day}T${r.online_end}:00+01:00`);
  return { onlineTime: `${fmtT(a)} to ${fmtT(b)}`, onlineStart: a.toISOString(), onlineEnd: b.toISOString() };
}
async function loadEvents(): Promise<Record<string, Ev>> {
  const { data } = await sb.from("events").select("*").eq("published", true).order("starts_at");
  const out: Record<string, Ev> = {};
  (data ?? []).forEach((r: any) => (out[r.code] = toEv(r)));
  return out;
}
/* the next session after this one, for "see you at..." lines */
function nextAfter(all: Record<string, Ev>, e: Ev) {
  return Object.values(all).filter((x) => Date.parse(x.start) > Date.parse(e.end)).sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0] ?? null;
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info, x-cron-key", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
const clean = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

/* Checkout gate (Paystack asked for it after card testing): a Cloudflare Turnstile bot check
   (only once TURNSTILE_SECRET is set) and a limit on how many checkouts one IP / email can start
   in 30 minutes. Returns "" when the checkout may go ahead, else an error code. */
async function checkoutGate(req: Request, scope: string, email: string, token: unknown): Promise<string> {
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const secret = Deno.env.get("TURNSTILE_SECRET") ?? "";
  if (secret) {
    const t = typeof token === "string" ? token.slice(0, 4096) : "";
    if (!t) return "human_check";
    try {
      const fd = new FormData();
      fd.append("secret", secret); fd.append("response", t);
      if (ip !== "unknown") fd.append("remoteip", ip);
      const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: fd });
      const v = await r.json().catch(() => null);
      if (v && v.success === false) return "human_check";
    } catch (e) { console.error("turnstile verify failed (letting it through)", e); }
  }
  const since = new Date(Date.now() - 30 * 60_000).toISOString();
  const em = (email || "").trim().toLowerCase();
  const { count: byIp } = await sb.from("checkout_attempts").select("id", { count: "exact", head: true }).eq("ip", ip).gte("created_at", since);
  let byEmail = 0;
  if (em) { const { count } = await sb.from("checkout_attempts").select("id", { count: "exact", head: true }).eq("email", em).gte("created_at", since); byEmail = count ?? 0; }
  if ((byIp ?? 0) >= 30 || byEmail >= 6) { console.warn("checkout limit", scope, ip, em, byIp, byEmail); return "too_many"; }
  await sb.from("checkout_attempts").insert({ ip, email: em || null, scope });
  return "";
}

/* sponsored seats for an event: paid for, given out, still to give */
async function pool(event: string, mode = "onsite") {
  const { data } = await sb.from("event_sponsorships").select("seats").eq("event", event).eq("status", "confirmed").eq("mode", mode);
  const total = (data ?? []).reduce((t: number, r: any) => t + (Number(r.seats) || 0), 0);
  const { count } = await sb.from("event_registrations").select("id", { count: "exact", head: true }).eq("event", event).eq("sponsored", true).eq("mode", mode).eq("status", "confirmed").is("released_at", null);
  const given = count ?? 0;
  return { total, given, left: Math.max(0, total - given) };
}
/* seats spoken for in the room: people who bought their own + every sponsored seat (given or not) */
async function taken(event: string) {
  const { count } = await sb.from("event_registrations").select("id", { count: "exact", head: true }).eq("event", event).is("released_at", null).eq("status", "confirmed").eq("mode", "onsite").eq("sponsored", false);
  const pl = await pool(event);
  return (count ?? 0) + Math.max(pl.total, pl.given);
}
/* same admin session token as booking-admin / admin-api */
async function verifyToken(token: string) {
  if (!token || !token.includes(".")) return false;
  const [pl, sg] = token.split(".");
  try {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("oiwg-admin-session:" + Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("HMAC", key, Uint8Array.from(atob(sg), (c) => c.charCodeAt(0)), new TextEncoder().encode(pl));
    if (!ok) return false;
    const payload = JSON.parse(atob(pl));
    return !(payload.exp && payload.exp < Date.now() / 1000);
  } catch { return false; }
}
/* personal invite code: first name + 4 characters, e.g. tomchi-k7p2 */
function inviteCode(name: string) {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789", r = crypto.getRandomValues(new Uint8Array(4));
  const f = String(name || "").trim().split(/\s+/)[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "guest";
  return f + "-" + Array.from(r, (x) => abc[x % abc.length]).join("");
}
const CIRCLE_DEFAULT = { threshold: 3, name: "Inner Circle", perks: ["A reserved seat at the front", "A 15-minute call with me after the session", "First to hear about the next session, before anyone else"] };
async function circle() {
  const { data } = await sb.from("public_settings").select("value").eq("key", "circle").maybeSingle();
  const v: any = data?.value || {};
  return { threshold: Number(v.threshold) > 0 ? Number(v.threshold) : CIRCLE_DEFAULT.threshold, name: v.name || CIRCLE_DEFAULT.name, perks: Array.isArray(v.perks) ? v.perks.filter(Boolean) : CIRCLE_DEFAULT.perks };
}
/* who owns an invite code */
async function codeOwner(code: string) {
  if (!code) return null;
  const { data: r } = await sb.from("event_registrations").select("name,email").eq("invite_code", code).maybeSingle();
  if (r) return r;
  const { data: s } = await sb.from("event_sponsorships").select("name,email").eq("invite_code", code).maybeSingle();
  return s ?? null;
}
/* how many confirmed people someone has brought, across every code they hold */
async function invitesBy(email: string) {
  const [{ data: a }, { data: b }] = await Promise.all([
    sb.from("event_registrations").select("invite_code").eq("email", email).not("invite_code", "is", null),
    sb.from("event_sponsorships").select("invite_code").eq("email", email).eq("status", "confirmed").not("invite_code", "is", null),
  ]);
  const codes = [...(a ?? []), ...(b ?? [])].map((x: any) => x.invite_code);
  if (!codes.length) return 0;
  const { count } = await sb.from("event_registrations").select("id", { count: "exact", head: true }).in("ref", codes).eq("status", "confirmed").is("released_at", null).neq("email", email);
  return count ?? 0;
}
function passCode(session: string) {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const r = crypto.getRandomValues(new Uint8Array(4));
  return `FWG${session}-` + Array.from(r, (x) => abc[x % abc.length]).join("");
}
function ics(e: Ev, code: string) {
  const f = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//with Genie//Events//EN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${code}@eugeneobo.com`, `DTSTAMP:${f(new Date().toISOString())}`, `DTSTART:${f(e.start)}`, `DTEND:${f(e.end)}`,
    `SUMMARY:${e.title} (Session ${e.session})`, `DESCRIPTION:Your pass: ${code}. Bring one goal.`, `LOCATION:${e.venue}\\, ${e.address.replace(/,/g, "\\,")}`,
    "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", "DESCRIPTION:Forward with Genie in 2 hours", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
// PDF standard fonts only cover basic Latin: turn Ọ/ẹ/ṣ etc into plain letters, drop anything else
const latin = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "").trim();
async function passPdf(e: Ev, name: string, code: string) {
  const doc = await PDFDocument.create();
  doc.setTitle(`${e.title} pass ${code}`); doc.setAuthor("Genie");
  const W = 360, H = 450, pg = doc.addPage([W, H]);
  const big = await doc.embedFont(StandardFonts.HelveticaBold), sans = await doc.embedFont(StandardFonts.Helvetica), mono = await doc.embedFont(StandardFonts.Courier), monoB = await doc.embedFont(StandardFonts.CourierBold);
  const ink = rgb(15 / 255, 15 / 255, 16 / 255), red = rgb(215 / 255, 64 / 255, 28 / 255), cream = rgb(232 / 255, 227 / 255, 218 / 255), white = rgb(1, 1, 1), dim = rgb(.62, .61, .58), dim2 = rgb(.45, .45, .43);
  const fit = (t: string, f: any, size: number, max: number) => { let s = size; while (f.widthOfTextAtSize(t, s) > max && s > 8) s -= 1; return s; };
  pg.drawRectangle({ x: 0, y: 0, width: W, height: H, color: cream });
  const cx = 22, cy = 22, cw = W - 44, ch = H - 44;
  pg.drawRectangle({ x: cx, y: cy, width: cw, height: ch, color: ink });
  pg.drawRectangle({ x: cx, y: cy, width: 7, height: ch, color: red });
  const L = cx + 26, R = cx + cw - 20, top = cy + ch;
  pg.drawText(e.title.toUpperCase(), { x: L, y: top - 34, size: 8.5, font: mono, color: dim });
  const sess = "SESSION " + e.session; pg.drawText(sess, { x: R - mono.widthOfTextAtSize(sess, 8.5), y: top - 34, size: 8.5, font: mono, color: dim });
  let s = fit("FORWARD", big, 52, R - L); pg.drawText("FORWARD", { x: L, y: top - 90, size: s, font: big, color: red });
  const nm = latin(name).toUpperCase() || "GUEST"; s = fit(nm, big, 30, R - L); pg.drawText(nm, { x: L, y: top - 140, size: s, font: big, color: white });
  const cols: [string, string][] = [["DATE", e.short], ["TIME", e.time.split(" ")[0]], ["VENUE", e.venueShort]], colW = (R - L) / 3;
  cols.forEach(([k, v], i) => { const X = L + i * colW; pg.drawText(k, { x: X, y: top - 176, size: 8, font: mono, color: dim2 });
    pg.drawText(v, { x: X, y: top - 193, size: fit(v, big, 12, colW - 6), font: big, color: white }); });
  pg.drawLine({ start: { x: cx + 7, y: top - 222 }, end: { x: cx + cw, y: top - 222 }, thickness: 1, color: dim2, dashArray: [5, 4] });
  pg.drawText("PASS CODE", { x: L, y: top - 252, size: 8, font: mono, color: dim2 });
  pg.drawText(code, { x: L, y: top - 286, size: fit(code, monoB, 30, R - L), font: monoB, color: white });
  pg.drawText("Show this at the door. Bring one goal.", { x: L, y: top - 318, size: 10.5, font: sans, color: rgb(.85, .84, .81) });
  pg.drawText(e.address, { x: L, y: top - 340, size: fit(e.address, sans, 8.5, R - L), font: sans, color: dim });
  pg.drawText(e.when, { x: L, y: top - 354, size: 8.5, font: sans, color: dim });
  pg.drawText("EUGENEOBO.COM/EVENTS", { x: L, y: cy + 20, size: 8, font: mono, color: dim2 });
  return await doc.save();
}

const b64 = (u8: Uint8Array) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
async function sendEmail(to: string, subject: string, text: string, attach?: string, extra: Record<string, unknown> = {}, files: { filename: string; content: string }[] = []) {
  if (!RESEND || !to) return;
  const body: Record<string, unknown> = { from: FROM, to, subject, text, ...extra };
  const att = [...files];
  if (attach) att.push({ filename: "forward-with-genie.ics", content: btoa(unescape(encodeURIComponent(attach))) });
  if (att.length) body.attachments = att;
  try {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) console.error("resend", r.status, await r.text());
  } catch (err) { console.error("resend failed", err); }
}

const refName = (r: string) => r.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
function waLink(phone: string) {
  let d = String(phone || "").replace(/\D/g, ""); if (!d) return "";
  if (d.startsWith("0")) d = "234" + d.slice(1); else if (d.length === 10) d = "234" + d;
  return "https://wa.me/" + d;
}
const first = (n: string) => (n || "there").trim().split(" ")[0];
const fmtWhen = (e: Ev) => `${e.when}\n${e.venue}, ${e.address}${e.maps ? `\nDirections: ${e.maps}` : ""}`;
async function notifyEmail() {
  const { data } = await sb.from("private_settings").select("value").eq("key", "notify_email").maybeSingle();
  return data?.value ?? "";
}

/* someone freed a seat: tell the waitlist (each person at most once every 6 hours) */
async function alertWaitlist(event: string) {
  const e = (await loadEvents())[event]; if (!e || Date.parse(e.start) < Date.now()) return 0;
  const cutoff = new Date(Date.now() - 6 * 3600_000).toISOString();
  const { data: wl } = await sb.from("waitlist").select("id,email,name,notified_at").eq("list", "event");
  const { data: regs } = await sb.from("event_registrations").select("email").eq("event", event).is("released_at", null);
  const have = new Set((regs ?? []).map((r: any) => r.email));
  let n = 0;
  for (const w of wl ?? []) {
    if (have.has(w.email) || (w.notified_at && w.notified_at > cutoff)) continue;
    await sendEmail(w.email, `A seat just opened: ${e.title}, ${e.short}`,
      `Hi ${first(w.name)},\n\nSomeone gave up their seat for ${e.title} (Session ${e.session}).\n\n${e.venuePrivate ? `${e.when}\n${e.area}. The exact venue comes with your pass.` : fmtWhen(e)}\n\nFirst person to grab it gets it: ${SITE}/events\n\nGenie`);
    await sb.from("waitlist").update({ notified_at: new Date().toISOString() }).eq("id", w.id);
    n++;
  }
  return n;
}

async function release(p: Record<string, unknown>) {
  const token = clean(p.token, 60);
  if (!/^[0-9a-f-]{36}$/i.test(token)) return json({ ok: false, error: "bad_token" }, 400);
  const { data: r } = await sb.from("event_registrations").select("id,event,name,email,released_at").eq("release_token", token).maybeSingle();
  if (!r) return json({ ok: false, error: "not_found" }, 404);
  const e = (await loadEvents())[r.event];
  if (r.released_at) return json({ ok: true, already: true, name: r.name, event: r.event });
  if (e && Date.parse(e.start) < Date.now()) return json({ ok: false, error: "over" }, 409);
  await sb.from("event_registrations").update({ released_at: new Date().toISOString() }).eq("id", r.id);
  const told = await alertWaitlist(r.event);
  const to = await notifyEmail(), cap = e?.capacity ?? 15, n = await taken(r.event);
  if (to) await sendEmail(to, `Seat freed: ${r.name} can't come`, `${r.name} (${r.email}) freed their seat for ${e?.title ?? r.event}.\n\n${n} of ${cap} seats now taken. ${told ? `Told ${told} people on the waitlist.` : "Nobody on the waitlist to tell."}`);
  return json({ ok: true, name: r.name, event: r.event });
}

async function joinWaitlist(p: Record<string, unknown>) {
  const event = clean(p.event, 20), e = (await loadEvents())[event];
  const email = clean(p.email, 120).toLowerCase(), name = clean(p.name, 80);
  if (!validEmail(email)) return json({ ok: false, error: "bad_email" }, 400);
  const { data: ins, error } = await sb.from("waitlist").upsert({ list: "event", email, name: name || null }, { onConflict: "list,email", ignoreDuplicates: true }).select("id");
  if (error) { console.error(error); return json({ ok: false, error: "save_failed" }, 500); }
  const isNew = (ins ?? []).length > 0;
  const { data: c } = await sb.from("contacts").select("email").eq("email", email).maybeSingle();
  if (!c) await sb.from("contacts").insert({ email, name: name || null, first_source: "waitlist_event", last_source: "waitlist_event", opted_in: false });
  const over = !e || Date.parse(e.end) < Date.now();
  if (isNew) await sendEmail(email, "You're on the list for Forward with Genie",
    `Hi ${first(name)},\n\nYou're on the list for Forward with Genie, my in-person session in Abuja.\n\n${over ? "I'll email you as soon as passes for the next session are out." : "If a seat opens for this one, you'll get an email straight away. Otherwise you'll hear first when the next session opens."} The room is small, so move quickly when that email lands.\n\nGenie`);
  return json({ ok: true, already: !isNew });
}

async function cron(req: Request) {
  const { data: k } = await sb.from("private_settings").select("value").eq("key", "cron_key").maybeSingle();
  if (!k?.value || req.headers.get("x-cron-key") !== k.value) return new Response("forbidden", { status: 403 });
  const now = Date.now(), done: Record<string, number> = { reminded: 0, followed: 0 };
  const EVENTS = await loadEvents();
  for (const [code, e] of Object.entries(EVENTS)) {
    const start = Date.parse(e.start), end = Date.parse(e.end), remindAt = start - 17 * 3600_000; // 6pm the evening before
    if (now >= remindAt && now < start) {
      const { data: rows } = await sb.from("event_registrations").select("*").eq("event", code).is("released_at", null).is("reminded_at", null).eq("status", "confirmed");
      for (const r of rows ?? []) {
        await sb.from("event_registrations").update({ reminded_at: new Date().toISOString() }).eq("id", r.id);
        if (Date.parse(r.created_at) >= remindAt) continue; // signed up after 6pm, their pass email is fresh
        if (r.mode === "online") {
          await sendEmail(r.email, `Tomorrow: ${e.title}, ${e.onlineTime.split(" ")[0]} (online)`,
            `Hi ${first(r.name)},\n\nSee you online tomorrow.\n\n${e.when.split(",").slice(0, 2).join(",")}, ${e.onlineTime} (online${/meet\.google/.test(e.onlineLink) ? ", on Google Meet" : /zoom\./.test(e.onlineLink) ? ", on Zoom" : ""})\n\n${e.onlineLink ? `Join here: ${e.onlineLink}\nUse the email you bought your ticket with, so you get straight in.` : "Your join link comes to this email before we start."}\nJoin at ${e.onlineTime.split(" ")[0]}, not before. We start on time.\n\nBring the one goal you keep pushing to next week${r.goal ? ` ("${r.goal}")` : ""}.\n\nGenie`);
          done.reminded++; continue;
        }
        let pdf: { filename: string; content: string }[] = [];
        try { pdf = [{ filename: `${r.pass_code}.pdf`, content: b64(await passPdf(e, r.name, r.pass_code)) }]; } catch (err) { console.error("pdf", err); }
        const freeIt = r.amount > 0 ? "Can't make it any more? Reply to this email and tell me." : `Can't make it any more? Free your seat so someone on the waitlist can come: ${SITE}/events?release=${r.release_token}`;
        await sendEmail(r.email, `Tomorrow: ${e.title}, ${e.time.split(" ")[0]}`,
          `Hi ${first(r.name)},\n\nSee you tomorrow.\n\n${fmtWhen(e)}\n\nYour pass: ${r.pass_code} (attached again). Come 10 minutes early so we start on time.\n\nBring the one goal you keep pushing to next week${r.goal ? ` ("${r.goal}")` : ""}.\n\n${freeIt}\n\nGenie`, undefined, {}, pdf);
        done.reminded++;
      }
    }
    if (now >= end + 4 * 3600_000 && now < end + 3 * 86400_000) {
      const { data: rows } = await sb.from("event_registrations").select("*").eq("event", code).eq("checked_in", true).is("followed_at", null);
      for (const r of rows ?? []) {
        await sb.from("event_registrations").update({ followed_at: new Date().toISOString() }).eq("id", r.id);
        const goal = r.goal ? `You came in with this: "${r.goal}".` : "You came in with a goal.";
        // send them to their squad (personal link if they've declared, the squad page if not)
        const { data: sq } = await sb.from("squads").select("id,code").eq("event", code).eq("active", true).maybeSingle();
        let next = "";
        if (sq) {
          const { data: mem } = await sb.from("squad_members").select("token").eq("squad_id", sq.id).eq("email", String(r.email).toLowerCase()).maybeSingle();
          if (mem) continue; // already declared: they got the squad welcome email with their link
          next = `You haven't put it in front of your squad yet. It takes a minute. Tap your name and declare it:\n${SITE}/squad/${sq.code}`;
        }
        await sendEmail(r.email, "The goal you brought",
          `Hi ${first(r.name)},\n\nThanks for coming to ${e.title}.\n\n${goal}\n\nMost people leave a room like that fired up and have done nothing by Tuesday. Make sure you're not one of them.\n\n${next ? next + "\n\n" : ""}${(() => { const nx = nextAfter(EVENTS, e); return nx ? `See you at Session ${nx.session} on ${nx.short} with proof.` : "See you at the next session with proof."; })()}\n\nGenie`);
        done.followed++;
      }
    }
  }
  done.nudged = await nudgeUnpaid(EVENTS);
  return json({ ok: true, ...done });
}

/* one email to people who reached checkout and didn't pay. Only checkouts started after the switch went on. */
async function nudgeUnpaid(EVENTS: Record<string, Ev>) {
  const { data: s } = await sb.from("private_settings").select("key,value").in("key", ["nudge_since", "genie_whatsapp"]);
  const since = (s ?? []).find((x: any) => x.key === "nudge_since")?.value || "";
  if (!since) return 0;
  const { data: ct } = await sb.from("public_settings").select("value").eq("key", "contact").maybeSingle();
  const wa = waLink((ct?.value as any)?.whatsapp || "");
  const { data: rows } = await sb.from("event_registrations").select("*").eq("status", "pending").is("nudged_at", null)
    .gte("created_at", since).lte("created_at", new Date(Date.now() - 3600_000).toISOString()).limit(50);
  const { data: evRaw } = await sb.from("events").select("code,price_change_at,price_onsite_late,price_online_late");
  let n = 0;
  for (const r of rows ?? []) {
    await sb.from("event_registrations").update({ nudged_at: new Date().toISOString() }).eq("id", r.id).is("nudged_at", null);
    const e = EVENTS[r.event];
    if (!e || Date.parse(e.start) < Date.now()) continue;
    const raw: any = (evRaw ?? []).find((x: any) => x.code === r.event) || {};
    const chg = raw.price_change_at ? Date.parse(raw.price_change_at) : 0;
    const early = chg && Date.now() < chg ? `\n\nThe early price ends ${new Date(chg).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" })}.` : "";
    const where = r.mode === "online" ? "online" : "in Abuja";
    await sendEmail(r.email, `Your seat for ${e.short}`,
      `Hi ${first(r.name)},\n\nYou started getting a ticket for ${e.title} (${where}, ${e.short}) but the payment didn't go through.\n\nIf something went wrong, just reply to this email and tell me what happened. I'll sort it out with you.${wa ? ` You can also message me on WhatsApp: ${wa}` : ""}\n\nIf you just got pulled away, you can finish here: ${SITE}/events${early}\n\nGenie`,
      undefined, { reply_to: await notifyEmail() || undefined });
    n++;
  }
  return n;
}

const passOut = (r: any) => ({ code: r.pass_code, name: r.name, mode: r.mode || "onsite", invite: r.invite_code || "", goal: !!r.goal });

/* after a seat is confirmed (free, or paid and verified): contact list, the pass email, tell Genie */
async function deliver(e: Ev, row: any, seats = 0, seatMode = "onsite", giftFrom = "", guestNames: string[] = []) {
  const { name, email, phone, goal, ref } = row, invitedBy = row.invited_by || "", online = row.mode === "online", paid = row.amount > 0;
  const { data: c } = await sb.from("contacts").select("email").eq("email", email).maybeSingle();
  if (c) await sb.from("contacts").update({ last_source: "event", last_seen: new Date().toISOString(), name, phone }).eq("email", email);
  else await sb.from("contacts").insert({ email, name, phone, first_source: "event", last_source: "event", opted_in: false });

  const topic = e.theme ? `${e.theme}${e.subtitle ? ` · ${e.subtitle}` : ""}\n` : "";
  const goalLine = goal
    ? `Your scary thing: ${goal}${row.scary_proof ? `\nDone when: ${row.scary_proof}` : ""}${row.scary_by ? `, by ${row.scary_by}` : ""}.\nBring it to the room. We'll plan your first scary move together.`
    : "Bring the one goal you keep pushing to next week.";
  const guestLine = guestNames.length ? `\n\nYou also got ${guestNames.length > 1 ? "tickets" : "a ticket"} for ${guestNames.join(", ")}. ${guestNames.length > 1 ? "Their passes have" : "Their pass has"} gone to their own email.` : "";
  const cardLine = row.invite_code ? `\n\nComing with a friend? Make them a personal invite card: ${SITE}/events/invite?${new URLSearchParams({ by: first(name), ref: row.invite_code }).toString()}` : "";
  const sponsLine = (seats ? `\n\nYou also paid for ${seats} ${seatMode === "online" ? "online " : ""}seat${seats > 1 ? "s" : ""} for ${seats > 1 ? `${seats} people` : "someone"} who couldn't afford it. I'll pick them myself. Thank you.` : "") + guestLine;
  if (online) {
    await sendEmail(email, `You're in (online): ${e.title}, ${e.when.split(",")[0]}`,
      `Hi ${first(name)},\n\n${giftFrom ? `${giftFrom} got you a ticket. ` : ""}You're in. You're joining online.\n\n${e.title} · Session ${e.session}\n${topic}${e.when.split(",").slice(0, 2).join(",")}, ${e.onlineTime} (online)\n\nTicket: ${row.pass_code}${giftFrom ? ` · Paid for by ${first(giftFrom)}` : paid ? ` · Paid ₦${row.amount.toLocaleString("en-NG")}` : ""}\n${e.onlineLink ? `Join here: ${e.onlineLink}\nUse the email you bought your ticket with, so you get straight in.` : "Your join link comes to this email the day before."}\n\n${goalLine}${sponsLine}${cardLine}\n\nGenie`,
      ics({ ...e, start: e.onlineStart, end: e.onlineEnd, venue: "Online", address: e.onlineLink || "Link by email" }, row.pass_code));
  } else {
    let pdf: { filename: string; content: string }[] = [];
    try { pdf = [{ filename: `${row.pass_code}.pdf`, content: b64(await passPdf(e, name, row.pass_code)) }]; } catch (err) { console.error("pdf failed", err); }
    const money = giftFrom ? `${first(giftFrom)} paid for your seat.` : row.sponsored ? "Someone paid for your seat so you could be in the room. Make it count." : paid ? `Paid: ₦${row.amount.toLocaleString("en-NG")}.` : "Entry is free.";
    const freeIt = paid ? "Can't come any more? Reply to this email and tell me." : `Can't come any more? Free your seat so someone on the waitlist can come: ${SITE}/events?release=${row.release_token}`;
    await sendEmail(email, `Your pass: ${e.title}, ${e.when.split(",")[0]}`,
      `Hi ${first(name)},\n\n${giftFrom ? `${giftFrom} got you a ticket. ` : ""}You're in. Here's your pass.\n\n${e.title} · Session ${e.session}\n${topic}${fmtWhen(e)}\n\nPass code: ${row.pass_code}\nYour pass is attached. Save it to your phone and show it at the door.\n\n${goalLine} ${money}${sponsLine}${cardLine}\n\n${freeIt}\n\nGenie`,
      ics(e, row.pass_code), {}, pdf);
  }
  const to = await notifyEmail(), count = await taken(row.event);
  if (!to) return;
  const { count: onl } = await sb.from("event_registrations").select("id", { count: "exact", head: true }).eq("event", row.event).eq("status", "confirmed").eq("mode", "online").is("released_at", null);
  const owner = ref ? await codeOwner(ref) : null;
  const via = ref ? (owner ? owner.name : refName(ref)) + " (invite link)" : invitedBy ? invitedBy : "";
  const wa = waLink(phone);
  const h = (t: string) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
  const kind = online ? "Online" : row.sponsored ? "In the room (sponsored seat)" : "In the room";
  const rowH = (k: string, v: string) => `<tr><td style="padding:7px 0;color:#8a8a8a;font-size:13px;width:110px;vertical-align:top">${k}</td><td style="padding:7px 0;font-size:15px;color:#111">${v}</td></tr>`;
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:520px;margin:0 auto;padding:8px">
    <div style="background:#0F0F10;color:#fff;border-radius:14px;padding:20px 22px;border-left:6px solid #D7401C">
      <div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#9a9a9a">${h(e.title)} · Session ${e.session}</div>
      <div style="font-size:24px;font-weight:800;margin:8px 0 4px">${h(name)}</div>
      <div style="font-size:14px;color:#cfcfcf">${paid ? `paid ₦${row.amount.toLocaleString("en-NG")} · ` : ""}${kind}. <b style="color:#fff">${count} of ${e.capacity}</b> seats taken, ${onl ?? 0} online.</div>
    </div>
    <table style="width:100%;border-collapse:collapse;margin:16px 0 8px">
      ${via ? rowH("Invited by", `<b>${h(via)}</b>`) : rowH("Invited by", `<span style="color:#8a8a8a">Not said</span>`)}
      ${rowH("Ticket", kind)}
      ${seats ? rowH("Sponsored", `<b>${seats} ${seatMode === "online" ? "online " : ""}seat${seats > 1 ? "s" : ""}</b> for people who can't afford one`) : ""}
      ${rowH("Based in", row.location ? h(row.location) : `<span style="color:#8a8a8a">Not said</span>`)}
      ${rowH("Scary thing", goal ? `<b>${h(goal)}</b>` : `<span style="color:#8a8a8a">Not given</span>`)}
      ${row.scary_proof ? rowH("Done when", h(row.scary_proof) + (row.scary_by ? ` · by ${h(row.scary_by)}` : "")) : ""}
      ${row.scary_fear ? rowH("Scared of", h(row.scary_fear) + (row.scary_level ? ` · <b>${row.scary_level}/10</b>` : "")) : ""}
      ${rowH("Phone", wa ? `<a href="${wa}" style="color:#111">${h(phone)}</a>` : h(phone))}
      ${rowH("Email", `<a href="mailto:${h(email)}" style="color:#111">${h(email)}</a>`)}
      ${rowH("Pass", `<span style="font-family:Menlo,monospace">${h(row.pass_code)}</span>`)}
    </table>
    ${wa ? `<a href="${wa}" style="display:inline-block;background:#D7401C;color:#fff;text-decoration:none;font-weight:700;padding:11px 18px;border-radius:999px;font-size:14px">Message on WhatsApp</a>` : ""}
  </div>`;
  const text = `${name} got a ${kind.toLowerCase()} ticket for ${e.title} (Session ${e.session})${paid ? `, paid ₦${row.amount}` : ""}. ${count} of ${e.capacity} seats taken, ${onl ?? 0} online.\n\nInvited by: ${via || "not said"}${seats ? `\nSponsored: ${seats} seat${seats > 1 ? "s" : ""}` : ""}\nBased in: ${row.location || "not said"}\nScary thing: ${goal || "-"}${row.scary_proof ? `\nDone when: ${row.scary_proof}${row.scary_by ? ` by ${row.scary_by}` : ""}` : ""}${row.scary_fear ? `\nScared of: ${row.scary_fear}${row.scary_level ? ` (${row.scary_level}/10)` : ""}` : ""}\nPhone: ${phone}\nEmail: ${email}\nPass: ${row.pass_code}`;
  // the person who brought them may have just reached the Inner Circle: tell Genie (only Genie)
  if (owner) {
    const ci = await circle(), n = await invitesBy(owner.email);
    if (n === ci.threshold) await sendEmail(to, `${owner.name} just joined your ${ci.name}`,
      `${owner.name} has now brought ${n} people to Forward with Genie. The latest is ${name}.\n\nThat puts them in your ${ci.name}:\n${ci.perks.map((x: string) => "- " + x).join("\n")}\n\nEmail: ${owner.email}\nYou'll see them marked in Admin > Bookings > Event.`, undefined, { reply_to: owner.email });
  }
  await sendEmail(to, `New ${online ? "online " : ""}ticket: ${name}${via ? ` via ${via.replace(" (invite link)", "")}` : ""}${seats ? ` +${seats} sponsored` : ""}${guestNames.length ? ` +${guestNames.length} guest${guestNames.length > 1 ? "s" : ""}` : ""}${giftFrom ? ` (paid for by ${giftFrom})` : ""} (${count}/${e.capacity}${onl ? ` +${onl} online` : ""})`, text, undefined, { reply_to: email, html });
}

/* someone paid for sponsored seats only: thank them, tell Genie */
async function deliverSponsor(e: Ev, sp: any) {
  const n = Number(sp.seats) || 1, onl = sp.mode === "online", pl = await pool(e.code, onl ? "online" : "onsite"), kind = onl ? "online" : "in the room";
  const { data: c } = await sb.from("contacts").select("email").eq("email", sp.email).maybeSingle();
  if (c) await sb.from("contacts").update({ last_source: "sponsor", last_seen: new Date().toISOString(), name: sp.name, phone: sp.phone }).eq("email", sp.email);
  else await sb.from("contacts").insert({ email: sp.email, name: sp.name, phone: sp.phone, first_source: "sponsor", last_source: "sponsor", opted_in: false });
  await sendEmail(sp.email, `Thank you for sponsoring ${n > 1 ? `${n} seats` : "a seat"}`,
    `Hi ${first(sp.name)},\n\nYou just paid for ${n > 1 ? `${n} seats` : "a seat"} (${kind}) at ${e.title} (Session ${e.session}), ${e.when.split(",")[0]}.\n\n${n > 1 ? `${n} people` : "Someone"} who wanted to be there and couldn't afford it can now come. I'll pick them myself and send them their passes.\n\nPaid: ₦${Number(sp.amount).toLocaleString("en-NG")}\nReference: ${sp.pay_ref}\n\nThank you. This matters more than you know.\n\nGenie`);
  const to = await notifyEmail(); if (!to) return;
  await sendEmail(to, `New sponsor: ${sp.name} paid for ${n} ${onl ? "online " : ""}seat${n > 1 ? "s" : ""} (₦${Number(sp.amount).toLocaleString("en-NG")})`,
    `${sp.name} sponsored ${n} seat${n > 1 ? "s" : ""} (${kind}) for ${e.title} (Session ${e.session}). They are not coming themselves.${sp.show_name === false ? " They asked to stay off the sponsor wall." : ""}\n\nSponsored ${kind} seats now: ${pl.total} paid for, ${pl.given} given, ${pl.left} to give.\nGive them out in Admin > Bookings > Event.\n\nBased in: ${sp.location || "not said"}\nPhone: ${sp.phone || "-"}\nEmail: ${sp.email}`,
    undefined, { reply_to: sp.email });
}

/* a paid guest order: give every guest their own pass */
async function issueGuests(e: Ev, go: any, refCode: string | null) {
  const list = Array.isArray(go.guests) ? go.guests : [], out: { name: string; email: string; code: string }[] = [], skipped: string[] = [];
  const each = Math.round(Number(go.amount) / Math.max(1, list.length));
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    const { data: had } = await sb.from("event_registrations").select("*").eq("event", go.event).eq("email", g.email).maybeSingle();
    if (had && had.status === "confirmed" && !had.released_at) { skipped.push(g.name); continue; }
    const fields = { name: g.name, phone: g.phone || null, mode: go.mode, amount: each, status: "confirmed", paid_at: new Date().toISOString(), sponsored: false, released_at: null, reminded_at: null, pay_ref: `${go.pay_ref}_G${i + 1}`, ref: refCode, invited_by: `${go.name} (paid for them)` };
    let row: any = null;
    if (had) { const { data, error } = await sb.from("event_registrations").update(fields).eq("id", had.id).select().single(); if (error) console.error(error); row = data; }
    else for (let k = 0; k < 4 && !row; k++) {
      const { data, error } = await sb.from("event_registrations").insert({ event: go.event, email: g.email, pass_code: passCode(e.session), invite_code: inviteCode(g.name), ...fields }).select().single();
      if (!error) row = data; else console.error(error);
    }
    if (!row) { skipped.push(g.name); continue; }
    try { await deliver(e, row, 0, "onsite", go.name); } catch (err) { console.error("guest deliver failed", err); }
    out.push({ name: row.name, email: row.email, code: row.pass_code });
  }
  await sb.from("event_guest_orders").update({ issued: out }).eq("id", go.id);
  if (skipped.length) {
    const to = await notifyEmail();
    if (to) await sendEmail(to, `Check: ${go.name}'s guest tickets`, `${go.name} paid for tickets for ${list.length} ${list.length > 1 ? "people" : "person"}, but ${skipped.length > 1 ? "these couldn't" : "this one couldn't"} be issued (they may already have a ticket): ${skipped.join(", ")}.\n\nThat's ₦${each.toLocaleString("en-NG")} each already paid. Sort it out with ${go.name}: ${go.email}, ${go.phone || "-"}.`, undefined, { reply_to: go.email });
  }
  return out;
}
/* someone bought tickets for friends but isn't coming: their receipt */
async function guestReceipt(e: Ev, go: any, out: { name: string }[]) {
  if (!out.length) return;
  await sendEmail(go.email, `You got ${out.length > 1 ? `${out.length} tickets` : "a ticket"} for ${e.title}`,
    `Hi ${first(go.name)},\n\nYou got ${out.length > 1 ? "tickets" : "a ticket"} for ${out.map((x) => x.name).join(", ")} to ${e.title} (Session ${e.session}), ${e.when.split(",")[0]}. ${out.length > 1 ? "Their passes have" : "Their pass has"} gone to their own email.\n\nPaid: ₦${Number(go.amount).toLocaleString("en-NG")}\nReference: ${go.pay_ref}\n\nGenie`);
}
const guestsOut = (go: any) => (go && Array.isArray(go.issued) ? go.issued.map((x: any) => ({ name: x.name, email: x.email })) : []);

/* Paystack said (or the page says) a ticket or sponsorship was paid: check it ourselves, then confirm once */
async function confirmPaid(p: Record<string, unknown>) {
  const reference = clean(p.reference, 80);
  if (!reference.startsWith("FWG_")) return json({ ok: false, error: "bad_reference" }, 400);
  const { data: row } = await sb.from("event_registrations").select("*").eq("pay_ref", reference).maybeSingle();
  const { data: sp } = await sb.from("event_sponsorships").select("*").eq("pay_ref", reference).maybeSingle();
  const { data: go } = await sb.from("event_guest_orders").select("*").eq("pay_ref", reference).maybeSingle();
  if (!row && !sp && !go) return json({ ok: false, error: "not_found" }, 404);
  const spOut = (x: any) => (x ? { sponsor: { seats: x.seats, name: x.name, invite: x.invite_code || "" } } : {});
  if (row && row.status === "confirmed") return json({ ok: true, already: true, pass: passOut(row), guests: guestsOut(go) });
  if (!row && (!sp || sp.status === "confirmed") && (!go || go.status === "confirmed")) return json({ ok: true, already: true, ...spOut(sp), guests: guestsOut(go) });
  if (!PAYSTACK) return json({ ok: false, error: "not_configured" }, 500);
  const r = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${PAYSTACK}` } });
  const v = await r.json().catch(() => ({}));
  const d = v?.data, expected = row ? row.amount : (sp ? Number(sp.amount) : 0) + (go ? Number(go.amount) : 0);
  if (!v?.status || d?.status !== "success" || Number(d?.amount) < expected * 100 || d?.currency !== "NGN") return json({ ok: false, error: "payment_not_successful" }, 402);
  // the sponsored seats in this payment (only one caller wins)
  let spWon: any = null;
  if (sp) { const { data } = await sb.from("event_sponsorships").update({ status: "confirmed", paid_at: new Date().toISOString(), registration_id: row?.id ?? null }).eq("id", sp.id).eq("status", "pending").select().maybeSingle(); spWon = data; }
  let goWon: any = null;
  if (go) { const { data } = await sb.from("event_guest_orders").update({ status: "confirmed", paid_at: new Date().toISOString(), registration_id: row?.id ?? null }).eq("id", go.id).eq("status", "pending").select().maybeSingle(); goWon = data; }
  if (row) {
    // only one caller wins (the page and the webhook can land together)
    const { data: won } = await sb.from("event_registrations").update({ status: "confirmed", paid_at: new Date().toISOString(), released_at: null }).eq("id", row.id).eq("status", "pending").select().maybeSingle();
    if (!won) { const { data: now } = await sb.from("event_registrations").select("*").eq("id", row.id).maybeSingle(); return json({ ok: true, already: true, pass: passOut(now ?? row), guests: guestsOut(go) }); }
    const e = (await loadEvents())[won.event];
    let gl: { name: string; email: string; code: string }[] = [];
    if (e) {
      await deliver(e, won, sp ? Number(sp.seats) || 0 : 0, sp?.mode || "onsite", "", goWon ? (goWon.guests || []).map((g: any) => g.name) : []);
      if (goWon) gl = await issueGuests(e, goWon, won.invite_code || null);
    } else console.error("paid ticket for unknown event", won.event);
    return json({ ok: true, pass: passOut(won), guests: gl.map((x) => ({ name: x.name, email: x.email })) });
  }
  if (!spWon && !goWon) return json({ ok: true, already: true, ...spOut(sp), guests: guestsOut(go) });
  const e = (await loadEvents())[(spWon || goWon).event];
  if (!e) { console.error("payment for unknown event", (spWon || goWon).event); return json({ ok: true, ...spOut(spWon), guests: [] }); }
  if (spWon) await deliverSponsor(e, spWon);
  let gl: { name: string; email: string; code: string }[] = [];
  if (goWon) { gl = await issueGuests(e, goWon, null); await guestReceipt(e, goWon, gl); }
  return json({ ok: true, ...spOut(spWon || sp), guests: gl.map((x) => ({ name: x.name, email: x.email })), buyer: (spWon || goWon).name });
}

/* someone who can't afford a ticket asks for a sponsored seat */
async function requestSeat(p: Record<string, unknown>) {
  const event = clean(p.event, 20), e = (await loadEvents())[event];
  if (!e) return json({ ok: false, error: "no_event" }, 404);
  if (Date.parse(e.end) < Date.now()) return json({ ok: false, error: "over" }, 409);
  const name = clean(p.name, 80), email = clean(p.email, 120).toLowerCase(), phone = clean(p.phone, 30), location = clean(p.location, 80), reason = clean(p.reason, 300);
  if (!name) return json({ ok: false, error: "missing_name" }, 400);
  if (!validEmail(email)) return json({ ok: false, error: "bad_email" }, 400);
  if (phone.replace(/\D/g, "").length < 7) return json({ ok: false, error: "missing_phone" }, 400);
  const { data: ins, error } = await sb.from("sponsor_requests").upsert({ event, name, email, phone, location: location || null, reason: reason || null }, { onConflict: "event,email", ignoreDuplicates: true }).select("id");
  if (error) { console.error(error); return json({ ok: false, error: "save_failed" }, 500); }
  if (!(ins ?? []).length) return json({ ok: true, already: true });
  const { data: c } = await sb.from("contacts").select("email").eq("email", email).maybeSingle();
  if (!c) await sb.from("contacts").insert({ email, name, phone, first_source: "sponsor_request", last_source: "sponsor_request", opted_in: false });
  const to = await notifyEmail(), pl = await pool(event), po = await pool(event, "online");
  if (to) await sendEmail(to, `Seat request: ${name}`,
    `${name} is asking for a sponsored seat at ${e.title} (Session ${e.session}).\n\nWhat they'd work on: ${reason || "-"}\nBased in: ${location || "not said"}\nPhone: ${phone}\nEmail: ${email}\n\nSponsored seats to give: ${pl.left} in the room, ${po.left} online.\nGive them one in Admin > Bookings > Event.`, undefined, { reply_to: email });
  return json({ ok: true });
}

/* a business or organisation that wants to sponsor or partner */
async function partner(p: Record<string, unknown>) {
  const name = clean(p.name, 80), org = clean(p.organization, 120), email = clean(p.email, 120).toLowerCase(), phone = clean(p.phone, 30), message = clean(p.message, 1000), event = clean(p.event, 20);
  if (!name) return json({ ok: false, error: "missing_name" }, 400);
  if (!validEmail(email)) return json({ ok: false, error: "bad_email" }, 400);
  if (message.split(/\s+/).filter(Boolean).length < 3) return json({ ok: false, error: "missing_message" }, 400);
  const { error } = await sb.from("partner_requests").insert({ event: event || null, name, organization: org || null, email, phone: phone || null, message });
  if (error) { console.error(error); return json({ ok: false, error: "save_failed" }, 500); }
  const to = await notifyEmail();
  if (to) await sendEmail(to, `Partnership: ${org || name}`, `${name}${org ? ` from ${org}` : ""} wants to sponsor or partner with Forward with Genie.\n\n${message}\n\nEmail: ${email}\nPhone: ${phone || "-"}`, undefined, { reply_to: email });
  return json({ ok: true });
}

/* the scary thing, set on the pass screen after paying */
async function setGoal(p: Record<string, unknown>) {
  const event = clean(p.event, 20), code = clean(p.code, 20).toUpperCase(), goal = clean(p.goal, 300);
  if (goal.split(/\s+/).filter(Boolean).length < 2) return json({ ok: false, error: "missing_goal" }, 400);
  const e = (await loadEvents())[event];
  if (!e) return json({ ok: false, error: "no_event" }, 404);
  if (Date.parse(e.end) < Date.now()) return json({ ok: false, error: "over" }, 409);
  const sc = (p.scary && typeof p.scary === "object") ? p.scary as Record<string, unknown> : {};
  const lv = Math.round(Number(sc.level));
  const upd = { goal, scary_fear: clean(sc.fear, 60) || null, scary_level: lv >= 1 && lv <= 10 ? lv : null, scary_proof: clean(sc.proof, 100) || null, scary_by: clean(sc.by, 40) || null };
  const { data, error } = await sb.from("event_registrations").update(upd).eq("event", event).eq("pass_code", code).eq("status", "confirmed").select("id").maybeSingle();
  if (error) { console.error(error); return json({ ok: false, error: "save_failed" }, 500); }
  if (!data) return json({ ok: false, error: "not_found" }, 404);
  return json({ ok: true });
}

/* Genie adds a ticket someone paid for outside Paystack (MoMo, bank transfer) */
async function addTicket(p: Record<string, unknown>) {
  if (!(await verifyToken(String(p.token ?? "")))) return json({ ok: false, error: "invalid_or_expired_token" }, 401);
  const event = clean(p.event, 20), e = (await loadEvents())[event];
  if (!e) return json({ ok: false, error: "Session not found" }, 404);
  if (Date.parse(e.end) < Date.now()) return json({ ok: false, error: "This session is over" }, 409);
  const name = clean(p.name, 80), email = clean(p.email, 120).toLowerCase(), phone = clean(p.phone, 30), location = clean(p.location, 80);
  const mode = p.mode === "online" ? "online" : "onsite", amount = Math.max(0, Math.round(Number(p.amount) || 0));
  if (!name) return json({ ok: false, error: "Add their name" }, 400);
  if (!validEmail(email)) return json({ ok: false, error: "Check their email" }, 400);
  if (mode === "onsite" && (await taken(event)) >= e.capacity) return json({ ok: false, error: "The room is full" }, 409);
  const { data: had } = await sb.from("event_registrations").select("*").eq("event", event).eq("email", email).maybeSingle();
  if (had && had.status === "confirmed" && !had.released_at) return json({ ok: false, error: "They already have a ticket" }, 409);
  const fields = { name, phone: phone || null, location: location || null, mode, amount, status: "confirmed", paid_at: new Date().toISOString(), sponsored: false, released_at: null, reminded_at: null, pay_ref: `MANUAL_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`, invited_by: clean(p.note, 80) || "Paid outside Paystack" };
  let row: any = null;
  if (had) { const { data } = await sb.from("event_registrations").update(fields).eq("id", had.id).select().single(); row = data; }
  else for (let i = 0; i < 4 && !row; i++) {
    const { data, error } = await sb.from("event_registrations").insert({ event, email, pass_code: passCode(e.session), invite_code: inviteCode(name), ...fields }).select().single();
    if (!error) row = data; else console.error(error);
  }
  if (!row) return json({ ok: false, error: "Couldn't save the ticket" }, 500);
  await deliver(e, row);
  return json({ ok: true, pass: passOut(row) });
}

/* Genie hands out a sponsored seat (from a request, or to anyone he names) */
async function giveSeat(p: Record<string, unknown>) {
  if (!(await verifyToken(String(p.token ?? "")))) return json({ ok: false, error: "invalid_or_expired_token" }, 401);
  const event = clean(p.event, 20), e = (await loadEvents())[event];
  if (!e) return json({ ok: false, error: "Session not found" }, 404);
  if (Date.parse(e.end) < Date.now()) return json({ ok: false, error: "This session is over" }, 409);
  const reqId = clean(p.request_id, 60), seatMode = p.mode === "online" ? "online" : "onsite";
  let name = clean(p.name, 80), email = clean(p.email, 120).toLowerCase(), phone = clean(p.phone, 30), location = clean(p.location, 80), goal = clean(p.goal, 300);
  if (reqId) {
    const { data: q } = await sb.from("sponsor_requests").select("*").eq("id", reqId).maybeSingle();
    if (!q) return json({ ok: false, error: "Request not found" }, 404);
    if (q.status === "given") return json({ ok: false, error: "They already got a seat" }, 409);
    name = q.name; email = q.email; phone = q.phone || ""; location = q.location || ""; goal = q.reason || "";
  }
  if (!name) return json({ ok: false, error: "Add their name" }, 400);
  if (!validEmail(email)) return json({ ok: false, error: "Check their email" }, 400);
  const pl = await pool(event, seatMode);
  if (pl.left < 1) return json({ ok: false, error: `No sponsored ${seatMode === "online" ? "online" : "room"} seats left to give` }, 409);
  const { data: had } = await sb.from("event_registrations").select("*").eq("event", event).eq("email", email).maybeSingle();
  if (had && had.status === "confirmed" && !had.released_at) return json({ ok: false, error: "They already have a pass" }, 409);
  const fields = { name, phone: phone || null, location: location || null, goal: goal || null, mode: seatMode, amount: 0, status: "confirmed", sponsored: true, released_at: null, reminded_at: null, pay_ref: null };
  let row: any = null;
  if (had) { const { data } = await sb.from("event_registrations").update(fields).eq("id", had.id).select().single(); row = data; }
  else {
    for (let i = 0; i < 4 && !row; i++) {
      const { data, error } = await sb.from("event_registrations").insert({ event, email, pass_code: passCode(e.session), invite_code: inviteCode(name), ...fields }).select().single();
      if (!error) row = data; else console.error(error);
    }
  }
  if (!row) return json({ ok: false, error: "Couldn't save the pass" }, 500);
  if (reqId) await sb.from("sponsor_requests").update({ status: "given", registration_id: row.id }).eq("id", reqId);
  else await sb.from("sponsor_requests").update({ status: "given", registration_id: row.id }).eq("event", event).eq("email", email);
  await deliver(e, row);
  return json({ ok: true, pass: passOut(row) });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    if (req.method === "GET") {
      const event = new URL(req.url).searchParams.get("event") ?? "";
      const e = (await loadEvents())[event];
      if (!e) return json({ ok: false, error: "no_event" }, 404);
      const cap = e.capacity, n = await taken(event);
      const pl = await pool(event), qs = new URL(req.url).searchParams;
      const po = await pool(event, "online");
      const { data: wall } = await sb.from("event_sponsorships").select("name,seats,show_name").eq("event", event).eq("status", "confirmed").order("paid_at");
      const names = [...new Set((wall ?? []).filter((w: any) => w.show_name !== false).map((w: any) => first(w.name)))];
      const out: Record<string, unknown> = { ok: true, left: Math.max(0, cap - n), full: n >= cap, open: e.open, price_onsite: e.priceOnsite, price_online: e.priceOnline,
        sponsored: pl.total + po.total, pool_left: pl.left + po.left, pool_onsite: pl.left, pool_online: po.left, sponsors: names, sponsor_count: (wall ?? []).length };
      const ref = clean(qs.get("ref"), 40).toLowerCase();
      if (ref) { const o = await codeOwner(ref); if (o) out.inviter = first(o.name); }
      const pc = clean(qs.get("pass"), 20).toUpperCase();
      if (pc) {
        const { data: t } = await sb.from("event_registrations").select("mode").eq("event", event).eq("pass_code", pc).eq("status", "confirmed").is("released_at", null).maybeSingle();
        if (t) out.venue = { name: e.venue, short: e.venueShort, address: e.address, maps: e.maps };
      }
      const mine = clean(qs.get("mine"), 40).toLowerCase();
      if (mine) { const o = await codeOwner(mine); out.invites = o ? await invitesBy(o.email) : 0; out.circle = await circle(); }
      return json(out);
    }
    const p = await req.json().catch(() => ({}));
    if (p.action === "cron") return await cron(req);
    if (p.action === "release") return await release(p);
    if (p.action === "waitlist") return await joinWaitlist(p);
    if (p.action === "confirm") return await confirmPaid(p);
    if (p.action === "request_seat") return await requestSeat(p);
    if (p.action === "give_seat") return await giveSeat(p);
    if (p.action === "set_goal") return await setGoal(p);
    if (p.action === "partner") return await partner(p);
    if (p.action === "add_ticket") return await addTicket(p);
    if (p.action !== "register") return json({ ok: false, error: "unknown_action" }, 400);
    const event = clean(p.event, 20), e = (await loadEvents())[event];
    if (!e) return json({ ok: false, error: "no_event" }, 404);
    if (Date.parse(e.end) < Date.now()) return json({ ok: false, error: "over" }, 409);
    if (!e.open) return json({ ok: false, error: "not_open" }, 409);
    const name = clean(p.name, 80), email = clean(p.email, 120).toLowerCase(), phone = clean(p.phone, 30), goal = clean(p.goal, 300), location = clean(p.location, 80);
    const ref = clean(p.ref, 40).toLowerCase().replace(/[^a-z0-9_-]/g, ""), invitedBy = clean(p.invited_by, 80);
    if (!name) return json({ ok: false, error: "missing_name" }, 400);
    const mode = p.mode === "online" ? "online" : p.mode === "sponsor" ? "sponsor" : "onsite";
    const sMode = p.sponsor_mode === "online" && e.priceOnline > 0 ? "online" : "onsite", sPrice = sMode === "online" ? e.priceOnline : e.priceOnsite;
    const seats = sPrice > 0 ? Math.max(0, Math.min(20, Math.round(Number(p.sponsor_seats) || 0))) : 0, showName = p.sponsor_public !== false;
    const gMode = mode === "sponsor" ? (p.guest_mode === "online" && e.priceOnline > 0 ? "online" : "onsite") : mode, gPrice = gMode === "online" ? e.priceOnline : e.priceOnsite;
    const guests = (gPrice > 0 && Array.isArray(p.guests) ? p.guests.slice(0, 5) : []).map((g: any) => ({ name: clean(g?.name, 80), email: clean(g?.email, 120).toLowerCase(), phone: clean(g?.phone, 30) }));
    const gAmount = guests.length * gPrice, gNeed = gMode === "onsite" ? guests.length : 0;
    if (mode === "sponsor" && seats < 1 && !guests.length) return json({ ok: false, error: "no_seats" }, 400);
    const sc = (p.scary && typeof p.scary === "object") ? p.scary as Record<string, unknown> : {};
    const lv = Math.round(Number(sc.level));
    const scary = { scary_fear: clean(sc.fear, 60) || null, scary_level: lv >= 1 && lv <= 10 ? lv : null, scary_proof: clean(sc.proof, 100) || null, scary_by: clean(sc.by, 40) || null };
    if (!validEmail(email)) return json({ ok: false, error: "bad_email" }, 400);
    if (phone.replace(/\D/g, "").length < 7) return json({ ok: false, error: "missing_phone" }, 400);
    if (location.length < 2) return json({ ok: false, error: "missing_location" }, 400);
    if (guests.length) {
      for (let i = 0; i < guests.length; i++) if (!guests[i].name || !validEmail(guests[i].email)) return json({ ok: false, error: "guest_details", index: i }, 400);
      const ems = guests.map((g: any) => g.email);
      if (new Set(ems).size !== ems.length || (mode !== "sponsor" && ems.includes(email))) return json({ ok: false, error: "guest_same_email" }, 400);
      const { data: got } = await sb.from("event_registrations").select("email,name").eq("event", event).in("email", ems).eq("status", "confirmed").is("released_at", null);
      if (got && got.length) return json({ ok: false, error: "guest_has_ticket", email: got[0].email }, 409);
    }
    const willPay = mode === "sponsor" || (mode === "online" ? e.priceOnline : e.priceOnsite) + seats * sPrice + gAmount > 0;
    if (willPay) { const g = await checkoutGate(req, "event", email, p.cf_token); if (g) return json({ ok: false, error: g }, g === "too_many" ? 429 : 403); }
    const saveGuests = async (reference: string) => !guests.length ? null : (await sb.from("event_guest_orders").insert({ event, name, email, phone, location: location || null, mode: gMode, guests, amount: gAmount, pay_ref: reference })).error;

    // sponsoring seats only: no ticket for themselves
    if (mode === "sponsor") {
      const sNeed = (sMode === "onsite" ? seats : 0) + gNeed;
      if (sNeed) { const left = e.capacity - (await taken(event)); if (sNeed > left) return json({ ok: false, error: "seats_left", left: Math.max(0, left) }, 409); }
      const reference = `FWG_${e.session}_S${crypto.randomUUID().replace(/-/g, "").slice(0, 13)}`, amount = seats * sPrice + gAmount;
      if (seats) {
        const { error } = await sb.from("event_sponsorships").insert({ event, name, email, phone, location: location || null, seats, amount: seats * sPrice, pay_ref: reference, invite_code: inviteCode(name), mode: sMode, show_name: showName });
        if (error) { console.error(error); return json({ ok: false, error: "save_failed" }, 500); }
      }
      const gErr = await saveGuests(reference); if (gErr) { console.error(gErr); return json({ ok: false, error: "save_failed" }, 500); }
      return json({ ok: true, pay: { reference, amount_kobo: amount * 100, email, mode } });
    }
    const price = (mode === "online" ? e.priceOnline : e.priceOnsite) + seats * sPrice + gAmount;
    const { data: had } = await sb.from("event_registrations").select("*").eq("event", event).eq("email", email).maybeSingle();
    const cap = e.capacity;
    if (had && !had.released_at && had.status === "confirmed") return json({ ok: true, already: true, pass: passOut(had) });
    const need = (mode === "onsite" ? 1 : 0) + (sMode === "onsite" ? seats : 0) + gNeed;
    if (need) {
      const left = cap - (await taken(event));
      if (need > left) return json(mode === "onsite" && left <= 0 ? { ok: false, error: "full" } : { ok: false, error: "seats_left", left: Math.max(0, left) }, 409);
    }

    if (price > 0) {
      // paid ticket: keep (or refresh) one pending row per email, hand back a Paystack reference
      const reference = `FWG_${e.session}_${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const fields = { name, phone, location, goal: goal || null, ...scary, mode, amount: price, pay_ref: reference, status: "pending", released_at: null, reminded_at: null, ref: ref || null, invited_by: invitedBy || null };
      if (had) {
        const { error } = await sb.from("event_registrations").update(fields).eq("id", had.id);
        if (error) { console.error(error); return json({ ok: false, error: "save_failed" }, 500); }
      } else {
        let ok = false;
        for (let i = 0; i < 4 && !ok; i++) {
          const { error } = await sb.from("event_registrations").insert({ event, email, pass_code: passCode(e.session), invite_code: inviteCode(name), ...fields });
          if (!error) ok = true;
          else if (String(error.code) === "23505" && String(error.message).includes("event_email")) {
            const { error: e2 } = await sb.from("event_registrations").update(fields).eq("event", event).eq("email", email).neq("status", "confirmed");
            ok = !e2;
          } else console.error(error);
        }
        if (!ok) return json({ ok: false, error: "save_failed" }, 500);
      }
      if (seats) {
        const { error } = await sb.from("event_sponsorships").insert({ event, name, email, phone, location: location || null, seats, amount: seats * sPrice, pay_ref: reference, invite_code: inviteCode(name), mode: sMode, show_name: showName });
        if (error) { console.error(error); return json({ ok: false, error: "save_failed" }, 500); }
      }
      const gErr = await saveGuests(reference); if (gErr) { console.error(gErr); return json({ ok: false, error: "save_failed" }, 500); }
      return json({ ok: true, pay: { reference, amount_kobo: price * 100, email, mode } });
    }

    if (had) { // free ticket: freed their seat earlier (or never paid), now wants it back
      const { data: back } = await sb.from("event_registrations").update({ released_at: null, reminded_at: null, status: "confirmed", mode, amount: 0, location, goal: goal || null, ...scary }).eq("id", had.id).select().single();
      return json({ ok: true, already: true, pass: passOut(back ?? had) });
    }

    let code = passCode(e.session), row = null;
    for (let i = 0; i < 4 && !row; i++) {
      const { data, error } = await sb.from("event_registrations").insert({ event, name, email, phone, location, goal: goal || null, ...scary, pass_code: code, invite_code: inviteCode(name), ref: ref || null, invited_by: invitedBy || null, mode, amount: 0, status: "confirmed" }).select().single();
      if (!error) row = data;
      else if (String(error.code) === "23505" && String(error.message).includes("event_email")) {
        const { data: again } = await sb.from("event_registrations").select("*").eq("event", event).eq("email", email).maybeSingle();
        if (again) return json({ ok: true, already: true, pass: passOut(again) });
      } else code = passCode(e.session);
    }
    if (!row) return json({ ok: false, error: "save_failed" }, 500);
    await deliver(e, row);
    return json({ ok: true, pass: passOut(row) });
  } catch (err) {
    console.error(err);
    return json({ ok: false, error: "server_error" }, 500);
  }
});
