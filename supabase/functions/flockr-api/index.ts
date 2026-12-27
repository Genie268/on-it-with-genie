/*
 * flockr-api: Flockr, from Session 07 on. A monthly group opens on the 1st, closes after 28 days, and starts again on the next 1st. Session 06's weekly group stays on squads-api.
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
/* monthly groups: from here on g.starts_on means the start of the round we're in (or the first one, before it begins) */
const fix = (g: any) => { if (g && !g.first_on) { g.first_on = g.starts_on; const s = today().slice(0, 8) + "01"; if (g.monthly && s > g.starts_on) g.starts_on = s; } return g; };
const nextOn = (g: any) => (g.monthly ? new Date(Date.UTC(+g.starts_on.slice(0, 4), +g.starts_on.slice(5, 7), 1)).toISOString().slice(0, 10) : null);
const nice = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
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
  const m = must(await sb.from("flockr_members").select("*, g:flockr_groups(*), coach:flockr_coaches(id,name)").eq("token", token).is("left_at", null).maybeSingle()) as any;
  if (!m) return null; fix(m.g); return await roll(m);
}
/* a new month: last month goes into their history, and the goal they set for this one (if any) takes over */
async function roll(m: any) {
  const g = m.g, s = g.starts_on; if (m.round === s || (m.round && m.round > s)) return m;
  if (!m.round || m.round < g.first_on) { if (m.goal) { must(await sb.from("flockr_members").update({ round: s }).eq("id", m.id)); m.round = s; } return m; }
  const st = stats((must(await sb.from("flockr_days").select("day,status").eq("member_id", m.id).gte("day", m.round).lt("day", s).order("day")) ?? []) as any[]), n = m.next;
  must(await sb.from("flockr_rounds").upsert({ member_id: m.id, starts_on: m.round, goal: m.goal, proof: m.proof, did: st.did, partly: st.partly }));
  const p = { round: n?.goal ? s : null, goal: n?.goal ?? null, proof: n?.proof ?? null, daily: n?.daily ?? null, cue: n?.cue ?? null, next: null, goal_reopened: false };
  must(await sb.from("flockr_members").update(p).eq("id", m.id).eq("round", m.round)); return Object.assign(m, p);
}
async function signed(paths: (string | null)[]) {
  const p = [...new Set(paths.filter(Boolean))] as string[], out: Record<string, string> = {};
  if (p.length) { const { data } = await sb.storage.from(BUCKET).createSignedUrls(p, 6 * 3600); (data ?? []).forEach((x: any) => { if (x.signedUrl) out[x.path] = x.signedUrl; }); }
  return out;
}
async function daysOf(ids: string[], from: string) {
  const out: Record<string, any[]> = {}; ids.forEach((i) => (out[i] = []));
  for (let i = 0; i < ids.length; i += 25) (must(await sb.from("flockr_days").select("id,member_id,day,status,note,photo_path,voice_path,voice_s,hidden,removed,seen_at,why,updated_at").in("member_id", ids.slice(i, i + 25)).gte("day", from).order("day").limit(1000)) ?? []).forEach((d: any) => out[d.member_id].push(d));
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
const grp = (g: any) => ({ code: g.code, name: g.name, starts_on: g.starts_on, days: g.days, today: today(), day: dayNo(g), over: dayNo(g) > g.days, monthly: !!g.monthly, next_on: nextOn(g) });
/* quiet days in a row before today, for someone who had already started. 2 or more and we ask what got in the way. */
const gapOf = (days: any[], g: any) => {
  const ok = days.filter((d) => d.status !== "missed").map((d) => d.day).pop(), n = dayNo(g); if (!ok || n < 1 || n > g.days || ok >= today()) return 0;
  const said = days.some((d) => d.why && d.day > ok); return said ? 0 : Math.round((Date.parse(today()) - Date.parse(ok)) / DAY) - 1;
};
const ahead = (m: any) => !!m.round && m.round > m.g.starts_on; // first goal written while we're closed: it already belongs to next month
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
  const D = await daysOf([m.id, ...(bid ? [bid] : [])], g.starts_on), ids = D[m.id].map((d) => d.id);
  const [cheers, re, past] = await Promise.all([
    (ids.length ? sb.from("flockr_cheers").select("day_id,member_id").in("day_id", ids).then(must) : []) as Promise<any[]>,
    (ids.length ? sb.from("flockr_replies").select("day_id,created_at").in("day_id", ids).neq("member_id", m.id).is("removed_at", null).then(must) : []) as Promise<any[]>,
    sb.from("flockr_rounds").select("starts_on,goal,did,partly").eq("member_id", m.id).order("starts_on", { ascending: false }).then(must) as Promise<any[]>,
  ]);
  const { count: inToday } = await sb.from("flockr_days").select("id, m:flockr_members!flockr_days_member_id_fkey!inner(group_id)", { count: "exact", head: true }).eq("day", today()).eq("m.group_id", g.id);
  const taken = new Set(bud.filter((b) => b.status === "yes").flatMap((b) => [b.asker, b.asked]));
  const open = buddyOpen(g), S = await signed([m.photo_path, m.video_path, ...mem.map((x) => x.photo_path), ...D[m.id].flatMap((d) => [d.photo_path, d.voice_path])]);
  const card = (x: any) => ({ id: x.id, name: short(x.name), photo: S[x.photo_path] ?? null });
  return {
    ok: true, group: { ...grp(g), size: mem.length, in_today: inToday ?? 0, buddies: open, buddies_from: g.buddies_on ? g.buddies_from : null },
    me: { id: m.id, name: m.name, first: first(m.name), goal: m.goal, proof: m.proof, daily: m.daily, cue: m.cue, next: ahead(m) ? { goal: m.goal, proof: m.proof, daily: m.daily, cue: m.cue } : m.next, gap: gapOf(D[m.id], g), past, news: re.filter((x) => !m.community_seen_at || x.created_at > m.community_seen_at).length, why: m.why, big_goal: m.big_goal, big_when: m.big_when, can_goal: canGoal(m), goal_public: m.goal_public,
      photo: S[m.photo_path] ?? null, video: S[m.video_path] ?? null, video_public: m.video_public, email_on: m.email_on, buddy_ok: m.buddy_ok,
      days: Object.fromEntries(D[m.id].map((d) => [d.day, { status: d.status, note: d.note, photo: S[d.photo_path] ?? null, voice: S[d.voice_path] ?? null, voice_s: d.voice_s, why: d.why, hidden: d.hidden, seen: !!d.seen_at, cheers: cheers.filter((c) => c.day_id === d.id).length, replies: re.filter((c) => c.day_id === d.id).length }])), ...stats(D[m.id]) },
    person: { name: m.person_name, link: `${SITE}/flockr/p/${m.person_token}`, shared: !!m.person_shared_at, seen: m.person_seen_at },
    coach: m.coach ? { name: m.coach.name } : null, wants_genie: !!m.wants_genie_at,
    buddy: bid && by[bid] ? { ...card(by[bid]), goal: by[bid].goal, ...stats(D[bid]), cal: cal(D[bid]), nudged: await nudgedRecently(m.id, bid) } : null,
    asks: open && !bid ? bud.filter((b) => b.status === "asked" && b.asked === m.id && by[b.asker] && !taken.has(b.asker)).map((b) => ({ ask: b.id, ...card(by[b.asker]), goal: by[b.asker].goal })) : [],
    askable: open && !bid && m.buddy_ok ? mem.filter((x) => x.buddy_ok && x.id !== m.id && !taken.has(x.id)).map((x) => ({ ...card(x), asked: bud.some((b) => b.status === "asked" && b.asker === m.id && b.asked === x.id) })) : [],
  };
}

