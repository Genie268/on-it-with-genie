/* Flockr's background jobs and witness pages, on Flockr's own tables (fk_*).
   ?do=remind  (cron)  phone reminders morning / afternoon / evening, finished rounds, one nudge after 4 quiet days
   ?do=misses  (cron)  tells accepted witnesses when a day was missed
   ?do=review          tells a member what a coach decided; once accepted, invites the person they respect
   ?do=invite          emails a witness invite once
   ?do=view            what a witness sees
   ?do=msg             tells Genie's phone a member sent a message (database trigger)
   ?do=note            community: somebody replied to you or cheered you (database)
   remind and misses do nothing until Flockr is open and the month has started. */
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3";
const E = (k: string) => Deno.env.get(k) ?? "";
const KEY = E("SUPABASE_SERVICE_ROLE_KEY"), LINK = "https://www.eugeneobo.com/flockr";
const sb = createClient(E("SUPABASE_URL"), KEY, { auth: { persistSession: false } });
const subj = E("VAPID_SUBJECT");
webpush.setVapidDetails(subj.startsWith("mailto:") ? subj : "mailto:oboeugene@gmail.com", E("VAPID_PUBLIC_KEY"), E("VAPID_PRIVATE_KEY"));
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
// deno-lint-ignore no-explicit-any
type P = Record<string, any>;
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const first = (n: unknown, d = "Hey") => String(n ?? "").trim().split(" ")[0] || d;

