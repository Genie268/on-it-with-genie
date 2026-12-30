/* Flockr copy of admin-api, made by tools/make-flockr.py */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ADMIN_SECRET = Deno.env.get("ADMIN_SECRET") ?? "";
const PUSH_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/fk-send-push`;

const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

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

/* ── Token verification ─────────────────────────────────────────────── */

const enc = new TextEncoder();

async function deriveKey(): Promise<CryptoKey> {
  const material = enc.encode("oiwg-admin-session:" + SUPABASE_SERVICE_ROLE_KEY);
  return crypto.subtle.importKey("raw", material, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function verifyToken(token: string): Promise<boolean> {
  if (!token || !token.includes(".")) return false;
  const [payloadB64, sigB64] = token.split(".");
  if (!payloadB64 || !sigB64) return false;
  try {
    const key = await deriveKey();
    const sigBytes = Uint8Array.from(atob(sigB64), (c) => c.charCodeAt(0));
    const valid = await crypto.subtle.verify("HMAC", key, sigBytes, enc.encode(payloadB64));
    if (!valid) return false;
    const payload = JSON.parse(atob(payloadB64));
    if (payload.exp && payload.exp < Date.now() / 1000) return false;
    return true;
  } catch {
    return false;
  }
}

/* ── Action handlers ────────────────────────────────────────────────── */

type P = Record<string, unknown>;

async function loadData() {
  const { data: challengers } = await sb.from("fk_challengers").select("*").eq("removed", false).order("created_at", { ascending: false });
  if (!challengers?.length) return { ok: true, challengers: [], uploads: [], energy_logs: [], goals: [] };
  const ids = challengers.map((c: P) => c.id);
  const { data: uploads } = await sb.from("fk_uploads").select("*").in("challenger_id", ids);
  const { data: energy_logs } = await sb.from("fk_energy_logs").select("*").in("challenger_id", ids);
  const { data: daily_plans } = await sb.from("fk_daily_plans").select("*").in("challenger_id", ids);
  const { data: push_subs } = await sb.from("fk_push_subscriptions").select("challenger_id,is_active").in("challenger_id", ids);
  const { data: reminder_logs } = await sb.from("fk_reminder_logs").select("challenger_id,sent_date,slot").gte("sent_date", new Date(Date.now() - 3 * 86400000).toISOString().split("T")[0]).order("sent_date", { ascending: false });
  /* Multi-goal (30-day Intensive) support — the admin UI needs to know
     about slot-2 goals to render a second goal card / attribute uploads
     to the right goal per challenger. */
  const { data: goals } = await sb.from("fk_goals").select("*").in("challenger_id", ids).order("slot", { ascending: true });
  return { ok: true, challengers, uploads: uploads ?? [], energy_logs: energy_logs ?? [], daily_plans: daily_plans ?? [], push_subs: push_subs ?? [], reminder_logs: reminder_logs ?? [], goals: goals ?? [] };
}

async function loadMessages() {
  const { data: msgs } = await sb.from("fk_chat_messages").select("*").order("created_at", { ascending: false }).limit(50);
  const { data: unread } = await sb.from("fk_chat_messages").select("id,challenger_id").eq("sender", "challenger").is("read_at", null);
  return { ok: true, messages: msgs ?? [], unread: unread ?? [] };
}

async function getThread(p: P) {
  const uid = p.challenger_id as string;
  if (!uid) return { ok: false, error: "missing_challenger_id" };
  const { data: msgs } = await sb.from("fk_chat_messages").select("*").eq("challenger_id", uid).order("created_at", { ascending: true });
  return { ok: true, messages: msgs ?? [] };
}

async function sendMessage(p: P) {
  const uid = p.challenger_id as string;
  const message = (p.message as string) ?? "";
  const voice_url = (p.voice_url as string) || null;
  const reply_to_id = (p.reply_to_id as string) || null;
  if (!uid) return { ok: false, error: "missing_challenger_id" };
  const { error } = await sb.from("fk_chat_messages").insert({
    challenger_id: uid, sender: "genie", message, voice_url, reply_to_id,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

async function markRead(p: P) {
  const uid = p.challenger_id as string;
  if (!uid) return { ok: false, error: "missing_challenger_id" };
  await sb.from("fk_chat_messages")
    .update({ read_at: new Date().toISOString() })
    .eq("challenger_id", uid)
    .eq("sender", "challenger")
    .is("read_at", null);
  return { ok: true };
}

async function deleteMsg(p: P) {
  const id = p.message_id as string;
  if (!id) return { ok: false, error: "missing_message_id" };
  await sb.from("fk_chat_messages").delete().eq("id", id);
  return { ok: true };
}

async function changePin(p: P) {
  const newPin = typeof p.new_pin === "string" ? p.new_pin.trim() : "";
  if (!newPin || newPin.length < 4) return { ok: false, error: "pin_too_short" };
  await sb.from("app_settings").upsert({ key: "admin_pin", value: newPin }, { onConflict: "key" });
  return { ok: true };
}





/* Admin toggle for the witnesses (accountability partners) feature.
   Flips challengers.witnesses_enabled; the dashboard row only appears for
   challengers who have it on. */
async function toggleWitnesses(p: P) {
  const uid = typeof p.challenger_id === "string" ? p.challenger_id : "";
  const on = p.enabled === true;
  if (!uid) return { ok: false, error: "missing_challenger" };
  const { error } = await sb.from("fk_challengers").update({ witnesses_enabled: on }).eq("id", uid);
  if (error) return { ok: false, error: "update_failed" };
  return { ok: true, witnesses_enabled: on };
}

async function saveReviewNote(p: P) {
  const uid = p.challenger_id as string;
  const dayNum = p.day_number as number;
  const goalId = typeof p.goal_id === "string" ? p.goal_id : null;
  const note = typeof p.note === "string" ? p.note.trim() : "";
  if (!uid || !dayNum) return { ok: false, error: "missing_params" };
  /* .single() throws once a challenger has two goals sharing the same
     day_number (one upload row per goal). Filter by goal_id when given,
     otherwise fall back to the first matching row via .limit(1). */
  let q = sb.from("fk_uploads").select("id,review_note").eq("challenger_id", uid).eq("day_number", dayNum);
  if (goalId) q = q.eq("goal_id", goalId);
  const { data: rows } = await q.order("created_at", { ascending: true }).limit(1);
  const existing = rows?.[0];
  if (!existing) return { ok: false, error: "upload_not_found" };
  const prevNote = (existing as { review_note?: string | null }).review_note ?? "";
  await sb.from("fk_uploads").update({ review_note: note || null, reviewed: true, reviewed_at: new Date().toISOString() }).eq("id", existing.id);
  /* Mirror the review note into the chat so the challenger actually sees it
     (the upload-detail view is easy to miss). Only post when the note text
     actually changes — avoid spamming chat on re-saves of identical notes. */
  if (note && note !== prevNote) {
    try {
      await sb.from("fk_chat_messages").insert({
        challenger_id: uid,
        sender: "genie",
        message: `On Day ${dayNum}: ${note}`,
      });
    } catch (e) {
      console.error("chat mirror of review note failed:", e);
    }
  }
  return { ok: true };
}

async function toggleReviewed(p: P) {
  const uid = p.challenger_id as string;
  const dayNum = p.day_number as number;
  const goalId = typeof p.goal_id === "string" ? p.goal_id : null;
  if (!uid || !dayNum) return { ok: false, error: "missing_params" };
  let q = sb.from("fk_uploads").select("id,reviewed").eq("challenger_id", uid).eq("day_number", dayNum);
  if (goalId) q = q.eq("goal_id", goalId);
  const { data: rows } = await q.order("created_at", { ascending: true }).limit(1);
  const existing = rows?.[0];
  if (!existing) return { ok: false, error: "upload_not_found" };
  const newState = !existing.reviewed;
  await sb.from("fk_uploads").update({ reviewed: newState, reviewed_at: new Date().toISOString() }).eq("id", existing.id);
  return { ok: true, reviewed: newState };
}

async function markAllReviewed(p: P) {
  const items = p.items as Array<{ challenger_id: string; day_number: number }>;
  if (!items?.length) return { ok: true, count: 0 };
  let count = 0;
  for (const item of items) {
    try {
      /* A single (challenger_id, day_number) can now hold one upload row
         PER GOAL for multi-goal challengers, so mark every matching row —
         not just the first one .single() used to grab. */
      const { data: rows } = await sb.from("fk_uploads").select("id").eq("challenger_id", item.challenger_id).eq("day_number", item.day_number);
      if (rows?.length) {
        const ids = rows.map((r: { id: string }) => r.id);
        await sb.from("fk_uploads").update({ reviewed: true, reviewed_at: new Date().toISOString() }).in("id", ids);
        count += ids.length;
      }
    } catch { /* skip */ }
  }
  return { ok: true, count };
}

async function deleteChallenger(p: P) {
  const uid = p.challenger_id as string;
  if (!uid) return { ok: false, error: "missing_challenger_id" };
  const tables = ["fk_uploads", "fk_energy_logs", "fk_chat_messages", "fk_push_subscriptions", "fk_genie_messages", "fk_daily_plans"];
  for (const t of tables) {
    await sb.from(t).delete().eq("challenger_id", uid);
  }
  await sb.from("fk_challengers").delete().eq("id", uid);
  return { ok: true };
}


async function loadAnalytics() {
  const { data } = await sb.from("fk_analytics_events").select("event_type,event_data,created_at").order("created_at", { ascending: false }).limit(500);
  return { ok: true, events: data ?? [] };
}

async function healthCheck() {
  const tables = ["fk_challengers", "fk_uploads", "fk_chat_messages", "fk_analytics_events"];
  const counts: Record<string, number> = {};
  for (const t of tables) {
    const { count } = await sb.from(t).select("*", { count: "exact", head: true });
    counts[t] = count ?? 0;
  }
  let storageFiles = 0;
  try {
    const { data: folders } = await sb.storage.from("uploads").list("", { limit: 100 });
    if (folders) {
      for (const f of folders) {
        if (f.id) { storageFiles++; continue; }
        const { data: files } = await sb.storage.from("uploads").list(f.name, { limit: 500 });
        storageFiles += (files ?? []).length;
      }
    }
  } catch { /* ignore */ }
  return { ok: true, counts, storageFiles };
}

async function sendPush(p: P) {
  if (!ADMIN_SECRET) return { ok: false, error: "push_not_configured" };
  const payload: P = {
    type: p.push_type ?? "personal",
    title: p.title ?? "",
    body: p.body ?? "",
    url: "/flockr",
  };
  if (p.challenger_id) payload.challenger_id = p.challenger_id;
  try {
    const res = await fetch(PUSH_FUNCTION_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${ADMIN_SECRET}` },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    return { ok: true, ...data };
  } catch {
    return { ok: false, error: "push_failed" };
  }
}