/* ---------- community ----------
 * Only proof becomes a post: a check-in with a note, photo or voice note, from someone who joined. It opens for the day once you've checked in yourself
 * (missed counts), shows today and yesterday, and puts posts nobody has answered first. No scores, no ranking. */
async function community(m: any) {
  const g = m.g, t = today(), n = dayNo(g), open = n >= 1 && n <= g.days;
  await sb.from("flockr_members").update({ community_seen_at: new Date().toISOString() }).eq("id", m.id);
  const all = must(await sb.from("flockr_members").select("id,name,goal,photo_path,goal_public").eq("group_id", g.id).is("left_at", null).order("name")) as any[], mem = all.filter((x) => x.goal_public);
  const D = mem.length ? await daysOf(mem.map((x) => x.id), g.starts_on) : {}, isIn = (x: any) => D[x.id]?.some((d) => d.day === t);
  const mine = must(await sb.from("flockr_days").select("id").eq("member_id", m.id).eq("day", t).maybeSingle()), locked = open && !mine, joined = m.goal_public;
  const bad = new Set((must(await sb.from("flockr_reports").select("day_id,reply_id").eq("member_id", m.id)) as any[]).flatMap((x) => [x.day_id, x.reply_id]).filter(Boolean));
  const posts = !joined || !open ? [] : mem.flatMap((x) => D[x.id].map((d, i) => ({ d, x, birds: D[x.id].slice(0, i + 1).filter((q) => q.status !== "missed").length,
    back: d.status === "missed" ? 0 : (() => { const p = D[x.id].slice(0, i).filter((q) => q.status !== "missed").pop(); return p ? Math.round((Date.parse(d.day) - Date.parse(p.day)) / DAY) - 1 : 0; })() })))
    .filter(({ d }) => d.day >= add(t, -1) && d.status !== "missed" && !d.hidden && !d.removed && (d.note || d.photo_path || d.voice_path) && !bad.has(d.id));
  const see = locked ? [] : posts.sort((a, b) => (a.d.updated_at < b.d.updated_at ? 1 : -1)).slice(0, 60), ids = see.map((p) => p.d.id);
  const [ch, re] = ids.length ? await Promise.all([sb.from("flockr_cheers").select("day_id,member_id,kind").in("day_id", ids).then(must), sb.from("flockr_replies").select("id,day_id,member_id,body,created_at").in("day_id", ids).is("removed_at", null).order("created_at").then(must)]) as any[][] : [[], []];
  const who = Object.fromEntries(all.map((x) => [x.id, x])), S = await signed([...mem.map((x) => x.photo_path), ...see.flatMap((p) => [p.d.photo_path, p.d.voice_path])]);
  const out = see.map(({ d, x, birds, back }) => { const c = ch.filter((q) => q.day_id === d.id), own = x.id === m.id, rs = re.filter((q) => q.day_id === d.id && !bad.has(q.id));
    return { id: d.id, who: x.id, name: short(x.name), photo: S[x.photo_path] ?? null, goal: x.goal, day: dayNo(g, d.day), today: d.day === t, status: d.status, note: d.note, pic: S[d.photo_path] ?? null, voice: S[d.voice_path] ?? null, voice_s: d.voice_s, birds, back: back >= 2 ? back : 0, own,
      re: { well: 0, respect: 0, same: 0, ...Object.fromEntries(["well", "respect", "same"].map((k) => [k, c.filter((q) => q.kind === k).length])) }, my: c.find((q) => q.member_id === m.id)?.kind ?? null, from: own ? c.map((q) => first(who[q.member_id]?.name)).slice(0, 12) : null,
      replies: rs.map((q) => ({ id: q.id, name: short(who[q.member_id]?.name || "Someone"), photo: S[who[q.member_id]?.photo_path] ?? null, body: q.body, own: q.member_id === m.id })) }; });
  const rank = (p: any) => (p.today ? 0 : 2) + (!p.own && !p.replies.length && !(p.re.well + p.re.respect + p.re.same) ? 0 : 1);
  return json({ ok: true, joined, open, locked, over: n > g.days, waiting: locked ? posts.filter((p) => p.x.id !== m.id).length : 0, note: g.host_note ? { text: g.host_note, at: g.host_note_at } : null,
    people: joined ? mem.map((x) => ({ id: x.id, name: short(x.name), photo: S[x.photo_path] ?? null, goal: x.goal, in: !!isIn(x), me: x.id === m.id })).sort((a, b) => +b.in - +a.in) : [], joined_count: mem.length, posts: out.sort((a, b) => rank(a) - rank(b)) });
}
/* a post this member may react to or reply to */
async function postFor(m: any, id: unknown) {
  if (!m.goal_public || !isId(String(id))) return null;
  const d = must(await sb.from("flockr_days").select("id,hidden,removed, m:flockr_members!flockr_days_member_id_fkey!inner(*)").eq("id", id).maybeSingle()) as any;
  return d && d.m.group_id === m.group_id && d.m.goal_public && !d.m.left_at && !d.hidden && !d.removed ? d : null;
}

