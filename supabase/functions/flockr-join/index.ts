/**
 * flockr-join: sign up for Flockr.
 * POST { action:"join", name, email, phone, code? }
 *   100% code   -> profile made now, free -> { ok, url }
 *   other code  -> without cf_token: { ok:false, error:"discount", percent, amount }. With it: a payment at the lower price
 *   code is a Forward 07 ticket code and the email matches the ticket -> opens that person's free place
 *   code used by this same email -> { ok, url } (opens their profile)
 *   no code     -> bot check (cf_token) and limits, then { ok, pay:{ reference, amount_kobo, email } } (FLK_ reference, pending row)
 * POST { action:"confirm", reference } -> checks Paystack, makes the profile -> { ok, url }
 * The page opens the payment through pay-start.
 * paystack-webhook also calls confirm for FLK_ references.
 * Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PAYSTACK_SECRET_KEY
 */
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const PAYSTACK = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";
const SITE = "https://www.eugeneobo.com";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const clean = (v: unknown, n = 120) => String(v ?? "").trim().slice(0, n);
const url = (t: string) => `${SITE}/flockr?me=${t}`;

/* Bot check (Cloudflare Turnstile) and limits, same as the other checkouts. */
async function gate(req: Request, email: string, token: unknown): Promise<string> {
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
  await sb.from("checkout_attempts").insert({ ip, email, scope: "flockr" });
  return "";
}

