/*
 * flockr-api: the 30-day Flockr challenge (from Session 07 on). Session 06's weekly group stays on squads-api.
 * Every call is POST { a: action, ... }. There are no passwords: whoever holds a private link gets in.
 *   member link  /flockr/CODE?me=TOKEN     their own profile and daily check-in
 *   person link  /flockr/p/TOKEN           the person they respect. We never contact this person; the member shares the link.
 *   coach link   /flockr/coach/TOKEN       a coach sees only the people assigned to them
 *   public page  /flockr/CODE/m/ID         only when the member made their video public
 * Profiles are created by the database (trigger flockr_from_registration) when a ticket is confirmed.
 * Nothing is emailed in bulk unless Genie presses the button (links_send) or turns daily reminders on (reminders_on).
 * Cron: { a:"cron" } + x-cron-key, hourly. Sends the day's reminder at the group's reminder_hour (Lagos).
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3";

const env = (k: string) => Deno.env.get(k) ?? "";
const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const SITE = "https://eugeneobo.com", FROM = "Genie <genie@eugeneobo.com>", BUCKET = "flockr", DAY = 86400_000, H = 3600_000;
const PUSH = !!(env("VAPID_PUBLIC_KEY") && env("VAPID_PRIVATE_KEY"));
if (PUSH) webpush.setVapidDetails(env("VAPID_SUBJECT").startsWith("mailto:") ? env("VAPID_SUBJECT") : "mailto:genie@eugeneobo.com", env("VAPID_PUBLIC_KEY"), env("VAPID_PRIVATE_KEY"));

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info, x-cron-key", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS } });
const no = (error: string, s = 400) => json({ ok: false, error }, s);
const clean = (v: unknown, n = 220) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const isId = (t: string) => /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(t);
const cap = (w: string) => (w ? w[0].toUpperCase() + w.slice(1) : "");
const first = (n: string) => cap(String(n || "there").trim().split(/\s+/)[0]);
const short = (n: string) => { const w = String(n || "").trim().split(/\s+/); return w.length > 1 ? `${cap(w[0])} ${w[w.length - 1][0].toUpperCase()}.` : cap(w[0]); };
const today = () => new Date(Date.now() + H).toISOString().slice(0, 10); // Lagos
const add = (iso: string, n: number) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);
const dayNo = (g: any, d = today()) => Math.round((Date.parse(d) - Date.parse(g.starts_on)) / DAY) + 1;
const must = <T>(r: { data: T; error: any }): T => { if (r.error) throw r.error; return r.data; };
const home = (g: any, m: any) => `${SITE}/flockr/${g.code}?me=${m.token}`;

async function setting(key: string) { return (await sb.from("private_settings").select("value").eq("key", key).maybeSingle()).data?.value ?? ""; }

/* ---------- email + push ---------- */
type Mail = { to: string; subject: string; text: string };
async function mail(list: Mail[]) {
  if (!env("RESEND_API_KEY")) { console.log("no email key:", list.length); return false; }
  for (let i = 0; i < list.length; i += 100) {
    const r = await fetch("https://api.resend.com/emails/batch", { method: "POST", headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" }, body: JSON.stringify(list.slice(i, i + 100).map((m) => ({ from: FROM, ...m }))) });
    if (!r.ok) { console.error("resend", r.status, await r.text()); return false; }
  }
  return true;
}
async function push(ids: string[], title: string, body: string, url: (id: string) => string) {
  if (!PUSH || !ids.length) return 0;
  const subs = must(await sb.from("flockr_push").select("*").in("member_id", ids)) ?? [];
  let n = 0;
  await Promise.all(subs.map(async (s: any) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, url: url(s.member_id), tag: "flockr" })); n++; }
    catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410 || s.fails >= 4) await sb.from("flockr_push").delete().eq("endpoint", s.endpoint); else await sb.from("flockr_push").update({ fails: s.fails + 1 }).eq("endpoint", s.endpoint); }
  }));
  return n;
}
/* reaches one member by notification and email */
async function reach(g: any, m: any, title: string, body: string, line: string) {
  const u = `/flockr/${g.code}?me=${m.token}`;
  await push([m.id], title, body, () => u);
  if (m.email_on) await mail([{ to: m.email, subject: title, text: `Hi ${first(m.name)},\n\n${line}\n\n${home(g, m)}\n\nGenie` }]);
}
async function nudgedRecently(from: string, to: string) {
  const { count } = await sb.from("flockr_nudges").select("id", { count: "exact", head: true }).eq("from_id", from).eq("to_id", to).gte("created_at", new Date(Date.now() - 12 * H).toISOString());
  return (count ?? 0) > 0;
}

