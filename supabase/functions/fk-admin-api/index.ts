/* Flockr admin: the same actions as admin-api, on Flockr's own tables (fk_*). Same PIN and session as the main admin. */
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3";
const E = (k: string) => Deno.env.get(k) ?? "";
const KEY = E("SUPABASE_SERVICE_ROLE_KEY");
const sb = createClient(E("SUPABASE_URL"), KEY, { auth: { persistSession: false } });
const subj = E("VAPID_SUBJECT");
webpush.setVapidDetails(subj.startsWith("mailto:") ? subj : "mailto:oboeugene@gmail.com", E("VAPID_PUBLIC_KEY"), E("VAPID_PRIVATE_KEY"));
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
const enc = new TextEncoder();
// deno-lint-ignore no-explicit-any
type P = Record<string, any>;

async function signedIn(token: string): Promise<boolean> {
  try {
    const [body, sig] = token.split(".");
    const key = await crypto.subtle.importKey("raw", enc.encode("oiwg-admin-session:" + KEY), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("HMAC", key, Uint8Array.from(atob(sig), (c) => c.charCodeAt(0)), enc.encode(body))) return false;
    const p = JSON.parse(atob(body));
    return !!p.exp && p.exp > Date.now() / 1000;
  } catch { return false; }
}
const now = () => new Date().toISOString();
const day = (n: number) => new Date(Date.now() - n * 86400000).toISOString().split("T")[0];
const all = async (t: string, cols = "*") => (await sb.from(t).select(cols)).data ?? [];
const done = (error: { message: string } | null, more: P = {}) => error ? { ok: false, error: error.message } : { ok: true, ...more };

async function push(rows: P[], msg: P) {
  let sent = 0, failed = 0; const dead: string[] = [];
  const payload = JSON.stringify({ url: "/flockr", tag: "flockr", ...msg });
  await Promise.all(rows.map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload); sent++; }
    catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) dead.push(s.endpoint); failed++; }
  }));
  if (dead.length) await sb.from("fk_push_subscriptions").update({ is_active: false }).in("endpoint", dead);
  return { sent, failed };
}
/* the upload(s) for one person and day, one row per goal */
const ups = (p: P) => { let q = sb.from("fk_uploads").select("id,reviewed,review_note").eq("challenger_id", p.challenger_id).eq("day_number", p.day_number); if (p.goal_id) q = q.eq("goal_id", p.goal_id); return q.order("created_at"); };

