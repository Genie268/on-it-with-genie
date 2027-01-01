/* How each member's progress shows, on their dashboard and when others open their profile: one part that fits their goal.
   count: a number to reach, drawn as the thing they're counting. wall: pieces they post, one box each. steps: parts of one big thing. daily: a habit.
   The server picks it when they're accepted (function flockr-track). Genie can change it in admin > Approvals. */
const TI = { /* 24 x 24, drawn so they read small. f = the filled look */
  bottle:'<rect x="9.500" y="2" width="5" height="4" rx="1"/><path d="M10.500 6h3v2.500h-3z"/><rect x="5" y="8.500" width="14" height="13.500" rx="3.200"/>', bag:'<path d="M5 8h14l1.200 13H3.800z"/><path d="M8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500" fill="none"/>', coin:'<circle cx="12" cy="12" r="9"/>',
  book:'<path d="M5 3.500h12.500A1.500 1.500 0 0 1 19 5v16H7a2 2 0 0 1-2-2z"/>', page:'<path d="M6 2.500h8.500L19 7v14.500H6z"/>', cap:'<path d="M12 4.500L2 9.500l10 5 10-5z"/><path d="M6.500 13v4.500c1.600 1.300 3.500 2 5.500 2s3.900-.7 5.500-2V13L12 15.800z"/>', clock:'<circle cx="12" cy="12" r="9"/>', video:'<rect x="2" y="5" width="20" height="14" rx="3.500"/>', mic:'<rect x="8.500" y="2.500" width="7" height="12" rx="3.500"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3.500" fill="none"/>',
  person:'<circle cx="12" cy="7.500" r="4.500"/><path d="M3.500 21.500c.4-5 3.800-7.500 8.500-7.500s8.100 2.500 8.500 7.500z"/>', send:'<path d="M2.500 11.500L21.500 3l-6 18-4-7.500z"/>', pen:'<path d="M14.500 4l5.500 5.500L9 20.500 3 21l.5-6z"/>', chart:'<path d="M4 13h4v8H4zM10 8h4v13h-4zM16 3h4v18h-4z"/>', food:'<path d="M3 11h18a9 9 0 0 1-18 0z"/>', gym:'<path d="M2.500 9h3v6h-3zM18.500 9h3v6h-3zM6 6.500h3v11H6zM15 6.500h3v11h-3zM9 11h6v2H9z"/>', star:'<path d="M12 3l2.700 5.800 6.300.8-4.600 4.300 1.200 6.300L12 17.100l-5.600 3.100 1.200-6.300L3 9.600l6.300-.8z"/>' };
