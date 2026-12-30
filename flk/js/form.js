/* Flockr's goal form: SMART + 3, for 28 days. Same questions Genie teaches in the session.
   Every question shows the person what they've already said, answers are kept if they leave, and the last page is their Goal Card.
   Nothing here is written by AI: the card is their own words. */
const FkForm = (function(){
  const KEY = "flk_form";
  let A = {}, at = 0, warned = {}, back = false, isNew = false;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const first = () => (A.name || "").trim().split(" ")[0];
  /* one end date for the whole session, whenever the person signs up */
  const lastDay = () => { const e = new Date(FK.starts_on + "T12:00:00"); e.setDate(e.getDate() + 27); return e.toLocaleDateString("en-GB", { day:"numeric", month:"long" }).replace(" ", "\u00a0"); };
  const ico = d => `<svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="46" fill="#E2492A"/><g fill="none" stroke="#121110" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
  const ART = {
    name:ico('<circle cx="48" cy="38" r="13"/><path d="M24 74c3-15 13-21 24-21s21 6 24 21"/>'),
    avoiding:ico('<path d="M30 74V24h30v50M22 74h52"/><path d="M60 30l12 6v38" fill="#FFFDF8"/><path d="M52 50h.1"/>'),
    goal:ico('<circle cx="48" cy="48" r="25" fill="#FFFDF8"/><circle cx="48" cy="48" r="14"/><circle cx="48" cy="48" r="3" fill="#121110"/><path d="M50 46l22-22M66 22v8h8"/>'),
    measure:ico('<rect x="20" y="38" width="56" height="22" rx="4" fill="#FFFDF8"/><path d="M31 38v9M42 38v12M53 38v9M64 38v12"/>'),
    daily:ico('<rect x="24" y="26" width="48" height="46" rx="7" fill="#FFFDF8"/><path d="M24 40h48M36 20v11M60 20v11M38 56l7 7 13-13"/>'),
    why:ico('<path d="M48 72C30 60 22 50 22 39c0-9 7-15 14-15 6 0 10 4 12 8 2-4 6-8 12-8 7 0 14 6 14 15 0 11-8 21-26 33z" fill="#FFFDF8"/>'),
    threat:ico('<path d="M22 44h52v14H22z" fill="#FFFDF8"/><path d="M32 58v14M64 58v14M32 44l-6 14M48 44l-6 14M64 44l-6 14M34 44v-8M62 44v-8"/>'),
    people:ico('<circle cx="48" cy="34" r="9" fill="#FFFDF8"/><circle cx="27" cy="44" r="7"/><circle cx="69" cy="44" r="7"/><path d="M32 72c1-14 8-20 16-20s15 6 16 20M14 68c1-9 6-13 13-13M82 68c-1-9-6-13-13-13"/>') };

  /* k: where the answer is kept. echo: what they said before, shown above the box. */
  const Q = {
    name:{ q:() => "What should we call you?", h:"Your first and last name.", ex:"e.g. Ada Obi", line:true },
    avoiding:{ q:() => `${first()}, what have you been avoiding?`, h:"The thing you know you should be doing. Only you, Genie and his team see this one.", ex:"e.g. Talking to customers face to face" },
    goal:{ l:"S", w:"Specific", q:() => `Imagine it's ${lastDay()}. What have you finally done?`, h:'Name one thing, and be exact. "I grew my business" is too loose. "I got my first 5 orders" is exact.', ex:"e.g. I got my first 5 orders", echo:["avoiding", "You've been avoiding"],
      check:v => v.split(/\n|;|,| and /i).filter(x => x.trim().length > 8).length > 1 ? "That looks like more than one goal. Which one would change the most if you finished it? Keep that one." : v.length < 12 ? "Say a bit more. What exactly will be finished?" : "" },
    measure:{ l:"M", w:"Measurable", q:() => "What number will prove it?", h:"How many, or how much? When you reach it, you're done.", ex:"e.g. 5 paid orders from people I don't know", echo:["goal", "Your goal"],
      check:v => /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|fifty|hundred)\b/i.test(v) ? "" : "Can you put a number on it? If there's no number that fits, keep it as it is." },
    daily:{ l:"A", w:"Achievable", q:() => "What will you do every day to get there?", h:"Small enough to do on your worst day. This is what you'll show proof of.", ex:"e.g. Message 5 people about my products", echo:["goal", "Your goal"],
      check:v => v.length > 110 || v.split(/\n/).filter(x => x.trim()).length > 1 ? "That's a lot for a bad day. Cut it down to the one thing that matters most." : "" },
    why:{ l:"R", w:"Relevant", q:() => "Why does this matter to you now?", h:"If it doesn't really matter to you, you'll drop it by week two.", ex:"e.g. I'm tired of starting things I never finish", echo:["goal", "Your goal"] },
    threat:{ l:"T", w:"Time-bound", q:() => `You have until ${lastDay()}. What could stop you?`, h:"Name it now, and decide what you'll do when it comes.", ex:"e.g. I come home tired and leave it for tomorrow", echo:["daily", "Every day you'll"], two:{ k:"ifThen", t:"When that happens, I will", ex:"e.g. do the smallest version before I eat" } },
    people:{ l:"+3", w:"Your 3 people", q:() => "Three people will keep you going.", h:"" },
    card:{ q:() => `${first()}, this is your 28 days.`, h:"Read it once. Tap any line to change it." } };
  let order = [];

  const keep = () => { try{ localStorage.setItem(KEY, JSON.stringify({ A, at, t:FK_TOKEN })); }catch(e){} };
  const forget = () => { try{ localStorage.removeItem(KEY); }catch(e){} };

  function start(row){
    isNew = !row; order = (isNew ? ["name"] : []).concat(["avoiding", "goal", "measure", "daily", "why", "threat", "people", "card"]);
    
    A = row ? { name:row.name || "", avoiding:row.avoiding || "", goal:row.goal_raw || "", measure:row.measure || "", daily:row.daily || "", why:row.why || "", threat:row.threat || "", ifThen:row.if_then || "", person:row.person_name || "", shares:row.shares, sig:row.signature || "" } : {};
    at = 0; warned = {}; back = false;
    try{ const d = JSON.parse(localStorage.getItem(KEY) || "null"); if(d && d.t === FK_TOKEN && !(row && row.signature)){ for(const k in d.A) if(d.A[k] !== "" && d.A[k] != null) A[k] = d.A[k]; at = Math.min(d.at || 0, order.length - 1); } }catch(e){}
    if(row && row.signature){ at = order.length - 1; }
    document.querySelectorAll(".screen").forEach(x => x.classList.remove("active")); if(typeof fkNav === "function") fkNav(null);
    el("s-form").classList.add("active"); draw();
  }
  const has = k => k === "people" ? !!(A.person && A.shares != null) : k === "threat" ? !!(A.threat && A.ifThen) : !!(A[k] || "").trim();

  function draw(){
    const k = order[at], q = Q[k], b = el("s-form"), n = order.length;
    const top = `<header><img src="/flockr.svg" alt="Flockr" width="34" height="34"><div class="segs" role="img" aria-label="Step ${at + 1} of ${n}">${order.map((_, i) => `<i class="${i <= at ? "on" : ""}"></i>`).join("")}</div></header>`;
    let body = "";
    if(k === "card") body = card();
    else {
      const e = q.echo && A[q.echo[0]] ? `<div class="echo"><small>${q.echo[1]}</small>${esc(A[q.echo[0]])}</div>` : "";
      body = `<div class="art">${ART[k]}${q.l ? `<span class="ltr"><b>${q.l}</b>${q.w}</span>` : ""}</div><h1>${esc(q.q())}</h1>${q.h ? `<p class="hint">${q.h}</p>` : ""}${e}
        ${k === "people" ? people() : `${q.line ? `<input id="ff" autocomplete="name" maxlength="80" placeholder="${esc(q.ex)}" value="${esc(A[k])}">` : `<textarea id="ff" rows="3" maxlength="500" placeholder="${esc(q.ex)}" aria-label="${esc(q.q())}">${esc(A[k])}</textarea>`}
        ${q.two ? `<label class="two">${q.two.t}<textarea id="ff2" rows="2" maxlength="300" placeholder="${esc(q.two.ex)}">${esc(A[q.two.k])}</textarea></label>` : ""}`}<p class="nudge" id="fn" role="status"></p>`;
    }
    b.innerHTML = `${top}<main>${body}</main><footer>${at > 0 && k !== "card" ? '<button class="bk" type="button">Back</button>' : ""}<button class="nx" type="button">${k === "card" ? "Sign it" : back ? "Save" : "Next"}</button></footer>`;
    b.querySelector("main").scrollTop = 0;
    b.querySelector(".bk")?.addEventListener("click", () => { read(); back = false; at--; keep(); draw(); });
    b.querySelector(".nx").onclick = next;
    b.querySelectorAll("textarea,input").forEach(i => i.addEventListener("input", () => { read(); keep(); el("fn") && (el("fn").textContent = ""); }));
    if(k === "name") el("ff").onkeydown = e => { if(e.key === "Enter") next(); };
    if(k === "people") b.querySelectorAll("[data-sh]").forEach(x => x.onclick = () => { read(); A.shares = x.dataset.sh === "1"; keep(); b.querySelectorAll("[data-sh]").forEach(y => y.setAttribute("aria-pressed", y === x)); el("fn").textContent = ""; });
    if(k === "card"){ b.querySelectorAll("[data-ed]").forEach(x => x.onclick = () => { read(); back = true; at = order.indexOf(x.dataset.ed); draw(); }); }
    else if(k !== "people" && !matchMedia("(pointer:coarse)").matches) el("ff").focus();
  }
  function people(){
    const row = (n, t, s, x) => `<div class="pp"><span>${n}</span><div><b>${t}</b><p>${s}</p>${x || ""}</div></div>`;
    return row(1, "Someone you respect", "They're outside Flockr. If you respect them, you won't want to go quiet on them.", `<input id="fp" maxlength="60" placeholder="e.g. My elder sister, Tolu" aria-label="Their name" value="${esc(A.person)}"><input id="fph" type="tel" inputmode="tel" maxlength="20" placeholder="Their WhatsApp number (you can add it later)" aria-label="Their WhatsApp number" value="${esc(A.personPhone)}">`) +
      row(2, "A coach", "Genie and his team check your proof and reply to you. You don't have to pick.") +
      row(3, "The community", "Should other members see your goal and your daily proof? You can still keep any day private.", `<div class="yn"><button type="button" data-sh="1" aria-pressed="${A.shares === true}">Yes, let them see</button><button type="button" data-sh="0" aria-pressed="${A.shares === false}">Keep it private</button></div>`);
  }
  function rows(d, edit){
    const r = (k, l, t, v) => v ? `<${edit ? `button type="button" data-ed="${k}"` : "div"} class="r"><i>${l}</i><span><small>${t}</small>${esc(v)}</span></${edit ? "button" : "div"}>` : "";
    return r("measure", "M", "Done when", d.measure) + r("daily", "A", "Every day I will", d.daily) + r("why", "R", "Why it matters", d.why) + r("threat", "T", `If "${esc(d.threat || "")}" happens, I will`.replace(/^If "" happens/, "If I get stuck"), d.ifThen) + r("people", "+3", "My 3 people", d.person ? `${d.person}, my coach, and ${d.shares ? "the community" : "Genie"}` : "");
  }
  /* the Goal Card, also used on the profile page */
  function goalCard(d, edit){
    return `<section class="gcard"><div class="gt"><img src="/flockr.svg" alt="" width="26" height="26"><span>SMART + 3</span></div><${edit ? 'button type="button" data-ed="goal"' : "div"} class="big"><small>Done by ${lastDay()}</small>${esc(d.goal)}</${edit ? "button" : "div"}>${rows(d, edit)}</section>`;
  }
  const card = () => `<h1>${esc(Q.card.q())}</h1><p class="hint">${Q.card.h}</p>${goalCard(A, true)}<label class="two sig">Sign with your name<input id="fs" autocomplete="off" maxlength="80" placeholder="${esc(A.name || "Your name")}" value="${esc(A.sig)}"></label><p class="nudge" id="fn" role="status"></p>`;

  function read(){
    const k = order[at];
    if(k === "people"){ A.person = el("fp").value.trim(); A.personPhone = el("fph").value.trim(); }
    else if(k === "card") A.sig = el("fs").value.trim();
    else { A[k] = el("ff").value.trim(); if(el("ff2")) A[Q[k].two.k] = el("ff2").value.trim(); }
  }
  async function next(){
    read(); const k = order[at], q = Q[k], say = t => { el("fn").textContent = t; el("fn").scrollIntoView({ block:"center", behavior:"smooth" }); };
    if(k === "card"){
      const miss = order.slice(0, -1).find(x => !has(x)); if(miss){ back = true; at = order.indexOf(miss); draw(); return say("This one is still empty."); }
      if(!A.sig) return say("Type your name to sign it."); return sign(say);
    }
    if(k === "people"){ if(!A.person) return say("Add the first person. This is the one that keeps most people going."); const ph = A.personPhone.replace(/\D/g, ""); if(ph && ph.length < 9) return say("That number looks too short."); if(A.shares == null) return say("Choose who sees your proof: the community, or just your coach."); }
    else {
      if(!A[k]) return say("Write something first. A few words is fine.");
      if(q.two && !A[q.two.k]) return say("Now add what you'll do when that happens.");
      const w = q.check && q.check(A[k]); if(w && warned[k] !== A[k]){ warned[k] = A[k]; say(w); const b = el("s-form").querySelector(".nx"); b.textContent = "Keep it as it is"; el("ff").addEventListener("input", () => { b.textContent = back ? "Save" : "Next"; }, { once:true }); return; }
    }
    at = back ? order.length - 1 : at + 1; back = false; keep(); draw();
  }
  async function sign(say){
    const b = el("s-form").querySelector(".nx"); b.disabled = true; b.textContent = "Saving...";
    if(isNew){ S.ans = { ...A }; S.user = { name:A.name, answers:{ ...A }, duration:28, energyLog:{}, genieMessages:[] }; S.uploads = Array(28).fill(null); S.day = 1; saveState(); goTo("pay"); return; }
    const r = await save(); if(!r || !r.ok){ b.disabled = false; b.textContent = "Sign it"; return say("That didn't save. Check your data and try again."); }
    const was = S._row && S._row.signature; forget(); tell(r.invite, () => fkEnter(was ? "" : "photo"), was);
  }
  const save = () => fkRpc("fk_setup", { p_token:FK_TOKEN, p:{ ...A, personPhone:String(A.personPhone || "").replace(/\D/g, "").replace(/^0/, "234"), tz:Intl.DateTimeFormat().resolvedOptions().timeZone } }).catch(() => null);
  /* after signing: hand the plan to the person they named */
  function tell(token, then, skip){
    if(skip || !token || !A.person) return then();
    const who = A.person.split(",").pop().trim() || A.person, b = el("s-form");
    b.innerHTML = `<header><img src="/flockr.svg" alt="Flockr" width="34" height="34"></header><main class="mid"><div class="art">${ART.people}</div><h1>Now tell ${esc(who)}.</h1><p class="hint">We'll open WhatsApp with the message ready. They'll get a private link that shows whether you showed up each day.</p></main><footer class="col"><button class="nx" type="button">Send it on WhatsApp</button><button class="bk" type="button">I'll do it later</button></footer>`;
    b.querySelector(".nx").onclick = () => { window.open(`https://wa.me/${String(A.personPhone).replace(/\D/g, "").replace(/^0/, "234")}?text=${encodeURIComponent(_witnessShareText(token))}`, "_blank"); then(); };
    b.querySelector(".bk").onclick = then;
  }
  return { start, save, tell, forget, goalCard, data:() => A };
})();
