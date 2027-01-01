/* Flockr's month: the cover on the dashboard, day 1, the last day (28), and the rest days before the next month.
   Also the member's goal card and asking a coach to change a goal. */

/* ── this month's cover, on the dashboard. Only Genie's team can change it (admin > Community). ── */
let FT = (() => { try{ return JSON.parse(localStorage.getItem("flk_theme") || "null"); }catch(e){ return null; } })() || { title:"Restart", line:"One goal. 28 days. Everybody moving together.", image:null };
let _ftAt = 0;
/* the Restart cover sits on top of Community; the dashboard belongs to the member's own goal */
function fkTheme(then){ if(Date.now() - _ftAt < 6e5) return; _ftAt = Date.now(); fkRpc("fk_theme").then(t => { if(t && t.title){ FT = t; try{ localStorage.setItem("flk_theme", JSON.stringify(t)); }catch(e){} then && then(); } }).catch(() => {}); }
const hasCover = g => !!(g && _isPhotoMode(g.cover_mode) && g.cover_url);
/* the picture across the top of a profile: their own cover, or one of three quiet drawings */
const coverTop = (g, id) => hasCover(g) ? `<img src="${ce(g.cover_url)}" alt="" style="object-position:${(p => p.x + "% " + p.y + "%")(_coverPosFor(g.cover_mode))}">` : COVER2[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % 3];
const coverBg = (u, p) => `background-image:linear-gradient(180deg,rgba(0,0,0,.38),rgba(0,0,0,.2) 38%,rgba(0,0,0,.82)),url('${u}');background-size:cover;background-position:${p.x}% ${p.y}%;`;
window._coverStyleFor = slot => { const g = goalBySlot(slot); return hasCover(g) ? coverBg(g.cover_url, _coverPosFor(g.cover_mode)) : ""; };
const _seGoal = window.renderGoalCard;
window.renderGoalCard = function(){
  const ok = _seGoal(), g = el("goal-c"), k = goalBySlot(activeSlot()); if(!ok || !g || !k) return ok;
  const t = String(k.goal_summary || k.goal_raw || "Your goal").trim(), ph = hasCover(k);
  g.className = "card mb10 goal-cover-card fkg" + (ph ? " pho" : "");
  g.innerHTML = `<div class="gtop"><small>By ${FkForm.lastDay()}</small><button type="button" class="gcv" onclick="openCoverPicker()" aria-label="${ph ? "Change the cover photo" : "Add a cover photo"}">${ci("img", 19)}</button></div><p class="gbig ${t.length > 90 ? "xs" : t.length > 45 ? "s" : ""}">${ce(t.replace(/\s*\n+\s*/g, " "))}</p>${S._row?.daily ? `<p class="gdy"><b>Every day</b><span>${ce(S._row.daily.replace(/\s*\n+\s*/g, " "))}</span></p>` : ""}`;
  fkCount(); return ok;
};
window.openAddGoal = () => {};
/* cover photo: choose it, drag it until the right part shows, save. The frame is the same shape as the card */
window.openCoverPicker = function(){
  const g = goalBySlot(activeSlot()), card = el("goal-c"); if(!g || !card) return;
  const T = { url:hasCover(g) ? g.cover_url : "", file:null, p:_coverPosFor(g.cover_mode), w:0, h:0 }, ratio = 2.2;
  const b = sheet('<div class="cve"></div>', "Cover photo"), box = b.querySelector(".cve"), size = () => { const i = new Image(); i.onload = () => { T.w = i.naturalWidth; T.h = i.naturalHeight; }; i.src = T.url; };
  const pick = f => { if(!f) return; if(!/^image\//.test(f.type)) return showToast("Choose a picture", "error"); T.file = f; T.url = URL.createObjectURL(f); T.p = { x:50, y:20 }; size(); draw(); };
  const draw = () => {
    box.innerHTML = (T.url ? `<div class="cvf" style="aspect-ratio:${ratio};${coverBg(T.url, T.p)}" tabindex="0" role="application" aria-label="Your cover. Drag to move it, or use the arrow keys"><b>${ce(g.goal_summary || g.goal_raw || "")}</b></div><button class="pb red wide" id="cv-s">Save cover</button><button class="pb wide" id="cv-c">Choose another photo</button>${hasCover(g) ? '<button class="glk" id="cv-x">Remove cover</button>' : ""}`
      : `<button class="cvn" id="cv-c" style="aspect-ratio:${ratio}">${ci("img", 34)}<b>Choose a photo</b><small>Something that reminds you why this goal matters</small></button>`) + '<input type="file" accept="image/*" id="cv-f" hidden>';
    el("cv-f").onchange = e => pick(e.target.files[0]); el("cv-c").onclick = () => el("cv-f").click();
    const f = box.querySelector(".cvf"); if(!f) return; let at = null;
    const show = () => f.style.backgroundPosition = `${T.p.x}% ${T.p.y}%`, c = v => Math.max(0, Math.min(100, v));
    /* how far the photo hangs outside the frame, so it moves exactly with the finger */
    const over = () => { const W = f.clientWidth, H = f.clientHeight, z = T.w ? Math.max(W / T.w, H / T.h) : 1; return [T.w ? T.w * z - W : W, T.w ? T.h * z - H : H]; };
    f.onpointerdown = e => { f.setPointerCapture(e.pointerId); at = { x:e.clientX, y:e.clientY, p:{ ...T.p } }; f.classList.add("mv"); };
    f.onpointermove = e => { if(!at) return; const [ox, oy] = over(); T.p = { x:ox > 1 ? c(at.p.x - (e.clientX - at.x) / ox * 100) : at.p.x, y:oy > 1 ? c(at.p.y - (e.clientY - at.y) / oy * 100) : at.p.y }; show(); };
    f.onpointerup = f.onpointercancel = () => { at = null; };
    f.onkeydown = e => { const k = { ArrowUp:[0, -5], ArrowDown:[0, 5], ArrowLeft:[-5, 0], ArrowRight:[5, 0] }[e.key]; if(!k) return; e.preventDefault(); T.p = { x:c(T.p.x + k[0]), y:c(T.p.y + k[1]) }; show(); };
    const put = async (btn, v) => { const r = await sb.from("goals").update(v).eq("id", g.id); if(r.error) throw r.error; Object.assign(g, v); saveState?.(); shut(); renderGoalCard(); if(fkTabNow === "me") meLoad(); };
    el("cv-s").onclick = async e => { const q = e.target; q.disabled = true; q.textContent = "Saving..."; try{ let u = g.cover_url; if(T.file){ const z = await _compressProofImage(T.file, 1600, .85); u = await uploadToStorage("uploads", `${S.user.supabaseId}/cover-${g.id}-${Date.now()}.jpg`, z.blob, "image/jpeg"); if(!u) throw 0; } await put(q, { cover_url:u, cover_mode:`photo:${Math.round(T.p.x)}:${Math.round(T.p.y)}` }); showToast("Cover saved", "success"); }catch(x){ q.disabled = false; q.textContent = "Save cover"; showToast("That didn't save. Check your data and try again.", "error"); } };
    el("cv-x")?.addEventListener("click", async e => { e.target.disabled = true; try{ await put(e.target, { cover_mode:"auto" }); }catch(x){ e.target.disabled = false; showToast("That didn't work. Try again.", "error"); } });
  };
  if(T.url) size(); draw();
};

/* ── the goal card on the profile ── */
const goalLocked = r => r && r.review === "approved";
/* the plan on the profile. The goal and its progress live on the dashboard only */
function planBlock(row){
  const d = { ...FkForm.fromRow(row), goal:row.goal_raw || S.user.answers.goal }, q = row.goal_request;
  const ask = q && q.state === "waiting" ? `<div class="gq"><b>You asked to change your goal</b><p>To: ${ce(q.goal)}</p><small>Your coach is looking at it. We'll tell you here and by email.</small></div>` : q && q.state === "no" && Date.now() - Date.parse(q.answered) < 5 * 864e5 ? `<div class="gq"><b>Your coach wants you to keep this goal</b>${q.note ? `<p>${ce(q.note)}</p>` : ""}</div>` : "";
  return `${ask}<details class="fo" open><summary>Your plan</summary>${[["What I want by December", d.year], ["Why now", d.reason], ["What could stop me", d.stop]].filter(x => x[1]).map(x => `<p><small>${x[0]}</small>${ce(x[1])}</p>`).join("")}${FkForm.keepBtns}${"goal_request" in row && goalLocked(row) && (!q || q.state !== "waiting") ? '<button class="glk" id="me-e">Ask to change my goal</button>' : ""}</details>`;
}
function goalAsk(){
  const r = S._row || {}, b = sheet(`<form class="gaf"><p class="mut">Your goal is set for the 28 days. If something real has changed, tell your coach and they'll decide.</p><label class="fl2">What should it change to?<textarea id="ga-g" rows="2" maxlength="600">${ce(r.goal_raw || "")}</textarea></label><label class="fl2">What will you do each day?<textarea id="ga-d" rows="2" maxlength="400">${ce(r.daily || "")}</textarea></label><label class="fl2">What changed?<textarea id="ga-w" rows="3" maxlength="600" placeholder="Say it plainly"></textarea></label><button class="pb red wide">Send to my coach</button></form>`, "Ask to change my goal");
  b.querySelector("form").onsubmit = async e => { e.preventDefault(); const g = el("ga-g").value.trim(), w = el("ga-w").value.trim(), t = b.querySelector("button.red");
    if(g.length < 4 || g === (r.goal_raw || "").trim() && el("ga-d").value.trim() === (r.daily || "").trim()) return showToast("Change the goal or the daily part first", "error"); if(w.length < 4) return showToast("Tell your coach what changed", "error"); t.disabled = true;
    let k; try{ k = await fkRpc("fk_goal_ask", { p_goal:g, p_daily:el("ga-d").value, p_why:w }); }catch(x){} if(!k || !k.ok){ t.disabled = false; return showToast("That didn't send. Try again.", "error"); }
    S._row = { ...r, goal_request:k.request }; shut(); showToast("Sent to your coach", "success"); meLoad(); };
}

/* ── a full page in the form's own look ── */
function fkFull(part, open, html, foot){
  const b = el("s-form"); document.querySelectorAll(".screen").forEach(x => x.classList.remove("active")); fkNav(null); ["chat-fab", "chat-float"].forEach(i => { if(el(i)) el(i).style.display = "none"; });
  b.dataset.part = part; if(open) b.dataset.open = "1"; else delete b.dataset.open; b.classList.add("active"); b.innerHTML = `${fkHead}<main>${html}<p class="nudge" id="fn" role="status"></p></main><footer class="col">${foot || ""}</footer>`; b.querySelector("main").scrollTop = 0; b.querySelector("footer").hidden = !foot; return b;
}

/* ── day 1, once ── */
async function dayOne(){
  const r = S._row || {}; if(r.review !== "approved" || fkEarly() || S.day !== 1 || S.uploads[0] || !fkOnce("flk_day1_" + r.id)) return false;
  let n = 0; try{ n = (await fkRpc("fk_feed", {})).total; }catch(e){}
  const b = fkFull(1, true, `<svg class="oart" viewBox="0 0 320 220" aria-hidden="true">${FkForm.art("o1")}</svg><h1>Day 1.</h1><p class="hint">${n > 5 ? `${n} people start today, and you're one of them.` : "It starts today."}</p>${r.daily ? `<div class="echo"><small>Today</small>${ce(r.daily)}</div>` : ""}`, '<button class="nx" type="button">Start</button>');
  b.querySelector(".nx").onclick = () => _activateScreen("dash"); return true;
}

/* ── the last day and after ── */
const lastOne = () => S.user && !fkEarly() && S.day >= getDur();
const END_Q = { yes:["What changed because you did it?", "Say it like you'd tell a friend"], most:["What got you this far?", "The thing that kept you going"], no:["What did these 28 days teach you?", "Be honest. It helps next month"] };
function fkEnd(){
  const r = S._row || {}, up = S.uploads.filter(Boolean).length, goal = r.goal_raw || S.user.answers.goal || "", nm = fkMonth(FK.next_on), n1 = (S.user.name || "").split(" ")[0];
  if(r.finish) return endCard();
  const T = { }, tiles = l => `<div class="tl" role="group">${l.map(([v, i, t]) => `<button type="button" data-v="${v}"><i>${FkForm.ico(i, 21)}</i><span>${t}</span></button>`).join("")}</div>`;
  const q1 = () => { const b = fkFull(4, false, `<h1>${ce(n1)}, it's ${FkForm.lastDay()}. Did you do it?</h1><div class="echo">${ce(goal)}</div>${tiles([["yes", "check", "Yes, I did it"], ["most", "up", "Most of it"], ["no", "clock", "Not yet"]])}`); b.querySelectorAll(".tl button").forEach(x => x.onclick = () => { T.r = x.dataset.v; q2(); }); };
  const q2 = () => { const [h, p] = END_Q[T.r], b = fkFull(4, false, `<h1>${h}</h1><textarea id="ff" rows="4" maxlength="1000" placeholder="${p}" aria-label="Your answer">${ce(T.w || "")}</textarea>`, '<button class="nx" type="button">Next</button>'); b.querySelector(".nx").onclick = () => { T.w = el("ff").value.trim(); if(!T.w) return FkForm.say("A few words is fine."); q3(); }; };
  const q3 = () => { const b = fkFull(5, false, `<h1>${nm} starts on the 1st. Are you coming?</h1><p class="hint">Rest till then. We'll write to you before it opens.</p>${tiles([["1", "check", `Yes, keep my place for ${nm}`], ["0", "clock", "Not this time"]])}`); b.querySelectorAll(".tl button").forEach(x => x.onclick = async () => { b.querySelectorAll(".tl button").forEach(y => y.disabled = true); let k; try{ k = await fkRpc("fk_finish", { p_result:T.r, p_words:T.w, p_next:x.dataset.v === "1" }); }catch(e){}
      if(!k || !k.ok){ b.querySelectorAll(".tl button").forEach(y => y.disabled = false); return FkForm.say("That didn't save. Check your data and tap again."); } S._row = { ...r, finish:k.finish }; endCard(); }); };
  q1();
}
const endLine = (f, up) => !up ? "You signed up. That's still a start." : f.result === "yes" ? "You did what you said you'd do." : f.result === "most" ? "You moved it further than it's ever been." : "You're further than you were on the 1st.";
function endCard(){
  const r = S._row, f = r.finish, n = getDur(), up = S.uploads.filter(Boolean).length, nm = fkMonth(FK.next_on);
  const b = fkFull(6, false, `<div class="endc"><p class="ek">${fkMonth(r.start_date?.slice(0, 10))}</p><div class="eb"><b>${up}</b><span>of ${n} days<br>shown up</span></div><div class="pcd big">${Array.from({ length:n }, (_, i) => `<i class="${S.uploads[i] ? "on" : ""}"></i>`).join("")}</div><h1>${endLine(f, up)}</h1><p class="eg">${ce(r.goal_raw || "")}</p>${f.next ? `<p class="en">Your place for ${nm} is kept. Rest, and we'll write to you.</p>` : ""}${FkForm.keepBtns}</div>`, `<button class="nx" type="button" id="e-t">Tell the community</button><button class="bk" type="button" id="e-d">Back to Flockr</button>`);
  b.querySelector("#sk-c span").textContent = "Copy"; FkForm.keepWire(b, () => FkForm.fromRow(r), () => endPicture(r, up, n));
  b.querySelector("#sk-c").onclick = async e => { const s = e.currentTarget.querySelector("span"); try{ await navigator.clipboard.writeText(`${up} of ${n} days shown up on Flockr.\n${endLine(f, up)}\n\nMy goal: ${r.goal_raw}\n\neugeneobo.com/flockr`); s.textContent = "Copied"; }catch(x){ s.textContent = "Couldn't copy"; } setTimeout(() => s.textContent = "Copy", 2000); };
  const back = t => { S._viewFinishedDash = true; _activateScreen("dash"); if(t) fkTab("comm"); };
  el("e-d").onclick = () => back(); el("e-t").onclick = () => { back(true); try{ sessionStorage.setItem(DRAFT, `${up} of ${n} days. ${f.words || ""}`.trim()); }catch(e){} compose({ topic:f.result === "no" ? "learned" : "win" }); };
}
async function endPicture(r, up, n){
  const W = 1080, H = 1350, c = document.createElement("canvas"), x = c.getContext("2d"), F = '"DM Sans",system-ui,sans-serif'; c.width = W; c.height = H; try{ await Promise.all([document.fonts.load("900 90px " + F), document.fonts.load("900 46px Archivo")]); }catch(e){}
  x.fillStyle = "#E2492A"; x.fillRect(0, 0, W, H); const g = await new Promise(z => { const i = new Image(); i.onload = () => z(i); i.onerror = () => z(null); i.src = "/flockr-192.png"; }); if(g) x.drawImage(g, 90, 84, 92, 92);
  x.fillStyle = "#121110"; x.font = "900 46px Archivo," + F; try{ x.letterSpacing = "4px"; }catch(e){} x.fillText("FLOCKR", 206, 147); try{ x.letterSpacing = "0px"; }catch(e){}
  x.font = `900 400px ${F}`; x.fillText(String(up), 74, 560); const w = x.measureText(String(up)).width; x.font = `800 58px ${F}`; x.fillText(`of ${n} days`, 110 + w, 490); x.fillText("shown up", 110 + w, 556);
  for(let i = 0; i < n; i++){ x.fillStyle = S.uploads[i] ? "#121110" : "#C23A1D"; x.beginPath(); x.roundRect ? x.roundRect(90 + i % 14 * 65, 640 + Math.floor(i / 14) * 65, 53, 53, 14) : x.rect(90 + i % 14 * 65, 640 + Math.floor(i / 14) * 65, 53, 53); x.fill(); }
  const wrap = (t, f) => { x.font = f; const o = []; let l = ""; for(const q of String(t).split(/\s+/)){ const m = l ? l + " " + q : q; if(x.measureText(m).width > W - 180 && l){ o.push(l); l = q; } else l = m; } return o.concat(l); };
  let y = 850; x.fillStyle = "#121110"; wrap(endLine(r.finish, up), `900 72px ${F}`).slice(0, 3).forEach(l => { y += 78; x.fillText(l, 90, y); }); y += 30; x.fillStyle = "#3A1008"; wrap(r.goal_raw || "", `600 40px ${F}`).slice(0, 3).forEach(l => { y += 52; x.fillText(l, 90, y); });
  x.font = `600 32px ${F}`; x.fillText("eugeneobo.com/flockr", 90, H - 66); return new Promise(z => c.toBlob(z, "image/png"));
}

/* the old finish page never shows: the last day always comes here */
const _seAct = window._activateScreen;
window._activateScreen = function(s){ if(s === "d15") return fkEnd(); _seAct(s); if(s === "dash"){ seasonCard(); window.fkPhone && fkPhone.nag(); } };
const _seGo = window.goTo;
window.goTo = function(s){ if(s === "d15") return fkEnd(); _seGo(s); };
window.backToProofCard = () => fkEnd();
/* however many days they missed, nothing blocks the way to the ending */
const _seMiss = window.renderMissState;
window.renderMissState = function(){ if(lastOne()){ el("miss-lock-overlay")?.remove(); const g = el("miss-gate"); if(g && !S._viewFinishedDash) g.innerHTML = ""; S.uploadBlocked = false; return; } _seMiss(); };
/* on the last day, and in the rest days, the dashboard says what's next */
function seasonCard(){
  const a = el("goal-c"); let c = el("sea"); if(!lastOne() || !a){ c?.remove(); return; } if(!c){ c = document.createElement("button"); c.id = "sea"; c.type = "button"; a.before(c); c.onclick = fkEnd; }
  const f = (S._row || {}).finish, nm = fkMonth(FK.next_on); c.innerHTML = `${ci(f ? "check" : "dash", 26)}<span><b>${f ? `${fkMonth()} is done` : isChallengeComplete() ? "How did it go?" : "It's the last day"}</b>${f ? (f.next ? `Your place for ${nm} is kept. See your record.` : "See your record.") : "Close it properly. It takes a minute."}</span><em>›</em>`;
}
const _seDash = window.renderDash;
window.renderDash = function(){ _seDash(); if(fkTabNow === "dash"){ seasonCard(); dayOne(); } };

/* ── countdown to the start, small, in the corner of the goal card. Ends at midnight on day 1 ── */
let _cdT = 0;
function fkCount(){
  const v = document.querySelector("#goal-c.fkg"); let c = el("cdn");
  if(!v || !S.user || !fkEarly()){ clearInterval(_cdT); _cdT = 0; c?.remove(); return; }
  if(!c){ c = document.createElement("div"); c.id = "cdn"; c.setAttribute("role", "timer"); c.setAttribute("aria-live", "off"); c.innerHTML = "<small>Starts in</small><b></b>"; v.append(c); }
  const to = new Date(S.user.startDate); to.setHours(0, 0, 0, 0);
  const tick = () => {
    const x = el("cdn"), t = Math.max(0, Math.ceil((to - Date.now()) / 1000)); if(!x){ clearInterval(_cdT); _cdT = 0; return; }
    if(!t){ clearInterval(_cdT); _cdT = 0; x.remove(); setTimeout(() => location.reload(), 1500 + Math.random() * 6000); return; }
    const z = n => String(n).padStart(2, "0"), d = Math.floor(t / 86400); x.lastChild.textContent = `${d ? d + "d " : ""}${z(Math.floor(t / 3600) % 24)}:${z(Math.floor(t / 60) % 60)}:${z(t % 60)}`;
  };
  tick(); if(!_cdT) _cdT = setInterval(tick, 1000);
}
const _cdDash = window.renderDash;
window.renderDash = function(){ _cdDash(); fkCount(); };