/* ---------- reading ---------- */
async function member(token: string) {
  if (!isId(token)) return null;
  return must(await sb.from("flockr_members").select("*, g:flockr_groups(*), coach:flockr_coaches(id,name)").eq("token", token).is("left_at", null).maybeSingle()) as any;
}
async function signed(paths: (string | null)[]) {
  const p = [...new Set(paths.filter(Boolean))] as string[], out: Record<string, string> = {};
  if (p.length) { const { data } = await sb.storage.from(BUCKET).createSignedUrls(p, 6 * 3600); (data ?? []).forEach((x: any) => { if (x.signedUrl) out[x.path] = x.signedUrl; }); }
  return out;
}
async function daysOf(ids: string[]) {
  const out: Record<string, any[]> = {}; ids.forEach((i) => (out[i] = []));
  for (let i = 0; i < ids.length; i += 25) (must(await sb.from("flockr_days").select("id,member_id,day,status,note,photo_path,updated_at").in("member_id", ids.slice(i, i + 25)).order("day").limit(1000)) ?? []).forEach((d: any) => out[d.member_id].push(d));
  return out;
}
/* days in a row of Did it or Partly, up to today (or yesterday if today isn't in yet) */
function stats(days: any[]) {
  const by: Record<string, string> = {}; days.forEach((d) => (by[d.day] = d.status));
  const t = today(), ok = (d: string) => by[d] === "did" || by[d] === "partly";
  let d = by[t] ? t : add(t, -1), streak = 0; while (ok(d)) { streak++; d = add(d, -1); }
  return { streak, did: days.filter((x) => x.status === "did").length, partly: days.filter((x) => x.status === "partly").length, today: by[t] ?? null, last: days.length ? days[days.length - 1].day : null };
}
const cal = (days: any[]) => Object.fromEntries(days.map((d) => [d.day, d.status]));
const grp = (g: any) => ({ code: g.code, name: g.name, starts_on: g.starts_on, days: g.days, today: today(), day: dayNo(g), over: dayNo(g) > g.days });
const buddyOpen = (g: any) => g.buddies_on && (!g.buddies_from || g.buddies_from <= today());
const canGoal = (m: any) => !m.goal || m.goal_reopened || dayNo(m.g) <= m.g.goal_edit_days;