async function group() {
  const { data } = await sb.from("flockr_groups").select("id,starts_on,days").neq("code", "PRACTICE").order("starts_on", { ascending: false }).limit(1).maybeSingle();
  return data;
}
async function price() {
  const { data } = await sb.rpc("flockr_plan");
  return Number(data?.price) || 15000;
}
async function member(gid: string, name: string, email: string, phone: string | null) {
  const { data: had } = await sb.from("flockr_members").select("id,token").eq("group_id", gid).ilike("email", email).is("left_at", null).maybeSingle();
  if (had) return had;
  const { data, error } = await sb.from("flockr_members").insert({ group_id: gid, name, email, phone }).select("id,token").single();
  if (error) throw error;
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  let p: any = {};
  try { p = await req.json(); } catch { return json({ ok: false, error: "bad" }, 400); }
  try {
    if (p.action === "join") {
      const name = clean(p.name, 80), email = clean(p.email, 120).toLowerCase(), phone = clean(p.phone, 30) || null, code = clean(p.code, 40).toUpperCase().replace(/\s+/g, "");
      if (!name) return json({ ok: false, error: "name" });
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ ok: false, error: "email" });
      if (!phone || phone.replace(/\D/g, "").length < 7) return json({ ok: false, error: "phone" });
      const g = await group(); if (!g) return json({ ok: false, error: "closed" });
      const isMember = async () => !!(await sb.from("flockr_members").select("id").eq("group_id", g.id).ilike("email", email).is("left_at", null).limit(1)).data?.length;
      let amount = await price(), used: string | null = null;
      if (code) {
        // codes are short, so guessing is limited: only wrong tries are counted
        const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown", since = new Date(Date.now() - 60 * 60_000).toISOString();
        const tries = (k: string, v: string) => sb.from("checkout_attempts").select("id", { count: "exact", head: true }).eq("scope", "flockr_code").eq(k, v).gte("created_at", since);
        const [ti, te] = await Promise.all([tries("ip", ip), tries("email", email)]);
        if (ti.error || te.error || (ti.count ?? 0) >= 20 || (te.count ?? 0) >= 8) return json({ ok: false, error: "too_many" }, 429);
        const wrong = async (error: string) => { await sb.from("checkout_attempts").insert({ ip, email, scope: "flockr_code" }); return json({ ok: false, error }); };
        const { data: c } = await sb.from("flockr_codes").select("*").eq("code", code).maybeSingle();
        if (!c) {
          // a Forward ticket code: that person already has a free place, so open it. The email must be the one on the ticket.
          const { data: t } = await sb.from("event_registrations").select("email").eq("pass_code", code).eq("event", "fwg-07").eq("status", "confirmed").maybeSingle();
          if (!t) return wrong("code");
          if (String(t.email ?? "").trim().toLowerCase() !== email) return wrong("ticket_email");
          return json({ ok: true, url: url((await member(g.id, name, email, phone)).token) });
        }
        if (c.max_uses === 1 && c.used_by) {
          const { data: m } = await sb.from("flockr_members").select("email,token").eq("id", c.used_by).maybeSingle();
          if (m && m.email.toLowerCase() === email) return json({ ok: true, url: url(m.token) });
          return json({ ok: false, error: "code_used" });
        }
        if (!c.active) return wrong("code");
        if (c.uses >= c.max_uses) return json({ ok: false, error: "code_used" });
        const { data: app } = await sb.rpc("fk_app");
        if (!app?.signups) return json({ ok: false, error: "closed" });
        // a code never opens a place somebody already has: that would let anyone in with just their email
        if (await isMember()) return json({ ok: false, error: "have" });
        if (c.percent >= 100) {
          const { data: took } = await sb.rpc("fk_code_use", { p_code: code, p_member: null });
          if (!took) return json({ ok: false, error: "code_used" });
          const { data: m, error } = await sb.from("flockr_members").insert({ group_id: c.group_id, name, email, phone, join_code: code }).select("id,token").single();
          if (error || !m) { await sb.rpc("fk_code_back", { p_code: code }); throw error; }
          await sb.from("flockr_codes").update({ used_by: m.id, used_at: new Date().toISOString() }).eq("code", code).is("used_by", null);
          return json({ ok: true, url: url(m.token) });
        }
        amount = Math.max(100, Math.round(amount * (100 - c.percent) / 100)); used = code;
        if (!p.cf_token) return json({ ok: false, error: "discount", percent: c.percent, amount });
      }
      if (await isMember()) return json({ ok: false, error: "have" });
      const no = await gate(req, email, p.cf_token);
      if (no) return json({ ok: false, error: no }, no === "too_many" ? 429 : 403);
      const reference = `FLK_${Date.now().toString(36)}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
      await sb.from("flockr_joins").insert({ ref: reference, group_id: g.id, name, email, phone, amount, code: used });
      return json({ ok: true, pay: { reference, amount_kobo: amount * 100, email } });
    }
    if (p.action === "confirm") {
      const reference = clean(p.reference, 80);
      if (!reference.startsWith("FLK_")) return json({ ok: false, error: "bad_reference" }, 400);
      const { data: j } = await sb.from("flockr_joins").select("*").eq("ref", reference).maybeSingle();
      if (!j) return json({ ok: false, error: "not_found" }, 404);
      if (j.member_id) { const { data: m } = await sb.from("flockr_members").select("token").eq("id", j.member_id).single(); return json({ ok: true, url: url(m!.token) }); }
      const r = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${PAYSTACK}` } });
      const v = await r.json().catch(() => ({}));
      if (!v?.status || v?.data?.status !== "success" || Number(v.data.amount) < j.amount * 100 || (v.data.currency && v.data.currency !== "NGN")) return json({ ok: false, error: "unpaid" });
      const m = await member(j.group_id, j.name, j.email, j.phone);
      // the page and Paystack both call this, so only the first one counts the code
      const { data: first } = await sb.from("flockr_joins").update({ member_id: m.id, paid_at: new Date().toISOString() }).eq("ref", reference).is("paid_at", null).select("ref");
      if (first?.length && j.code) { await sb.rpc("fk_code_use", { p_code: j.code, p_member: m.id }); await sb.from("flockr_members").update({ join_code: j.code }).eq("id", m.id); }
      return json({ ok: true, url: url(m.token) });
    }
    return json({ ok: false, error: "action" }, 400);
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "server" }, 500);
  }
});