const TC = { plum:"#C3A6D8", green:"#93BFA0", coral:"#E58E73", blue:"#92B6DB", sand:"#D9BF85", rose:"#DC9FB2" };
const TN = { bottle:"Bottle", bag:"Shopping bag", coin:"Coin", book:"Book", page:"Page", cap:"Course", clock:"Hours", video:"Video", mic:"Microphone", person:"Person", send:"Message", pen:"Pen", chart:"Chart", food:"Food", gym:"Gym", star:"Star" };
const tIc = (i, on) => `<svg viewBox="0 0 24 24" class="${on ? "f" : ""}" aria-hidden="true">${TI[i] || TI.star}</svg>`, tCol = p => TC[p?.c] || TC.coral, tNum = n => Number(n || 0).toLocaleString("en-NG", { maximumFractionDigits:1 }), tCap = s => s ? s[0].toUpperCase() + s.slice(1) : "";
const YTS = s => [...String(s || "").matchAll(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^\s]*&)?v=|shorts\/|live\/))([\w-]{11})/g)].map(m => m[1]).filter((v, i, a) => a.indexOf(v) === i);
/* each picture stands for 1, or for more when the number is big, so there are never more than 60 */
const tEach = n => n <= 70 ? 1 : [2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000, 1000000].find(s => n / s <= 50) || Math.ceil(n / 50);
function tCount(p, me){
  const n = p.n || 1, t = p.total || 0;
  if(p.priv) return `<div class="tkh"><b>${tCap(p.u === "naira" ? "Money" : p.u)} ${ce(p.v)}</b></div><div class="tkb"><strong>${t}%</strong></div><div class="tkl"><i style="width:${Math.min(100, t)}%"></i></div>`;
  const e = tEach(n), c = Math.ceil(n / e), f = Math.min(c, Math.floor(t / e)), cols = c <= 6 ? c : c <= 12 ? 6 : c <= 30 ? 8 : 10, left = Math.max(0, n - t), days = Math.max(1, 29 - Math.max(1, p.day)), per = Math.ceil(left / days), cash = p.u === "naira" ? "₦" : "";
  const say = !left ? (t > n ? `${cash}${tNum(t - n)} more than the goal.` : "Goal reached.") : left / days < 1.01 ? `${cash}${tNum(left)} to go.` : `${cash}${tNum(per)} a day from here reaches ${cash}${tNum(n)}.`;
  return `<div class="tkh"><b>${cash ? "Money" : tCap(ce(p.u))} ${ce(p.v)}</b></div><div class="tkb ${String(t).length > 4 ? "s" : ""}"><strong>${cash}${tNum(t)}</strong><span>of ${cash}${tNum(n)}</span></div>${cash ? `<div class="tkl"><i style="width:${Math.min(100, t / n * 100)}%"></i></div>` : `<div class="tks c${cols}" role="img" aria-label="${tNum(t)} of ${tNum(n)} ${ce(p.u)}">${Array.from({ length:c }, (_, i) => tIc(p.i, i < f)).join("")}</div>`}<p class="tkn">${say}${e > 1 && !cash ? ` <small>Each one is ${tNum(e)}.</small>` : ""}</p>${me && p.days.includes(p.day) ? '<button type="button" class="tkq" data-tk="num">Change today\'s number</button>' : ""}`;
}
function tWall(p, me){
  const n = p.n || 28, done = []; (p.wall || []).forEach(x => { const y = YTS(x.l), k = Math.max(y.length, x.n); for(let i = 0; i < k; i++) done.push({ d:x.d, y:y[i], img:!i ? x.img : null }); });
  const today = me && !p.days.includes(p.day) && done.length < n, box = (x, i) => { const src = x.y ? `https://i.ytimg.com/vi/${x.y}/mqdefault.jpg` : x.img, in1 = `${src ? `<img src="${ce(src)}" alt="" loading="lazy" onerror="this.remove()">` : p.i === "video" ? ci("play", 24) : tIc(p.i, true)}<b>${i + 1}</b>`; return x.y ? `<a href="https://youtu.be/${x.y}" target="_blank" rel="noopener" aria-label="Watch number ${i + 1}">${in1}</a>` : `<span class="${src ? "" : "p"}">${in1}</span>`; };
  return `<div class="tkh"><b>${tCap(ce(p.u))} ${ce(p.v)}</b><span><em>${tNum(p.total)}</em> of ${tNum(n)}</span></div><div class="tkw">${done.slice(0, Math.max(n, done.length)).map(box).join("")}${today ? '<button type="button" class="n" data-tk="up"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><b>Today</b></button>' : ""}${Array.from({ length:Math.max(0, n - done.length - (today ? 1 : 0)) }, (_, i) => `<u>${done.length + (today ? 1 : 0) + i + 1}</u>`).join("")}</div>`;
}
function tSteps(p, me){
  const s = p.steps || [], d = s.filter(x => x.d).length, cur = s.findIndex(x => !x.d);
  if(!s.length) return me ? `<div class="tkh"><b>The parts of it</b></div><p class="tkn">Big things are easier in parts. Write 3 to 5, then tick each one when it's done.</p><button type="button" class="tkgo" data-tk="steps">Write the parts</button>` : "";
  return `<div class="tkh"><b>Parts finished</b><span><em>${d}</em> of ${s.length}</span></div><ul class="tkp">${s.map((x, i) => `<li class="${x.d ? "ok" : i === cur ? "cur" : ""}"><${me ? `button type="button" data-tk="tick" data-i="${i}" aria-pressed="${!!x.d}"` : "div"}><i>${x.d ? ci("check", 15) : ""}</i><span>${ce(x.t)}</span><small>${x.d ? "Day " + x.d : i === cur ? "Now" : ""}</small></${me ? "button" : "div"}></li>`).join("")}</ul>${me ? '<button type="button" class="tkq" data-tk="steps">Change the parts</button>' : ""}`;
}
function tDaily(p){ let r = 0; for(let d = p.days.includes(p.day) ? p.day : p.day - 1; d > 0 && p.days.includes(d); d--) r++; const t = p.days.length; return `<div class="tkh"><b>Days done</b></div><div class="tkb"><strong>${t}</strong><span>of 28</span></div><p class="tkn">${!t ? "It starts with today." : r > 1 ? `${r} days in a row.` : "One day at a time."}</p>`; }
const tHTML = (p, me) => p ? ({ count:tCount, wall:tWall, steps:tSteps }[p.k] || tDaily)(p, me) : "";
/* what you see when you open another member's profile: their goal, their progress, their 28 days. Your own profile doesn't repeat this, it's on your dashboard */
function tDays(p){ const past = Math.max(0, Math.min(28, p.day) - (p.days.includes(p.day) ? 0 : 1)); return `<div class="tkd"><div class="tkh"><b>28 days</b><span>${past > 0 ? `${p.days.length} of ${past} shown up` : "Day 1 is today"}</span></div><div>${Array.from({ length:28 }, (_, i) => { const d = i + 1, on = p.days.includes(d); return `<i class="${on ? "d" : d === p.day ? "t" : d < p.day ? "m" : ""}">${on ? ci("check", 13) : d < p.day ? "–" : d}</i>`; }).join("")}</div></div>`; }
const tGoal = (goal, daily) => `<div class="tkg"><small>By ${FkForm.lastDay()}</small><h2 class="${goal.length > 110 ? "xs" : goal.length > 60 ? "s" : ""}">${ce(goal.replace(/\s*\n+\s*/g, " "))}</h2>${daily ? `<p><b>Every day</b><span>${ce(daily.replace(/\s*\n+\s*/g, " "))}</span></p>` : ""}</div>`;
const tPage = (goal, daily, p, mid = "") => `<div class="tk" style="--c:${tCol(p)}">${tGoal(goal, daily)}${mid}<div class="tkm">${tHTML(p)}</div>${tDays(p)}</div>`;