const A: Record<string, (p: P) => Promise<P>> = {
  /* lets the admin page read Flockr's private tables for a day */
  async session() {
    await sb.from("fk_admin_sessions").delete().lt("expires_at", now());
    const { data } = await sb.from("fk_admin_sessions").insert({}).select("token").single();
    return { ok: true, session: data?.token };
  },
  async set_access(p) {
    const { data } = await sb.from("public_settings").select("value").eq("key", "flockr_app").single();
    const v: P = { ...data?.value };
    for (const k of ["open", "signups"]) if (typeof p[k] === "boolean") v[k] = p[k];
    return done((await sb.from("public_settings").update({ value: v, updated_at: now() }).eq("key", "flockr_app")).error);
  },
  async load_data() {
    const { data: challengers } = await sb.from("fk_challengers").select("*").eq("removed", false).order("created_at", { ascending: false });
    const [uploads, energy_logs, daily_plans, push_subs, goals, r] = await Promise.all([all("fk_uploads"), all("fk_energy_logs"), all("fk_daily_plans"), all("fk_push_subscriptions", "challenger_id,is_active"),
      sb.from("fk_goals").select("*").order("slot").then((x) => x.data ?? []), sb.from("fk_reminder_logs").select("challenger_id,sent_date,slot").gte("sent_date", day(3)).order("sent_date", { ascending: false })]);
    return { ok: true, challengers: (challengers ?? []).map(({ token: _t, ...c }) => c), uploads, energy_logs, daily_plans, push_subs, goals, reminder_logs: r.data ?? [] };
  },
  async load_messages() {
    const { data: messages } = await sb.from("fk_chat_messages").select("*").order("created_at", { ascending: false }).limit(50);
    const { data: unread } = await sb.from("fk_chat_messages").select("id,challenger_id").eq("sender", "challenger").is("read_at", null);
    return { ok: true, messages: messages ?? [], unread: unread ?? [] };
  },
  async get_thread(p) { return { ok: true, messages: (await sb.from("fk_chat_messages").select("*").eq("challenger_id", p.challenger_id).order("created_at")).data ?? [] }; },
  async send_message(p) { return done((await sb.from("fk_chat_messages").insert({ challenger_id: p.challenger_id, sender: "genie", message: p.message ?? "", voice_url: p.voice_url || null, reply_to_id: p.reply_to_id || null })).error); },
  async mark_read(p) { return done((await sb.from("fk_chat_messages").update({ read_at: now() }).eq("challenger_id", p.challenger_id).eq("sender", "challenger").is("read_at", null)).error); },
  async delete_message(p) { return done((await sb.from("fk_chat_messages").delete().eq("id", p.message_id)).error); },
  async change_pin(p) {
    const pin = String(p.new_pin ?? "").trim(); if (pin.length < 4) return { ok: false, error: "pin_too_short" };
    return done((await sb.from("app_settings").upsert({ key: "admin_pin", value: pin }, { onConflict: "key" })).error);
  },
  async load_codes() {
    const { data } = await sb.from("flockr_codes").select("code,used_by").order("created_at", { ascending: false });
    return { ok: true, codes: (data ?? []).map((c) => ({ id: c.code, code: c.code, discount_percent: 100, max_uses: 1, times_used: c.used_by ? 1 : 0, active: true, grant_status: "free" })) };
  },
  async create_code(p) {
    const code = String(p.code ?? "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 40);
    if (code.length < 4) return { ok: false, error: "Use at least 4 letters or numbers" };
    const { data: g } = await sb.from("flockr_groups").select("id").neq("code", "PRACTICE").order("starts_on", { ascending: false }).limit(1).single();
    return (await sb.from("flockr_codes").insert({ code, group_id: g!.id })).error ? { ok: false, error: "That code already exists" } : { ok: true };
  },
  async delete_code(p) { return done((await sb.from("flockr_codes").delete().eq("code", String(p.id ?? "")).is("used_by", null)).error); },
  async save_review_note(p) {
    const note = String(p.note ?? "").trim(), u = (await ups(p)).data?.[0]; if (!u) return { ok: false, error: "upload_not_found" };
    await sb.from("fk_uploads").update({ review_note: note || null, reviewed: true, reviewed_at: now() }).eq("id", u.id);
    if (note && note !== (u.review_note ?? "")) await sb.from("fk_chat_messages").insert({ challenger_id: p.challenger_id, sender: "genie", message: `On Day ${p.day_number}: ${note}` });
    return { ok: true };
  },
  async toggle_reviewed(p) {
    const u = (await ups(p)).data?.[0]; if (!u) return { ok: false, error: "upload_not_found" };
    return done((await sb.from("fk_uploads").update({ reviewed: !u.reviewed, reviewed_at: now() }).eq("id", u.id)).error, { reviewed: !u.reviewed });
  },
  async mark_all_reviewed(p) {
    let count = 0;
    for (const i of p.items ?? []) { const { data } = await sb.from("fk_uploads").update({ reviewed: true, reviewed_at: now() }).eq("challenger_id", i.challenger_id).eq("day_number", i.day_number).select("id"); count += data?.length ?? 0; }
    return { ok: true, count };
  },
  async toggle_witnesses(p) { return done((await sb.from("fk_challengers").update({ witnesses_enabled: p.enabled === true }).eq("id", p.challenger_id)).error, { witnesses_enabled: p.enabled === true }); },
  /* closes the person's profile; nothing is erased, so a mistake can be undone */
  async delete_challenger(p) { return done((await sb.from("fk_challengers").update({ removed: true }).eq("id", p.challenger_id)).error); },
  async load_analytics() { return { ok: true, events: (await sb.from("fk_analytics_events").select("event_type,event_data,created_at").order("created_at", { ascending: false }).limit(500)).data ?? [] }; },
  async health_check() {
    const counts: P = {};
    for (const t of ["challengers", "uploads", "chat_messages", "analytics_events"]) counts[t] = (await sb.from("fk_" + t).select("*", { count: "exact", head: true })).count ?? 0;
    return { ok: true, counts, storageFiles: 0 };
  },
  async send_push(p) {
    let q = sb.from("fk_push_subscriptions").select("endpoint,p256dh,auth").eq("is_active", true).eq("role", "challenger");
    if (p.push_type !== "broadcast") { if (!p.challenger_id) return { ok: false, error: "missing_challenger_id" }; q = q.eq("challenger_id", p.challenger_id); }
    return { ok: true, ...await push((await q).data ?? [], { title: p.title ?? "Flockr", body: p.body ?? "" }) };
  },
  async adjust_start_date(p) { return done((await sb.from("fk_challengers").update({ start_date: p.start_date }).eq("id", p.challenger_id)).error); },
  async update_challenger(p) {
    const u: P = {}, g: P = {};
    if (String(p.name ?? "").trim()) u.name = p.name.trim();
    for (const k of ["email", "phone"]) if (typeof p[k] === "string") u[k] = p[k].trim() || null;
    for (const k of ["goal_raw", "goal_summary", "proof_description", "threat"]) if (typeof p[k] === "string") u[k] = g[k] = p[k].trim();
    if (!Object.keys(u).length) return { ok: false, error: "no_fields" };
    const { error } = await sb.from("fk_challengers").update(u).eq("id", p.challenger_id);
    if (!error && Object.keys(g).length) await sb.from("fk_goals").update(g).eq("challenger_id", p.challenger_id).eq("slot", 1);
    return done(error);
  },
  async trigger_reminders(p) {
    const r = await fetch(`${E("SUPABASE_URL")}/functions/v1/fk-tasks?do=remind`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: KEY, force_slot: p.force_slot }) });
    return { ok: true, ...await r.json() };
  },
  async load_notif_data() {
    const [c, push_subs, l] = await Promise.all([sb.from("fk_challengers").select("id,name,status,payment_status").eq("removed", false).order("name"), all("fk_push_subscriptions", "challenger_id,is_active"), sb.from("fk_reminder_logs").select("*").gte("sent_date", day(7)).order("sent_date", { ascending: false })]);
    return { ok: true, challengers: c.data ?? [], push_subs, reminder_logs: l.data ?? [] };
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const b: P = await req.json().catch(() => ({}));
  if (!await signedIn(String(b.token ?? ""))) return json({ ok: false, error: "invalid_or_expired_token" }, 401);
  const run = Object.hasOwn(A, b.action) ? A[b.action] : null;
  if (!run) return json({ ok: false, error: "unknown_action" }, 400);
  try { const r = await run(b); return json(r, r.ok ? 200 : 400); } catch (e) { console.error(e); return json({ ok: false, error: "internal_error" }, 500); }
});
