/* Uploading the day's proof, looking at it again, and finishing a goal early. Sits on top of uploads.js, which still does the saving. */
const PIC = { /* 24 x 24 line icons */
  photo:'<rect x="3" y="4.500" width="18" height="15" rx="3.500"/><circle cx="8.700" cy="10" r="1.600"/><path d="M4 17.500l5-4.500 3.500 3 3-2.500 4.500 4"/>', link:'<path d="M10 13.500a4.500 4.500 0 0 0 6.800.500l2.700-2.700a4.500 4.500 0 0 0-6.400-6.400L11.600 6.400"/><path d="M14 10.500a4.500 4.500 0 0 0-6.800-.500l-2.700 2.700a4.500 4.500 0 0 0 6.400 6.400l1.500-1.500"/>' };
const pic1 = (k, z = 22) => PIC[k] ? `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIC[k]}</svg>` : ci(k, z);
const URLR = /https?:\/\/[^\s<>"']+|www\.[^\s<>"']+/i, asUrl = s => { const t = String(s || "").trim(); return !t ? "" : /^https?:\/\//i.test(t) ? t : /^[\w-]+(\.[\w-]+)+(\/|$|\?)/.test(t) ? "https://" + t : ""; };
const host1 = u => { try{ return new URL(u).hostname.replace(/^www\./, ""); }catch(e){ return u; } };
const linkCard = (u, x = "") => { const y = YTS(u)[0]; return `<a class="lkc ${y ? "y" : ""}" href="${ce(u)}" target="_blank" rel="noopener">${y ? `<span class="th"><img src="https://i.ytimg.com/vi/${y}/mqdefault.jpg" alt="" onerror="this.remove()">${ci("play", 30)}</span>` : `<i>${pic1("link", 20)}</i>`}<span><b>${ce(y ? "YouTube video" : host1(u))}</b><small>${ce(u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60))}</small></span></a>${x}`; };
/* the note is saved as "words. Link: https://..." */
const noteOf = u => String(u?.note || "").replace(/\.?\s*Link:\s*https?:\/\/\S+\s*$/i, "").trim();

const _pMod = window.openMod;
let PV = null;   // what's attached: keep = already saved today
window.openMod = function(){
  const was = el("mod").classList.contains("show"); S.pendingFile = null; _pMod(); const f = el("mod-form"), sub = el("mod-sub"); if(!sub || (!was && !el("mod").classList.contains("show"))) return;
  const day = S._uploadDay || S.day, old = S.uploads[day - 1] || null, num = f.querySelector(".tka"), parts = f.querySelector(".tkc"), shr = f.querySelector(".shr"), yn = el("mod-yes")?.parentElement;
  PV = { img:old?.fileUrl || null, voice:old?.voiceUrl || null, keep:old ? { fileUrl:old.fileUrl || null, fileName:old.fileName || null, voiceUrl:old.voiceUrl || null } : null };
  const box = document.createElement("div"); box.className = "pf";
  box.innerHTML = `<header><div><small>Day ${day} of ${getDur()}</small><h2 id="pf-h">${old ? "Change today's proof" : "What did you do today?"}</h2></div><button type="button" class="x" aria-label="Close">×</button></header>
    <div class="pfc"><textarea id="mod-note" rows="3" maxlength="1500" placeholder="Say it in a few words" aria-labelledby="pf-h"></textarea><div id="pf-a"></div><div id="pf-r"></div>
    <div class="lkr" hidden>${pic1("link", 20)}<input id="mod-link" type="url" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="Paste the link" aria-label="Link to your work"><button type="button" aria-label="Remove the link">×</button></div>
    <div class="pft"><label>${pic1("photo")}<span>Photo</span><input type="file" accept="image/*" hidden id="pf-f"></label><button type="button" data-k="link">${pic1("link")}<span>Link</span></button><button type="button" data-k="voice">${ci("mic", 22)}<span>Voice</span></button></div></div><div class="pfx"></div>`;
  if(num){ num.style.setProperty("--c", tCol(TP)); if(old && TP?.today != null) num.querySelector("#tk-n").value = TP.today; }
  const xt = box.querySelector(".pfx"); [yn, num, parts, shr].forEach(x => x && xt.append(x)); xt.append(sub); f.innerHTML = ""; f.append(box); el("mod").classList.add("pfm");
  const t = el("mod-note"), lr = box.querySelector(".lkr"), li = el("mod-link"), a = el("pf-a"), rc = el("pf-r"); let rec = null, tm = null, noLink = "";
  const rm = k => `<button type="button" class="rm1" data-rm="${k}" aria-label="Remove">×</button>`;
  const ready = () => { const u = asUrl(li.value); t.style.height = "auto"; t.style.height = Math.max(84, Math.min(t.scrollHeight, innerHeight * .3)) + "px"; sub.disabled = !!rec || !(t.value.trim() || PV.img || PV.voice || u) || (yn && !S.behaviorAnswer); sub.textContent = old ? "Save" : `Submit day ${day}`; };
  const paint = () => { const u = asUrl(li.value); a.innerHTML = `${PV.img ? `<div class="pvw"><img src="${ce(PV.img)}" alt="Your photo">${rm("img")}</div>` : ""}${PV.voice ? `<div class="hv">${voiceHTML(PV.voice)}${rm("voice")}</div>` : ""}${u ? `<div class="lkw">${linkCard(u)}${rm("link")}</div>` : ""}`; lr.hidden = u ? document.activeElement !== li : lr.hidden; ready(); };
  if(old){ t.value = noteOf(old); if(old.link) li.value = old.link; S.fileOn = !!old.fileUrl; if(old.voiceUrl) S.voiceBlob = null; }
  t.oninput = () => { const m = t.value.match(URLR); if(m && !li.value && m[0] !== noLink){ const u = asUrl(m[0]); if(u){ li.value = u; t.value = t.value.replace(m[0], "").replace(/\s{2,}/g, " ").trimStart(); paint(); } } ready(); };
  li.oninput = paint; li.onblur = () => setTimeout(paint, 150); lr.querySelector("button").onclick = () => { noLink = li.value; li.value = ""; lr.hidden = true; paint(); };
  a.onclick = e => { const k = e.target.closest("[data-rm]")?.dataset.rm; if(k === "img"){ PV.img = null; S.pendingFile = null; S.fileOn = false; S.fileName = null; if(PV.keep) PV.keep.fileUrl = PV.keep.fileName = null; paint(); } else if(k === "voice"){ PV.voice = null; S.voiceBlob = null; if(PV.keep) PV.keep.voiceUrl = null; paint(); } else if(k === "link"){ noLink = li.value; li.value = ""; lr.hidden = true; paint(); } else if(e.target.closest("[data-au]")) playVoice(e.target.closest(".vn")); };
  el("pf-f").onchange = async e => { const z = e.target.files[0]; e.target.value = ""; if(!z) return; try{ const p = await _compressProofImage(z); S.fileOn = true; S.fileName = p.blob.name || z.name; S.pendingFile = p.blob; PV.img = p.dataUrl || URL.createObjectURL(z); paint(); }catch(x){ showToast("That picture didn't open. Try another.", "error"); } };
  const stop = () => { clearInterval(tm); if(rec && rec.state !== "inactive") rec.stop(); };
  box.querySelector("[data-k=link]").onclick = () => { lr.hidden = false; li.focus(); };
  box.querySelector("[data-k=voice]").onclick = async () => {
    if(rec) return stop(); let st; try{ st = await navigator.mediaDevices.getUserMedia({ audio:true }); }catch(e){ return showToast("Allow the microphone to record", "error"); } if(!document.contains(box)) return st.getTracks().forEach(k => k.stop());
    const mt = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg"].find(m => MediaRecorder.isTypeSupported(m)) || "", ch = [], t0 = Date.now(); rec = new MediaRecorder(st, mt ? { mimeType:mt } : {}); buzz(20);
    rc.innerHTML = '<div class="rcd"><i></i><b>0:00</b><span>Recording</span><button type="button" class="pb red">Stop</button></div>'; rc.querySelector("button").onclick = stop; ready();
    tm = setInterval(() => { if(!el("mod").classList.contains("show")) return stop(); const s = (Date.now() - t0) / 1e3; rc.querySelector("b").textContent = clock(s); if(s >= 180) stop(); }, 250);
    rec.ondataavailable = e => e.data.size && ch.push(e.data); rec.onstop = () => { clearInterval(tm); const ty = (rec.mimeType || mt || "audio/webm").split(";")[0]; st.getTracks().forEach(k => k.stop()); rec = null; rc.innerHTML = ""; const bl = new Blob(ch, { type:ty }); if(bl.size > 100){ S.voiceBlob = bl; S.voiceMime = ty; PV.voice = URL.createObjectURL(bl); } paint(); }; rec.start(500);
  };
  yn?.addEventListener("click", () => setTimeout(ready, 0)); box.querySelector(".x").onclick = () => { stop(); closeMod(); }; paint(); if(matchMedia("(pointer:fine)").matches) t.focus();
};
/* saving again without touching the photo or voice note keeps them */
const _pSub = window.subUp;
window.subUp = async function(){
  const li = el("mod-link"), day = S._uploadDay || S.day, old = !!S.uploads[day - 1]; if(li) li.value = asUrl(li.value); const nt = el("mod-note"); if(li?.value && nt) nt.value = nt.value.trim().replace(/[.,;:\s]+$/, ""); if(PV?.voice && !S.voiceBlob && !el("mod-note").value.trim() && !S.fileOn && !li.value) S.fileOn = true;
  await _pSub(); S.pendingFile = null; if(el("mod-form").style.display !== "none") return;
  const ups = S.uploads.map((x, i) => x ? i + 1 : 0).filter(Boolean); let run = 0; for(let i = S.day; i > 0 && ups.includes(i); i--) run++;
  const say = el("ack-t").textContent; el("mod-ack").innerHTML = `<div class="okd"><span class="okc">${ci("check", 34)}</span><h2>${old ? "Saved." : `Day ${day} is done.`}</h2>${old || !say ? "" : `<p id="ack-t">${ce(say)}</p>`}<div class="okg" aria-label="${ups.length} of ${getDur()} days done">${Array.from({ length:getDur() }, (_, i) => `<i class="${ups.includes(i + 1) ? "on" : ""} ${i + 1 === day ? "now" : ""}"></i>`).join("")}</div><small>${ups.length} of ${getDur()} days${run > 1 ? `, ${run} in a row` : ""}</small><button type="button" class="pb red wide">Done</button><span id="ack-day" hidden></span><span id="ack-next" hidden></span>${old || !say ? '<span id="ack-t" hidden></span>' : ""}</div>`;
  el("mod-ack").querySelector("button").onclick = closeMod;
};
const _pSync = window.syncUploadToSupabase;
window.syncUploadToSupabase = function(day, up){ const k = PV?.keep; if(k && up){ if(!up.fileUrl && k.fileUrl){ up.fileUrl = k.fileUrl; up.fileName = k.fileName; up.hasFile = true; } if(!up.voiceUrl && k.voiceUrl){ up.voiceUrl = k.voiceUrl; up.hasVoice = true; } saveState?.(); } PV = null; return _pSync(day, up); };

/* a day you've already done */
window.openViewMod = function(i){
  const u = S.uploads[i]; if(!u) return; const day = i + 1, mine = day === S.day, w = noteOf(u);
  const b = sheet(`<div class="vwd">${w ? `<p class="ptx">${link(w)}</p>` : ""}${u.fileUrl ? `<button class="im" data-im="${ce(u.fileUrl)}" aria-label="Open photo"><img src="${ce(u.fileUrl)}" alt=""></button>` : ""}${u.link ? linkCard(u.link) : ""}${u.voiceUrl ? voiceHTML(u.voiceUrl) : ""}<small>${u.time ? new Date(u.time).toLocaleString("en-GB", { weekday:"long", day:"numeric", month:"long", hour:"2-digit", minute:"2-digit" }) : ""}</small>${u.reviewNote ? `<div class="gq"><b>From your coach</b><p>${ce(u.reviewNote)}</p></div>` : ""}${mine ? '<div class="two"><button class="pb" data-e>Change it</button><button class="glk" data-d>Delete</button></div>' : ""}</div>`, `Day ${day}`);
  b.querySelector("[data-im]")?.addEventListener("click", () => photo(u.fileUrl)); b.querySelector("[data-au]")?.addEventListener("click", e => playVoice(e.target.closest(".vn"))); b.querySelector("[data-e]")?.addEventListener("click", () => { shut(); openMod(); }); b.querySelector("[data-d]")?.addEventListener("click", () => { shut(); deleteTodayUpload(); });
};

/* ── the last thing on the profile: finished early, or asking for a change. Both ask twice ── */
const goalEnd = row => !goalLocked(row) ? "" : `<details class="fo gend"><summary>${rowIc("flag")}Your goal</summary><button type="button" class="glk" data-g="done">I've already achieved my goal</button>${"goal_request" in row && row.goal_request?.state !== "waiting" ? '<button type="button" class="glk chg" data-g="ask">I need to change my goal</button>' : ""}</details>`;
const goalEndOn = box => box.querySelectorAll("[data-g]").forEach(b => b.onclick = () => b.dataset.g === "done" ? goalDone() : goalSure());
function goalSure(){
  const b = sheet(`<div class="sure"><p class="q">${ce(S._row.goal_raw)}</p><p class="mut">This is the goal you signed for these 28 days. Hard days are part of it. Change it only if something real has changed.</p><button class="pb red wide" data-n>Keep my goal</button><button class="glk" data-y>Something real has changed</button></div>`, "Change your goal?");
  b.querySelector("[data-n]").onclick = shut; b.querySelector("[data-y]").onclick = goalAsk;
}
function goalDone(){
  const r = S._row, p = TP, short = p && p.n && ["count", "wall"].includes(p.k) && p.total < p.n, left = p?.k === "steps" ? (p.steps || []).filter(x => !x.d).length : 0;
  if(!S.uploads.some(Boolean)){ const b = sheet('<div class="sure"><p class="q">Upload today\'s proof first.</p><p class="mut">Show what you did today, then come back here and mark your goal as finished.</p><button class="pb red wide">Upload today\'s proof</button></div>', "Almost there"); b.querySelector("button").onclick = () => { shut(); fkTab("dash"); setTimeout(openMod, 80); }; return; }
  const cash = p?.u === "naira" ? "₦" : "", b = sheet(`<div class="sure"><p class="q">${ce(r.goal_raw)}</p><p class="mut">${short ? `Your page says ${cash}${tNum(p.total)} of ${cash}${tNum(p.n)}${cash ? "" : " " + ce(p.u)}. Is all of it really done?` : left ? `You still have ${left} ${left === 1 ? "part" : "parts"} to tick. Is all of it really done?` : "Is all of it really done?"}</p><button class="pb red wide" data-n>Not yet</button><button class="glk" data-y>Yes, I've finished all of it</button></div>`, "Have you finished?");
  b.querySelector("[data-n]").onclick = shut; b.querySelector("[data-y]").onclick = () => goalShow();
}
function goalShow(){
  const b = sheet(`<form class="gaf"><label class="fl2">What did you finish?<textarea id="gd-w" rows="3" maxlength="600" placeholder="Say what's done, and how it feels"></textarea></label><label class="fl2">A link to it, if there is one<input id="gd-l" type="url" inputmode="url" placeholder="Paste the link"></label><label class="shr"><span><b>Tell the community</b><small>So they can celebrate with you</small></span><input type="checkbox" id="gd-c" checked></label><button class="pb red wide">Next</button></form>`, "Show what you finished");
  b.querySelector("form").onsubmit = e => { e.preventDefault(); const w = el("gd-w").value.trim(), l = asUrl(el("gd-l").value); if(w.length < 4) return showToast("Say what you finished first", "error"); goalNext({ w, l, tell:el("gd-c").checked }); };
}
function goalNext(d){
  const left = 28 - S.day; if(left < 7) return goalSave(d, null);
  const b = sheet(`<div class="sure"><p class="q">You have ${left} days left.</p><p class="mut">What do you want to do with them?</p><button class="gdn" data-k="more">${ci("flame", 20)}<span><b>Push this goal further</b><small>The same work, a bigger number</small></span></button><button class="gdn" data-k="new">${ci("rep", 20)}<span><b>Start a second goal</b><small>Something you can finish by ${FkForm.lastDay()}</small></span></button><button class="glk" data-k="">I'm done for January</button></div>`, "Well done");
  b.querySelectorAll("[data-k]").forEach(x => x.onclick = () => x.dataset.k ? goalPick(d, x.dataset.k) : goalSave(d, null));
}
function goalPick(d, k){
  const r = S._row, b = sheet(`<form class="gaf"><label class="fl2">${k === "more" ? "How far do you want to go?" : `What will you finish by ${FkForm.lastDay()}?`}<textarea id="gp-g" rows="2" maxlength="400" placeholder="${k === "more" ? "" : "One thing, with a clear end"}">${k === "more" ? ce(r.goal_raw) : ""}</textarea></label><label class="fl2">What will you do every day for it?<textarea id="gp-d" rows="2" maxlength="300">${k === "more" ? ce(r.daily || "") : ""}</textarea></label><p class="gpq" hidden></p><button class="pb red wide">Save</button></form>`, k === "more" ? "Push it further" : "Your second goal"), q = b.querySelector(".gpq"), go = b.querySelector("button.red"); let tries = 0;
  b.querySelector("form").onsubmit = async e => {
    e.preventDefault(); const g = el("gp-g").value.trim(), y = el("gp-d").value.trim(); if(g.length < 4 || y.length < 3) return showToast("Fill in both", "error"); if(k === "more" && g === (r.goal_raw || "").trim()) return showToast("Change the number first", "error");
    go.disabled = true; go.textContent = "One moment..."; let c = null; const z = new AbortController(), t = setTimeout(() => z.abort(), 11000);
    try{ const x = await fetch(SUPABASE_URL + "/functions/v1/flockr-check", { method:"POST", signal:z.signal, headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ kind:"plan", goal:g, daily:y, end:FkForm.lastDay().replace("\u00a0", " ") }) }); if(x.ok) c = await x.json(); }catch(x){} clearTimeout(t); go.disabled = false; go.textContent = "Save";
    if(c && c.ok === false && c.ask && !c.flag){ q.hidden = false; q.textContent = c.ask; tries++; return; } if(c?.care || c?.flag) return showToast("Message your coach about this one first", "error");
    goalSave(d, k, g, y, go);
  };
}
async function goalSave(d, k, g, y, go){
  if(go) go.disabled = true; const was = S._row.goal_raw; let r; try{ r = await fkRpc("fk_goal_done", { p_words:d.w, p_link:d.l || null, p_next:k, p_goal:g || null, p_daily:y || null }); }catch(e){}
  if(!r || !r.ok){ if(go) go.disabled = false; return showToast(r?.error === "upload" ? "Upload today's proof first" : "That didn't save. Try again.", "error"); }
  if(d.tell) try{ await fkRpc("fk_post", { p_body:`I finished my goal: ${was}\n\n${d.w}${d.l ? "\n" + d.l : ""}`, p_topic:"win", p_ask:null, p_image:null, p_voice:null, p_poll:null }); }catch(e){}
  S._row = { ...S._row, ...r.row }; if(k){ S.user.answers.goal = g; const q = goalBySlot(activeSlot()); if(q) q.goal_raw = q.goal_summary = g; TP = null; } shut(); saveState?.(); fireConfetti?.(); showToast(k ? "Your new goal is set" : "Finished. Well done.", "success"); fkTab("dash"); renderGoalCard(); tLoad(); [20, 45, 75].forEach(s => k && setTimeout(tLoad, s * 1e3));
}
const doneList = l => (l || []).length ? `<div class="dnl"><div class="tkh"><b>Finished</b></div>${l.map(x => `<div><i>${ci("check", 14)}</i><p><b>${ce(x.goal)}</b>${x.words ? `<span>${ce(x.words)}</span>` : ""}${x.link ? `<a href="${ce(x.link)}" target="_blank" rel="noopener">See it</a>` : ""}</p><small>Day ${x.day}</small></div>`).join("")}</div>` : "";