/* ── mine ── */
let TP = null;
async function tLoad(){ try{ const p = await fkRpc("fk_prog_me"); if(p && p.k) tSet(p); }catch(e){} return TP; }
function tSet(p){ if(!p || !p.k) return; TP = p; const b = el("fk-tk"); if(b){ b.style.setProperty("--c", tCol(p)); b.innerHTML = tHTML(p, true); b.hidden = tOne(p); }  tGrid(); }
document.addEventListener("click", async e => {
  const b = e.target.closest?.("[data-tk]"); if(!b) return; const k = b.dataset.tk;
  if(k === "up") return fkTab("dash"), setTimeout(() => openMod(), 60);
  if(k === "tick"){ const i = +b.dataset.i, on = b.getAttribute("aria-pressed") !== "true"; b.disabled = true; let p; try{ p = await fkRpc("fk_step", { p_i:i, p_on:on }); }catch(x){} if(!p){ b.disabled = false; return showToast("That didn't save. Try again.", "error"); } if(on) try{ navigator.vibrate?.(15); }catch(x){} return tSet(p); }
  if(k === "num"){ const s = sheet(`<form class="tkf">${tAsk(TP, TP.today ?? 0)}<button class="pb red wide">Save</button></form>`, "Today's number"); tStep(s); s.querySelector("form").onsubmit = async z => { z.preventDefault(); const q = s.querySelector("button.red"); q.disabled = true; let p; try{ p = await fkRpc("fk_amount", { p_day:TP.day, p_n:tVal(s) }); }catch(x){} if(!p){ q.disabled = false; return showToast("That didn't save. Try again.", "error"); } shut(); tSet(p); showToast("Saved", "success"); }; }
  if(k === "steps"){ const o = (TP.steps || []).map(x => x.t), s = sheet(`<form class="tkf"><p class="mut">What has to be done before it's finished? Write them in order, in a few words each.</p>${Array.from({ length:6 }, (_, i) => `<label ${i > Math.max(2, o.length) ? "hidden" : ""}><i>${i + 1}</i><input maxlength="80" value="${ce(o[i] || "")}" placeholder="${["What comes first?", "Then what?", "Then what?", "Anything else?", "Anything else?", "Anything else?"][i]}" aria-label="Part ${i + 1}"></label>`).join("")}<button class="pb red wide">Save</button></form>`, "The parts of it"), L = [...s.querySelectorAll("label")];
    s.querySelector("form").oninput = () => L.forEach((l, i) => { if(i && L[i - 1].querySelector("input").value.trim()) l.hidden = false; });
    s.querySelector("form").onsubmit = async z => { z.preventDefault(); const v = L.map(l => l.querySelector("input").value.trim()).filter(Boolean), q = s.querySelector("button.red"); if(v.length < 2) return showToast("Write at least 2 parts", "error"); q.disabled = true; let p; try{ p = await fkRpc("fk_steps", { p_steps:v }); }catch(x){} if(!p){ q.disabled = false; return showToast("That didn't save. Try again.", "error"); } shut(); tSet(p); showToast("Saved", "success"); }; }
});