async function buddyRow(m: any) {
  return must(await sb.from("flockr_buddies").select("*").eq("status", "yes").or(`asker.eq.${m.id},asked.eq.${m.id}`).limit(1).maybeSingle()) as any;
}
async function view(m: any) {
  const g = m.g;
  if (!m.opened_at) await sb.from("flockr_members").update({ opened_at: new Date().toISOString() }).eq("id", m.id);
  const [mem, bud] = await Promise.all([
    sb.from("flockr_members").select("id,name,goal,photo_path,goal_public,buddy_ok").eq("group_id", g.id).is("left_at", null).then(must) as Promise<any[]>,
    sb.from("flockr_buddies").select("*").eq("group_id", g.id).in("status", ["asked", "yes"]).then(must) as Promise<any[]>,
  ]);
  const by = Object.fromEntries(mem.map((x) => [x.id, x]));
  const mine = bud.find((b) => b.status === "yes" && (b.asker === m.id || b.asked === m.id));
  const bid = mine ? (mine.asker === m.id ? mine.asked : mine.asker) : null;
  const D = await daysOf([m.id, ...(bid ? [bid] : [])]);
  const pub = mem.filter((x) => x.goal_public && x.id !== m.id).map((x) => x.id);
  const feed = pub.length ? must(await sb.from("flockr_days").select("id,member_id,day,status,note,photo_path,updated_at").in("member_id", pub).neq("status", "missed").order("updated_at", { ascending: false }).limit(12)) as any[] : [];
  const ids = [...feed.map((f) => f.id), ...D[m.id].map((d) => d.id)];
  const cheers = ids.length ? must(await sb.from("flockr_cheers").select("day_id,member_id").in("day_id", ids)) as any[] : [];
  const { count: inToday } = await sb.from("flockr_days").select("id, m:flockr_members!flockr_days_member_id_fkey!inner(group_id)", { count: "exact", head: true }).eq("day", today()).eq("m.group_id", g.id);
  const taken = new Set(bud.filter((b) => b.status === "yes").flatMap((b) => [b.asker, b.asked]));
  const open = buddyOpen(g), S = await signed([m.photo_path, m.video_path, ...mem.map((x) => x.photo_path), ...feed.map((f) => f.photo_path), ...D[m.id].map((d) => d.photo_path)]);
  const card = (x: any) => ({ id: x.id, name: short(x.name), photo: S[x.photo_path] ?? null });
  return {
    ok: true, group: { ...grp(g), size: mem.length, in_today: inToday ?? 0, buddies: open, buddies_from: g.buddies_on ? g.buddies_from : null },
    me: { id: m.id, name: m.name, first: first(m.name), goal: m.goal, proof: m.proof, daily: m.daily, why: m.why, big_goal: m.big_goal, big_when: m.big_when, can_goal: canGoal(m), goal_public: m.goal_public,
      photo: S[m.photo_path] ?? null, video: S[m.video_path] ?? null, video_public: m.video_public, email_on: m.email_on, buddy_ok: m.buddy_ok,
      days: Object.fromEntries(D[m.id].map((d) => [d.day, { status: d.status, note: d.note, photo: S[d.photo_path] ?? null, cheers: cheers.filter((c) => c.day_id === d.id).length }])), ...stats(D[m.id]) },
    person: { name: m.person_name, link: `${SITE}/flockr/p/${m.person_token}`, shared: !!m.person_shared_at, seen: m.person_seen_at },
    coach: m.coach ? { name: m.coach.name } : null, wants_genie: !!m.wants_genie_at,
    buddy: bid && by[bid] ? { ...card(by[bid]), goal: by[bid].goal, ...stats(D[bid]), cal: cal(D[bid]), nudged: await nudgedRecently(m.id, bid) } : null,
    asks: open && !bid ? bud.filter((b) => b.status === "asked" && b.asked === m.id && by[b.asker] && !taken.has(b.asker)).map((b) => ({ ask: b.id, ...card(by[b.asker]), goal: by[b.asker].goal })) : [],
    askable: open && !bid && m.buddy_ok ? mem.filter((x) => x.buddy_ok && x.id !== m.id && !taken.has(x.id)).map((x) => ({ ...card(x), asked: bud.some((b) => b.status === "asked" && b.asker === m.id && b.asked === x.id) })) : [],
    feed: feed.filter((f) => by[f.member_id]).map((f) => ({ ...card(by[f.member_id]), id: f.id, who: f.member_id, goal: by[f.member_id].goal, day: dayNo(g, f.day), status: f.status, note: f.note, pic: S[f.photo_path] ?? null, cheers: cheers.filter((c) => c.day_id === f.id).length, mine: cheers.some((c) => c.day_id === f.id && c.member_id === m.id) })),
  };
}

/* ---------- member actions ---------- */
const patch = async (m: any, p: Record<string, unknown>) => { must(await sb.from("flockr_members").update({ ...p, updated_at: new Date().toISOString() }).eq("id", m.id)); return json({ ok: true }); };
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };
const owns = (m: any, path: string, kind: string) => path.startsWith(`${m.g.code}/${m.id}/${kind}-`) && !path.includes("..");

