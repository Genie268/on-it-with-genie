/*
 * Goal meter: scores a goal live while someone types it.
 *
 *   GoalMeter.attach(inputEl, { source:"event" })
 *
 * Four checks, scored in the browser on every keystroke (no waiting):
 *   Finish line   a number or a clear "done" anyone could check     30
 *   In your control  not waiting on other people to say yes          25
 *   Deadline      a real date or time limit                         25
 *   Action        starts with something you do, not "improve/be"    20
 * Shows the score, a level, the four checks, and the one fix that matters most.
 * "Sharpen it for me" asks the goal-sharpen function for a stronger version they can tap to use.
 */
(function(){
  const FN = "https://vbafqulhbskaswkyjjdn.supabase.co/functions/v1/goal-sharpen";
  const MONTHS = "jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december";
  const DAYS = "monday|tuesday|wednesday|thursday|friday|saturday|sunday";
  const NUMW = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty|hundred|thousand|million|twice|half|once|first|single|daily|every day|every week|weekly|each week|each day|every morning|every night";
  const VAGUE = /^(be|become|improve|get better|try|want|wish|hope|grow|work on|focus|learn more|start to|do better|have|make it|level up|change|fix my life|get serious|stay|keep|more|better)\b/;
  const DEPENDS = /\b(get (hired|accepted|admitted|promoted|married|engaged|selected|picked|chosen|signed|approved|funded|sponsored|a visa|a job|a scholarship|an offer|a contract|a deal|verified|famous)|be (hired|accepted|admitted|promoted|selected|chosen|recognised|recognized|noticed|famous|loved|liked)|win (the|a|an)\b|go viral|blow up|\d[\d,.]*\s*k?\s*(followers|subscribers|views|likes|fans|streams)|get \d[\d,.]*\s*k?\s*(followers|subscribers|views|likes|clients|customers|sales|students|members)|someone|somebody|people to (like|follow|buy|accept)|they (will|accept|hire)|my (boss|parents|husband|wife|girlfriend|boyfriend) (to|will))\b/;
  const LEAD = /^(i\s+(will|want to|wanna|would like to|am going to|'m going to|plan to|need to|have to|must|should)\s+|i'll\s+|to\s+|my goal is to\s+|goal:\s*)/;

  function check(raw){
    const t = String(raw||"").toLowerCase().replace(/[“”"]/g,"").replace(/\s+/g," ").trim();
    const words = t ? t.split(" ").length : 0;
    const body = t.replace(LEAD, "");
    const finish = /\d/.test(t) || new RegExp(`\\b(${NUMW})\\b`).test(t) || /\b(finish|complete|launch|publish|submit|pass|graduate|move into|open)\b/.test(t) && words >= 4;
    const deadline = new RegExp(`\\b(${MONTHS})\\b`).test(t) || new RegExp(`\\b(${DAYS})\\b`).test(t)
      || /\b(by|before|until|till|within|in|end of|this|next)\s+(the\s+)?(end of\s+)?(\d+|a|one|two|three|four|six)?\s*(day|days|week|weeks|month|months|weekend|year|quarter|q[1-4])\b/.test(t)
      || /\b(today|tonight|tomorrow|by \d|before \d|\d{1,2}(st|nd|rd|th)\b|\d{1,2}\/\d{1,2})/.test(t)
      || /\b(20\d\d)\b/.test(t) && /\b(by|before|end of|in)\b/.test(t);
    const control = !DEPENDS.test(t);
    const action = words >= 2 && !VAGUE.test(body);
    let score = (finish?30:0) + (control?25:0) + (deadline?25:0) + (action?20:0);
    if(words < 2) score = Math.round(score * 0.35);
    else if(words < 4) score = Math.round(score * 0.8);
    if(!control) score = Math.min(score, 35);
    return { score, words, finish, deadline, control, action };
  }

  const LEVELS = [
    [90, "Locked in", "#178A4A", "Strong goal. Bring this one."],
    [70, "Strong", "#178A4A", ""],
    [40, "Getting there", "#B7791F", ""],
    [0, "A wish", "#D7401C", ""],
  ];
  const level = s => LEVELS.find(l => s >= l[0]);

  function tip(c, raw){
    const g = String(raw||"").trim().replace(/[.!]+$/,"");
    if(c.words < 2) return { t:"Say exactly what you'll do", p:"A goal is something you can see yourself doing. Write the full thing, like “Finish my CV and apply to 5 jobs by 31 January”." };
    if(!c.control) return { t:"It depends on other people", p:"Make it about what you do, not what others decide. “Get 1,000 followers” becomes “Post 30 videos”. You control the posting, not the follow." };
    if(!c.finish) return { t:"Put a number on it", p:"How will anyone know it's done? “Read more” becomes “Read 4 books”. “Save money” becomes “Save ₦200,000”." };
    if(!c.deadline) return { t:"Give it a deadline", p:`Without a date, “soon” never comes. Try: “${g} by 31 January”.` };
    if(!c.action) return { t:"Start with what you'll do", p:"Lead with an action: write, finish, post, apply, save, call, launch. “Be more consistent” tells you nothing to do today." };
    return null;
  }

  const CSS = `
.gm{margin-top:10px;border-radius:16px;background:#F4F2EC;border:1px solid #E2DED5;padding:14px;display:none}
.gm.on{display:block;animation:gmIn .25s ease}
@keyframes gmIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.gm-top{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.gm-lv{font-weight:800;font-size:15px;letter-spacing:-.01em}
.gm-n{font-weight:800;font-size:13px;color:#6A6862;font-variant-numeric:tabular-nums}
.gm-n b{font-size:22px;color:#0F0F10;letter-spacing:-.02em}
.gm-bar{height:8px;border-radius:99px;background:#E2DED5;margin:8px 0 12px;overflow:hidden}
.gm-bar i{display:block;height:100%;width:0;border-radius:99px;transition:width .35s cubic-bezier(.2,.8,.2,1),background-color .35s}
.gm-chips{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.gm-chip{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;padding:7px 10px;white-space:nowrap;border-radius:99px;background:#fff;border:1px solid #E2DED5;color:#6A6862;transition:all .2s}
.gm-chip i{width:14px;height:14px;border-radius:50%;border:1.5px solid #BEBAB0;display:grid;place-items:center;flex:none}
.gm-chip.ok{background:#E6F4EC;border-color:#BFE3CD;color:#14653A}
.gm-chip.ok i{background:#178A4A;border-color:#178A4A}
.gm-chip.ok i::after{content:"";width:6px;height:3px;border:2px solid #fff;border-top:0;border-right:0;transform:rotate(-45deg) translate(0,-1px)}
.gm-tip{margin-top:12px;padding-top:12px;border-top:1px solid #E2DED5}
.gm-tip b{display:block;font-size:14px;margin-bottom:3px}
.gm-tip p{margin:0;font-size:13.5px;line-height:1.45;color:#3A3A3D}
.gm-acts{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-top:12px}
.gm-btn{appearance:none;border:0;background:#0F0F10;color:#fff;font:inherit;font-size:13.5px;font-weight:700;padding:10px 14px;border-radius:99px;cursor:pointer;min-height:40px;display:inline-flex;align-items:center;gap:8px}
.gm-btn[disabled]{opacity:.6;cursor:default}
.gm-btn.lite{background:#fff;color:#0F0F10;border:1.5px solid #0F0F10}
.gm-link{font-size:13px;font-weight:600;color:#3A3A3D;text-decoration:underline}
.gm-sug{margin-top:12px;background:#0F0F10;color:#fff;border-radius:14px;padding:14px}
.gm-sug small{display:block;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#B9B6AE;font-weight:700;margin-bottom:6px}
.gm-sug p{margin:0 0 12px;font-size:15.5px;font-weight:700;line-height:1.4}
.gm-sug .gm-btn{background:#fff;color:#0F0F10}
.gm-sug .gm-x{background:transparent;color:#B9B6AE;border:0;font:inherit;font-size:13px;font-weight:600;cursor:pointer;padding:10px 4px}
.gm-spin{width:14px;height:14px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:gmS .7s linear infinite}
@keyframes gmS{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.gm,.gm-bar i,.gm-chip{animation:none;transition:none}}`;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));

  function attach(input, opts){
    if(!input || input._gm) return; input._gm = 1; opts = opts || {};
    if(!document.getElementById("gm-css")){ const st = document.createElement("style"); st.id = "gm-css"; st.textContent = CSS; document.head.appendChild(st); }
    const box = document.createElement("div"); box.className = "gm"; box.setAttribute("aria-live","polite");
    input.insertAdjacentElement("afterend", box);
    let sug = null, busy = false, lastSharpened = "", failed = false;

    function render(){
      const v = input.value, c = check(v);
      if(!v.trim()){ box.classList.remove("on"); box.innerHTML = ""; return; }
      box.classList.add("on");
      const [, name, color, note] = level(c.score), tp = c.score >= 90 ? null : tip(c, v);
      const chip = (ok, label) => `<span class="gm-chip${ok?" ok":""}"><i></i>${label}</span>`;
      const canSharpen = c.words >= 3 && c.score < 90 && v.trim() !== lastSharpened;
      box.innerHTML = `
        <div class="gm-top"><span class="gm-lv" style="color:${color}">${name}</span><span class="gm-n"><b>${c.score}</b>/100</span></div>
        <div class="gm-bar"><i style="background:${color}"></i></div>
        <div class="gm-chips">${chip(c.finish,"Finish line")}${chip(c.deadline,"Deadline")}${chip(c.control,"In your control")}${chip(c.action,"Starts with action")}</div>
        ${tp ? `<div class="gm-tip"><b>${esc(tp.t)}</b><p>${esc(tp.p)}</p></div>` : note ? `<div class="gm-tip"><b style="color:#178A4A">${esc(note)}</b><p>Anyone could check this. You'll know the day it's done.</p></div>` : ""}
        ${sug ? `<div class="gm-sug"><small>Stronger version</small><p>${esc(sug)}</p><button type="button" class="gm-btn" data-use>Use this</button> <button type="button" class="gm-x" data-x>Keep mine</button></div>`
          : canSharpen || failed || (c.score < 40 && c.words >= 3) ? `<div class="gm-acts">${canSharpen ? `<button type="button" class="gm-btn${c.score>=70?" lite":""}" data-sharpen ${busy?"disabled":""}>${busy?'<span class="gm-spin"></span> Sharpening':"Sharpen it for me"}</button>` : ""}${failed && !canSharpen ? `<span style="font-size:13px;color:#6A6862">Couldn't sharpen it right now. Use the tip above.</span>` : ""}${c.score < 40 ? `<a class="gm-link" href="/goal?from=${encodeURIComponent(opts.source||"form")}" target="_blank" rel="noopener">Take the full 2-minute test</a>` : ""}</div>` : ""}`;
      requestAnimationFrame(()=>{ const f = box.querySelector(".gm-bar i"); if(f) f.style.width = Math.max(4, c.score) + "%"; });
    }

    async function sharpen(){
      const v = input.value.trim(); if(!v || busy) return;
      busy = true; render();
      let out = "";
      try{
        const r = await fetch(FN, { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ goal:v, source:opts.source||"" }) }).then(x=>x.json());
        out = String(r.goal || "").trim();
      }catch(_){}
      busy = false; lastSharpened = v;
      if(out && out.toLowerCase() !== v.toLowerCase()) sug = out;
      else { sug = null; }
      failed = !out; render();
    }

    box.addEventListener("click", e=>{
      if(e.target.closest("[data-sharpen]")) return sharpen();
      if(e.target.closest("[data-use]")){ input.value = sug; sug = null; lastSharpened = input.value.trim(); input.dispatchEvent(new Event("input",{ bubbles:true })); input.focus(); return; }
      if(e.target.closest("[data-x]")){ sug = null; render(); }
    });
    input.addEventListener("input", ()=>{ failed = false; if(sug && input.value.trim() !== lastSharpened) sug = null; render(); });
    render();
  }

  window.GoalMeter = { attach, check };
})();
