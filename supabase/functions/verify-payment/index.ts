/*
 * verify-payment — server-side payment gate.
 *
 * Only this function (running with service_role) can move a challenger from
 * payment_status='pending' to 'paid' or 'free'. Anon clients are blocked by
 * a trigger on public.challengers.
 *
 * Methods:
 *   - { method:"paystack",    challenger_id, reference, access_code? }
 *     Verifies the reference with Paystack's /transaction/verify API using
 *     the server-side secret key. Amount must be >= expected (tier price,
 *     discounted if a partial access_code is supplied and valid).
 *   - { method:"access_code", challenger_id, access_code }
 *     Only 100%-discount codes. Verified against public.access_codes.
 *   - { method:"transfer_start", challenger_id, email, access_code? }
 *     Creates a Paystack "Pay with Transfer" charge (a temporary bank account
 *     that lasts 30 minutes) for the tier price. The client shows the account,
 *     then polls method:"paystack" with the returned reference. The
 *     paystack-webhook function also confirms it if the page is closed.
 *
 * Required env vars:
 *   - SUPABASE_URL
 *   - SUPABASE_SERVICE_ROLE_KEY
 *   - PAYSTACK_SECRET_KEY
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PAYSTACK_SECRET_KEY = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";

const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

// Tier prices in kobo — must match PRICES in js/config.js.
const PRICES: Record<number, number> = { 7: 850000, 15: 1500000, 30: 5000000, 90: 15000000 }; // 7 retired; kept for old unpaid signups

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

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

interface AccessCodeRow {
  id: string;
  code: string;
  discount_percent: number | null;
  max_uses: number | null;
  times_used: number | null;
  valid_until: string | null;
  active: boolean | null;
  tier: number | null;
  grant_status: string | null;
  comp_amount: number | null;
}

async function loadAccessCode(code: string): Promise<
  { ok: true; row: AccessCodeRow } | { ok: false; error: string }
> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { ok: false, error: "missing_code" };

  const { data, error } = await sb
    .from("access_codes")
    .select("*")
    .eq("code", normalized)
    .eq("active", true)
    .maybeSingle();

  if (error || !data) return { ok: false, error: "invalid_code" };

  const row = data as AccessCodeRow;
  if (row.valid_until && new Date(row.valid_until).getTime() < Date.now()) {
    return { ok: false, error: "expired_code" };
  }
  if ((row.max_uses ?? 0) > 0 && (row.times_used ?? 0) >= (row.max_uses ?? 0)) {
    return { ok: false, error: "code_exhausted" };
  }
  return { ok: true, row };
}

async function incrementCodeUsage(row: AccessCodeRow) {
  await sb
    .from("access_codes")
    .update({ times_used: (row.times_used ?? 0) + 1 })
    .eq("id", row.id);
}

/* Insert a Day-1 Genie welcome message into the challenger's chat, but only
   if they don't already have one from genie. Safe to call repeatedly. */
async function ensureWelcomeMessage(challengerId: string, name: string | null) {
  try {
    const { data: existing } = await sb
      .from("chat_messages")
      .select("id")
      .eq("challenger_id", challengerId)
      .eq("sender", "genie")
      .limit(1)
      .maybeSingle();
    if (existing) return;
    const first = (name || "Challenger").split(" ")[0] || "Challenger";
    const message = `${first}, you're in. The grid is yours now. I read every upload personally — text, photo, voice, link. Upload your first proof today and let's get this thing moving.`;
    await sb.from("chat_messages").insert({
      challenger_id: challengerId,
      sender: "genie",
      message,
    });
  } catch (e) {
    console.error("welcome message insert failed:", e);
  }
}

