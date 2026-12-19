import "jsr:@supabase/functions-js/edge-runtime.d.ts";

/* Writes one follow-up question for the live goal card (/card, /live).
   Each event can set who is in the room (opts.ai_context) and, per card, what to ask (step.ai_ask).
   Both are read from goalcard_events by slug, never trusted from the phone. */

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const clip = (v: unknown, n = 220) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

const ASK: Record<string, string> = {
  measure: "Ask how they will know they have done it. Push them to put a number on it.",
  system: "Ask what small thing they will do every week to make it happen. This is their system.",
  why: "Ask why this matters to them. What changes in their life when it is done.",
  person: "Ask who they respect so much they would hate to let them down, someone to check on this goal.",
  reality: "Ask where they honestly are with this goal today.",
  identity: "Ask who they need to become to reach the goal.",
  week: "Ask for one small thing they will do before next Sunday.",
};
const LABEL: Record<string, string> = {
  worry: "Worried about", goal: "Goal (Specific)", measure: "How they will know (Measurable)", system: "Weekly system (Achievable)",
  why: "Why it matters (Relevant)", when: "Deadline (Time-bound)",
};
const DEFAULT_ROOM = "a young person in a Nigerian church";

const system = (room: string) => `You write ONE question for a goal card that ${room} is filling in on their phone during a short talk.
Rules:
- Use their own words from their earlier answers so they see their thinking carried forward.
- Start with their first name once.
- Max 20 words. Simple, direct English a Nigerian audience understands at a glance. Sound like a sharp human mentor.
- Everyday words only. Say know, get, do. Never verify, secure, ensure, achieve, leverage.
- No quotation marks, no emojis, no preamble, no em dashes, no cliches like journey, unlock, level up, mindset, clarity.
- Never give advice or answer for them. Only ask.
- Output the question only.`;

async function eventFor(slug: string) {
  if (!slug) return null;
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !key) return null;
  try {
    const r = await fetch(`${url}/rest/v1/goalcard_events?slug=eq.${encodeURIComponent(slug)}&select=steps,opts`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!r.ok) return null;
    return (await r.json())[0] ?? null;
  } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const key = Deno.env.get("GROQ_API_KEY");
  if (!key) return json({ error: "no key" }, 500);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  const step = clip(b.step, 20);
  const ev = await eventFor(clip(b.slug, 40).toLowerCase());
  const st = Array.isArray(ev?.steps) ? ev.steps.find((x: any) => x && x.key === step) : null;
  const ask = clip(st?.ai_ask, 300) || ASK[step];
  if (!ask) return json({ error: "bad step" }, 400);
  const room = clip(ev?.opts?.ai_context, 160) || DEFAULT_ROOM;
  const labels: Record<string, string> = { ...LABEL };
  if (ev?.opts?.worry_label) labels.worry = clip(ev.opts.worry_label, 60);
  if (Array.isArray(ev?.steps)) for (const x of ev.steps) if (x && x.key && x.lbl && labels[x.key]) labels[x.key] = `${clip(x.lbl, 40)} (${clip(x.word, 20)})`;
  const a = (b.answers ?? {}) as Record<string, unknown>;
  const ctx = [`First name: ${clip(a.name, 30) || "(not given)"}`]
    .concat(Object.keys(labels).filter((k) => a[k]).map((k) => `${labels[k]}: ${clip(a[k])}`)).join("\n");
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 7000);
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "openai/gpt-oss-20b",
        reasoning_effort: "low",
        max_tokens: 500,
        temperature: 0.6,
        messages: [
          { role: "system", content: system(room) },
          { role: "user", content: `${ctx}\n\nTask: ${ask}` },
        ],
      }),
    });
    const d = await r.json();
    if (d.error) return json({ error: d.error.message ?? "groq" }, 502);
    let q = String(d?.choices?.[0]?.message?.content ?? "").trim();
    q = q.replace(/^["'“‘]+|["'”’]+$/g, "").replace(/\s*[—–]\s*/g, ", ").split("\n")[0].trim();
    if (!q || q.length > 200) return json({ error: "empty" }, 502);
    if (!/[?]$/.test(q)) q = q.replace(/[.!]*$/, "?");
    return json({ q });
  } catch (e) {
    return json({ error: String((e as Error).message) }, 504);
  } finally {
    clearTimeout(t);
  }
});
