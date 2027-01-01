/* flockr-open-mail: one email to every accepted member when Community opened (1 January 2027, approved by Genie). Each person gets it once (fk_analytics_events: open_mail).
   Needs the webhook secret. { secret } only counts. { secret, go:true } sends. */
import { createClient } from "npm:@supabase/supabase-js@2";
const E = (k: string) => Deno.env.get(k) ?? "";
const sb = createClient(E("SUPABASE_URL"), E("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
// deno-lint-ignore no-explicit-any
function mail(c: any, to: string, up: boolean) {
  let n = String(c.name ?? "").trim().split(/\s+/)[0] || "there"; n = n[0].toUpperCase() + n.slice(1);
  const link = `https://www.eugeneobo.com/flockr?me=${c.token}`, head = "Flockr is open. Come in";
  const lines = [`Hi ${n},`, "Happy New Year. The community is open, and today is Day 1.",
    up ? "You've already uploaded today, and you were the first. Now find a team: up to 3 people to do January with." : "Do one small thing for your goal and upload it before midnight. Then find a team: up to 3 people to do January with.",
    "I've left a post at the top for you. Tell me what's most likely to stop you this month."];
  const btn = "Open Flockr", priv = "This link is only for you, so please don't share it.";
  const p = (t: string) => `<p style="font-size:16px;line-height:1.65;color:#c9c9c9;margin:0 0 16px">${esc(t)}</p>`;
  const html = `<div style="font-family:-apple-system,system-ui,sans-serif;max-width:480px;margin:0 auto;padding:32px 22px;background:#0a0a0a;color:#ebebeb"><img src="https://www.eugeneobo.com/flockr-192.png" width="48" height="48" alt="Flockr" style="border-radius:12px"><h1 style="font-size:24px;line-height:1.25;margin:20px 0 14px;color:#ffffff">${head}</h1>${lines.map(p).join("")}<p style="margin:24px 0"><a href="${link}" style="display:inline-block;background:#E2492A;color:#121110;font-weight:800;font-size:16px;text-decoration:none;padding:15px 28px;border-radius:12px">${btn}</a></p>${p(priv)}${p("Genie")}</div>`;
  return { from: E("RESEND_FROM") || "Genie <genie@eugeneobo.com>", to: [to], reply_to: "genie@eugeneobo.com", subject: head, html, text: `${lines.join("\n\n")}\n\n${btn}: ${link}\n\n${priv}\n\nGenie` };
}
Deno.serve(async (req) => {
  const q = await req.json().catch(() => ({}));
  const { data: s } = await sb.from("app_settings").select("value").eq("key", "webhook_secret").single();
  if (!q.secret || q.secret !== s?.value) return json({ ok: false }, 401);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
  if (today !== "2027-01-01") return json({ ok: false, error: "only for 1 January", today });
  const [{ data: all, error: e1 }, { data: done, error: e2 }, { data: ups, error: e3 }] = await Promise.all([
    sb.from("fk_challengers").select("id,name,email,token").eq("removed", false).eq("tester", false).eq("review", "approved").or("owner.is.null,owner.eq.false").order("name"),
    sb.from("fk_analytics_events").select("event_data").eq("event_type", "open_mail").limit(1000),
    sb.from("fk_uploads").select("challenger_id").gte("created_at", "2027-01-01T00:00:00+01:00"),
  ]);
  if (e1 || e2 || e3) return json({ ok: false, error: "read" }, 500);
  const had = new Set((done ?? []).map((d) => d.event_data?.challenger_id)), up = new Set((ups ?? []).map((u) => u.challenger_id)), at = (c: { email: string }) => String(c.email ?? "").trim().toLowerCase();
  const list = (all ?? []).filter((c) => !had.has(c.id) && c.token && at(c).includes("@"));
  if (!q.go) return json({ would: list.length, names: list.map((c) => c.name), up: list.filter((c) => up.has(c.id)).map((c) => c.name) });
  if (!list.length) return json({ ok: true, sent: 0 });
  const r = await fetch("https://api.resend.com/emails/batch", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${E("RESEND_API_KEY")}`, "Idempotency-Key": `open-mail-${list[0].id}-${list.length}` }, body: JSON.stringify(list.map((c) => mail(c, at(c), up.has(c.id)))) }).catch(() => null);
  if (!r?.ok) return json({ ok: false, error: (await r?.text().catch(() => ""))?.slice(0, 300) ?? "network" }, 502);
  const ids = (await r.json().catch(() => ({})))?.data?.length;
  const { error } = await sb.from("fk_analytics_events").insert(list.map((c) => ({ event_type: "open_mail", event_data: { challenger_id: c.id, on: today } })));
  return json({ ok: !error, sent: list.length, accepted: ids, recorded: !error });
});