/* ── comments on a profile ── */
async function wall(box, id, name, own){
  let r, to = null, sig = ""; const get = async () => { try{ return await fkRpc("fk_wall", { p_member:id }); }catch(e){} };
  box.innerHTML = `<div class="wl"></div><form class="wf"><p class="rto" hidden></p><div>${face({ name:S.user?.name, photo:S.user?.photo }, 36)}<textarea rows="1" maxlength="600" placeholder="${own ? "Write a reply" : `Write to ${ce(first1(name))}`}" aria-label="Write a comment"></textarea><button class="sd" aria-label="Send" disabled>${ci("send", 22)}</button></div></form>`;
  const l = box.querySelector(".wl"), f = box.querySelector("form"), i = f.querySelector("textarea"), sd = f.querySelector(".sd"), rt = f.querySelector(".rto");
  const load = async () => { r = await get(); if(!document.contains(box)) return; if(!r || !r.ok){ box.hidden = true; return; } const s = JSON.stringify(r.replies.map(x => [x.id, x.likes, x.liked])); if(s === sig && sig) return; sig = s;
    if(own) f.hidden = !r.replies.length; l.innerHTML = r.replies.length ? r.replies.map(x => `<div class="rp ${x.to ? "in2" : ""}" data-r="${x.id}"><button data-who="${x.who.id}" aria-label="${ce(x.who.name)}">${face(x.who, x.to ? 30 : 36)}</button><div><div class="bb"><b>${ce(x.who.name)}</b>${x.who.host ? '<span class="tg">Host</span>' : ""}<p>${x.to ? `<u>${ce(x.to)}</u> ` : ""}${link(x.body)}</p></div><div class="ra"><time>${ago(x.at)}</time><button data-lk aria-pressed="${x.liked}">${x.liked ? "Liked" : "Like"}${x.likes ? ` · ${x.likes}` : ""}</button><button data-to>Reply</button><button data-rm aria-label="More">${ci("more", 17)}</button></div></div></div>`).join("") : `<p class="mut">${own ? "Nobody has written to you yet." : `Be the first to write to ${ce(first1(name))}.`}</p>`; };
  l.onclick = async e => { const q = e.target.closest("button"), x = q && r.replies.find(z => z.id === q.closest(".rp")?.dataset.r); if(!x) return; if(q.dataset.who) return person(q.dataset.who);
    if("to" in q.dataset){ to = x; rt.hidden = false; rt.innerHTML = `Replying to <b>${ce(x.who.name)}</b><button type="button" aria-label="Cancel">×</button>`; rt.querySelector("button").onclick = () => { to = null; rt.hidden = true; }; return i.focus(); }
    if("lk" in q.dataset){ buzz(10); try{ const k = await fkRpc("fk_like", { p_reply:x.id }); if(!k.ok) throw 0; load(); }catch(z){ showToast("That didn't go through", "error"); } return; } if("rm" in q.dataset) more({ p_reply:x.id }, x, () => own ? meLoad() : person(id)); };
  i.oninput = () => { i.style.height = "auto"; i.style.height = Math.min(i.scrollHeight, 120) + "px"; sd.disabled = !i.value.trim(); }; if(matchMedia("(pointer:fine)").matches) i.onkeydown = e => { if(e.key === "Enter" && !e.shiftKey){ e.preventDefault(); f.requestSubmit(); } };
  f.onsubmit = async e => { e.preventDefault(); if(!i.value.trim() || sd.disabled) return; sd.disabled = true; let k; try{ k = await fkRpc("fk_reply", { p_post:r.post.id, p_body:i.value, p_to:to?.id || null }); }catch(x){} if(!k || !k.ok){ sd.disabled = false; return showToast("That didn't send. Try again.", "error"); } buzz(12); i.value = ""; to = null; rt.hidden = true; i.oninput(); load(); };
  await load();
}