/* ---------- member actions ---------- */
const patch = async (m: any, p: Record<string, unknown>) => { must(await sb.from("flockr_members").update({ ...p, updated_at: new Date().toISOString() }).eq("id", m.id)); return json({ ok: true }); };
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "audio/mp4": "m4a", "audio/webm": "weba", "audio/mpeg": "mp3", "audio/ogg": "ogg", "audio/aac": "aac" };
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
    if (p.voice_path) { if (!owns(m, String(p.voice_path), "voice")) return no("path"); row.voice_path = p.voice_path; row.voice_s = Math.max(1, Math.min(90, Math.round(+p.voice_s) || 1)); }
    if (typeof p.hidden === "boolean") row.hidden = p.hidden;
    if (p.drop === "photo") row.photo_path = null; if (p.drop === "voice") { row.voice_path = null; row.voice_s = null; }
    must(await sb.from("flockr_days").upsert(row, { onConflict: "member_id,day" }));
    return json({ ok: true, ...stats((await daysOf([m.id], m.g.starts_on))[m.id]) });
  },
  community: async (m) => community(m),
  /* back after 2 or more quiet days: one honest line, then today is a new start */
  comeback: async (m, p) => {
    const why = clean(p.why, 300); if (why.length < 3) return no("why");
    const d = (await daysOf([m.id], m.g.starts_on))[m.id], gap = gapOf(d, m.g); if (gap < 1) return json({ ok: true });
    const had = new Set(d.map((x) => x.day)), rows = Array.from({ length: gap }, (_, i) => add(today(), -1 - i)).filter((x) => !had.has(x)).map((day) => ({ member_id: m.id, day, status: "missed" }));
    if (rows.length) must(await sb.from("flockr_days").upsert(rows, { onConflict: "member_id,day", ignoreDuplicates: true }));
    must(await sb.from("flockr_days").update({ why }).eq("member_id", m.id).eq("day", add(today(), -1))); return json({ ok: true });
  },
  next: async (m, p) => {
    if (!m.g.monthly || dayNo(m.g) < m.g.days - 1) return no("early"); const goal = clean(p.goal); if (goal.length < 3) return no("goal");
    const n = { goal, proof: clean(p.proof) || null, daily: clean(p.daily) || null, cue: clean(p.cue, 120) || null }; return patch(m, ahead(m) ? n : { next: n });
  },
  react: async (m, p) => {
    const d = await postFor(m, p.id); if (!d || d.m.id === m.id || !["well", "respect", "same"].includes(p.kind)) return no("gone", 404);
    const had = must(await sb.from("flockr_cheers").select("kind").eq("day_id", d.id).eq("member_id", m.id).maybeSingle()) as any;
    if (had?.kind === p.kind) must(await sb.from("flockr_cheers").delete().eq("day_id", d.id).eq("member_id", m.id)); else must(await sb.from("flockr_cheers").upsert({ day_id: d.id, member_id: m.id, kind: p.kind })); return json({ ok: true });
  },
  reply: async (m, p) => {
    const body = clean(p.body, 300), d = await postFor(m, p.id); if (!d) return no("gone", 404); if (!body) return no("empty");
    const { count } = await sb.from("flockr_replies").select("id", { count: "exact", head: true }).eq("member_id", m.id).gte("created_at", new Date(Date.now() - DAY).toISOString()); if ((count ?? 0) >= 60) return no("too_many", 429);
    must(await sb.from("flockr_replies").insert({ day_id: d.id, member_id: m.id, body }));
    if (d.m.id !== m.id) await push([d.m.id], `${first(m.name)} replied to you`, body, () => `/flockr/${m.g.code}?me=${d.m.token}`); return json({ ok: true });
  },
  reply_delete: async (m, p) => { if (isId(String(p.reply))) must(await sb.from("flockr_replies").update({ removed_at: new Date().toISOString() }).eq("id", p.reply).eq("member_id", m.id)); return json({ ok: true }); },
  report: async (m, p) => {
    let day = p.id; if (p.reply) { const q = isId(String(p.reply)) ? must(await sb.from("flockr_replies").select("day_id").eq("id", p.reply).maybeSingle()) as any : null; if (!q) return no("gone", 404); day = q.day_id; }
    const d = await postFor(m, day); if (!d) return no("gone", 404);
    must(await sb.from("flockr_reports").insert(p.reply ? { reply_id: p.reply, member_id: m.id } : { day_id: d.id, member_id: m.id }));
    const to = await setting("notify_email"); if (to) await mail([{ to, subject: "Someone reported a Flockr post", text: `${m.name} reported a ${p.reply ? "reply" : "post"} in ${m.g.name}. It is hidden for them now.\n\nOpen Admin > Bookings > Flockr to remove it or leave it up.` }]); return json({ ok: true });
  },
  profile: async (m, p) => {
    const x = m.goal_public && isId(String(p.id)) ? must(await sb.from("flockr_members").select("id,name,goal,proof,photo_path").eq("id", p.id).eq("group_id", m.group_id).eq("goal_public", true).is("left_at", null).maybeSingle()) as any : null; if (!x) return no("gone", 404);
    const d = (await daysOf([x.id], m.g.starts_on))[x.id], S = await signed([x.photo_path]); return json({ ok: true, them: { id: x.id, name: short(x.name), first: first(x.name), goal: x.goal, proof: x.proof, photo: S[x.photo_path] ?? null, cal: cal(d), ...stats(d) } });
  },
  goal: async (m, p) => {
    if (!canGoal(m)) return no("locked", 409);
    const goal = clean(p.goal); if (goal.length < 3) return no("goal");
    return patch(m, { goal, proof: clean(p.proof) || null, daily: clean(p.daily) || null, ...("cue" in p ? { cue: clean(p.cue, 120) || null } : {}), round: m.g.monthly && dayNo(m.g) > m.g.days ? nextOn(m.g) : m.g.starts_on, goal_edited_at: new Date().toISOString(), goal_reopened: false });
  },
  settings: async (m, p) => {
    const o: Record<string, boolean> = {}; for (const k of ["goal_public", "video_public", "buddy_ok", "email_on"]) if (typeof p[k] === "boolean") o[k] = p[k];
    return Object.keys(o).length ? patch(m, o) : no("empty");
  },
  upload: async (m, p) => {
    const kind = ["photo", "day", "video", "voice"].includes(p.kind) ? p.kind : "", type = clean(p.type, 60).split(";")[0].toLowerCase();
    if (!kind || !EXT[type] || (kind === "video") !== type.startsWith("video/") || (kind === "voice") !== type.startsWith("audio/")) return no("type");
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
  const m = must(await sb.from("flockr_members").select("*, g:flockr_groups(*)").eq("person_token", t).is("left_at", null).maybeSingle()) as any; if (!m) return no("gone", 404); fix(m.g); await roll(m);
  if (p.nudge === true) return nudge(m.g, m.person_token, m.id, "person", first(m.person_name || "Your person"));
  if (!p.preview) await sb.from("flockr_members").update({ person_seen_at: new Date().toISOString() }).eq("id", m.id);
  const d = (await daysOf([m.id], m.g.starts_on))[m.id], S = await signed([m.photo_path, m.video_path]);
  return json({ ok: true, group: grp(m.g), them: { first: first(m.name), name: m.name, goal: m.goal, proof: m.proof, daily: m.daily, photo: S[m.photo_path] ?? null, video: S[m.video_path] ?? null, cal: cal(d), ...stats(d), notes: d.filter((x) => x.note).slice(-5).reverse().map((x) => ({ day: dayNo(m.g, x.day), status: x.status, note: x.note })) }, you: m.person_name, nudged: await nudgedRecently(m.person_token, m.id) });
}
async function publicPage(p: any) {
  const m = isId(String(p.id)) ? must(await sb.from("flockr_members").select("*, g:flockr_groups(*)").eq("id", p.id).eq("video_public", true).is("left_at", null).maybeSingle()) as any : null; if (!m || !m.video_path) return no("private", 404); fix(m.g); await roll(m);
  const d = (await daysOf([m.id], m.g.starts_on))[m.id], S = await signed([m.photo_path, m.video_path]);
  return json({ ok: true, group: grp(m.g), them: { first: first(m.name), name: short(m.name), goal: m.goal, photo: S[m.photo_path] ?? null, video: S[m.video_path] ?? null, cal: cal(d), ...stats(d) } });
}
async function coachPage(p: any) {
  const c = isId(String(p.token)) ? must(await sb.from("flockr_coaches").select("*, g:flockr_groups(*)").eq("token", p.token).maybeSingle()) as any : null; if (!c) return no("gone", 404); fix(c.g);
  if (p.seen) { const x = isId(String(p.seen)) ? must(await sb.from("flockr_members").select("id").eq("id", p.seen).eq("coach_id", c.id).maybeSingle()) as any : null; if (x) must(await sb.from("flockr_days").update({ seen_at: new Date().toISOString() }).eq("member_id", x.id).is("seen_at", null)); return json({ ok: true }); }
  if (p.nudge) { const ok = must(await sb.from("flockr_members").select("id").eq("id", isId(String(p.nudge)) ? p.nudge : c.id).eq("coach_id", c.id).maybeSingle()); return ok ? nudge(c.g, c.id, String(p.nudge), "coach", `${first(c.name)}, your coach,`) : no("gone", 404); }
  const mem = must(await sb.from("flockr_members").select("*").eq("coach_id", c.id).is("left_at", null).order("name")) as any[];
  const D = await daysOf(mem.map((m) => m.id), c.g.starts_on), S = await signed(mem.flatMap((m) => [m.photo_path, m.video_path, ...D[m.id].slice(-3).flatMap((d) => [d.photo_path, d.voice_path])]));
  const sent = mem.length ? must(await sb.from("flockr_nudges").select("to_id").eq("from_id", c.id).gte("created_at", new Date(Date.now() - 12 * H).toISOString())) as any[] : [];
  return json({ ok: true, group: grp(c.g), coach: c.name, people: mem.map((m) => { const s = stats(D[m.id]), l = D[m.id][D[m.id].length - 1];
    const since = l ? Math.round((Date.parse(today()) - Date.parse(l.day)) / DAY) : dayNo(c.g) - 1;
    return { id: m.id, name: m.name, goal: m.goal, proof: m.proof, daily: m.daily, photo: S[m.photo_path] ?? null, video: S[m.video_path] ?? null, phone: c.g.coach_sees_phone ? m.phone : null, cal: cal(D[m.id]), ...s, quiet: dayNo(c.g) > 2 && since >= 2, since, note: l?.note ?? null, why: D[m.id].filter((d) => d.why).pop()?.why ?? null, unseen: D[m.id].filter((d) => !d.seen_at && (d.note || d.photo_path || d.voice_path)).length, latest: D[m.id].slice(-3).reverse().filter((d) => d.note || d.photo_path || d.voice_path).map((d) => ({ day: dayNo(c.g, d.day), status: d.status, note: d.note, pic: S[d.photo_path] ?? null, voice: S[d.voice_path] ?? null, voice_s: d.voice_s })), nudged: sent.some((x) => x.to_id === m.id) }; }) });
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
const linkMail = (g: any, m: any): Mail => ({ to: m.email, subject: "Your Flockr profile is ready", text: `Hi ${first(m.name)},\n\nYour Flockr profile:\n${home(g, m)}\n\nThis link is yours alone. It opens your profile without a password, so don't forward it.\n\n${dayNo(g) < 1 ? `We start on ${nice(g.starts_on)} and close ${g.days} days later, on ${nice(add(g.starts_on, g.days - 1))}. ` : ""}One goal, and one check-in a day.\n\n${m.goal ? `Your goal: ${m.goal}\n\n` : `First, write the one thing you'll finish in ${g.days} days.\n\n`}Do these now, they take 3 minutes:\n1. Check your goal says what you mean.\n2. Pick the person you respect and send them their link.\n3. Record yourself saying your goal. Only your coach and your person can see it.\n\nGenie` });
const A: Record<string, (p: any) => Promise<Response>> = {
  admin_get: async () => {
    const g = must(await sb.from("flockr_groups").select("*").order("starts_on", { ascending: false }).limit(1).maybeSingle()) as any; if (!g) return no("none"); fix(g);
    const [mem, coaches] = await Promise.all([sb.from("flockr_members").select("*").eq("group_id", g.id).is("left_at", null).order("name").then(must) as Promise<any[]>, sb.from("flockr_coaches").select("*").eq("group_id", g.id).order("created_at").then(must) as Promise<any[]>]);
    const D = await daysOf(mem.map((m) => m.id), g.starts_on);
    const reps = must(await sb.from("flockr_reports").select("id, day:flockr_days(note, m:flockr_members!flockr_days_member_id_fkey(name,group_id)), reply:flockr_replies(body, m:flockr_members(name,group_id))").is("done_at", null).order("created_at").limit(50)) as any[];
    return json({ ok: true, group: { ...g, ...grp(g) }, reports: reps.map((x) => ({ id: x.id, what: x.reply ? "Reply" : "Post", who: (x.reply ?? x.day)?.m, text: x.reply?.body ?? x.day?.note ?? "A photo or voice note" })).filter((x) => x.who?.group_id === g.id).map((x) => ({ ...x, who: x.who.name })), coaches: coaches.map((c) => ({ id: c.id, name: c.name, link: `${SITE}/flockr/coach/${c.token}`, people: mem.filter((m) => m.coach_id === c.id).length })),
      members: mem.map((m) => ({ id: m.id, name: m.name, email: m.email, goal: m.goal, link: home(g, m), coach_id: m.coach_id, opened: !!m.opened_at, sent: !!m.link_sent_at, video: !!m.video_path, person: !!m.person_seen_at, wants_genie: !!m.wants_genie_at, can_goal: canGoal({ ...m, g }), ...stats(D[m.id]) })) });
  },
  admin_save: async (p) => {
    const o: Record<string, unknown> = {}, date = (v: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(v));
    for (const k of ["reminders_on", "buddies_on", "coach_sees_phone", "is_open", "monthly"]) if (typeof p[k] === "boolean") o[k] = p[k];
    if (date(p.starts_on)) o.starts_on = p.starts_on; if (date(p.buddies_from)) o.buddies_from = p.buddies_from;
    if (p.name) o.name = clean(p.name, 40);
    if (typeof p.host_note === "string") { o.host_note = clean(p.host_note, 600) || null; o.host_note_at = new Date().toISOString(); }
    for (const [k, a, b] of [["reminder_hour", 0, 23], ["days", 7, 28], ["goal_edit_days", 0, 366]] as const) if (Number.isInteger(p[k]) && p[k] >= a && p[k] <= b) o[k] = p[k];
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
  /* remove hides it for everyone; otherwise it stays up and the report is closed */
  report_done: async (p) => {
    const x = must(await sb.from("flockr_reports").select("*").eq("id", p.id).maybeSingle()) as any; if (!x) return no("gone", 404);
    if (p.remove === true) { if (x.reply_id) must(await sb.from("flockr_replies").update({ removed_at: new Date().toISOString() }).eq("id", x.reply_id)); else must(await sb.from("flockr_days").update({ removed: true }).eq("id", x.day_id)); }
    must(await sb.from("flockr_reports").update({ done_at: new Date().toISOString() }).eq(x.reply_id ? "reply_id" : "day_id", x.reply_id ?? x.day_id)); return json({ ok: true });
  },
  goal_open: async (p) => { must(await sb.from("flockr_members").update({ goal_reopened: true }).eq("id", p.id)); return json({ ok: true }); },
  links_test: async (p) => {
    const g = fix(must(await sb.from("flockr_groups").select("*").eq("id", p.group).single())) as any, to = await setting("notify_email"); if (!to) return no("email");
    const ok = await mail([{ ...linkMail(g, { name: "Genie", token: "SAMPLE-LINK", goal: "Get my first 5 orders" }), to }]); return ok ? json({ ok: true, to }) : no("email", 502);
  },
  links_send: async (p) => {
    const g = fix(must(await sb.from("flockr_groups").select("*").eq("id", p.group).single())) as any, at = new Date().toISOString();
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
  for (const g of must(await sb.from("flockr_groups").select("*").eq("monthly", true).eq("is_open", true)) as any[]) { // everyone moves into the new month, even if they don't open the app
    fix(g); for (const m of must(await sb.from("flockr_members").select("*").eq("group_id", g.id).is("left_at", null).lt("round", g.starts_on)) as any[]) await roll({ ...m, g }); }
  for (const g of must(await sb.from("flockr_groups").select("*").eq("reminders_on", true).eq("is_open", true)) as any[]) {
    fix(g); const n = dayNo(g); if (hour !== g.reminder_hour || n < 1 || n > g.days) continue;
    const mem = must(await sb.from("flockr_members").select("*").eq("group_id", g.id).is("left_at", null).or("link_sent_at.not.is.null,opened_at.not.is.null").or(`reminded_on.is.null,reminded_on.neq.${t}`)) as any[];
    const done = new Set((must(await sb.from("flockr_days").select("member_id").eq("day", t).limit(1000)) as any[]).map((d) => d.member_id)), due = mem.filter((m) => !done.has(m.id) && (m.goal || n <= 3)); if (!due.length) continue; // no goal this month: 3 reminders, then we leave them alone
    const claimed = must(await sb.from("flockr_members").update({ reminded_on: t }).in("id", due.map((m) => m.id)).select("id")) as any[], mine = new Set(claimed.map((c) => c.id)), go = due.filter((m) => mine.has(m.id)), by = Object.fromEntries(go.map((m) => [m.id, m]));
    pushes += await push(go.map((m) => m.id), `Day ${n}: how did today go?`, "One tap: did it, partly, or missed.", (id) => `/flockr/${g.code}?me=${by[id].token}`);
    const em = go.filter((m) => m.email_on).map((m) => ({ to: m.email, subject: `Day ${n} of ${g.days}: how did today go?`, text: `Hi ${first(m.name)},\n\n${m.goal ? `Your goal: ${m.goal}` : "You haven't written your goal yet. Start there."}${m.daily ? `\nWhat you said you'd do${m.cue ? `, ${m.cue}` : ""}: ${m.daily}` : ""}\n\nOne tap: did it, partly, or missed.\n${home(g, m)}\n\nGenie\n\nDon't want these emails? Turn them off on your profile, under You, then Reminders.` }));
    if (em.length && await mail(em)) emails += em.length;
  }
  return json({ ok: true, emails, pushes });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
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
