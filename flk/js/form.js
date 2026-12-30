/* Flockr's goal form. It listens: each question is written from what the person already said (flockr-form, on the server),
   with good plain questions ready for when that is slow or busy. Most steps are a tap. Three need typing.
   By the end they have: one exact goal, one daily action they're sure about, why it matters, a plan for what stops them, and someone watching. */
const FkForm = (function(){
  const KEY = "flk_form2";
  let A = {}, cur = "area", edit = false, isNew = false, warned = "", run = 0;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const first = () => (A.name || "").trim().split(" ")[0];
  const lastDay = () => { const e = new Date(FK.starts_on + "T12:00:00"); e.setDate(e.getDate() + 27); return e.toLocaleDateString("en-GB", { day:"numeric", month:"long" }).replace(" ", "\u00a0"); };
  const low = s => String(s || "").replace(/^[A-Z](?=[a-z ])/, c => c.toLowerCase()).replace(/\.$/, "");
  const lowI = s => /^I\b/.test(s || "") ? String(s).replace(/\.$/, "") : low(s);
  const svg = (d, s = 26) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = { biz:'<path d="M4 9.500l1.500-5h13l1.500 5M4 9.500a2.700 2.700 0 0 0 5.300 0 2.700 2.700 0 0 0 5.400 0 2.700 2.700 0 0 0 5.300 0M5.500 12.500V20h13v-7.500M10 20v-4.500h4V20"/>', work:'<rect x="3.500" y="7.500" width="17" height="12" rx="2.200"/><path d="M9 7.500V5h6v2.500M3.500 12.500h17"/>', school:'<path d="M12 5L2.500 9.500 12 14l9.500-4.500zM6.500 11.500V16c1.500 1.500 3.500 2.300 5.500 2.300s4-.8 5.500-2.300v-4.500"/>', health:'<path d="M12 20C6.500 16 4 12.800 4 9.400 4 6.700 6 5 8.200 5c1.700 0 3 .9 3.800 2.400C12.800 5.900 14.100 5 15.800 5 18 5 20 6.700 20 9.400c0 3.400-2.500 6.600-8 10.600z"/><path d="M4.500 12H9l1.500-2.500L13 14l1.300-2h5"/>', money:'<rect x="3" y="6.500" width="18" height="11.500" rx="2"/><circle cx="12" cy="12.200" r="2.600"/><path d="M6 9.500h.1M18 15h.1"/>', faith:'<path d="M12 6.500C10 5 7 4.500 3.500 5v13c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500v13"/>', make:'<path d="M14.500 5.500l4 4L8 20l-4.500.5L4 16zM12.500 7.500l4 4"/>', skill:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.500.9 1.100.9 1.900h5.200c0-.8.3-1.400.9-1.900A6 6 0 0 0 12 3z"/>', home:'<path d="M4 11l8-6.500 8 6.500M6 9.500V20h12V9.500M10 20v-5h4v5"/>', other:'<circle cx="6" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="18" cy="12" r="1.200"/>',
    dawn:'<path d="M3 18h18M6.500 18a5.500 5.500 0 0 1 11 0M12 5v3.500M5 9.500l2 2M19 9.500l-2 2"/>', sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600L18 18M18 6l-1.400 1.400M7.400 16.600L6 18"/>', eve:'<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4.500v5M9.500 7.500L12 10l2.500-2.500"/>', moon:'<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',
    tired:'<rect x="3.500" y="8" width="15" height="9" rx="2"/><path d="M21 11v3M6.500 11v3"/>', phone:'<rect x="7" y="3" width="10" height="18" rx="2.200"/><path d="M11 18h2"/>', forget:'<circle cx="12" cy="12" r="8.500"/><path d="M9.700 9.500a2.400 2.400 0 1 1 3.300 2.200c-.7.400-1 .9-1 1.800M12 16.500h.1"/>', people:'<circle cx="9" cy="8.500" r="3.200"/><path d="M3 19c.5-3.800 2.800-5.600 6-5.600s5.500 1.800 6 5.600M15.500 5.600a3.200 3.200 0 0 1 0 5.800M17.500 14c2 .7 3.200 2.300 3.500 5"/>', perfect:'<path d="M12 4l2.300 5 5.200.6-3.900 3.600 1.100 5.300L12 15.800l-4.700 2.700 1.100-5.300-3.900-3.600 5.200-.6z"/>', light:'<path d="M13 3L5.500 13.500H11L10 21l8-11h-5.500z"/>', busy:'<rect x="4" y="5.500" width="16" height="14.500" rx="2.200"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4M8.500 13.500h.1M12 13.500h.1M15.500 13.500h.1M8.500 16.700h.1M12 16.700h.1"/>',
    loop:'<path d="M19.500 8.500A8 8 0 0 0 5 8M4.500 15.500A8 8 0 0 0 19 16M19.500 4v4.500H15M4.500 20v-4.500H9"/>', hand:'<path d="M12 20s-7.500-4.500-7.500-10a3.900 3.900 0 0 1 7.500-1.500A3.900 3.900 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z"/>', clock:'<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.200l3.300 2"/>', up:'<path d="M4 17l5.500-6 4 3.500L20 7M15.500 7H20v4.500"/>', eye:'<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>', lock:'<rect x="5" y="10.500" width="14" height="10" rx="2.200"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>', flag:'<path d="M6 21V4M6 5c4-2.500 7 2 12 0v8.500c-5 2-8-2.500-12 0"/>', check:'<path d="M5 12.500l4.500 4.500L19 7"/>' };
  const AREA = [["business", "My business", "biz"], ["work", "My job", "work"], ["studies", "School", "school"], ["health", "My health", "health"], ["money", "Money", "money"], ["faith", "My faith", "faith"], ["creative work", "Something I create", "make"], ["skill", "A skill", "skill"], ["home and relationships", "Home and people", "home"], ["life", "Something else", "other"]];
  const OFF = { business:["Selling to people I don't know", "Posting about what I sell", "Sorting out my records"], work:["Applying for better jobs", "Asking for what I deserve", "Finishing work I started"], studies:["Studying before the exam rush", "My project", "Asking for help"], health:["Exercising", "Sleeping on time", "Seeing a doctor"], money:["Saving", "Tracking what I spend", "Starting another income"], faith:["Praying daily", "Reading scripture", "Serving"], "creative work":["Posting my work", "Finishing one piece", "Starting at all"], skill:["Practising daily", "Finishing the course I paid for", "Building something with it"], "home and relationships":["A hard conversation", "Being present", "Putting my house in order"], life:[] };
  const WHEN = [["Early morning", "dawn", "Every morning"], ["Afternoon", "sun", "Every afternoon"], ["Evening", "eve", "Every evening"], ["Late at night", "moon", "Every night"]];
  const WHY = [["I'm tired of starting and stopping", "loop"], ["People depend on me", "people"], ["I need the money", "money"], ["I made myself a promise", "hand"], ["Time is running out", "clock"], ["I know I can do better than this", "up"], ["Something else", "other"]];
  const STOP = [["I get tired", "tired", ["Do the first 5 minutes before I sit down", "Do the smallest version and stop there", "Do it earlier, before the day drains me"]], ["My phone", "phone", ["Put my phone in another room until it's done", "Do it before I open any app", "Set a 20 minute timer and turn the phone over"]], ["I forget", "forget", ["Tie it to something I already do daily", "Set an alarm with the task as its name", "Leave a note where I sleep"]], ["What people will say", "people", ["Do it anyway and show only my coach", "Remember who I'm doing this for, then start", "Start with one person I trust"]], ["Waiting till it's perfect", "perfect", ["Finish a rough one and send it", "Give myself 20 minutes, then submit", "Do it badly first, fix it tomorrow"]], ["No light or data", "light", ["Do the part I can do offline", "Charge up and download what I need the night before", "Write it on paper and snap it"]], ["Life gets busy", "busy", ["Do it before anybody needs me", "Do the 5 minute version", "Tell my person today will be tight"]], ["Something else", "other", []]];
  const TRIED = [["No, this is my first time", "flag"], ["Yes, once", "check"], ["Yes, more than once", "loop"]];
  const base = () => (isNew ? ["name"] : []).concat(["area", "avoiding", "goal", "sharp", "daily", "when", "sure"], A.sure && A.sure < 8 ? ["smaller"] : [], ["reason", "cost", "tried", "stop", "plan", "person", "share", "card"]);
  const q = s => `<q>${esc(s)}</q>`;
  /* our own words, used when the listener doesn't answer in time */
  const PLAIN = {
    goal:() => ({ ask:`${first()}, picture ${lastDay()}. The thing you keep putting off is behind you. What did you finish?`, eg:"Get my first 5 orders", echo:A.avoiding }),
    sharp:() => ({ ask:`Read it again. Could someone else check on ${lastDay()} if you did it?`, options:[], hint:"If not, add a number. How many, or how much?" }),
    daily:() => ({ ask:"What one small thing, done every day, would get you there?", options:[], echo:A.goal }),
    smaller:() => ({ ask:`You're ${A.sure} out of 10 sure. What smaller version would you do even on a bad day?`, options:[], echo:A.daily }),
    cost:() => ({ ask:`${first()}, if ${lastDay()} comes and this still isn't done, what will it cost you?`, echo:A.goal }),
    plan:() => ({ ask:"When that happens, what will you do?", options:(STOP.find(x => x[0] === A.stop) || [])[2] || [], echo:A.stop }),
    summary:() => ({ say:"" }) };

  /* checked on the phone too, so it never depends on the network */
  const CARE = /\b(suicid\w*|kill(ing)? my ?self|end(ing)? (my life|it all)|tak(e|ing) my (own )?life|(don'?t|dont|do not|no longer) want to (live|be alive|be here|wake up)|want to die(?! empty)|wan(na|t) die|better off dead|not (be )?alive any ?more|hurt(ing)? my ?self|harm(ing)? my ?self|cut(ting)? my ?self|self[- ]?harm|(he|she|they|husband|wife|father|mother|uncle|boyfriend|girlfriend|partner) (beats?|hits?|abuses?|rapes?|raped|is beating|is hitting) me|being (abused|beaten|raped)|starv(e|ing) my ?self|mak(e|ing) my ?self (vomit|throw up)|purg(e|ing)|bing(e|ing) (and|eat))\b/i;
  const keep = () => { try{ localStorage.setItem(KEY, JSON.stringify({ A, cur, t:FK_TOKEN })); }catch(e){} };
  const forget = () => { try{ localStorage.removeItem(KEY); localStorage.removeItem("flk_form"); }catch(e){} };
  const USES = { goal:["area", "avoiding"], sharp:["area", "avoiding", "said"], daily:["area", "avoiding", "goal"], smaller:["goal", "daily", "sure"], cost:["avoiding", "goal", "reason"], plan:["goal", "daily", "when", "stop"], summary:["goal", "daily", "when", "reason", "cost", "stop", "plan"] };
  const wait = {};
  async function listen(k){
    const a = { name:first() }; USES[k].forEach(x => { if(A[x]) a[x === "said" ? "goal" : x] = A[x]; });
    const sig = JSON.stringify(a), had = (A.ai || {})[k]; if(had && had.sig === sig) return had.r;
    if(wait[k + sig]) return wait[k + sig];
    return wait[k + sig] = (async () => {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 8500);
      try{ const r = await fetch(SUPABASE_URL + "/functions/v1/flockr-form", { method:"POST", signal:c.signal, headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ step:k, a, end:lastDay().replace("\u00a0", " ") }) }), d = await r.json();
        if(r.ok && (d.care || d.ask || d.say)){ A.ai = { ...A.ai, [k]:{ sig, r:d } }; keep(); return d; } }catch(e){} finally{ clearTimeout(t); delete wait[k + sig]; }
      return null;
    })();
  }

  function start(row){
    isNew = !row; const f = (row && row.form) || {};
    A = row ? { name:row.name || "", ...f, avoiding:row.avoiding || "", goal:row.goal_raw || "", said:f.said || row.goal_raw || "", daily:row.daily || "", stop:row.threat || "", plan:row.if_then || "", person:row.person_name || "", shares:row.shares, sig:row.signature || "" } : {};
    warned = ""; edit = false; cur = row && row.signature ? "card" : base()[0];
    try{ const d = JSON.parse(localStorage.getItem(KEY) || "null"); if(d && d.t === FK_TOKEN && !(row && row.signature)){ for(const k in d.A) if(d.A[k] !== "" && d.A[k] != null) A[k] = d.A[k]; if(base().includes(d.cur)) cur = d.cur; } }catch(e){}
    document.querySelectorAll(".screen").forEach(x => x.classList.remove("active")); if(typeof fkNav === "function") fkNav(null);
    el("s-form").classList.add("active"); draw();
  }

  const tiles = (list, val, two) => `<div class="tl ${two ? "two2" : ""}" role="group">${list.map(([v, i, t]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${val === v}">${svg(I[i])}<span>${esc(t || v)}</span></button>`).join("")}</div>`;
  const box = (v, ph, rows = 3) => `<textarea id="ff" rows="${rows}" maxlength="500" placeholder="${esc(ph || "")}" aria-label="Your answer">${esc(v)}</textarea>`;
  const echo = v => v ? `<div class="echo">${esc(v)}</div>` : "";
  function frame(body, label, o = {}){
    const b = el("s-form"), all = base(), i = Math.max(0, all.indexOf(cur));
    b.innerHTML = `<header><img src="/flockr.svg" alt="Flockr" width="34" height="34"><div class="pbar" role="progressbar" aria-label="How far you are" aria-valuenow="${i + 1}" aria-valuemin="1" aria-valuemax="${all.length}"><i style="width:${Math.round((i + 1) / all.length * 100)}%"></i></div></header><main>${body}<p class="nudge" id="fn" role="status"></p></main><footer>${i > 0 && !edit && cur !== "card" ? '<button class="bk" type="button">Back</button>' : ""}${label ? `<button class="nx" type="button">${label}</button>` : ""}</footer>`;
    b.querySelector("main").scrollTop = 0; const h = b.querySelector("h1"); if(h && h.textContent.length > 68) h.classList.add("lg"); b.querySelector("footer").hidden = !b.querySelector("footer button");
    b.querySelector(".bk")?.addEventListener("click", () => { const a = base(); go(a[a.indexOf(cur) - 1]); });
    if(label) b.querySelector(".nx").onclick = o.next || (() => done());
    const f = el("ff"); if(f){ f.addEventListener("input", () => { el("fn").textContent = ""; warned = ""; const n = b.querySelector(".nx"); if(n && n.textContent === "Keep it as it is") n.textContent = label; }); if(o.focus !== false && !matchMedia("(pointer:coarse)").matches) f.focus(); }
    return b;
  }
  const say = t => { el("fn").textContent = t; el("fn").scrollIntoView({ block:"center", behavior:"smooth" }); };
  const go = k => { cur = k; warned = ""; keep(); draw(); };
  function done(k){ const was = cur; if(edit && !(was === "said")){ const need = { avoiding:0, goal:"sharp", stop:"plan" }[was]; if(was === "sure" && A.sure < 8) return go("smaller"); if(need) return go(need); edit = false; return go("card"); } const a = base(); go(a[a.indexOf(was) + 1]); }
  /* a tap answers the question and moves on; "Something else" opens a box */
  function taps(b, k, own){ b.querySelectorAll(".tl button").forEach(x => x.onclick = () => { const v = x.dataset.v; b.querySelectorAll(".tl button").forEach(y => y.setAttribute("aria-pressed", y === x));
    if(own && v === "Something else"){ el("own").hidden = false; const n = b.querySelector("footer"); n.hidden = false; if(!n.querySelector(".nx")){ n.insertAdjacentHTML("beforeend", '<button class="nx" type="button">Next</button>'); n.querySelector(".nx").onclick = () => { const t = el("ff").value.trim(); if(!t) return say("Write it in a few words."); if(CARE.test(t)) return care(k); if(k === "stop" && t !== A.stop) A.plan = ""; A[k] = t; done(); }; } el("ff").focus(); return; }
    if(k === "stop" && v !== A.stop) A.plan = ""; A[k] = v; keep(); setTimeout(() => done(), 220); }); }

  async function draw(){
    const me = ++run, k = cur, n = first();
    if(k === "name"){ const b = frame(`<h1>First, what's your name?</h1><input id="ff" autocomplete="name" maxlength="80" placeholder="First and last name" value="${esc(A.name)}">`, "Next", { next:() => { const v = el("ff").value.trim(); if(v.length < 2) return say("Type your name first."); A.name = v; done(); } }); el("ff").onkeydown = e => { if(e.key === "Enter") b.querySelector(".nx").click(); }; return; }
    if(k === "area"){ return taps(frame(`<h1>${esc(n)}, which part of your life needs these 28 days the most?</h1>${tiles(AREA.map(a => [a[0], a[2], a[1]]), A.area, true)}`), "area"); }
    if(k === "avoiding"){
      const w = A.area && A.area !== "life" ? ` when it comes to your ${esc(A.area)}` : "", ch = OFF[A.area] || [];
      const b = frame(`<h1>What have you been putting off${w}?</h1><p class="hint">Be honest. Only you, Genie and his team will see this.</p>${ch.length ? `<div class="ch">${ch.map(c => `<button type="button">${esc(c)}</button>`).join("")}</div>` : ""}${box(A.avoiding, "Or say it in your own words")}`, edit ? "Save" : "Next", { next:() => { const v = el("ff").value.trim(); if(!v) return say("Pick one, or write it in a few words."); A.avoiding = v; if(CARE.test(v)) return care(); done(); } });
      b.querySelectorAll(".ch button").forEach(c => c.onclick = () => { el("ff").value = c.textContent; el("fn").textContent = ""; }); return; }
    if(k === "when") return taps(frame(`<h1>When in the day will you do it?</h1>${echo(A.daily)}${tiles(WHEN, A.when, true)}`), "when");
    if(k === "sure"){
      const word = v => v < 4 ? "Not sure at all" : v < 6 ? "Maybe" : v < 8 ? "I think so" : v < 10 ? "Very sure" : "Nothing will stop me", v = A.sure || 5;
      const b = frame(`<h1>How sure are you that you'll do this all 28 days?</h1>${echo(`${A.daily}${A.when ? ", " + (WHEN.find(w => w[0] === A.when) || [])[2]?.toLowerCase() : ""}`)}<div class="sure"><output id="so">${v}</output><b id="sw">${word(v)}</b><input id="sr" type="range" min="1" max="10" value="${v}" aria-label="How sure, from 1 to 10"><div><span>1</span><span>10</span></div></div><p class="hint">Be honest. If it's low, we'll make it easier.</p>`, edit ? "Save" : "Next", { next:() => { A.sure = +el("sr").value; done(); } });
      const s = el("sr"), p = () => { el("so").textContent = s.value; el("sw").textContent = word(+s.value); s.style.setProperty("--p", (s.value - 1) / 9 * 100 + "%"); }; s.oninput = p; p(); return; }
    if(k === "tried") return taps(frame(`<h1>Have you tried this before?</h1>${echo(A.goal)}${tiles(TRIED, A.tried)}`), "tried");
    if(k === "reason" || k === "stop"){ const list = k === "reason" ? WHY : STOP, v = A[k] && !list.some(x => x[0] === A[k]) ? "Something else" : A[k];
      return taps(frame(`<h1>${k === "reason" ? `Why does it have to be now${n ? ", " + esc(n) : ""}?` : /^Yes/.test(A.tried || "") ? "What made you stop?" : "What could stop you this time?"}</h1>${k === "stop" ? '<p class="hint">Pick the biggest one.</p>' : echo(A.goal)}${tiles(list.map(x => [x[0], x[1]]), v)}<div id="own" hidden>${box(v === "Something else" ? A[k] : "", "Say it in a few words", 2)}</div>`, "", { focus:false }), k, true); }
    if(k === "person"){
      frame(`<h1>Who would you hate to disappoint?</h1><p class="hint">Pick someone you respect. They'll get a private link that shows if you showed up each day.</p><input id="fp" maxlength="60" placeholder="Their name" aria-label="Their name" value="${esc(A.person)}"><input id="fph" type="tel" inputmode="tel" maxlength="20" placeholder="WhatsApp number (optional)" aria-label="Their WhatsApp number" value="${esc(A.personPhone)}">`, edit ? "Save" : "Next", { next:() => { const p = el("fp").value.trim(), h = el("fph").value.trim(), d = h.replace(/\D/g, ""); if(!p) return say("Write one name. This is the person that keeps most people going."); if(d && d.length < 9) return say("That number looks too short."); A.person = p; A.personPhone = h; done(); } }); return; }
    if(k === "share"){ listen("summary"); const b = frame(`<h1>Should other members see you do it?</h1><p class="hint">They'd see your goal and your daily proof, and they can cheer you on. You can still hide any single day.</p>${tiles([["yes", "eye", "Yes, let them see"], ["no", "lock", "Only my coach"]], A.shares === true ? "yes" : A.shares === false ? "no" : "")}`); b.querySelectorAll(".tl button").forEach(x => x.onclick = () => { b.querySelectorAll(".tl button").forEach(y => y.setAttribute("aria-pressed", y === x)); A.shares = x.dataset.v === "yes"; keep(); setTimeout(() => done(), 220); }); return; }
    if(k === "card") return card(me);
    /* the steps that listen first */
    const t = setTimeout(() => { if(me === run) frame(`<div class="lis"><i></i><i></i><i></i><p>${k === "goal" || k === "sharp" ? "Reading what you wrote" : "Thinking about what you said"}</p></div>`); }, 120);
    const heard = await listen(k); clearTimeout(t); if(me !== run) return;
    if(heard && heard.care) return care();
    const r = heard ? { options:[], ...heard } : PLAIN[k](), key = { goal:"said", sharp:"goal", smaller:"daily" }[k] || k;
    if(k === "goal" || k === "cost" || k === "plan"){
      const tip = ((STOP.find(x => x[0] === A.stop) || [])[2] || [])[0] || "Do the smallest version first";
      frame(`<h1>${esc(r.ask)}</h1>${echo(r.echo)}${k === "goal" ? '<p class="hint">One thing only.</p>' : ""}${box(A[key], k === "goal" ? "e.g. " + (r.eg || "Get my first 5 orders") : k === "plan" ? "e.g. " + tip : "Say it the way you'd say it to a friend")}`, edit && k !== "goal" ? "Save" : "Next", { next:() => { const v = el("ff").value.trim(); if(!v) return say("Write something first. A few words is fine.");
        if(k === "goal" && warned !== v && v.split(/\n|;| and also | plus /i).filter(x => x.trim().length > 6).length > 1){ warned = v; say("That sounds like two goals. Which one would change more for you? Keep that one."); el("s-form").querySelector(".nx").textContent = "Keep it as it is"; return; }
        if(k === "goal" && v !== A.said) A.goal = ""; A[key] = v; if(CARE.test(v)) return care(k); done(); } }); return; }
    pick(k, key, r);
  }
  /* choose one of the suggestions, change its words, or write your own */
  function pick(k, key, r){
    const mine = k === "sharp" ? (r.body ? "" : A.said) : k === "smaller" ? A.daily : "", opts = r.options.filter(o => o.toLowerCase() !== String(mine).toLowerCase()); let val = k === "smaller" ? "" : A[key] || "";
    if(!opts.length){ frame(`<h1>${esc(r.ask)}</h1>${r.hint ? `<p class="hint">${esc(r.hint)}</p>` : ""}${k === "sharp" ? "" : echo(r.echo)}${box(val || mine, k === "daily" ? "e.g. Message 5 people about my products" : "")}`, edit ? "Save" : "Next", { next:() => { const v = el("ff").value.trim(); if(!v) return say("Write it in a few words."); A[key] = v; done(); } }); return; }
    const row = (v, tag) => `<button type="button" data-v="${esc(v)}" aria-pressed="${val === v}"><i>${svg(I.check, 18)}</i><span>${tag ? `<small>${tag}</small>` : ""}${esc(v)}</span></button>`;
    const b = frame(`<h1>${esc(r.ask)}</h1>${heardEcho(k, r)}<div class="op">${opts.map(o => row(o)).join("")}${mine ? row(mine, "Keep mine") : ""}</div><button type="button" class="own">Write it my way</button><div id="own" hidden>${box("", "Your own words", 2)}</div>`, edit ? "Save" : "Next", { focus:false, next:() => { const o = el("own"), v = o.hidden ? val : el("ff").value.trim(); if(!v) return say("Tap one, or write your own."); A[key] = v; done(); } });
    const open = v => { el("own").hidden = false; b.querySelector(".own").hidden = true; el("ff").value = v; el("ff").focus(); b.querySelectorAll(".op button").forEach(y => y.setAttribute("aria-pressed", false)); };
    b.querySelectorAll(".op button").forEach(x => x.onclick = () => { val = x.dataset.v; el("fn").textContent = ""; el("own").hidden = true; b.querySelector(".own").hidden = false; b.querySelector(".own").textContent = "Change the words"; b.querySelectorAll(".op button").forEach(y => y.setAttribute("aria-pressed", y === x)); });
    b.querySelector(".own").onclick = () => open(val); if(val && val !== mine && !opts.includes(val)) open(val);
  }
  const heardEcho = (k, r) => r.echo ? echo(r.echo) : "";
  function care(k){
    cur = k || "avoiding"; ["avoiding", "said", "goal", "cost"].forEach(x => { if(CARE.test(A[x] || "")) A[x] = ""; }); edit = false; keep(); frame(`<h1>${esc(first())}, what you wrote matters more than any goal.</h1><p class="hint">Please talk to someone you trust today, and don't carry it alone. If you feel you could hurt yourself, or someone is hurting you, call 112 or go to the nearest hospital now. Genie would want to hear from you too.</p>`, "Go back", { next:() => draw() }); }

  /* the Goal Card, also used on the profile page */
  function goalCard(d, ed){
    const r = (k, i, t, v) => v ? `<${ed ? `button type="button" data-ed="${k}"` : "div"} class="r"><i>${svg(I[i], 24)}</i><span><small>${t}</small>${esc(v)}</span></${ed ? "button" : "div"}>` : "";
    return `<section class="gcard"><div class="gt"><img src="/flockr.svg" alt="" width="26" height="26"><span>Done by ${lastDay()}</span></div><${ed ? 'button type="button" data-ed="goal"' : "div"} class="big">${esc(d.goal)}</${ed ? "button" : "div"}>${r("daily", "check", (WHEN.find(w => w[0] === d.when) || [])[2] || "Every day", d.daily)}${r("reason", "flag", "Why now", d.reason)}${r("cost", "clock", "What it costs me if I don't", d.cost)}${r("stop", "light", d.stop ? `When this shows up: ${esc(lowI(d.stop))}` : "When it gets hard", d.plan)}${r("person", "eye", "Watching me", d.person ? `${d.person}, my coach${d.shares ? " and the community" : ""}` : "")}</section>`; }
  const fromRow = x => ({ goal:x.goal_raw, daily:x.daily, stop:x.threat, plan:x.if_then, person:x.person_name, shares:x.shares, ...(x.form ? { when:x.form.when, reason:x.form.reason, cost:x.form.cost } : { reason:x.why }) });
  function card(me){
    const b = frame(`<h1>${esc(first())}, this is what you're going to do.</h1><p class="sum" id="fsum" hidden></p>${goalCard(A, true)}<p class="hint c">Tap anything to change it.</p><label class="two sig">If it's true, sign your name<input id="fs" autocomplete="off" maxlength="80" placeholder="${esc(A.name || "Your name")}" value="${esc(A.sig)}"></label>`, "Sign it", { next:() => {
      A.sig = el("fs").value.trim(); const miss = ["area", "avoiding", "goal", "daily", "when", "reason", "cost", "stop", "plan", "person"].find(x => !A[x]) || (A.shares == null ? "share" : ""); if(miss){ edit = true; go(miss); return say("This one is still empty."); }
      if(!A.sig) return say("Type your name to sign it."); sign(); } });
    b.querySelectorAll("[data-ed]").forEach(x => x.onclick = () => { A.sig = el("fs").value.trim(); edit = true; go(x.dataset.ed); });
    listen("summary").then(r => { const s = el("fsum"); if(me === run && s && r && r.say){ A.summary = r.say; s.textContent = r.say; s.hidden = false; } });
  }
  async function sign(){
    const b = el("s-form").querySelector(".nx"); b.disabled = true; b.textContent = "Saving...";
    if(isNew){ S.ans = payload(); S.user = { name:A.name, answers:{ goal:A.goal }, duration:28, energyLog:{}, genieMessages:[] }; S.uploads = Array(28).fill(null); S.day = 1; saveState(); goTo("pay"); return; }
    const r = await save(); if(!r || !r.ok){ b.disabled = false; b.textContent = "Sign it"; return say("That didn't save. Check your data and try again."); }
    const was = S._row && S._row.signature; forget(); tell(r.invite, () => fkEnter(was ? "" : "photo"), was);
  }
  const payload = () => ({ name:A.name, goal:A.goal, daily:A.daily, why:[A.reason, A.cost].filter(Boolean).join(". "), avoiding:A.avoiding, threat:A.stop, ifThen:A.plan, person:A.person, personPhone:String(A.personPhone || "").replace(/\D/g, "").replace(/^0/, "234"), shares:A.shares, sig:A.sig, tz:Intl.DateTimeFormat().resolvedOptions().timeZone, form:{ area:A.area, said:A.said, when:A.when, sure:A.sure, reason:A.reason, cost:A.cost, tried:A.tried, summary:A.summary } });
  const save = () => fkRpc("fk_setup", { p_token:FK_TOKEN, p:payload() }).catch(() => null);
  /* after signing: hand the plan to the person they named */
  function tell(token, then, skip){
    if(skip || !token || !A.person) return then();
    const who = A.person.split(",").pop().trim() || A.person, b = el("s-form");
    b.innerHTML = `<header><img src="/flockr.svg" alt="Flockr" width="34" height="34"></header><main class="mid"><div class="art">${svg(I.people, 44)}</div><h1>Now tell ${esc(who)}.</h1><p class="hint">We'll open WhatsApp with the message ready. All you do is press send.</p></main><footer class="col"><button class="nx" type="button">Send it on WhatsApp</button><button class="bk" type="button">I'll do it later</button></footer>`;
    b.querySelector(".nx").onclick = () => { window.open(`https://wa.me/${String(A.personPhone).replace(/\D/g, "").replace(/^0/, "234")}?text=${encodeURIComponent(_witnessShareText(token))}`, "_blank"); then(); };
    b.querySelector(".bk").onclick = then;
  }
  return { start, save, tell, forget, goalCard, fromRow, data:() => A };
})();
