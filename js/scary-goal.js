/*
 * Scary goal builder: the "Do the scary thing" goal, one question at a time.
 *
 *   const sg = ScaryGoal.mount(containerEl, { eventDate:"28 December", eventLine:"Forward with Genie · Mon 28 Dec · Tigris Studios, Jabi" })
 *   sg.done()   -> true once they've locked it in
 *   sg.value()  -> { goal, fear, level, proof, by }
 *   sg.focus()  -> scrolls to it and nudges (used when they try to pay without finishing)
 *
 * Steps: the thing they've been avoiding · what scares them · how scary (1-10) · how they'll know (needs a number) · by when.
 * A dark card at the top fills in as they answer. When locked, they can share it as an image (WhatsApp status etc).
 * Answers are kept in localStorage so a refresh doesn't wipe them.
 */
(function(){
  const FEARS = ["People judging me", "Failing", "Rejection", "Not being good enough", "Losing money", "Starting from zero"];
  const EX = ["Start my YouTube channel", "Ask for a raise", "Launch my business"];
  const KEY = "scary_goal_v1";
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
  const words = s => String(s||"").trim().split(/\s+/).filter(Boolean).length;

  /* deadlines count from the event (they commit in the room): end of the 1st, 2nd, 3rd and 6th month after it */
  function dateChoices(base){
    const b = new Date((base ? Date.parse(base) : Date.now()) + 3600_000); // Lagos
    const fmt = d => d.toLocaleDateString("en-GB", { day:"numeric", month:"long", year:"numeric", timeZone:"UTC" });
    return [1, 2, 3, 6].map(k => {
      const d = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + k + 1, 0));
      return ["End of " + d.toLocaleDateString("en-GB", { month:"long", timeZone:"UTC" }), fmt(d)];
    }); // [label, saved value]
  }

  const CSS = `
.sg{display:block}
.sg-card{background:#0F0F10;color:#F4F2EC;border-radius:20px;padding:16px 16px 14px}
.sg-ch{display:flex;justify-content:space-between;align-items:center;gap:8px}
.sg-lab{font-family:"JetBrains Mono",ui-monospace,Menlo,monospace;font-size:10.5px;font-weight:700;letter-spacing:.16em;color:#E5432F}
.sg-lock{font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;background:#D7401C;color:#fff;border-radius:99px;padding:4px 9px}
.sg-thing{margin:10px 0 0;font-family:"Anton",var(--display,system-ui);font-size:27px;line-height:1.04;text-transform:uppercase;letter-spacing:.005em;word-break:break-word}
.sg-thing.dim,.sg-v.dim{color:#5E5C57}
.sg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px;border-top:1px solid #2A2A2C;margin-top:12px;padding-top:12px}
.sg-k{display:block;font-size:11px;font-weight:600;color:#8E8C86;margin-bottom:2px}
.sg-v{font-size:14px;font-weight:700;line-height:1.3;word-break:break-word}
.sg-bars{display:flex;gap:2px;margin-top:6px}
.sg-bars i{flex:1;height:9px;border-radius:2px;background:#2A2A2C;transition:background .25s}
.sg-bars i.on{background:#D7401C}
.sg-prog{display:flex;gap:5px;margin:14px 0 4px}
.sg-prog i{flex:1;height:4px;border-radius:4px;background:#DAD6CC;transition:background .3s}
.sg-prog i.on{background:#D7401C}
.sg-step{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:10.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#6A6862;margin:8px 0 0}
.sg .sg-q{font-size:20px;font-weight:800;letter-spacing:-.02em;line-height:1.18;margin:6px 0 0;display:block}
.sg-sub{font-size:14px;line-height:1.45;color:#5A5853;margin:4px 0 12px}
.sg-in{width:100%;box-sizing:border-box;font:inherit;font-size:16px;font-weight:600;color:#0F0F10;background:var(--surface,#fff);border:1.5px solid #0F0F10;border-radius:14px;padding:14px;outline:none;resize:none}
.sg-in::placeholder{color:#9C9A94;font-weight:500}
.sg-chips{display:flex;flex-wrap:wrap;gap:8px}
.sg-chips.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
.sg-chip{appearance:none;font:inherit;font-size:14.5px;font-weight:600;color:#0F0F10;background:var(--surface,#fff);border:1.5px solid #DAD6CC;border-radius:999px;padding:11px 15px;min-height:44px;cursor:pointer;text-align:center;transition:background .15s,border-color .15s,color .15s}
.sg-chip[aria-pressed="true"]{background:#0F0F10;color:#fff;border-color:#0F0F10}
.sg-ex{appearance:none;font:inherit;font-size:13px;font-weight:600;color:#3A3A3D;background:transparent;border:1.5px dashed #C9C4B8;border-radius:999px;padding:8px 12px;min-height:36px;cursor:pointer;margin-top:10px}
.sg-ex+.sg-ex{margin-left:6px}
.sg-big{display:flex;align-items:baseline;gap:6px}
.sg-big b{font-family:"Anton",var(--display,system-ui);font-size:56px;line-height:1;color:#D7401C;font-weight:400}
.sg-big span{font-size:17px;font-weight:700;color:#6A6862}
.sg input[type=range]{width:100%;accent-color:#D7401C;height:32px;margin:4px 0 0}
.sg-ends{display:flex;justify-content:space-between;font-size:12px;font-weight:600;color:#6A6862}
.sg-msg{margin-top:12px;background:var(--surface,#fff);border:1.5px solid #DAD6CC;border-radius:14px;padding:12px 14px;font-size:14.5px;font-weight:700;line-height:1.4}
.sg-nudge{margin:8px 0 0;font-size:13.5px;font-weight:700;color:#B8320F}
.sg-nav{display:flex;align-items:center;gap:8px;margin-top:16px}
.sg-back{appearance:none;font:inherit;font-size:14.5px;font-weight:600;border:0;background:transparent;color:#3A3A3D;padding:12px 6px;min-height:48px;cursor:pointer}
.sg-next{appearance:none;font:inherit;font-size:15px;font-weight:700;border:0;border-radius:999px;padding:13px 20px;min-height:48px;cursor:pointer;background:#0F0F10;color:#fff;flex:1}
.sg-next[aria-disabled="true"]{background:#C9C4B8;color:#F4F2EC;cursor:default}
.sg-done{margin-top:12px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px}
.sg-share{appearance:none;font:inherit;font-size:14px;font-weight:700;background:var(--surface,#fff);color:#0F0F10;border:1.5px solid #0F0F10;border-radius:999px;padding:11px 16px;min-height:44px;cursor:pointer;display:inline-flex;align-items:center;gap:8px}
.sg-edit{appearance:none;font:inherit;font-size:13.5px;font-weight:600;border:0;background:transparent;color:#3A3A3D;text-decoration:underline;cursor:pointer;padding:8px 2px}
.sg-locked-note{font-size:14px;line-height:1.45;color:#3A3A3D;margin:12px 0 0}
.sg.shake .sg-body{animation:sgShake .4s}
@keyframes sgShake{20%,60%{transform:translateX(-5px)}40%,80%{transform:translateX(5px)}}
@media (prefers-reduced-motion:reduce){.sg *{transition:none!important;animation:none!important}}`;

  function mount(el, opts){
    opts = opts || {};
    if(!document.getElementById("sg-css")){ const st = document.createElement("style"); st.id = "sg-css"; st.textContent = CSS; document.head.appendChild(st); }
    let S = { step:1, goal:"", fear:"", level:5, touchedLevel:false, proof:"", by:"", byLabel:"" };
    try{ const saved = JSON.parse(localStorage.getItem(KEY) || "null"); if(saved && typeof saved === "object") S = Object.assign(S, saved); }catch(_){}
    if(opts.prefill && !S.goal) S.goal = opts.prefill;
    const DATES = dateChoices(opts.eventStart);
    const save = () => { try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(_){} };
    const ok = n => n === 1 ? words(S.goal) >= 2 : n === 2 ? !!S.fear : n === 3 ? true : n === 4 ? /\d/.test(S.proof) && words(S.proof) >= 2 : n === 5 ? !!S.by : false;
    el.classList.add("sg");

    function cardHTML(){
      const lit = S.step > 3 || S.touchedLevel || S.step >= 6;
      const bars = Array.from({ length:10 }, (_, i) => `<i class="${lit && i < S.level ? "on" : ""}"></i>`).join("");
      return `<div class="sg-card" aria-live="polite">
        <div class="sg-ch"><span class="sg-lab">MY SCARY THING</span>${S.step >= 6 ? `<span class="sg-lock">Locked in</span>` : ""}</div>
        <p class="sg-thing${S.goal.trim() ? "" : " dim"}">${esc(S.goal.trim() || "Your scary thing shows up here")}</p>
        <div class="sg-grid">
          <div><span class="sg-k">Done when</span><span class="sg-v${S.proof.trim() ? "" : " dim"}">${esc(S.proof.trim() || "…")}</span></div>
          <div><span class="sg-k">By</span><span class="sg-v${S.by ? "" : " dim"}">${esc(S.by || "…")}</span></div>
          <div><span class="sg-k">What scares me</span><span class="sg-v${S.fear ? "" : " dim"}">${esc(S.fear || "…")}</span></div>
          <div><span class="sg-k">Fear level${lit ? ` <b style="color:#F4F2EC">${S.level}/10</b>` : ""}</span><div class="sg-bars">${bars}</div></div>
        </div></div>`;
    }
    function bodyHTML(){
      const st = S.step;
      if(st >= 6) return `<p class="sg-locked-note">Locked in. Bring this to the room${opts.eventDate ? ` on ${esc(opts.eventDate)}` : ""}. We'll plan your first scary move together.</p>
        <div class="sg-done"><button type="button" class="sg-share" data-share><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/></svg>Share to status</button><button type="button" class="sg-edit" data-edit>Change it</button></div>`;
      const prog = `<div class="sg-prog">${[1,2,3,4,5].map(n=>`<i class="${n <= st ? "on" : ""}"></i>`).join("")}</div><p class="sg-step">Step ${st} of 5</p>`;
      const nav = `<div class="sg-nav">${st > 1 ? `<button type="button" class="sg-back" data-back>Back</button>` : ""}<button type="button" class="sg-next" data-next aria-disabled="${!ok(st)}">${st === 5 ? "Lock it in" : "Next"}</button></div>`;
      let q = "";
      if(st === 1) q = `<label class="sg-q" for="sg-goal">What's the scary thing you've been avoiding?</label><p class="sg-sub">The thing you know you should do, but keep pushing to next week.</p>
        <textarea class="sg-in" id="sg-goal" rows="2" maxlength="160" placeholder="e.g. Start my YouTube channel">${esc(S.goal)}</textarea>
        <div>${EX.map(x=>`<button type="button" class="sg-ex" data-ex="${esc(x)}">${esc(x)}</button>`).join("")}</div>`;
      if(st === 2) q = `<p class="sg-q">What scares you about it?</p><p class="sg-sub">Be honest. Naming it is half of beating it.</p>
        <div class="sg-chips">${FEARS.map(f=>`<button type="button" class="sg-chip" data-fear="${esc(f)}" aria-pressed="${f === S.fear}">${esc(f)}</button>`).join("")}</div>`;
      if(st === 3) q = `<label class="sg-q" for="sg-level">How scary is it?</label>
        <div class="sg-big" style="margin-top:8px"><b id="sg-lv">${S.level}</b><span>/ 10</span></div>
        <input type="range" id="sg-level" min="1" max="10" step="1" value="${S.level}" aria-describedby="sg-msg">
        <div class="sg-ends"><span>A bit uneasy</span><span>Terrified</span></div>
        <div class="sg-msg" id="sg-msg">${esc(levelMsg(S.level))}</div>`;
      if(st === 4) q = `<label class="sg-q" for="sg-proof">How will you know you did it?</label><p class="sg-sub">Put a number on it, so there's a day you can say “done”.</p>
        <input class="sg-in" id="sg-proof" maxlength="100" placeholder="e.g. Post 10 videos" value="${esc(S.proof)}" autocomplete="off">
        <p class="sg-nudge" id="sg-nudge" ${S.proof.trim().length > 3 && !/\d/.test(S.proof) ? "" : "hidden"}>Add a number. “Post videos” never ends. “Post 10 videos” does.</p>`;
      if(st === 5) q = `<p class="sg-q">By when?</p><p class="sg-sub">Scary things get pushed forever. A date stops that.</p>
        <div class="sg-chips two">${DATES.map(([l,v])=>`<button type="button" class="sg-chip" data-by="${esc(v)}" data-bylabel="${esc(l)}" aria-pressed="${v === S.by}">${esc(l)}</button>`).join("")}</div>`;
      return prog + q + nav;
    }
    function levelMsg(n){ return n <= 3 ? "That's comfortable. What's the scarier version of it?" : n <= 8 ? "That's the one. Scary enough to matter, close enough to do." : "Good. We'll keep your first step small."; }

    function render(focus){
      el.innerHTML = cardHTML() + `<div class="sg-body">${bodyHTML()}</div>`;
      if(focus){ const f = el.querySelector("#sg-goal,#sg-proof,#sg-level,.sg-chip,.sg-share"); if(f) f.focus({ preventScroll:true }); }
    }
    const refreshCard = () => { const c = el.querySelector(".sg-card"); if(c) c.outerHTML = cardHTML(); const n = el.querySelector("[data-next]"); if(n) n.setAttribute("aria-disabled", String(!ok(S.step))); save(); };
    const go = (n) => { S.step = n; save(); render(true); opts.onChange && opts.onChange(); };

    el.addEventListener("input", e=>{
      if(e.target.id === "sg-goal"){ S.goal = e.target.value; refreshCard(); }
      if(e.target.id === "sg-proof"){ S.proof = e.target.value; const nd = el.querySelector("#sg-nudge"); if(nd) nd.hidden = !(S.proof.trim().length > 3 && !/\d/.test(S.proof)); refreshCard(); }
      if(e.target.id === "sg-level"){ S.level = +e.target.value; S.touchedLevel = true; el.querySelector("#sg-lv").textContent = S.level; el.querySelector("#sg-msg").textContent = levelMsg(S.level); refreshCard(); }
    });
    el.addEventListener("keydown", e=>{ if(e.key === "Enter" && (e.target.id === "sg-proof" || (e.target.id === "sg-goal" && !e.shiftKey))){ e.preventDefault(); if(ok(S.step)) go(S.step + 1); } });
    el.addEventListener("click", e=>{
      const t = e.target.closest("button"); if(!t) return;
      if(t.dataset.ex){ S.goal = t.dataset.ex; render(); const g = el.querySelector("#sg-goal"); if(g){ g.focus(); g.setSelectionRange(g.value.length, g.value.length); } save(); return; }
      if(t.dataset.fear){ S.fear = t.dataset.fear; save(); go(3); return; }
      if(t.dataset.by){ S.by = t.dataset.by; S.byLabel = t.dataset.bylabel; save(); render(); return; }
      if(t.hasAttribute("data-back")) return go(Math.max(1, S.step - 1));
      if(t.hasAttribute("data-next")){ if(ok(S.step)) go(S.step + 1); else { const n = el.querySelector("#sg-nudge"); if(S.step === 4 && n) n.hidden = false; shake(); } return; }
      if(t.hasAttribute("data-edit")) return go(1);
      if(t.hasAttribute("data-share")) return share(t);
    });
    function shake(){ el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }

    async function share(btn){
      const old = btn.innerHTML; btn.disabled = true; btn.textContent = "Making your image…";
      try{
        const blob = await cardImage(S, opts);
        const file = new File([blob], "my-scary-thing.png", { type:"image/png" });
        const link = opts.shareLink || "https://eugeneobo.com/events";
        const text = `My scary thing for 2027: ${S.goal.trim()}. Come with me. ${opts.eventLine ? opts.eventLine + ". " : ""}${link}`;
        if(navigator.canShare && navigator.canShare({ files:[file] })) await navigator.share({ files:[file], text });
        else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "my-scary-thing.png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href), 4000); }
      }catch(_){}
      btn.disabled = false; btn.innerHTML = old;
    }

    render();
    return {
      done: () => S.step >= 6,
      value: () => ({ goal:S.goal.trim(), fear:S.fear, level:S.level, proof:S.proof.trim(), by:S.by }),
      focus: () => { el.scrollIntoView({ behavior:"smooth", block:"start" }); shake(); },
      clear: () => { try{ localStorage.removeItem(KEY); }catch(_){} },
    };
  }

  /* 1080x1920 status image of their card */
  async function cardImage(S, opts){
    try{ await document.fonts.load('80px "Anton"'); }catch(_){}
    const W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), sans = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
    x.fillStyle = "#0B0B0C"; x.fillRect(0, 0, W, H);
    const wrap = (txt, font, max) => { x.font = font; const out = []; let line = ""; for(const w of String(txt).split(/\s+/)){ const t = line ? line + " " + w : w; if(x.measureText(t).width > max && line){ out.push(line); line = w; } else line = t; } if(line) out.push(line); return out; };
    const L = 96, R = W - 96, M = R - L;
    x.fillStyle = "#E5432F"; x.font = `700 30px ui-monospace, Menlo, monospace`; x.fillText("MY SCARY THING", L, 260);
    let size = 150, lines;
    do { lines = wrap(S.goal.trim().toUpperCase(), `400 ${size}px Anton, ${sans}`, M); size -= 8; } while((lines.length > 4 || lines.some(l => x.measureText(l).width > M)) && size > 60);
    size += 8; x.font = `400 ${size}px Anton, ${sans}`; x.fillStyle = "#F4F2EC";
    let y = 300 + size; lines.forEach(l => { x.fillText(l, L, y); y += size * 1.02; });
    y += 40; x.fillStyle = "#2A2A2C"; x.fillRect(L, y, M, 2); y += 80;
    const row = (k, v) => { x.fillStyle = "#8E8C86"; x.font = `600 32px ${sans}`; x.fillText(k, L, y); x.fillStyle = "#F4F2EC"; x.font = `700 46px ${sans}`; wrap(v, `700 46px ${sans}`, M).slice(0,2).forEach((l,i)=>x.fillText(l, L, y + 60 + i*56)); y += 170; };
    row("Done when", S.proof.trim()); row("By", S.by); row("What scares me", S.fear);
    x.fillStyle = "#8E8C86"; x.font = `600 32px ${sans}`; x.fillText(`Fear level  ${S.level}/10`, L, y);
    const bw = (M - 9 * 8) / 10; for(let i = 0; i < 10; i++){ x.fillStyle = i < S.level ? "#D7401C" : "#2A2A2C"; x.fillRect(L + i * (bw + 8), y + 28, bw, 26); }
    x.fillStyle = "#F4F2EC"; x.fillRect(0, H - 300, W, 300);
    x.fillStyle = "#0B0B0C"; x.font = `400 64px Anton, ${sans}`; x.fillText("DO THE SCARY THING.", L, H - 190);
    x.font = `600 32px ${sans}`; x.fillStyle = "#3A3A3D"; x.fillText(opts.eventLine || "Forward with Genie", L, H - 135);
    x.font = `700 32px ${sans}`; x.fillStyle = "#0B0B0C"; x.fillText(String(opts.shareLink || "eugeneobo.com/events").replace(/^https?:\/\/(www\.)?/, ""), L, H - 88);
    return await new Promise(r => c.toBlob(r, "image/png"));
  }

  window.ScaryGoal = { mount };
})();