async function email(to: string | null, subject: string, h: string, text: string, btn: string, href: string) {
  if (!to || !E("RESEND_API_KEY")) return false;
  const html = `<div style="font-family:-apple-system,system-ui,sans-serif;max-width:480px;margin:0 auto;padding:32px 22px;background:#0a0a0a;color:#ebebeb"><img src="https://www.eugeneobo.com/flockr-192.png" width="48" height="48" alt="Flockr" style="border-radius:12px"><h1 style="font-size:22px;margin:20px 0 10px">${h}</h1><p style="font-size:15px;line-height:1.7;color:#b5b5b5;margin:0 0 24px">${text}</p><a href="${href}" style="display:inline-block;background:#E2492A;color:#121110;font-weight:800;font-size:15px;text-decoration:none;padding:13px 22px;border-radius:10px">${btn}</a></div>`;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${E("RESEND_API_KEY")}` }, body: JSON.stringify({ from: E("RESEND_FROM") || "Genie <genie@eugeneobo.com>", to, subject, html }) }).catch(() => null);
  return !!r?.ok;
}
async function push(filter: { id?: string; admin?: boolean }, msg: P) {
  let q = sb.from("fk_push_subscriptions").select("endpoint,p256dh,auth").eq("is_active", true);
  q = filter.admin ? q.eq("role", "admin") : q.eq("role", "challenger").eq("challenger_id", filter.id!);
  let sent = 0;
  await Promise.all(((await q).data ?? []).map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ url: "/flockr", tag: "flockr", ...msg })); sent++; }
    catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await sb.from("fk_push_subscriptions").update({ is_active: false }).eq("endpoint", s.endpoint); }
  }));
  return sent;
}
async function running() {
  const { data } = await sb.from("public_settings").select("value").eq("key", "flockr_app").maybeSingle();
  return data?.value?.open === true && Date.now() >= Date.parse(data.value.starts_on + "T00:00:00+01:00");
}
const people = async () => (await sb.from("fk_challengers").select("*").eq("status", "active").eq("removed", false).or("review.eq.approved,owner.eq.true").not("goal_raw", "is", null).lte("start_date", new Date().toISOString())).data ?? [];
/* calendar days, in the person's own time zone */
const local = (tz: string | null, d = new Date()) => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: tz || "Africa/Lagos" }).format(d); } catch { return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(d); } };
const hour = (tz: string | null) => { try { return +new Intl.DateTimeFormat("en-GB", { timeZone: tz || "Africa/Lagos", hour: "2-digit", hourCycle: "h23" }).format(new Date()); } catch { return new Date().getUTCHours() + 1; } };
const dayNo = (c: P) => Math.round((Date.parse(local(c.timezone)) - Date.parse(local(c.timezone, new Date(c.start_date)))) / 864e5) + 1;

async function remind(p: P) {
  if (!await running()) return { ok: true, waiting: true, sent: 0, failed: 0, reminded: 0 };
  const list = await people(); let sent = 0, reminded = 0;
  for (const c of list) {
    const d = dayNo(c), n = first(c.name), today = local(c.timezone);
    if (d > c.duration) {
      const { data: won } = await sb.from("fk_challengers").update({ status: "completed" }).eq("id", c.id).eq("status", "active").select("id");
      if (won?.length) { await push({ id: c.id }, { title: `${n}, your ${c.duration} days are done`, body: "Open Flockr to see your record." }); await email(c.email, `${n}, your ${c.duration} days are done`, `${esc(n)}, your ${c.duration} days are done.`, "Everything you did is saved. Open Flockr to see your record and share it.", "See my record", LINK); }
      continue;
    }
    const log = async (slot: number) => !(await sb.from("fk_reminder_logs").insert({ challenger_id: c.id, sent_date: today, slot })).error;
    const h = hour(c.timezone), slot = [1, 2, 3].includes(+p.force_slot) ? +p.force_slot : h >= 7 && h < 11 ? 1 : h >= 12 && h < 15 ? 2 : h >= 17 && h < 21 ? 3 : 0;
    if (!slot) continue;
    const { data: old } = await sb.from("fk_reminder_logs").select("id").eq("challenger_id", c.id).eq("sent_date", today).eq("slot", slot).limit(1);
    if (old?.length) continue;
    const [{ data: up }, { data: pl }] = await Promise.all([sb.from("fk_uploads").select("id").eq("challenger_id", c.id).eq("day_number", d).limit(1), sb.from("fk_daily_plans").select("main_step").eq("challenger_id", c.id).eq("day_number", d).eq("skipped", false).limit(1)]);
    const did = !!up?.length, plan = String(pl?.[0]?.main_step ?? "").slice(0, 80);
    const m = slot === 1 ? [`Morning, ${n}`, plan ? `Your plan: ${plan}. Let's go.` : "What are you doing today?"]
      : slot === 2 ? (did ? [`Nice, ${n}`, "Your proof is in."] : [`Hey ${n}`, plan ? "Started on your plan? Upload when ready." : "No plan yet. There's still time."])
      : did ? [`Good work, ${n}`, "Today's proof is in. Rest up."] : [`${n}, day ${d} is almost over`, plan ? `You planned to ${plan}. Upload your proof.` : "Do the small version and upload it."];
    const k = await push({ id: c.id }, { title: m[0], body: m[1] });
    if (k) { sent += k; reminded++; await log(slot); }
    if (slot === 1 && c.last_seen && Date.now() - Date.parse(c.last_seen) > 4 * 864e5 && d > 4) {
      const { data: nudged } = await sb.from("fk_analytics_events").select("id").eq("event_type", "quiet_nudge").eq("event_data->>challenger_id", c.id).limit(1);
      if (!nudged?.length) { await sb.from("fk_analytics_events").insert({ event_type: "quiet_nudge", event_data: { challenger_id: c.id } }); await email(c.email, `${n}, your 28 days are still open`, `${esc(n)}, you've been quiet.`, "You don't need a perfect record. One upload today puts you back in.", "Open Flockr", LINK); }
    }
  }
  return { ok: true, sent, failed: 0, reminded, eligible_users: list.length };
}
async function misses() {
  if (!await running()) return { ok: true, waiting: true };
  let told = 0;
  for (const c of (await people()).filter((x) => x.witnesses_enabled)) {
    const d = dayNo(c) - 1; if (d < 1 || d > c.duration) continue;
    if ((await sb.from("fk_uploads").select("id").eq("challenger_id", c.id).eq("day_number", d).limit(1)).data?.length) continue;
    const { data: seen } = await sb.from("fk_analytics_events").select("id").eq("event_type", "miss_told").eq("event_data->>challenger_id", c.id).eq("event_data->>day", String(d)).limit(1);
    if (seen?.length) continue;
    await sb.from("fk_analytics_events").insert({ event_type: "miss_told", event_data: { challenger_id: c.id, day: d } });
    const n = first(c.name, "Someone"), { data: ws } = await sb.from("fk_witnesses").select("*").eq("challenger_id", c.id).eq("status", "accepted");
    for (const w of ws ?? []) {
      const url = `/flockr?witness=${w.invite_token}`;
      if (w.witness_challenger_id) told += await push({ id: w.witness_challenger_id }, { title: `${n} missed day ${d}`, body: "They didn't show proof yesterday.", url });
      if (await email(w.witness_email, `${n} missed day ${d}`, `${esc(n)} missed day ${d}.`, "You're their witness. A short message from you can bring them back today. We only write to you when they miss.", "See where they are", "https://www.eugeneobo.com" + url)) told++;
    }
  }
  return { ok: true, told };
}
async function invite(p: P) {
  const { data: w } = await sb.from("fk_witnesses").select("*").eq("id", p.witness_id).maybeSingle();
  if (!w?.witness_email || w.status !== "pending") return { ok: false };
  const { data: c } = await sb.from("fk_challengers").select("name,review").eq("id", w.challenger_id).single(), n = first(c?.name, "Someone");
  if (c?.review !== "approved") return { ok: false };
  const { data: was } = await sb.from("fk_analytics_events").select("id").eq("event_type", "witness_invited").eq("event_data->>witness_id", w.id).limit(1);
  if (was?.length) return { ok: true };
  await sb.from("fk_analytics_events").insert({ event_type: "witness_invited", event_data: { witness_id: w.id } });
  return { ok: await email(w.witness_email, `${n} chose you`, `${esc(n)} chose you as someone they respect.`, `${esc(w.witness_name)}, ${esc(n)} is giving 28 days to finish one goal, and wants you to know whether they showed up. Say yes and you'll only hear from us when they miss a day. If you'd rather not, ignore this email and we won't write again.`, "Yes, I'll watch", `${LINK}?witness=${w.invite_token}`) };
}
const monthOf = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
async function review(p: P) {
  const [{ data: c }, { data: s }, { data: nx }] = await Promise.all([sb.from("fk_challengers").select("*").eq("id", p.id).maybeSingle(), sb.from("public_settings").select("value").eq("key", "flockr_app").single(), sb.rpc("fk_next_month")]);
  if (!c?.review || c.review === "waiting") return { ok: false };
  const n = first(c.name), on = String(s!.value.starts_on), next = monthOf(String(nx)), note = esc(c.review_note ?? ""), begun = Date.now() >= Date.parse(on + "T00:00:00+01:00");
  const m = ({
    approved: [`${n}, you're in`, `You're in the ${monthOf(on)} Flock.`, begun ? "It has already started, so open Flockr and begin today." : `We all start on 1 ${monthOf(on)}. Open Flockr to add your photo and meet the others.`, "Open Flockr"],
    changes: [`${n}, one thing to fix`, "Your coach read your form.", `${note}<br><br>Change it and send it again.`, "Open my form"],
    next: [`${n}, see you in ${next}`, `You're on the list for the ${next} Flock.`, `${note ? note + "<br><br>" : ""}We'll write to you before it starts.`, "Open Flockr"],
    declined: ["About your Flockr form", "Not this time.", note || "Thank you for taking the time to fill it. We can't take you this time.", "Open Flockr"],
  } as Record<string, string[]>)[c.review];
  const mailed = await email(c.email, m[0], m[1], m[2], m[3], `${LINK}?me=${c.token}`);
  await push({ id: c.id }, { title: m[0], body: m[1] });
  if (c.review === "approved") { const { data: w } = await sb.from("fk_witnesses").select("id").eq("challenger_id", c.id).eq("status", "pending").not("witness_email", "is", null).order("invited_at", { ascending: false }).limit(1); if (w?.[0]) await invite({ witness_id: w[0].id }); }
  return { ok: true, mailed };
}
async function view(p: P) {
  const { data: w } = await sb.from("fk_witnesses").select("*").eq("invite_token", String(p.token ?? "").trim()).maybeSingle();
  if (!w) return [{ ok: false, error: "not_found" }, 404] as const;
  if (w.status === "revoked") return [{ ok: false, error: "revoked" }, 410] as const;
  if (w.status === "pending" && ["accept", "decline"].includes(p.action)) { w.status = p.action === "accept" ? "accepted" : "declined"; await sb.from("fk_witnesses").update({ status: w.status, responded_at: new Date().toISOString() }).eq("id", w.id); }
  const { data: c } = await sb.from("fk_challengers").select("name,start_date,duration,status,timezone").eq("id", w.challenger_id).eq("removed", false).maybeSingle();
  if (!c) return [{ ok: false, error: "challenger_gone" }, 404] as const;
  const dur = c.duration || 28, raw = dayNo(c), today = Math.max(1, Math.min(dur, raw)), proof = w.depth === "proof", by: Record<number, string | null> = {};
  for (const u of (await sb.from("fk_uploads").select("day_number,file_url").eq("challenger_id", w.challenger_id)).data ?? []) by[u.day_number] = by[u.day_number] || (proof ? u.file_url : null);
  const days = Array.from({ length: dur }, (_, i) => { const n = i + 1, up = n in by; return { n, state: up ? "up" : n < raw ? "miss" : n === raw ? "today" : "future", fileUrl: up ? by[n] : null }; });
  let streak = 0; for (let n = today; n >= 1; n--) { if (n in by) streak++; else if (n < today) break; }
  return [{ ok: true, witness: { status: w.status, depth: w.depth, email: w.witness_email }, challenger: { name: c.name || "Someone", day: today, dur, finished: c.status === "completed" || raw > dur }, stats: { uploaded: Object.keys(by).length, streak, seesProof: proof }, days }, 200] as const;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const what = new URL(req.url).searchParams.get("do"), p: P = await req.json().catch(() => ({}));
  try {
    if (what === "invite") return json(await invite(p));
    if (what === "view") return json(...await view(p));
    // the rest need our own secret (cron, database trigger) or the server key (admin)
    const { data: s } = await sb.from("app_settings").select("value").eq("key", "webhook_secret").single();
    if (!p.secret || (p.secret !== s?.value && p.secret !== KEY)) return json({ ok: false, error: "no" }, 401);
    if (what === "remind") return json(await remind(p));
    if (what === "misses") return json(await misses());
    if (what === "review") return json(await review(p));
    if (what === "note") return json({ ok: true, sent: await push({ id: String(p.to) }, { title: String(p.title ?? "Flockr"), body: String(p.body ?? ""), url: /^\/flockr\?post=[0-9a-f-]{36}$/.test(p.url ?? "") ? p.url : "/flockr" }) });
    if (what === "msg") { const m = { title: `Flockr: ${p.challenger_name}`, body: p.voice && !p.message ? "Sent a voice note" : String(p.message ?? "").slice(0, 120), url: "/flockr/admin" }, { data: o } = await sb.from("fk_challengers").select("id").eq("owner", true).limit(1); return json({ ok: true, sent: (await push({ admin: true }, m)) || (o?.[0] ? await push({ id: o[0].id }, m) : 0) }); }
    return json({ ok: false, error: "unknown" }, 400);
  } catch (e) { console.error(e); return json({ ok: false, error: "server" }, 500); }
});
