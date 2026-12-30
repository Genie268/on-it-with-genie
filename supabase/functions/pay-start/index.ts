/*
 * pay-start: the only place a Paystack popup payment is created.
 *
 * The site never holds the Paystack public key. A page asks its own checkout function for a reference
 * (that step runs the bot check and the limits), then sends the reference here. We read the price and email from our own records,
 * create the transaction with the secret key and return an access_code that opens only that payment.
 *
 * POST { reference, channels? }     FWG_ (event), MNT_ (coaching), FLK_ (Flockr). Must be a pending order of ours.
 * POST { challenge:true, challenger_id, email, access_code?, cf_token, channels? }   15-day challenge. Runs the gate itself.
 *   -> { ok, access_code, reference }
 * Paystack refuses a reference it has seen before, so each order can open one transaction only.
 *
 * Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PAYSTACK_SECRET_KEY, TURNSTILE_SECRET
 */
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const PAYSTACK = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const clean = (v: unknown, n = 120) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const CHANNELS = ["card", "apple_pay", "bank_transfer", "ussd", "bank"];
// kobo. Must match PRICES in verify-payment and js/config.js.
const PRICES: Record<number, number> = { 7: 850000, 15: 1500000, 30: 5000000, 90: 15000000 };

/* Same gate as the other checkouts, but if Cloudflare can't be asked, the answer is no. */
async function gate(req: Request, scope: string, email: string, token: unknown): Promise<string> {
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const secret = Deno.env.get("TURNSTILE_SECRET") ?? "", t = clean(token, 4096);
  if (!secret || !t) return "human_check";
  const fd = new FormData();
  fd.append("secret", secret); fd.append("response", t);
  if (ip !== "unknown") fd.append("remoteip", ip);
  const v = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: fd }).then((r) => r.json()).catch(() => null);
  if (v?.success !== true) return "human_check";
  const since = new Date(Date.now() - 30 * 60_000).toISOString();
  const [a, b] = await Promise.all([
    sb.from("checkout_attempts").select("id", { count: "exact", head: true }).eq("ip", ip).gte("created_at", since),
    sb.from("checkout_attempts").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", since),
  ]);
  if ((a.count ?? 0) >= 30 || (b.count ?? 0) >= 6) return "too_many";
  await sb.from("checkout_attempts").insert({ ip, email, scope });
  return "";
}

type Order = { email: string; kobo: number; metadata: Record<string, unknown> };
const field = (n: string, v: unknown) => ({ display_name: n, variable_name: n.toLowerCase().replace(/[^a-z]+/g, "_"), value: String(v ?? "") });

/* a pending order of ours, priced from our own tables */
async function order(ref: string): Promise<Order | null> {
  if (ref.startsWith("FWG_")) {
    const get = (t: string) => sb.from(t).select("*").eq("pay_ref", ref).eq("status", "pending").maybeSingle().then((r) => r.data as any);
    const [row, sp, go] = await Promise.all([get("event_registrations"), get("event_sponsorships"), get("event_guest_orders")]);
    const who = row || sp || go;
    if (!who) return null;
    // a buyer's own row already holds the full total (their ticket + sponsored seats + friends)
    const naira = row ? Number(row.amount) : (Number(sp?.amount) || 0) + (Number(go?.amount) || 0);
    return { email: who.email, kobo: naira * 100, metadata: { custom_fields: [field("Event", who.event), field("Name", who.name),
      field("Ticket", row ? (row.mode === "online" ? "Online" : "In the room") : "For others only"), field("Seats for others", sp?.seats ?? 0),
      field("Friends", (go?.guests ?? []).map((g: any) => g.name).join(", ") || "0")] } };
  }
  if (ref.startsWith("MNT_")) {
    const { data: p } = await sb.from("mentorship_plans").select("*").eq("payment_reference", ref).eq("status", "pending").maybeSingle();
    return p && { email: p.email, kobo: Number(p.amount_kobo), metadata: { custom_fields: [field("Service", "Coaching"), field("Name", p.name), field("Hours", p.hours)] } };
  }
  if (ref.startsWith("FLK_")) {
    const { data: j } = await sb.from("flockr_joins").select("*").eq("ref", ref).is("member_id", null).maybeSingle();
    return j && { email: j.email, kobo: Number(j.amount) * 100, metadata: { custom_fields: [field("Service", "Flockr"), field("Name", j.name)] } };
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  try {
    const p = await req.json().catch(() => ({}));
    if (!PAYSTACK) return json({ ok: false, error: "not_configured" }, 500);
    let reference = clean(p.reference, 80), o: Order | null = null;

    if (p.challenge === true) {
      const email = clean(p.email).toLowerCase(), id = clean(p.challenger_id, 60), code = clean(p.access_code, 60).toUpperCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ ok: false, error: "bad_email" }, 400);
      const g = await gate(req, "accountability", email, p.cf_token);
      if (g) return json({ ok: false, error: g }, g === "too_many" ? 429 : 403);
      const { data: c } = await sb.from("challengers").select("id,duration,payment_status,name").eq("id", id).maybeSingle();
      let kobo = c ? PRICES[c.duration as number] : 0;
      if (!c || !kobo || ["paid", "free"].includes(c.payment_status)) return json({ ok: false, error: "no_order" }, 404);
      if (code) {
        const { data: a } = await sb.from("access_codes").select("*").eq("code", code).eq("active", true).maybeSingle();
        const pct = a?.discount_percent ?? 0;
        const dead = !a || (a.valid_until && Date.parse(a.valid_until) < Date.now()) || (a.max_uses > 0 && (a.times_used ?? 0) >= a.max_uses);
        if (dead || pct <= 0 || pct >= 100) return json({ ok: false, error: "invalid_code" }, 400);
        kobo = Math.round(kobo * (1 - pct / 100));
      }
      reference = "OIWG_" + Date.now() + "_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12);
      // paystack-webhook reads challenger_id and access_code from here
      o = { email, kobo, metadata: { challenger_id: c.id, ...(code ? { access_code: code } : {}), custom_fields: [field("Challenger", c.name), field("Days", c.duration)] } };
    } else if (reference) o = await order(reference);

    if (!o || !(o.kobo > 0)) return json({ ok: false, error: "no_order" }, 404);
    const channels = (Array.isArray(p.channels) ? p.channels : []).filter((x: unknown) => CHANNELS.includes(x as string));
    const r = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST", headers: { Authorization: `Bearer ${PAYSTACK}`, "Content-Type": "application/json" },
      body: JSON.stringify({ email: o.email, amount: String(o.kobo), currency: "NGN", reference, metadata: o.metadata, ...(channels.length ? { channels } : {}) }),
    });
    const v = await r.json().catch(() => ({}));
    if (!r.ok || v?.status !== true || !v?.data?.access_code) {
      console.error("initialize failed", r.status, reference, v?.message);
      return json({ ok: false, error: "pay_unavailable" }, 502);
    }
    return json({ ok: true, access_code: v.data.access_code, reference });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "server" }, 500);
  }
});
