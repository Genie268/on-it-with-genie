/*
 * speaking-api: "Book me to speak" requests from eugeneobo.com/speaking.
 *
 * Public:
 *   POST {action:"submit", name, email, phone, organization, event_type, event_date?, date_flexible?,
 *         location, audience, outcome, event_name?, talk_length?, budget?, heard_from?, website? (honeypot)}
 * Admin (same session token as booking-admin):
 *   POST {action:"list", token}
 *   POST {action:"status", token, id, status: new|replied|booked|declined}
 *   POST {action:"switch", token, open}      open/close the form on the site
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
const sb = createClient(URL_, KEY, { auth: { persistSession: false } });
const FROM = "Genie <genie@eugeneobo.com>";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
const clean = (v: unknown, n = 200) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
type P = Record<string, unknown>;

const enc = new TextEncoder();
async function verifyToken(token: string) {
  if (!token || !token.includes(".")) return false;
  const [p, s] = token.split(".");
  try {
    const key = await crypto.subtle.importKey("raw", enc.encode("oiwg-admin-session:" + KEY), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("HMAC", key, Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), enc.encode(p));
    if (!ok) return false;
    const payload = JSON.parse(atob(p));
    return !(payload.exp && payload.exp < Date.now() / 1000);
  } catch { return false; }
}

async function sendEmail(to: string, subject: string, text: string, extra: P = {}) {
  if (!RESEND || !to) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: FROM, to, subject, text, ...extra }) });
    if (!r.ok) console.error("resend", r.status, await r.text());
    return r.ok;
  } catch (e) { console.error("resend failed", e); return false; }
}
async function notifyEmail() {
  const { data } = await sb.from("private_settings").select("value").eq("key", "notify_email").maybeSingle();
  return data?.value ?? "";
}
async function isOpen() {
  const { data } = await sb.from("public_settings").select("value").eq("key", "speaking").maybeSingle();
  return (data?.value as any)?.open !== false;
}

const TYPES = ["Conference", "Church", "School or campus", "Company or team", "Something else"];
const SIZES = ["Under 50", "50 to 200", "200 to 500", "500+"];
const LENGTHS = ["15 to 30 minutes", "30 to 60 minutes", "Workshop, 1 to 3 hours", "Not sure yet"];
const BUDGETS = ["Under ₦100k", "₦100k to ₦300k", "₦300k to ₦1m", "Above ₦1m", "Let's discuss"];
const pick = (v: unknown, list: string[]) => { const s = clean(v, 60); return list.includes(s) ? s : ""; };

async function submit(p: P, ip: string) {
  if (clean(p.website, 100)) return json({ ok: true }); // bots fill the hidden field
  if (!(await isOpen())) return json({ ok: false, error: "closed" }, 400);
  const name = clean(p.name, 80), email = clean(p.email, 120).toLowerCase(), phone = clean(p.phone, 30);
  const organization = clean(p.organization, 120), location = clean(p.location, 120), outcome = clean(p.outcome, 1200);
  const event_type = pick(p.event_type, TYPES), audience = pick(p.audience, SIZES);
  const flexible = p.date_flexible === true, dateRaw = clean(p.event_date, 10);
  const event_date = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : null;
  if (!name) return json({ ok: false, error: "missing_name" }, 400);
  if (!validEmail(email)) return json({ ok: false, error: "bad_email" }, 400);
  if (phone.replace(/\D/g, "").length < 7) return json({ ok: false, error: "bad_phone" }, 400);
  if (!event_type) return json({ ok: false, error: "missing_type" }, 400);
  if (!event_date && !flexible) return json({ ok: false, error: "missing_date" }, 400);
  if (!location) return json({ ok: false, error: "missing_location" }, 400);
  if (!audience) return json({ ok: false, error: "missing_audience" }, 400);
  if (outcome.split(/\s+/).filter(Boolean).length < 3) return json({ ok: false, error: "missing_outcome" }, 400);

  // a few requests per person is plenty; this stops floods
  const since = new Date(Date.now() - 3600_000).toISOString();
  const [{ count: byIp }, { count: byEmail }] = await Promise.all([
    sb.from("checkout_attempts").select("id", { count: "exact", head: true }).eq("scope", "speaking").eq("ip", ip).gte("created_at", since),
    sb.from("checkout_attempts").select("id", { count: "exact", head: true }).eq("scope", "speaking").eq("email", email).gte("created_at", since),
  ]);
  if ((byIp ?? 0) >= 5 || (byEmail ?? 0) >= 3) return json({ ok: false, error: "too_many" }, 429);
  await sb.from("checkout_attempts").insert({ ip, email, scope: "speaking" });

  const row = {
    name, email, phone, organization: organization || null, event_type, event_date, date_flexible: flexible && !event_date,
    location, audience, outcome, event_name: clean(p.event_name, 120) || null,
    talk_length: pick(p.talk_length, LENGTHS) || null, budget: pick(p.budget, BUDGETS) || null, heard_from: clean(p.heard_from, 120) || null,
  };
  const { error } = await sb.from("speaking_requests").insert(row);
  if (error) { console.error(error); return json({ ok: false, error: "save_failed" }, 500); }
  const { data: c } = await sb.from("contacts").select("email").eq("email", email).maybeSingle();
  if (!c) await sb.from("contacts").insert({ email, name, phone, first_source: "speaking", last_source: "speaking", opted_in: false });

  const when = event_date ? new Date(event_date + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "Date not fixed yet";
  const to = await notifyEmail();
  if (to) await sendEmail(to, `Speaking request: ${organization || name}`,
    `${name}${organization ? ` from ${organization}` : ""} wants you to speak.\n\n` +
    `Event: ${event_type}${row.event_name ? ` (${row.event_name})` : ""}\nWhen: ${when}\nWhere: ${location}\nAudience: ${audience}\n` +
    `${row.talk_length ? `Length: ${row.talk_length}\n` : ""}${row.budget ? `Budget: ${row.budget}\n` : ""}${row.heard_from ? `Heard about you: ${row.heard_from}\n` : ""}` +
    `\nWhat they want people to leave with:\n${outcome}\n\nWhatsApp: ${phone}\nEmail: ${email}\n\nIt's in Admin > Bookings > Speaking. Reply to this email to answer them.`, { reply_to: email });
  await sendEmail(email, "I got your speaking request",
    `Hi ${name.split(" ")[0]},\n\nThanks for thinking of me for your ${event_type === "Something else" ? "event" : event_type.toLowerCase()}. I've got your request and I'll read it myself.\n\n` +
    `I'll get back to you on ${phone} or by email with my availability and what it would look like.\n\nHere's what you sent:\nWhen: ${when}\nWhere: ${location}\nAudience: ${audience}\nWhat you want people to leave with: ${outcome}\n\nGenie`);
  return json({ ok: true });
}

async function admin(p: P) {
  if (!(await verifyToken(String(p.token ?? "")))) return json({ ok: false, error: "invalid_or_expired_token" }, 401);
  if (p.action === "list") {
    const { data } = await sb.from("speaking_requests").select("*").order("created_at", { ascending: false }).limit(300);
    return json({ ok: true, requests: data ?? [], open: await isOpen() });
  }
  if (p.action === "status") {
    const status = ["new", "replied", "booked", "declined"].includes(String(p.status)) ? String(p.status) : "";
    if (!status) return json({ ok: false, error: "bad_status" }, 400);
    const { error } = await sb.from("speaking_requests").update({ status }).eq("id", clean(p.id, 60));
    return error ? json({ ok: false, error: error.message }, 400) : json({ ok: true });
  }
  if (p.action === "switch") {
    const { error } = await sb.from("public_settings").upsert({ key: "speaking", value: { open: p.open === true }, updated_at: new Date().toISOString() });
    return error ? json({ ok: false, error: error.message }, 400) : json({ ok: true, open: p.open === true });
  }
  return json({ ok: false, error: "unknown_action" }, 400);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  const body = await req.json().catch(() => ({})) as P;
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  try {
    if (body.action === "submit") return await submit(body, ip);
    return await admin(body);
  } catch (e) { console.error(e); return json({ ok: false, error: "server_error" }, 500); }
});
