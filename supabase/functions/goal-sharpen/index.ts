/*
 * goal-sharpen: rewrites a weak goal into a strong one (the "Sharpen it for me" button in js/goal-meter.js).
 * POST { goal, source? } -> { goal }
 * A strong goal: starts with an action, has a number anyone could check, a real date, and depends only on the person.
 * Env: GROQ_API_KEY
 */
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });

const SYSTEM = `You turn someone's rough goal into ONE strong goal sentence they can commit to.
A strong goal:
- starts with a verb for something they do (write, finish, post, apply, save, call, launch, read, run)
- has a number anyone could check (5 jobs, 4 books, 30 videos, N200,000)
- has a real date (e.g. "by 31 January")
- depends only on them, never on other people saying yes. "Get hired" becomes "Apply to 20 jobs". "Get 1,000 followers" becomes "Post 30 videos".
Rules:
- Keep their intent and their words where you can. Do not invent a different goal.
- Pick a realistic number and a date 4 to 8 weeks after today, unless they gave one.
- Max 18 words. Plain English a Nigerian reader gets at a glance. Use the naira sign for money.
- No quotation marks, no emojis, no em dashes, no preamble. Do not start with "I will".
- Output the goal sentence only.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const key = Deno.env.get("GROQ_API_KEY");
  if (!key) return json({ error: "not_configured" }, 500);
  const b = await req.json().catch(() => ({}));
  const goal = String(b.goal ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  if (goal.split(" ").length < 2) return json({ error: "too_short" }, 400);
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", signal: ctrl.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "openai/gpt-oss-20b", reasoning_effort: "low", max_tokens: 400, temperature: 0.4,
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: `Today is ${today}.\nTheir goal: ${goal}` }],
      }),
    });
    const d = await r.json();
    if (d.error) return json({ error: "ai" }, 502);
    let out = String(d?.choices?.[0]?.message?.content ?? "").trim().split("\n")[0];
    out = out.replace(/^["'“‘]+|["'”’]+$/g, "").replace(/\s*[—–]\s*/g, ", ").replace(/^i will\s+/i, "").trim();
    if (!out || out.length > 200) return json({ error: "empty" }, 502);
    out = out.charAt(0).toUpperCase() + out.slice(1);
    if (!/[.!?]$/.test(out)) out += ".";
    return json({ goal: out });
  } catch {
    return json({ error: "timeout" }, 504);
  } finally { clearTimeout(t); }
});