async function adjustStartDate(p: P) {
  const uid = p.challenger_id as string;
  const newDate = p.start_date as string;
  if (!uid || !newDate) return { ok: false, error: "missing_fields" };
  const { error } = await sb.from("fk_challengers").update({ start_date: newDate }).eq("id", uid);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

async function updateChallenger(p: P) {
  const uid = p.challenger_id as string;
  if (!uid) return { ok: false, error: "missing_challenger_id" };
  const updates: Record<string, unknown> = {};
  if (typeof p.name === "string" && p.name.trim()) updates.name = p.name.trim();
  if (typeof p.email === "string") updates.email = p.email.trim() || null;
  if (typeof p.phone === "string") updates.phone = p.phone.trim() || null;
  if (typeof p.goal_raw === "string") updates.goal_raw = p.goal_raw.trim();
  if (typeof p.goal_summary === "string") updates.goal_summary = p.goal_summary.trim();
  if (typeof p.proof_description === "string") updates.proof_description = p.proof_description.trim();
  if (typeof p.threat === "string") updates.threat = p.threat.trim();
  if (Object.keys(updates).length === 0) return { ok: false, error: "no_fields" };
  const { error } = await sb.from("fk_challengers").update(updates).eq("id", uid);
  if (error) return { ok: false, error: error.message };
  /* goal_raw/goal_summary/proof_description/threat are mirrored onto the
     challenger's slot-1 goal row by a DB trigger, but only at signup
     (INSERT) — an edit here would otherwise drift from what switchGoal(1)
     shows a multi-goal challenger who switches back to goal 1. */
  const goalFields: Record<string, unknown> = {};
  if (typeof p.goal_raw === "string") goalFields.goal_raw = p.goal_raw.trim();
  if (typeof p.goal_summary === "string") goalFields.goal_summary = p.goal_summary.trim();
  if (typeof p.proof_description === "string") goalFields.proof_description = p.proof_description.trim();
  if (typeof p.threat === "string") goalFields.threat = p.threat.trim();
  if (Object.keys(goalFields).length > 0) {
    try { await sb.from("fk_goals").update(goalFields).eq("challenger_id", uid).eq("slot", 1); } catch { /* best-effort mirror */ }
  }
  return { ok: true };
}

async function triggerReminders(p: P) {
  const forceSlot = typeof p.force_slot === "number" ? p.force_slot : null;
  const url = `${SUPABASE_URL}/functions/v1/fk-send-reminders`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(forceSlot ? { force_slot: forceSlot } : {}),
    });
    const data = await res.json();
    return { ok: true, ...data };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