const M: Record<string, (m: any, p: any) => Promise<Response>> = {
  home: async (m) => json(await view(m)),
  checkin: async (m, p) => {
    if (!["did", "partly", "missed"].includes(p.status)) return no("status");
    const day = p.yesterday === true ? add(today(), -1) : today(), n = dayNo(m.g, day);
    if (n < 1) return no("early"); if (n > m.g.days) return no("over");
    const row: Record<string, unknown> = { member_id: m.id, day, status: p.status, updated_at: new Date().toISOString() };
    if ("note" in p) row.note = clean(p.note, 400) || null;
    if (p.photo_path) { if (!owns(m, String(p.photo_path), "day")) return no("path"); row.photo_path = p.photo_path; }
    must(await sb.from("flockr_days").upsert(row, { onConflict: "member_id,day" }));
    return json({ ok: true, ...stats((await daysOf([m.id]))[m.id]) });
  },
  goal: async (m, p) => {
    if (!canGoal(m)) return no("locked", 409);
    const goal = clean(p.goal); if (goal.length < 3) return no("goal");
    return patch(m, { goal, proof: clean(p.proof) || null, daily: clean(p.daily) || null, goal_edited_at: new Date().toISOString(), goal_reopened: false });
  },
  settings: async (m, p) => {
    const o: Record<string, boolean> = {}; for (const k of ["goal_public", "video_public", "buddy_ok", "email_on"]) if (typeof p[k] === "boolean") o[k] = p[k];
    return Object.keys(o).length ? patch(m, o) : no("empty");
  },
  upload: async (m, p) => {
    const kind = ["photo", "day", "video"].includes(p.kind) ? p.kind : "", type = clean(p.type, 60).split(";")[0].toLowerCase();
    if (!kind || !EXT[type] || (kind === "video") !== type.startsWith("video/")) return no("type");
    const path = `${m.g.code}/${m.id}/${kind}-${Date.now()}.${EXT[type]}`, r = await sb.storage.from(BUCKET).createSignedUploadUrl(path);
    if (r.error) throw r.error; return json({ ok: true, url: r.data.signedUrl, path });
  },
  set_media: async (m, p) => {
    const kind = p.kind === "video" ? "video" : "photo", col = kind + "_path", path = p.path ? String(p.path) : null;
    if (path && !owns(m, path, kind)) return no("path");
    if (m[col] && m[col] !== path) await sb.storage.from(BUCKET).remove([m[col]]);
    return patch(m, path || kind === "photo" ? { [col]: path } : { [col]: null, video_public: false });
  },
  person: async (m, p) => patch(m, { person_name: clean(p.name, 40) || null }),
  person_shared: async (m) => patch(m, { person_shared_at: new Date().toISOString() }),
  person_reset: async (m) => patch(m, { person_name: null, person_token: crypto.randomUUID(), person_shared_at: null, person_seen_at: null }), // the old link stops working
  want_genie: async (m) => {
    if (!m.wants_genie_at) { const to = await setting("notify_email"); if (to) await mail([{ to, subject: `${m.name} wants you as their coach`, text: `${m.name} (${m.g.name}) asked for you as their coach.\n\nGoal: ${m.goal || "not set yet"}\nEmail: ${m.email}\nPhone: ${m.phone || "-"}` }]); }
    return patch(m, { wants_genie_at: new Date().toISOString() });
  },
  buddy_ask: async (m, p) => {
    if (!buddyOpen(m.g) || !m.buddy_ok || !isId(String(p.id)) || p.id === m.id) return no("closed");
    const t = must(await sb.from("flockr_members").select("*").eq("id", p.id).eq("group_id", m.group_id).eq("buddy_ok", true).is("left_at", null).maybeSingle()) as any;
    if (!t || await buddyRow(m) || await buddyRow(t)) return no("taken", 409);
    const had = must(await sb.from("flockr_buddies").select("id").eq("asker", m.id).eq("asked", t.id).in("status", ["asked", "no", "ended"]).limit(1)) as any[];
    if (had.length) return json({ ok: true }); // one ask per person; a no stays a no
    must(await sb.from("flockr_buddies").insert({ group_id: m.group_id, asker: m.id, asked: t.id }));
    await reach(m.g, t, `${first(m.name)} wants to be your buddy`, "Open Flockr to say yes or no.", `${first(m.name)} from ${m.g.name} asked to be your buddy. If you both agree, you see each other's goal and streak, and can nudge each other. No phone numbers are shared.\n\nSay yes or no here:`);
    return json({ ok: true });
  },
  buddy_answer: async (m, p) => {
    const b = isId(String(p.ask)) ? must(await sb.from("flockr_buddies").select("*").eq("id", p.ask).eq("asked", m.id).eq("status", "asked").maybeSingle()) as any : null; if (!b) return no("gone", 409);
    const a = must(await sb.from("flockr_members").select("*").eq("id", b.asker).single()) as any;
    if (p.yes === true && (await buddyRow(m) || await buddyRow(a))) return no("taken", 409);
    must(await sb.from("flockr_buddies").update({ status: p.yes === true ? "yes" : "no", answered_at: new Date().toISOString() }).eq("id", b.id));
    if (p.yes === true) await reach(m.g, a, `${first(m.name)} is now your buddy`, "See their goal and streak.", `${first(m.name)} said yes. You can now see each other's goal and streak:`);
    return json({ ok: true });
  },
  buddy_end: async (m) => { const b = await buddyRow(m); if (b) must(await sb.from("flockr_buddies").update({ status: "ended", answered_at: new Date().toISOString() }).eq("id", b.id)); return json({ ok: true }); },
  nudge: async (m) => {
    const b = await buddyRow(m); if (!b) return no("buddy"); const to = b.asker === m.id ? b.asked : b.asker;
    return nudge(m.g, m.id, to, "buddy", first(m.name));
  },
  cheer: async (m, p) => {
    const d = isId(String(p.id)) ? must(await sb.from("flockr_days").select("id, m:flockr_members!flockr_days_member_id_fkey!inner(id,group_id,goal_public)").eq("id", p.id).maybeSingle()) as any : null;
    if (!d || d.m.group_id !== m.group_id || !d.m.goal_public || d.m.id === m.id) return no("gone", 404);
    must(await sb.from("flockr_cheers").upsert({ day_id: d.id, member_id: m.id }, { ignoreDuplicates: true })); return json({ ok: true });
  },
  push_on: async (m, p) => {
    const s = p.sub || {}, e = String(s.endpoint || ""); if (!/^https:\/\//.test(e) || e.length > 1000 || !s.keys?.p256dh || !s.keys?.auth) return no("sub");
    must(await sb.from("flockr_push").upsert({ endpoint: e, member_id: m.id, p256dh: String(s.keys.p256dh), auth: String(s.keys.auth), fails: 0 })); return json({ ok: true });
  },
};
async function nudge(g: any, from: string, to: string, kind: string, who: string) {
  if (await nudgedRecently(from, to)) return no("soon", 429);
  const t = must(await sb.from("flockr_members").select("*").eq("id", to).eq("group_id", g.id).is("left_at", null).maybeSingle()) as any; if (!t) return no("gone", 404);
  must(await sb.from("flockr_nudges").insert({ from_id: from, to_id: to, kind }));
  await reach(g, t, `${who} is checking on you`, t.goal ? `How is this going? ${t.goal}` : "How is it going today?", `${who} is checking on you.${t.goal ? `\n\nYour goal: ${t.goal}` : ""}\n\nTap how today went:`);
  return json({ ok: true });
}

/* ---------- pages for other people ---------- */
async function personPage(p: any) {
  const t = String(p.token); if (!isId(t)) return no("gone", 404);
  const m = must(await sb.from("flockr_members").select("*, g:flockr_groups(*)").eq("person_token", t).is("left_at", null).maybeSingle()) as any; if (!m) return no("gone", 404);
  if (p.nudge === true) return nudge(m.g, m.person_token, m.id, "person", first(m.person_name || "Your person"));
  if (!p.preview) await sb.from("flockr_members").update({ person_seen_at: new Date().toISOString() }).eq("id", m.id);
  const d = (await daysOf([m.id]))[m.id], S = await signed([m.photo_path, m.video_path]);
  return json({ ok: true, group: grp(m.g), them: { first: first(m.name), name: m.name, goal: m.goal, proof: m.proof, daily: m.daily, photo: S[m.photo_path] ?? null, video: S[m.video_path] ?? null, cal: cal(d), ...stats(d), notes: d.filter((x) => x.note).slice(-5).reverse().map((x) => ({ day: dayNo(m.g, x.day), status: x.status, note: x.note })) }, you: m.person_name, nudged: await nudgedRecently(m.person_token, m.id) });
}
async function publicPage(p: any) {
  const m = isId(String(p.id)) ? must(await sb.from("flockr_members").select("*, g:flockr_groups(*)").eq("id", p.id).eq("video_public", true).is("left_at", null).maybeSingle()) as any : null; if (!m || !m.video_path) return no("private", 404);
  const d = (await daysOf([m.id]))[m.id], S = await signed([m.photo_path, m.video_path]);
  return json({ ok: true, group: grp(m.g), them: { first: first(m.name), name: short(m.name), goal: m.goal, photo: S[m.photo_path] ?? null, video: S[m.video_path] ?? null, cal: cal(d), ...stats(d) } });
}
async function coachPage(p: any) {
  const c = isId(String(p.token)) ? must(await sb.from("flockr_coaches").select("*, g:flockr_groups(*)").eq("token", p.token).maybeSingle()) as any : null; if (!c) return no("gone", 404);
  if (p.nudge) { const ok = must(await sb.from("flockr_members").select("id").eq("id", isId(String(p.nudge)) ? p.nudge : c.id).eq("coach_id", c.id).maybeSingle()); return ok ? nudge(c.g, c.id, String(p.nudge), "coach", `${first(c.name)}, your coach,`) : no("gone", 404); }
  const mem = must(await sb.from("flockr_members").select("*").eq("coach_id", c.id).is("left_at", null).order("name")) as any[];
  const D = await daysOf(mem.map((m) => m.id)), S = await signed(mem.flatMap((m) => [m.photo_path, m.video_path]));
  const sent = mem.length ? must(await sb.from("flockr_nudges").select("to_id").eq("from_id", c.id).gte("created_at", new Date(Date.now() - 12 * H).toISOString())) as any[] : [];
  return json({ ok: true, group: grp(c.g), coach: c.name, people: mem.map((m) => { const s = stats(D[m.id]), l = D[m.id][D[m.id].length - 1];
    const since = l ? Math.round((Date.parse(today()) - Date.parse(l.day)) / DAY) : dayNo(c.g) - 1;
    return { id: m.id, name: m.name, goal: m.goal, proof: m.proof, daily: m.daily, photo: S[m.photo_path] ?? null, video: S[m.video_path] ?? null, phone: c.g.coach_sees_phone ? m.phone : null, cal: cal(D[m.id]), ...s, quiet: dayNo(c.g) > 2 && since >= 2, since, note: l?.note ?? null, nudged: sent.some((x) => x.to_id === m.id) }; }) });
}
/* lost the link: same check as the ticket lookup on the events page (email + last 4 digits of the phone), with its limits */
async function find(p: any) {
  const g = must(await sb.from("flockr_groups").select("*").eq("is_open", true).order("starts_on", { ascending: false }).limit(1).maybeSingle()) as any; if (!g) return no("not_found", 404);
  const email = clean(p.email, 120).toLowerCase(), r = must(await sb.rpc("find_pass", { p_event: g.event, p_email: email, p_phone: clean(p.phone, 30) })) as any;
  if (!r?.ok) return no(r?.error || "not_found", 404);
  const m = must(await sb.from("flockr_members").select("token").eq("group_id", g.id).eq("email", email).is("left_at", null).maybeSingle()) as any;
  return m ? json({ ok: true, url: `/flockr/${g.code}?me=${m.token}` }) : no("not_found", 404);
}

/* ---------- admin (same session token as the rest of /admin) ---------- */
async function isAdmin(token: string) {
  if (!token || !token.includes(".")) return false; const [pl, sg] = token.split(".");
  try {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("oiwg-admin-session:" + env("SUPABASE_SERVICE_ROLE_KEY")), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("HMAC", key, Uint8Array.from(atob(sg), (c) => c.charCodeAt(0)), new TextEncoder().encode(pl))) return false;
    const x = JSON.parse(atob(pl)); return !(x.exp && x.exp < Date.now() / 1000);
  } catch { return false; }
}
const linkMail = (g: any, m: any): Mail => ({ to: m.email, subject: "Your Flockr profile is ready", text: `Hi ${first(m.name)},\n\nYour 30 days start here:\n${home(g, m)}\n\nThis link is yours alone. It opens your profile without a password, so don't forward it.\n\n${m.goal ? `Your goal: ${m.goal}\n\n` : "First, write the one thing you'll finish in 30 days.\n\n"}Do these today, they take 3 minutes:\n1. Check your goal says what you mean.\n2. Record yourself saying it. Only your coach and your person can see the video.\n3. Send your person their link, so they can follow your progress.\n\nAfter that it's one tap a day: did it, partly, or missed.\n\nGenie` });
const A: Record<string, (p: any) => Promise<Response>> = {
  admin_get: async () => {
    const g = must(await sb.from("flockr_groups").select("*").order("starts_on", { ascending: false }).limit(1).maybeSingle()) as any; if (!g) return no("none");
    const [mem, coaches] = await Promise.all([sb.from("flockr_members").select("*").eq("group_id", g.id).is("left_at", null).order("name").then(must) as Promise<any[]>, sb.from("flockr_coaches").select("*").eq("group_id", g.id).order("created_at").then(must) as Promise<any[]>]);
    const D = await daysOf(mem.map((m) => m.id));
    return json({ ok: true, group: { ...g, ...grp(g) }, coaches: coaches.map((c) => ({ id: c.id, name: c.name, link: `${SITE}/flockr/coach/${c.token}`, people: mem.filter((m) => m.coach_id === c.id).length })),
      members: mem.map((m) => ({ id: m.id, name: m.name, email: m.email, goal: m.goal, link: home(g, m), coach_id: m.coach_id, opened: !!m.opened_at, sent: !!m.link_sent_at, video: !!m.video_path, person: !!m.person_seen_at, wants_genie: !!m.wants_genie_at, can_goal: canGoal({ ...m, g }), ...stats(D[m.id]) })) });
  },
  admin_save: async (p) => {
    const o: Record<string, unknown> = {}, date = (v: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(v));
    for (const k of ["reminders_on", "buddies_on", "coach_sees_phone", "is_open"]) if (typeof p[k] === "boolean") o[k] = p[k];
    if (date(p.starts_on)) o.starts_on = p.starts_on; if (date(p.buddies_from)) o.buddies_from = p.buddies_from;
    if (p.name) o.name = clean(p.name, 40);
    for (const [k, a, b] of [["reminder_hour", 0, 23], ["days", 7, 366], ["goal_edit_days", 0, 366]] as const) if (Number.isInteger(p[k]) && p[k] >= a && p[k] <= b) o[k] = p[k];
    if (!Object.keys(o).length) return no("empty"); must(await sb.from("flockr_groups").update(o).eq("id", p.group)); return json({ ok: true });
  },
  coach_add: async (p) => { const name = clean(p.name, 40); if (!name) return no("name"); must(await sb.from("flockr_coaches").insert({ group_id: p.group, name })); return json({ ok: true }); },
  coach_remove: async (p) => { must(await sb.from("flockr_coaches").delete().eq("id", p.id)); return json({ ok: true }); },
  coach_assign: async (p) => { must(await sb.from("flockr_members").update({ coach_id: p.coach || null }).eq("id", p.id)); return json({ ok: true }); },
  /* gives everyone without a coach to whoever has the fewest people */
  coach_spread: async (p) => {
    const cs = must(await sb.from("flockr_coaches").select("id").eq("group_id", p.group)) as any[]; if (!cs.length) return no("coaches");
    const mem = must(await sb.from("flockr_members").select("id,coach_id").eq("group_id", p.group).is("left_at", null)) as any[], load = Object.fromEntries(cs.map((c) => [c.id, mem.filter((m) => m.coach_id === c.id).length])), give: Record<string, string[]> = {};
    for (const m of mem.filter((x) => !x.coach_id)) { const c = Object.keys(load).sort((a, b) => load[a] - load[b])[0]; load[c]++; (give[c] ??= []).push(m.id); }
    for (const c in give) must(await sb.from("flockr_members").update({ coach_id: c }).in("id", give[c])); return json({ ok: true });
  },
  goal_open: async (p) => { must(await sb.from("flockr_members").update({ goal_reopened: true }).eq("id", p.id)); return json({ ok: true }); },
  links_test: async (p) => {
    const g = must(await sb.from("flockr_groups").select("*").eq("id", p.group).single()) as any, to = await setting("notify_email"); if (!to) return no("email");
    const ok = await mail([{ ...linkMail(g, { name: "Genie", token: "SAMPLE-LINK", goal: "Get my first 5 orders" }), to }]); return ok ? json({ ok: true, to }) : no("email", 502);
  },
  links_send: async (p) => {
    const g = must(await sb.from("flockr_groups").select("*").eq("id", p.group).single()) as any, at = new Date().toISOString();
    let q = sb.from("flockr_members").update({ link_sent_at: at }).eq("group_id", g.id).is("left_at", null); q = p.id ? q.eq("id", p.id) : q.is("link_sent_at", null);
    const mem = must(await q.select("*")) as any[]; let sent = 0; // claimed first, so two taps can't send twice
    for (let i = 0; i < mem.length; i += 100) { const part = mem.slice(i, i + 100);
      if (await mail(part.map((m) => linkMail(g, m)))) sent += part.length; else await sb.from("flockr_members").update({ link_sent_at: null }).in("id", part.map((m) => m.id)); }
    return sent === mem.length ? json({ ok: true, sent }) : json({ ok: false, error: "email", sent }, 502);
  },
};