/* ── my why: shown to members, and it locks once it's shown, like the goal. People who signed before 1:30pm on 1 Jan 2027 were told only their coach would read it, so theirs waits for one tap ── */
const whyMine = row => !row.why_line ? "" : row.why_on ? `<div class="whm">${rowIc("why")}<small>Why you're doing it</small><p>${ce(row.why_line)}</p></div>` : `<div class="whm ask"><small>Show other members why you're doing this</small><p>${ce(row.why_line)}</p><div><button type="button" class="pb red" data-w="y">Show it</button><button type="button" class="pb" data-w="e">Fix the words first</button></div><small class="lk">You can't change it after you show it.</small></div>`;
/* on the dashboard too, under the goal, until they show it. Anyone who already said "Not now" isn't asked there again */
const whyDash = () => { const g = el("goal-c"); if(!g) return; let b = el("fk-wy"); if(!b){ g.insertAdjacentHTML("afterend", '<section id="fk-wy"></section>'); b = el("fk-wy"); } const w = S._row, ask = w && w.why_line && w.why_on == null && goalLocked(w); b.innerHTML = ask ? whyMine(w) : ""; if(ask) whyOn(b); };
const _wDash = window.renderDash; window.renderDash = function(){ _wDash(); whyDash(); bdDash(); };
/* on their birthday we ask before anybody else is told: the form said only the coach sees the date */
const bdToday = () => new Date().toLocaleDateString("en-CA", { timeZone:"Africa/Lagos" }).slice(5);
const bdDash = () => { const g = el("goal-c"); if(!g) return; let b = el("fk-bd"); if(!b){ g.insertAdjacentHTML("beforebegin", '<section id="fk-bd"></section>'); b = el("fk-bd"); } const w = S._row, ask = w && w.birthday === bdToday() && w.bday_on == null && goalLocked(w);
  b.innerHTML = ask ? `<div class="bdc ask">${CAKE(40)}<span><b>Happy birthday, ${ce(first1(w.name))}</b><small>Show a cake on your photo today so people can wish you?</small></span><div><button type="button" data-b="1">Yes, show it</button><button type="button" data-b="0">No, thanks</button></div></div>` : "";
  b.querySelectorAll("[data-b]").forEach(x => x.onclick = async () => { const on = x.dataset.b === "1"; let k; try{ k = await fkRpc("fk_bday", { p_on:on }); }catch(e){} if(!k || !k.ok) return showToast("That didn't save. Try again.", "error"); S._row = { ...S._row, bday_on:on }; bdDash(); if(on) showToast("Your cake is up in Community", "success"); }); };
const whyOn = box => box.querySelectorAll("[data-w]").forEach(b => b.onclick = async () => {
  const save = async l => { let k; try{ k = await fkRpc("fk_why_set", { p_line:l, p_on:true }); }catch(e){} if(!k || !k.ok) return showToast("That didn't save. Try again.", "error"); S._row = { ...S._row, why_line:k.line, why_on:true }; shut(); whyDash(); showToast("Others can see your why now", "success"); meLoad(); };
  if(b.dataset.w === "y") return save(S._row.why_line);
  const s = sheet(`<form class="gaf gwf"><label class="fl2">Why are you doing this?<textarea id="wh-t" rows="3" maxlength="160">${ce(S._row.why_line || "")}</textarea></label><p class="mut">Use your real reason. For example: so my mum can stop working weekends. You can't change it after you show it.</p><button class="pb red wide">Show it on my profile</button></form>`, "Your why"); s.querySelector("form").onsubmit = e => { e.preventDefault(); const v = el("wh-t").value.trim(); if(v.length < 4) return showToast("Write a few words first", "error"); save(v); }; });
