/* flockr-review: answers forms within about a minute of being sent, using the same check as the form (flockr-check, kind "plan").
   Clear: accepted. Not clear: sent back with one question. Anything private, unsafe, or sent back 3 times already stays in Approvals for Genie, and he's told.
   Called by the database when a form is sent and every minute (fk_auto_go). Off when "Answer forms straight away" is off in admin.
   { secret, dry:true, id? } only says what it would do. */
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3";
const E = (k: string) => Deno.env.get(k) ?? "";
const sb = createClient(E("SUPABASE_URL"), E("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
const PHONE = /(\+?234|\b0)[\s-]?[789][\s-]?[01](?:[\s-]?\d){7,8}/, MAIL = /@(gm(ai|ia|a)l{1,2}m?\.(co|con|cm|om)|gmai\.com|gmial\.com|gmal\.com|gmaill?m\.com|gnail\.com|yaho\.com|yahoo\.(co|con)|hotmial\.com|iclou\.com)$/i;
/* their respected person has to be reachable */
// deno-lint-ignore no-explicit-any
function person(c: any) {
  const d = String(c.form?.personPhone ?? "").replace(/\D/g, ""), ng = (d.startsWith("0") && !d.startsWith("00")) || d.startsWith("234"), bad = ng && ![11, 13].includes(d.length) && !(d.startsWith("2340") && d.length === 14), m = String(c.form?.personEmail ?? "").trim();
  return [bad && "phone number", MAIL.test(m) && `email (${m})`].filter(Boolean).join(" and ");
}
const strip = (s: string) => { const t = s.replace(/^i(['’]?ll| will)\s+/i, "").replace(/\.$/, ""); return t ? t[0].toUpperCase() + t.slice(1) : t; };
async function tell(title: string, body: string) {
  const subj = E("VAPID_SUBJECT"); webpush.setVapidDetails(subj.startsWith("mailto:") ? subj : "mailto:oboeugene@gmail.com", E("VAPID_PUBLIC_KEY"), E("VAPID_PRIVATE_KEY"));
  const { data } = await sb.from("fk_push_subscriptions").select("endpoint,p256dh,auth").eq("is_active", true).eq("role", "admin");
  await Promise.all((data ?? []).map((s) => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ url: "/flockr/admin", tag: "flockr", title, body })).catch(() => {})));
}
Deno.serve(async (req) => {
  const q = await req.json().catch(() => ({}));
  const { data: s } = await sb.from("app_settings").select("value").eq("key", "webhook_secret").single();
  if (!q.secret || q.secret !== s?.value) return json({ ok: false }, 401);
  const { data: app } = await sb.from("public_settings").select("value").eq("key", "flockr_app").single();
  if (!q.dry && !app?.value?.auto) return json({ ok: true, off: true });
  let l = sb.from("fk_challengers").select("id,name,goal_raw,daily,form,payment_status,submitted_at,auto_seen,auto_n").eq("review", "waiting").eq("removed", false).eq("owner", false).eq("tester", false).not("signature", "is", null).order("submitted_at").limit(20);
  if (q.id) l = l.eq("id", q.id);
  const { data, error } = await l; if (error) return json({ ok: false, error: "read" }, 500);
  const end = new Date(Date.parse(app!.value.starts_on + "T12:00:00Z") + 27 * 864e5).toLocaleDateString("en-GB", { day: "numeric", month: "long" }), out: unknown[] = [], stop = Date.now() + 40000;
  for (const c of (data ?? []).filter((c) => c.auto_seen !== c.submitted_at)) {
    if (Date.now() > stop) break;
    let act = "", note: string | null = null, goal: string | null = null, why = "";
    const text = `${c.goal_raw} ${c.daily}`, wait = Date.now() - Date.parse(c.submitted_at), bad = person(c);
    if (!["free", "paid"].includes(c.payment_status)) { act = "hold"; why = "payment"; }
    else if (PHONE.test(text)) { act = "changes"; note = "Please take the phone number out of your goal. Members will see it."; }
    else {
      const r = await fetch(`${E("SUPABASE_URL")}/functions/v1/flockr-check`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "plan", goal: c.goal_raw, daily: c.daily, year: c.form?.year, end }), signal: AbortSignal.timeout(12000) }).then((x) => x.ok ? x.json() : null).catch(() => null);
      if (!r) { if (wait < 10 * 60_000) { out.push({ n: c.name, later: true }); continue; } act = "hold"; why = "check is down"; }
      else if (r.care || r.flag) { act = "hold"; why = "needs Genie"; }
      else if (r.ok) { if (bad) { act = "changes"; note = `Your goal is clear. Just check the ${bad} of the person you respect. Something looks wrong there.`; } else { act = "approved"; if (String(c.goal_raw).trim().split(/\s+/).length < 4 && r.goal) goal = strip(r.goal); } }
      else { act = "changes"; note = r.ask + (bad ? ` Please also check the ${bad} of the person you respect.` : ""); }
    }
    if (act === "changes" && c.auto_n >= 3) { act = "hold"; why = "sent back 3 times"; }
    if (q.dry) { out.push({ n: c.name, act, note, goal, why }); continue; }
    const { data: did, error: e } = await sb.rpc("fk_auto_review", { p_id: c.id, p_sent: c.submitted_at, p_do: act, p_note: note, p_goal: goal });
    if (e) console.error(e.message); out.push({ n: c.name, act, did });
    if (did && act === "approved") await tell(`${c.name} is in`, String(goal ?? c.goal_raw).slice(0, 120));
    await new Promise((z) => setTimeout(z, 1200)); // the email service takes two a second
  }
  return json({ ok: true, out });
});