async function loadNotifData() {
  const { data: challengers } = await sb.from("fk_challengers").select("id,name,status,payment_status").order("name");
  const cIds = (challengers ?? []).map((c: P) => c.id);
  const { data: subs } = await sb.from("fk_push_subscriptions").select("challenger_id,is_active").in("challenger_id", cIds);
  const { data: logs } = await sb.from("fk_reminder_logs").select("*").gte("sent_date", new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0]).order("sent_date", { ascending: false });
  return { ok: true, challengers: challengers ?? [], push_subs: subs ?? [], reminder_logs: logs ?? [] };
}

async function loadCodes() {
  const { data } = await sb.from("flockr_codes").select("code,used_by,created_at").order("created_at", { ascending: false });
  return { ok: true, codes: (data ?? []).map((c: P) => ({ id: c.code, code: c.code, discount_percent: 100, max_uses: 1, times_used: c.used_by ? 1 : 0, active: true, grant_status: "free" })) };
}
async function createCode(p: P) {
  const code = String(p.code ?? "").trim().toUpperCase().replace(/\s+/g, "").slice(0, 40);
  if (code.length < 4) return { ok: false, error: "Use at least 4 letters or numbers" };
  const { data: g } = await sb.from("flockr_groups").select("id").neq("code", "PRACTICE").order("starts_on", { ascending: false }).limit(1).single();
  const { error } = await sb.from("flockr_codes").insert({ code, group_id: g!.id });
  return error ? { ok: false, error: "That code already exists" } : { ok: true };
}
async function deleteCode(p: P) {
  await sb.from("flockr_codes").delete().eq("code", String(p.id ?? "")).is("used_by", null);
  return { ok: true };
}
/* lets the admin page read Flockr's private tables for a day */
async function session() {
  await sb.from("fk_admin_sessions").delete().lt("expires_at", new Date().toISOString());
  const { data } = await sb.from("fk_admin_sessions").insert({}).select("token").single();
  return { ok: true, session: data?.token };
}
async function setAccess(p: P) {
  const { data } = await sb.from("public_settings").select("value").eq("key", "flockr_app").single();
  const v = { ...(data?.value as P) };
  if (typeof p.open === "boolean") v.open = p.open;
  if (typeof p.signups === "boolean") v.signups = p.signups;
  const { error } = await sb.from("public_settings").update({ value: v, updated_at: new Date().toISOString() }).eq("key", "flockr_app");
  return error ? { ok: false, error: error.message } : { ok: true, access: v };
}