/* Paystack "Pay with Transfer": a temporary account number for one payment. */
async function startTransfer(email: string, amount: number, reference: string, metadata: Record<string, unknown>) {
  const expires = new Date(Date.now() + 30 * 60_000).toISOString();
  try {
    const r = await fetch("https://api.paystack.co/charge", {
      method: "POST",
      headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ email, amount: String(amount), reference, metadata, bank_transfer: { account_expires_at: expires } }),
    });
    const v = await r.json().catch(() => ({}));
    const d = (v?.data ?? {}) as Record<string, any>;
    if (!r.ok || v?.status !== true || !d.account_number) {
      console.error("transfer_start failed", r.status, JSON.stringify(v).slice(0, 300));
      return { ok: false as const, error: "transfer_unavailable" };
    }
    return { ok: true as const, reference, amount, account_number: String(d.account_number), account_name: String(d.account_name ?? ""),
      bank: String(d.bank?.name ?? d.bank_name ?? ""), expires_at: String(d.account_expires_at ?? expires) };
  } catch (e) {
    console.error("transfer_start error", e);
    return { ok: false as const, error: "transfer_unavailable" };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return json({ ok: false, error: "invalid_body" }, 400);
  }

  const challenger_id = typeof payload.challenger_id === "string" ? payload.challenger_id : "";
  const method = typeof payload.method === "string" ? payload.method : "";
  const reference = typeof payload.reference === "string" ? payload.reference : "";
  const accessCodeInput =
    typeof payload.access_code === "string" ? payload.access_code : "";

  if (!challenger_id) return json({ ok: false, error: "missing_challenger_id" }, 400);

  // Load challenger record — it must already exist (client creates it during onboarding).
  const { data: challenger, error: cErr } = await sb
    .from("challengers")
    .select("id, duration, payment_status, name")
    .eq("id", challenger_id)
    .maybeSingle();

  if (cErr || !challenger) return json({ ok: false, error: "challenger_not_found" }, 404);

  // Idempotent short-circuit — already verified.
  if (challenger.payment_status === "paid" || challenger.payment_status === "free") {
    return json({ ok: true, status: challenger.payment_status, already: true });
  }

  const tierPrice = PRICES[challenger.duration as number];
  if (!tierPrice) return json({ ok: false, error: "invalid_tier" }, 400);

  /* ───────────────────────── ACCESS CODE (100%) ─────────────────────────
     A 100%-discount code lands here. Whether the seat should count as
     FREE (no revenue) or PAID (comped seat that shows up in analytics /
     the admin dashboard alongside real Paystack customers) is decided
     by access_codes.grant_status:
       - 'free' (default): payment_status='free', amount_paid=0,
         payment_ref='FREE_<ts>'.
       - 'paid'          : payment_status='paid',
         amount_paid = access_codes.comp_amount ?? tierPrice,
         payment_ref='COMP_<ts>'.
     Either way the client gets the resolved {status, amount, ref} back
     so it can populate completePayment consistently. */
  if (method === "access_code") {
    const codeRes = await loadAccessCode(accessCodeInput);
    if (!codeRes.ok) return json({ ok: false, error: codeRes.error }, 400);
    if ((codeRes.row.discount_percent ?? 0) !== 100) {
      return json({ ok: false, error: "not_full_discount" }, 400);
    }

    await incrementCodeUsage(codeRes.row);

    const grantStatus = (codeRes.row.grant_status === "paid") ? "paid" : "free";
    const ts = Date.now();
    const grantRef = grantStatus === "paid" ? `COMP_${ts}` : `FREE_${ts}`;
    const grantAmount = grantStatus === "paid"
      ? (typeof codeRes.row.comp_amount === "number" && codeRes.row.comp_amount > 0
          ? codeRes.row.comp_amount
          : tierPrice)
      : 0;

    const { error: upErr } = await sb
      .from("challengers")
      .update({
        payment_status: grantStatus,
        payment_ref: grantRef,
        amount_paid: grantAmount,
        access_code: codeRes.row.code,
      })
      .eq("id", challenger_id);

    if (upErr) return json({ ok: false, error: "update_failed" }, 500);
    await ensureWelcomeMessage(challenger_id, (challenger as { name?: string }).name ?? null);
    return json({ ok: true, status: grantStatus, amount: grantAmount, ref: grantRef });
  }

  /* ─────────────── CARD / OTHER (start): a server-issued reference ─────────────── */
  if (method === "card_start") {
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    const g = await checkoutGate(req, "accountability", email, payload.cf_token);
    if (g) return json({ ok: false, error: g }, g === "too_many" ? 429 : 403);
    return json({ ok: true, reference: "OIWG_" + Date.now() + "_" + crypto.randomUUID().replace(/-/g, "").slice(0, 6) });
  }

  /* ─────────────────────── PAY WITH TRANSFER (start) ─────────────────────── */
  if (method === "transfer_start") {
    { const g = await checkoutGate(req, "accountability", typeof payload.email === "string" ? payload.email : "", payload.cf_token); if (g) return json({ ok: false, error: g }, g === "too_many" ? 429 : 403); }
    if (!PAYSTACK_SECRET_KEY) return json({ ok: false, error: "server_misconfigured" }, 500);
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ ok: false, error: "bad_email" }, 400);
    let amount = tierPrice;
    if (accessCodeInput) {
      const codeRes = await loadAccessCode(accessCodeInput);
      if (!codeRes.ok) return json({ ok: false, error: codeRes.error }, 400);
      const pct = codeRes.row.discount_percent ?? 0;
      if (pct <= 0 || pct >= 100) return json({ ok: false, error: "invalid_code" }, 400);
      amount = Math.round(tierPrice * (1 - pct / 100));
    }
    const ref = "OIWG_" + Date.now() + "_" + crypto.randomUUID().replace(/-/g, "").slice(0, 6);
    const t = await startTransfer(email, amount, ref, { challenger_id, kind: "challenge", ...(accessCodeInput ? { access_code: accessCodeInput } : {}) });
    if (!t.ok) return json(t, 502);
    return json(t);
  }

  /* ───────────────────────────── PAYSTACK ─────────────────────────────── */
  if (method === "paystack") {
    if (!PAYSTACK_SECRET_KEY) {
      return json({ ok: false, error: "server_misconfigured" }, 500);
    }
    if (!reference) return json({ ok: false, error: "missing_reference" }, 400);

    // If a partial-discount code is attached, resolve it to compute expected amount.
    let expectedAmount = tierPrice;
    let appliedCode: AccessCodeRow | null = null;
    if (accessCodeInput) {
      const codeRes = await loadAccessCode(accessCodeInput);
      if (!codeRes.ok) return json({ ok: false, error: codeRes.error }, 400);
      const pct = codeRes.row.discount_percent ?? 0;
      if (pct < 0 || pct > 100) return json({ ok: false, error: "invalid_code" }, 400);
      // 100% codes should go through method="access_code" — reject here.
      if (pct === 100) return json({ ok: false, error: "use_access_code_method" }, 400);
      expectedAmount = Math.round(tierPrice * (1 - pct / 100));
      appliedCode = codeRes.row;
    }

    // Verify the transaction with Paystack.
    let verifyData: Record<string, unknown>;
    try {
      const verifyRes = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        { headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}` } },
      );
      if (!verifyRes.ok) {
        return json({ ok: false, error: "paystack_verify_http_" + verifyRes.status }, 502);
      }
      verifyData = await verifyRes.json();
    } catch {
      return json({ ok: false, error: "paystack_verify_network" }, 502);
    }

    const tx = (verifyData as { data?: Record<string, unknown> }).data;
    const verifyOk = (verifyData as { status?: boolean }).status === true;
    if (!verifyOk || !tx || tx.status !== "success") {
      return json({ ok: false, error: "payment_not_successful" }, 400);
    }

    const txAmount = typeof tx.amount === "number" ? tx.amount : -1;
    if (txAmount < expectedAmount) {
      return json(
        { ok: false, error: "amount_mismatch", expected: expectedAmount, got: txAmount },
        400,
      );
    }
    if (tx.currency && tx.currency !== "NGN") {
      return json({ ok: false, error: "currency_mismatch" }, 400);
    }

    // Guard against reference reuse: if another challenger already claims this ref, reject.
    const { data: dupe } = await sb
      .from("challengers")
      .select("id")
      .eq("payment_ref", reference)
      .neq("id", challenger_id)
      .maybeSingle();
    if (dupe) return json({ ok: false, error: "reference_already_used" }, 400);

    if (appliedCode) await incrementCodeUsage(appliedCode);

    const { error: upErr } = await sb
      .from("challengers")
      .update({
        payment_status: "paid",
        payment_ref: reference,
        amount_paid: txAmount,
        access_code: appliedCode?.code ?? null,
      })
      .eq("id", challenger_id);

    if (upErr) return json({ ok: false, error: "update_failed" }, 500);
    await ensureWelcomeMessage(challenger_id, (challenger as { name?: string }).name ?? null);
    return json({ ok: true, status: "paid", amount: txAmount, ref: reference });
  }

  return json({ ok: false, error: "unknown_method" }, 400);
});