/* ── on the dashboard: right under the goal ── */
(() => { const g = el("goal-c"); if(g) g.insertAdjacentHTML("afterend", '<section id="fk-tk" class="tk tkm" hidden></section>'); })();
const _tDash = window.renderDash;
window.renderDash = function(){ _tDash(); if(!fkEarly()){ if(TP) tSet(TP); tLoad(); } tGrid(); };
/* the boxes: plain numbers, a tick when it's done */
/* one piece a day for 28 days: the wall and the 28 days are the same boxes, so they show once, with each day's picture in its own box */
const tOne = p => !!p && p.k === "wall" && p.n === 28;
function tGrid(){ const g = el("d-grid"); if(!g) return; const one = tOne(TP), tk = el("fk-tk"); if(tk && one) tk.hidden = true; g.classList.toggle("wl", one); const up = S.uploads.filter(Boolean).length, past = Math.min(getDur(), S.day) - (S.uploads[S.day - 1] ? 0 : 1); [...g.children].forEach((c, i) => { const n = c.querySelector(".dn"), s = c.querySelector(".ds"); if(n) n.textContent = i + 1; if(s && /NOW/.test(s.textContent)) s.textContent = ""; if(s && s.textContent.trim() === "-") s.textContent = "–"; }); const l = el("grid-lbl"); if(l){ l.textContent = "28 days"; const k = l.nextElementSibling; if(k){ k.className = "gcn"; k.removeAttribute("style"); k.textContent = past > 0 ? `${up} of ${past} shown up` : ""; if(one){ l.textContent = `${tCap(TP.u)} ${TP.v}`; k.innerHTML = `<em>${tNum(TP.total)}</em> of ${tNum(TP.n)}`; k.style.setProperty("--c", tCol(TP)); } } }
  if(one) [...g.children].forEach((c, i) => { const x = (TP.wall || []).find(w => w.d === i + 1), y = x && YTS(x.l)[0], src = y ? `https://i.ytimg.com/vi/${y}/mqdefault.jpg` : x?.img; c.classList.toggle("pic", !!src && c.classList.contains("up")); if(src && c.classList.contains("up")) c.style.backgroundImage = `url("${encodeURI(decodeURI(src))}")`; }); }
const _tGrid = window.renderGrid; window.renderGrid = function(){ _tGrid(); tGrid(); };

/* ── when they upload: one question that fits the goal ── */
const tQ = p => p.u === "naira" ? "How much today?" : `How many ${ce(p.u)} today?`;
const tAsk = (p, v) => `<div class="tka"><b id="tk-q">${tQ(p)}</b><div><button type="button" data-st="-1" aria-label="One less">−</button><input id="tk-n" type="text" inputmode="decimal" value="${v}" aria-labelledby="tk-q"><button type="button" data-st="1" aria-label="One more">+</button></div></div>`;
const tVal = b => Math.max(0, Number(String(b.querySelector("#tk-n")?.value || "0").replace(/[^\d.]/g, "")) || 0);
function tStep(b){ const n = b.querySelector("#tk-n"); if(!n) return; n.onfocus = () => n.select(); b.querySelectorAll("[data-st]").forEach(x => x.onclick = () => { n.value = Math.max(0, tVal(b) + Number(x.dataset.st)); }); }
const _tMod = window.openMod;
window.openMod = function(){
  _tMod(); const f = el("mod-form"); if(!f || !el("mod-sub") || f.querySelector(".tka,.tkc") || !TP) return;
  if(["count", "wall"].includes(TP.k)){ f.insertAdjacentHTML("afterbegin", tAsk(TP, TP.k === "wall" ? 1 : 0)); f.querySelector(".tka").style.setProperty("--c", tCol(TP)); tStep(f); }
  else if(TP.k === "steps" && (TP.steps || []).some(x => !x.d)) f.insertAdjacentHTML("afterbegin", `<fieldset class="tkc" style="--c:${tCol(TP)}"><legend>Did you finish a part today?</legend>${TP.steps.map((x, i) => x.d ? "" : `<label><input type="checkbox" value="${i}"><span>${ce(x.t)}</span></label>`).join("")}</fieldset>`);
};
const _tSync = window.syncUploadToSupabase;
window.syncUploadToSupabase = async function(day, up){
  const f = el("mod-form"), n = f?.querySelector("#tk-n") ? tVal(f) : null, done = [...(f?.querySelectorAll(".tkc input:checked") || [])].map(x => +x.value); await _tSync(day, up);
  try{ let p = null; if(n !== null) p = await fkRpc("fk_amount", { p_day:day, p_n:n }); for(const i of done) p = await fkRpc("fk_step", { p_i:i, p_on:true }); tSet(p || await fkRpc("fk_prog_me")); }catch(e){}
};

/* planning today is optional, so it stays one quiet line until they tap it */
const _tPlan = window._writePlanArea;
if(typeof _tPlan === "function") window._writePlanArea = function(h, ...a){
  if(!/plan-prompt-card/.test(h || "") || S._planOpen === S.day) return _tPlan(h, ...a);
  _tPlan('<button type="button" class="tkpl">Plan today<small>Only if it helps you</small></button>', ...a);
  const b = document.querySelector("#plan-area .tkpl"); if(b) b.onclick = () => { S._planOpen = S.day; _tPlan(h, ...a); el("plan-main-input")?.focus(); };
};