/* ── Router ─────────────────────────────────────────────────────────── */

const ACTIONS: Record<string, (p: P) => Promise<P>> = {
  load_data: loadData,
  session,
  set_access: setAccess,
  load_messages: loadMessages,
  get_thread: getThread,
  send_message: sendMessage,
  mark_read: markRead,
  delete_message: deleteMsg,
  change_pin: changePin,
  load_codes: loadCodes,
  create_code: createCode,
  delete_code: deleteCode,
  save_review_note: saveReviewNote,
  toggle_reviewed: toggleReviewed,
  mark_all_reviewed: markAllReviewed,
  toggle_witnesses: toggleWitnesses,
  delete_challenger: deleteChallenger,
  load_analytics: loadAnalytics,
  health_check: healthCheck,
  send_push: sendPush,
  adjust_start_date: adjustStartDate,
  update_challenger: updateChallenger,
  trigger_reminders: triggerReminders,
  load_notif_data: loadNotifData,
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);

  let body: P;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "invalid_body" }, 400);
  }

  const token = typeof body.token === "string" ? body.token : "";
  const action = typeof body.action === "string" ? body.action : "";

  if (!token) return json({ ok: false, error: "missing_token" }, 401);
  if (!action) return json({ ok: false, error: "missing_action" }, 400);

  const valid = await verifyToken(token);
  if (!valid) return json({ ok: false, error: "invalid_or_expired_token" }, 401);

  const handler = ACTIONS[action];
  if (!handler) return json({ ok: false, error: "unknown_action" }, 400);

  try {
    const result = await handler(body);
    const status = result.ok ? 200 : 400;
    return json(result, status);
  } catch (e) {
    return json({ ok: false, error: (e as Error).message ?? "internal_error" }, 500);
  }
});