async function cron(req: Request) {
  const key = await setting("cron_key"); if (!key || req.headers.get("x-cron-key") !== key) return new Response("forbidden", { status: 403 });
  const hour = new Date(Date.now() + H).getUTCHours(), t = today(); let emails = 0, pushes = 0;
  for (const g of must(await sb.from("flockr_groups").select("*").eq("reminders_on", true).eq("is_open", true)) as any[]) {
    const n = dayNo(g); if (hour !== g.reminder_hour || n < 1 || n > g.days) continue;
    const mem = must(await sb.from("flockr_members").select("*").eq("group_id", g.id).is("left_at", null).or("link_sent_at.not.is.null,opened_at.not.is.null").or(`reminded_on.is.null,reminded_on.neq.${t}`)) as any[];
    const done = new Set((must(await sb.from("flockr_days").select("member_id").eq("day", t).limit(1000)) as any[]).map((d) => d.member_id)), due = mem.filter((m) => !done.has(m.id)); if (!due.length) continue;
    const claimed = must(await sb.from("flockr_members").update({ reminded_on: t }).in("id", due.map((m) => m.id)).select("id")) as any[], mine = new Set(claimed.map((c) => c.id)), go = due.filter((m) => mine.has(m.id)), by = Object.fromEntries(go.map((m) => [m.id, m]));
    pushes += await push(go.map((m) => m.id), `Day ${n}: how did today go?`, "One tap: did it, partly, or missed.", (id) => `/flockr/${g.code}?me=${by[id].token}`);
    const em = go.filter((m) => m.email_on).map((m) => ({ to: m.email, subject: `Day ${n} of ${g.days}: how did today go?`, text: `Hi ${first(m.name)},\n\n${m.goal ? `Your goal: ${m.goal}` : "You haven't written your goal yet. Start there."}${m.daily ? `\nWhat you said you'd do every day: ${m.daily}` : ""}\n\nOne tap: did it, partly, or missed.\n${home(g, m)}\n\nGenie\n\nDon't want these emails? Turn them off under Settings on your profile.` }));
    if (em.length && await mail(em)) emails += em.length;
  }
  return json({ ok: true, emails, pushes });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    if (req.method === "GET") { // home-screen app file: opens straight on this person's profile
      const t = new URL(req.url).searchParams.get("manifest") ?? "", m = await member(t); if (!m) return no("gone", 404);
      const u = `${SITE}/flockr/${m.g.code}?me=${m.token}`;
      return new Response(JSON.stringify({ name: "Flockr", short_name: "Flockr", id: "/flockr", start_url: u, scope: `${SITE}/flockr`, display: "standalone", background_color: "#E8E3DA", theme_color: "#E8E3DA", icons: [192, 512].map((s) => ({ src: `${SITE}/flockr-${s}.png`, sizes: `${s}x${s}`, type: "image/png" })) }), { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-store", ...CORS } });
    }
    const p = await req.json().catch(() => ({})), a = String(p.a);
    if (a === "cron") return await cron(req);
    if (Object.hasOwn(A, a)) return await isAdmin(String(p.admin ?? "")) ? await A[a](p) : no("invalid_or_expired_token", 401);
    if (a === "person_page") return await personPage(p);
    if (a === "public_page") return await publicPage(p);
    if (a === "coach_page") return await coachPage(p);
    if (a === "find") return await find(p);
    if (Object.hasOwn(M, a)) { const m = await member(String(p.token)); return m ? await M[a](m, p) : no("link", 401); }
    return no("unknown");
  } catch (e) { console.error(e); return no("server", 500); }
});
