/* Flockr only. Loads after the shared app files and replaces the parts that work differently:
   private data (every request carries the person's own key), the "not open yet" lock, sign-in and joining. */
const FK_TABLES = new Set("coaches challengers goals uploads chat_messages genie_messages witnesses daily_plans push_subscriptions gap_notes energy_logs recovery_entries call_bookings reminder_logs reviews analytics_events".split(" "));
const FK_JOIN = SUPABASE_URL + "/functions/v1/flockr-join";
const FK_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
let FK = { open:false, signups:false, starts_on:"2027-01-01", price:15000 };
let FK_TOKEN = "", FK_ADMIN = "";
(function(){
  const q = new URLSearchParams(location.search).get("me") || "";
  try{ if(/^[0-9a-f-]{36}$/i.test(q)) localStorage.setItem("flk_token", q); FK_TOKEN = localStorage.getItem("flk_token") || ""; }catch(e){ FK_TOKEN = q; }
  if(q && !FK_IOS) history.replaceState(null, "", location.pathname);
  try{ FK_ADMIN = sessionStorage.getItem("flk_admin") || ""; }catch(e){}
  fkManifest();
})();
function fkManifest(){ const l = document.getElementById("fk-mani"); if(l) l.href = FK_TOKEN ? "/flockr-app/" + FK_TOKEN : "/manifest-flockr.json"; }
function fkSetToken(t){ FK_TOKEN = t || ""; try{ t ? localStorage.setItem("flk_token", t) : localStorage.removeItem("flk_token"); }catch(e){} fkManifest(); }

function initSupabase(){
  try{
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth:{ persistSession:false }, global:{ fetch:(u, o={})=>{
      const h = new Headers(o.headers || {});
      if(FK_TOKEN) h.set("x-flockr-token", FK_TOKEN);
      if(FK_ADMIN && document.documentElement.dataset.route === "admin") h.set("x-flockr-admin", FK_ADMIN);
      return fetch(u, { ...o, headers:h });
    } } });
    const from = sb.from.bind(sb);
    sb.from = t => from(FK_TABLES.has(t) ? "fk_" + t : t);
  }catch(e){ console.warn("Supabase init failed:", e); }
}
const fkRpc = async (fn, p) => { const { data, error } = await sb.rpc(fn, p || {}); if(error) throw error; return data; };
const fkStart = () => new Date(FK.starts_on + "T12:00:00").toLocaleDateString("en-GB", { day:"numeric", month:"long" }).replace(" ", "\u00a0");
const fkMonth = d => new Date((d || FK.starts_on) + "T12:00:00").toLocaleDateString("en-GB", { month:"long" });
const fkNaira = n => "₦" + Number(n).toLocaleString("en-NG");

/* ── start-up ── */
function fkPaint(){
  const c = document.getElementById("fk-cta"), n = document.getElementById("fk-note"), p = document.getElementById("fk-price"), t = document.getElementById("fk-tiles");
  if(p) p.textContent = fkNaira(FK.price);
  TIERS[28].price = fkNaira(FK.price); PRICES[28] = FK.price * 100;
  if(c){ c.disabled = !FK.signups && !FK.waitlist; c.textContent = FK.waitlist ? `Join the ${fkMonth(FK.next_on)} waitlist` : FK.signups ? "Join the community →" : "Begins " + fkStart(); }
  if(n) n.textContent = FK.waitlist ? `The ${fkMonth(FK.starts_on)} community has started.` : FK.signups ? `28 days, ${fkNaira(FK.price)}` : "Joining isn't open yet.";
  if(t && !t.children.length) t.innerHTML = Array.from({ length:28 }, (_, i) => { const d = i + 1; return `<div class="oi-t ${d < 8 ? "done" : d === 8 ? "up" : d === 9 ? "today" : ""}" style="--i:${d}"><small>${d}</small><b>${d < 8 ? "✓✓" : d === 8 ? "✓" : d === 9 ? "+" : ""}</b></div>`; }).join("");
}
async function fkBoot(){
  fkPaint();
  try{ FK = { ...FK, ...(await fkRpc("fk_app")) }; }catch(e){}
  fkPaint();
  if(FK_TOKEN){ try{ await fkEnter(); } finally{ requestAnimationFrame(() => window.fkReady && window.fkReady()); } return; }
  if(FK.signups && FkForm.begun()){ el("fk-cta").textContent = "Continue my plan"; el("fk-note").textContent = "Your answers are saved."; }
}
/* opens the person's dashboard, their goal questions, or the waiting page */
async function fkEnter(next){
  let r;
  try{ r = await fkRpc("fk_open", { p_token:FK_TOKEN }); }
  catch(e){ if(loadState() && _cachedPaidOk()) goTo("dash"); else showToast("Connection is slow. Refresh to try again.", "error", 5000); return; }
  if(!r.ok){ fkSetToken(""); try{ localStorage.removeItem("flk_state"); }catch(e){} _activateScreen("land"); return; }
  if(r.locked) return fkWait(r);
  S._row = r.row;
  if(!r.row.signature || !r.row.review) return r.row.signature || (FkForm.begun() && fkGone()) ? FkForm.start(r.row) : fkWelcome(r.row);
  if(!fkMayPass(r.row)) return fkState(r.row);
  if(!next && !r.row.photo_url && r.row.review === "approved" && fkOnce("flk_photo_" + r.row.id)) next = "photo";
  S._next = next || "";
  await _restoreSession(r.row);
}
function fkWait(r){
  const first = (r.name || "").split(" ")[0];
  try{ localStorage.removeItem("flk_state"); }catch(e){}
  document.querySelectorAll(".screen").forEach(x => x.classList.remove("active"));
  el("s-wait").classList.add("active");
  el("wait-h").textContent = "Your form isn't open yet.";
  el("wait-p").textContent = `${first ? first + ", we'll" : "We'll"} tell you when to fill it. Everybody starts on ${fkStart()}.`;
  el("wait-goal").hidden = !r.goal; el("wait-goal-t").textContent = r.goal || "";
  el("signin-mod").classList.remove("show");
}
/* somebody with a place who hasn't started their form sees the front page first, and it stays until they tap */
const fkGone = () => { try{ return sessionStorage.getItem("flk_go") === "1"; }catch(e){ return true; } };
function fkWelcome(row){
  FK._mine = row; const n = (row.name || "").split(" ")[0], c = el("fk-cta"), s = document.querySelector("#s-land .kl-signin");
  document.querySelectorAll(".screen").forEach(x => x.classList.remove("active")); if(typeof fkNav === "function") fkNav(null); el("s-land").classList.add("active"); el("s-land").scrollTop = 0; scrollTo(0, 0);
  c.disabled = false; const b = FkForm.begun(); c.textContent = b ? "Continue" : "Join the community"; el("fk-note").textContent = b ? `${n ? n + ", your" : "Your"} answers are saved.` : `${n ? n + ", it" : "It"} starts with your goal. It takes a few minutes.`;
  const free = row.payment_status === "free"; document.querySelectorAll(".fk-buy").forEach((x, i) => { x.hidden = !free || i > 0; if(free && !i) x.innerHTML = `<s>${fkNaira(FK.price)}</s> Free for you this ${fkMonth()}, with your Forward with Genie ticket.`; }); el("fk-cl").textContent = free ? "What it costs" : "Good to know"; if(free && !b) el("fk-note").innerHTML = `<s>${fkNaira(FK.price)}</s> Free for you this ${fkMonth()}`; if(s) s.style.display = "none"; el("signin-mod").classList.remove("show");
}
/* the server lets nobody but Genie past until a coach has accepted their form */
const fkOnce = k => { try{ if(localStorage.getItem(k)) return false; localStorage.setItem(k, "1"); }catch(e){} return true; };
const fkSeen = k => { try{ return !!localStorage.getItem(k); }catch(e){ return false; } };
const fkSkip = () => { try{ return localStorage.getItem("flk_skip") === "1"; }catch(e){ return false; } };
const fkMayPass = r => ((r.owner || r.tester) && fkSkip()) || (r.review === "approved" && fkSeen("flk_in_" + r.id));
let _fkStateT = null;
/* the page after signing: what happens next, and their plan to keep */
function fkSent(b, r, own){
  const d = FkForm.fromRow(r), st = (k, t, s, c) => `<li class="${c}"><i>${FkForm.ico(k, 20)}</i><div><b>${t}</b><small>${s}</small></div></li>`;
  b.querySelector("main").innerHTML = `<div class="sent"><h1>Sent.</h1><ol>${st("check", "Your form", `Signed and sent.${r.payment_status === "paid" ? " Paid." : r.payment_status === "free" ? ` ${fkMonth()} is free for you.` : ""}`, "dn")}${r.reading_at ? st("eye", "A coach is reading it", "Your goal and your plan", "dn") + st("reply", "Our answer", "By email, as soon as they finish", "now") : st("eye", "Waiting for a coach to read it", "This changes when they open it", "now") + st("reply", "Our answer", FK.waitlist ? "By email" : `By email, before ${fkStart()}`, "")}${st("flag", `We all start`, fkStart(), "")}</ol><div class="keep"><button type="button" id="sk-c">${FkForm.ico("copy", 22)}<span>Copy my plan</span></button><button type="button" id="sk-p">${FkForm.ico("pic", 22)}<span>Save picture</span></button></div><button type="button" class="ch1" id="sk-e">Change my answers</button>${window.fkPhone && fkPhone.need() ? `<button type="button" class="phn" id="sk-i"><img src="/flockr.svg" alt="" width="40" height="40"><span><b>Put Flockr on your phone</b>So you don't miss our answer</span></button>` : ""}</div>`; el("sk-i")?.addEventListener("click", () => openInstall());
  if(own.length) b.querySelector("footer")?.classList.add("mini");
  el("sk-e").onclick = () => FkForm.start(r);
  el("sk-c").onclick = async e => { const t = FkForm.planText(d), n = e.currentTarget.querySelector("span"); let ok = true; try{ await navigator.clipboard.writeText(t); }catch(x){ const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.append(a); a.select(); try{ ok = document.execCommand("copy"); }catch(y){ ok = false; } a.remove(); } n.textContent = ok ? "Copied" : "Couldn't copy"; setTimeout(() => n.textContent = "Copy my plan", 2200); };
  el("sk-p").onclick = async e => { const q = e.currentTarget; q.disabled = true; try{ const p = await FkForm.picture(d), f = new File([p], "my-flockr-plan.png", { type:"image/png" }); if(matchMedia("(pointer:coarse)").matches && navigator.canShare && navigator.canShare({ files:[f] })) await navigator.share({ files:[f] }); else { const a = document.createElement("a"); a.href = URL.createObjectURL(p); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } }catch(x){ if(x.name !== "AbortError") showToast("That didn't save. Try again.", "error"); } q.disabled = false; };
}
const fkHead = '<header class="hdw"><img src="/flockr.svg" alt="" width="38" height="38"><b class="oi-brand">FLOCKR</b></header>';
/* people who came through Forward see what January costs, and what their ticket code does to it. Their form is already saved by now */
const fkOwes = r => ["waiting", "approved"].includes(r.review) && r.payment_status === "free" && r.access_code && !fkSeen("flk_code_" + r.id);
function fkCode(r){
  const b = el("s-form"), n = fkNaira(FK.price), m = fkMonth(); let used = false;
  try{ localStorage.removeItem("flk_state"); }catch(e){}
  document.querySelectorAll(".screen").forEach(x => x.classList.remove("active")); if(typeof fkNav === "function") fkNav(null); el("signin-mod").classList.remove("show");
  b.dataset.part = 2; delete b.dataset.open; b.classList.add("active");
  b.innerHTML = `${fkHead}<main><h1>Use your code to join.</h1><div class="bill"><p><span><b>${m} in the community</b><small>28 days, with a coach checking your proof</small></span><b>${n}</b></p><p class="off" hidden><span><b>Your Forward with Genie code</b><small>${r.access_code}</small></span><b>-${n}</b></p><p class="tot"><span>You pay</span><b id="bl-t">${n}</b></p></div><div class="cdb"><label for="bl-c">Your code</label><input id="bl-c" readonly value="${r.access_code}"></div><p class="hint" id="bl-h" role="status">It's from your Forward with Genie ticket. We've put it in for you.</p></main><footer><button type="button" class="nx">Use my code</button></footer>`;
  b.querySelector("main").scrollTop = 0;
  b.querySelector(".nx").onclick = e => {
    if(used){ fkOnce("flk_code_" + r.id); return fkState(r); }
    used = true; b.querySelector(".off").hidden = false; b.querySelector(".cdb").hidden = true; b.querySelector(".tot").classList.add("ok"); el("bl-t").innerHTML = `<s>${n}</s> ₦0`; el("bl-h").textContent = `${m} is free for you.`; e.target.textContent = "Join for free"; try{ navigator.vibrate && navigator.vibrate(15); }catch(x){}
  };
}
async function fkState(r){
  const h = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c])), n = (r.name || "").split(" ")[0], who = r.person_name || "them", b = el("s-form");
  S._row = r; if(fkOwes(r)) return fkCode(r); let w = null; if(r.review === "approved") try{ w = (await sb.from("witnesses").select("invite_token,witness_phone").eq("challenger_id", r.id).eq("status", "pending").order("invited_at", { ascending:false }).limit(1)).data?.[0]; }catch(e){}
  const V = {
    waiting:{ part:3, art:"o1", h:"Sent.", p:"", steps:1, b:[] },
    changes:{ part:3, art:"o3", h:"One thing to fix.", p:"Your coach read your form and wrote this:", note:1, b:[["Open my form", () => FkForm.start(r)]] },
    next:{ part:2, art:"o2", h:`See you in ${fkMonth(FK.next_on)}.`, p:`You're on the list for the ${fkMonth(FK.next_on)} community. We'll write to you before it starts.`, note:1, b:[] },
    declined:{ part:3, art:"o3", h:"Not this time.", p:"Thank you for taking the time to fill it.", note:1, b:[] },
    approved:{ part:1, art:"o1", h:`You're in, ${n}.`, p:`Welcome to the community. ${FK.waitlist ? "It has already started, so begin today." : `We start on ${fkStart()}.`}`, b:[...(w ? [[`Tell ${who} on WhatsApp`, () => { window.open(`https://wa.me/${String(w.witness_phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(_witnessShareText(w.invite_token))}`, "_blank"); }]] : []), ["Go to my dashboard", () => { fkOnce("flk_in_" + r.id); fkEnter(); }]] } }[r.review];
  const own = r.owner || r.tester ? [...(r.review === "approved" ? [] : [["Skip to dashboard", () => { try{ localStorage.setItem("flk_skip", "1"); }catch(e){} fkEnter(); }]]), ["Restart form", fkRestart]] : [];
  try{ localStorage.removeItem("flk_state"); }catch(e){}
  document.querySelectorAll(".screen").forEach(x => x.classList.remove("active")); if(typeof fkNav === "function") fkNav(null); el("signin-mod").classList.remove("show");
  const all = [...V.b, ...own]; b.dataset.part = V.part; b.dataset.open = "1"; b.classList.add("active");
  b.innerHTML = `${fkHead}<main><svg class="oart" viewBox="0 0 320 220" aria-hidden="true">${FkForm.art(V.art, r.review === "next" ? FK.next_on : null)}</svg><h1>${h(V.h)}</h1><p class="hint">${h(V.p)}</p>${V.note && r.review_note ? `<div class="echo">${h(r.review_note)}</div>` : ""}${V.card ? FkForm.goalCard(FkForm.fromRow(r)) : ""}</main>${all.length ? `<footer class="col">${V.steps && own.length ? `<small>${r.tester ? "Demo account only" : "Only you see these"}</small>` : ""}${all.map((x, i) => `<button type="button" class="${i || !V.b.length ? "bk" : "nx"}">${h(x[0])}</button>`).join("")}</footer>` : ""}`;
  if(V.steps) fkSent(b, r, own);
  b.querySelectorAll("footer button").forEach((x, i) => x.onclick = all[i][1]);
  clearInterval(_fkStateT); if(r.review === "waiting") _fkStateT = setInterval(async () => { if(document.hidden) return; if(!b.classList.contains("active") || !b.dataset.open){ clearInterval(_fkStateT); return; } try{ const x = await fkRpc("fk_open", { p_token:FK_TOKEN }); if(x.ok && x.row && (x.row.review !== "waiting" || !!x.row.reading_at !== !!r.reading_at)){ clearInterval(_fkStateT); fkEnter(); } }catch(e){} }, 40000);
}
/* Genie only: empties his own form so he can walk through it again */
async function fkRestart(){
  if(!confirm("Empty your form and start again? This only touches your own account.")) return;
  try{ const r = await fkRpc("fk_restart"); if(!r.ok) throw 0; FkForm.forget(); try{ localStorage.removeItem("flk_skip"); sessionStorage.removeItem("flk_go"); if(S._row) ["flk_in_", "flk_photo_"].forEach(k => localStorage.removeItem(k + S._row.id)); localStorage.removeItem("flk_state"); }catch(e){} fkEnter(); }catch(e){ showToast("That didn't work. Try again.", "error"); }
}
/* once a month has begun, new people wait for the next one */
function fkWaitlist(){
  const b = el("s-form"), m = fkMonth(FK.next_on); document.querySelectorAll(".screen").forEach(x => x.classList.remove("active")); b.dataset.part = 2; delete b.dataset.open; b.classList.add("active");
  b.innerHTML = `${fkHead}<main><h1>Join the ${m} waitlist.</h1><p class="hint">Everybody in the community starts together. ${fkMonth()} is already moving, so you'd start with us in ${m}.</p><label class="fl">Your name<input id="wn" autocomplete="name" maxlength="80" placeholder="First and last name"></label><label class="fl">WhatsApp number<input id="wp" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="0801 234 5678"></label><label class="fl">Email<input id="we" type="email" inputmode="email" autocomplete="email" maxlength="120" placeholder="name@gmail.com"></label><p class="nudge" id="fn" role="status"></p></main><footer><button class="bk" type="button">Back</button><button class="nx" type="button">Save my place</button></footer>`;
  b.querySelector(".bk").onclick = () => { b.classList.remove("active"); el("s-land").classList.add("active"); };
  b.querySelector(".nx").onclick = async e => { const t = e.target; t.disabled = true; let r; try{ r = await fkRpc("fk_wait", { p_name:el("wn").value, p_email:el("we").value, p_phone:el("wp").value }); }catch(x){}
    if(!r || !r.ok){ t.disabled = false; return FkForm.say({ name:"Write your name.", email:"Check your email address.", phone:"Check your number." }[r?.error] || "That didn't save. Try again in a minute."); }
    b.dataset.open = "1"; b.innerHTML = `${fkHead}<main><svg class="oart" viewBox="0 0 320 220" aria-hidden="true">${FkForm.art("o5")}</svg><h1>Your place is saved.</h1><p class="hint">We'll write to you before ${m} starts.</p></main>`; };
}
/* the server decides every time; a saved copy on the phone can't get past the lock */
async function verifyResumeAllowed(){
  if(!S.user || !FK_TOKEN) return false;
  let r; try{ r = await fkRpc("fk_open", { p_token:FK_TOKEN }); }catch(e){ return _cachedPaidOk(); }
  if(!r.ok) return false;
  if(r.locked){ setTimeout(() => fkWait(r), 0); return new Promise(() => { _dashGateInFlight = false; _hideDashVerifying(); }); }
  if(!r.row.signature || !r.row.review || !fkMayPass(r.row)){ setTimeout(() => r.row.signature && r.row.review ? fkState(r.row) : FkForm.start(r.row), 0); return new Promise(() => { _dashGateInFlight = false; _hideDashVerifying(); }); }
  S._row = r.row; S.user.duration = r.row.duration; S.user.startDate = r.row.start_date; S.user.paymentStatus = r.row.payment_status; S.user.supabaseId = r.row.id;
  if(r.row.status === "completed") S.user.status = "completed";
  saveState(); return true;
}

/* ── sign in: email + phone ── */
async function attemptSignIn(){
  const em = el("signin-email").value.trim(), ph = el("signin-phone").value.trim(), msg = el("signin-msg"), btn = el("signin-btn");
  const say = t => { msg.textContent = t; msg.style.color = "#E0A030"; btn.disabled = false; btn.textContent = "Sign in"; };
  if(!em.includes("@")) return say("Enter your email");
  if(ph.replace(/\D/g, "").length < 9) return say("Enter your phone number");
  btn.disabled = true; btn.textContent = "Signing in..."; msg.textContent = "";
  try{
    const r = await fkRpc("fk_signin", { p_email:em, p_phone:ph });
    if(!r.ok) return say(r.error === "too_many" ? "Too many tries. Wait 15 minutes and try again." : "That email and phone number don't match. Check both, or email genie@eugeneobo.com.");
    fkSetToken(r.token); btn.disabled = false; btn.textContent = "Sign in";
    await fkEnter(); el("signin-mod").classList.remove("show");
  }catch(e){ say("Something went wrong. Try again."); }
}
const _fkLogOut = window.logOut;
window.logOut = function(){ fkSetToken(""); _fkLogOut(); };
const _fkClear = window.clearState;
window.clearState = function(){ fkSetToken(""); _fkClear(); };

/* ── joining ── */
window.startOB = function(){ if(FK._mine){ try{ sessionStorage.setItem("flk_go", "1"); }catch(e){} return FkForm.start(FK._mine); } if(FK.waitlist) return fkWaitlist(); if(!FK.signups) return showToast("Joining isn't open yet. Flockr begins " + fkStart() + ".", "info", 4000); S._row = null; S.ans = {}; trackEvent("onboarding_start"); FkForm.start(null); };
function initPayment(){
  el("pay-tier-name").textContent = `Join the ${fkMonth()} community`; el("pay-tier-desc").textContent = `28 days, starting ${fkStart()}.`; el("pay-price").textContent = fkNaira(FK.price);
  el("pay-btn").disabled = false; el("pay-call-info").textContent = `We email you before ${fkStart()}`;
  document.querySelectorAll(".ptabs button").forEach(b => b.onclick = () => payMode(b.dataset.m)); payMode(S._code ? "code" : "pay");
}
function payMode(m){ const c = m === "code"; document.querySelectorAll(".ptabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m)); el("code-wrap").hidden = !c; el("pay-ways").hidden = c; if(!c) el("access-code-input").value = ""; S._off = null; el("access-code-msg").hidden = true; el("pay-btn").textContent = payWord(); el("pay-status").textContent = ""; el("access-code-input").oninput = () => { if(!S._off) return; S._off = null; el("access-code-msg").hidden = true; el("pay-ways").hidden = true; el("pay-btn").textContent = payWord(); }; }
const payWord = () => S._off ? `Pay ${fkNaira(S._off.amount)} and join` : !el("code-wrap").hidden ? "Use my code" : `Pay ${fkNaira(FK.price)} and join`;
const FK_ERR = { too_many:"Too many tries. Wait an hour and try again.", name:"Go back and type your name.", email:"Check your email address.", phone:"Enter your phone number.", code:"That code isn't right. Check it with whoever gave it to you.", code_used:"That code has already been used.", ticket_email:"Use the same email you bought your ticket with.", have:"You already have a place on Flockr, so don't pay again. If you came to Forward, tap I have a code. Or go back to the front page and sign in.", closed:"Joining is closed right now.", unpaid:"We haven't seen your payment yet. If you paid, wait a minute and tap again." };
async function initiatePayment(){
  const stop = m => { payStop(m); el("pay-btn").textContent = payWord(); };
  const email = el("pay-email").value.trim().toLowerCase(), phone = el("pay-phone").value.trim(), code = el("access-code-input").value.trim();
  if(!el("code-wrap").hidden && !code) return stop("Type your code first."); if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return stop(FK_ERR.email);
  if(phone.replace(/\D/g, "").length < 9) return stop(FK_ERR.phone);
  const post = b => fetch(FK_JOIN, { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(b) }).then(r => r.json()).catch(() => ({ ok:false, error:"network" }));
  const why = e => FK_ERR[e] || (window.gateMessage && gateMessage(e)) || "Something went wrong. Try again in a moment.";
  el("pay-btn").disabled = true; el("pay-btn").textContent = "One moment..."; el("pay-status").textContent = "";
  const inside = async url => {
    fkSetToken(new URL(url).searchParams.get("me"));
    await fkRpc("fk_setup", { p_token:FK_TOKEN, p:{ ...S.ans, sig:S.ans.sig || S.ans.name, tz:Intl.DateTimeFormat().resolvedOptions().timeZone } }).catch(() => null);
    FkForm.forget(); fkEnter();
  };
  const confirm = async ref => { el("pay-btn").disabled = true; el("pay-btn").textContent = "Confirming your payment...";
    for(let i = 0; i < 6; i++){ const c = await post({ action:"confirm", reference:ref }); if(c.ok) return inside(c.url); if(c.error !== "unpaid" && c.error !== "network") break; await new Promise(r => setTimeout(r, 3000)); }
    stop("We couldn't confirm it yet. If you paid, email genie@eugeneobo.com with this reference: " + ref); };
  const off = S._off; let cf; if(!code || off){ try{ cf = await window.humanToken(); }catch(e){ return stop("We couldn't run a quick check. Refresh the page and try again."); } }
  const r = await post({ action:"join", name:S.ans.name || S.user?.name, email, phone, code, cf_token:cf });
  if(r.error === "discount"){ if(off) return stop("We couldn't run a quick check. Refresh the page and try again.");
    S._off = { amount:r.amount }; el("pay-ways").hidden = false; const m = el("access-code-msg"); m.hidden = false; m.className = "poff"; m.innerHTML = `<b>${r.percent}% off</b><span><s>${fkNaira(FK.price)}</s> ${fkNaira(r.amount)}</span>`; return stop(""); }
  if(!r.ok) return stop(why(r.error));
  if(r.url) return inside(r.url);
  const m = document.querySelector("[name=paym]:checked")?.value || "transfer";
  try{
    await window.openPay({ reference:r.pay.reference, channels:({ transfer:["bank_transfer"], card:["card", "apple_pay"], other:["ussd", "bank"] })[m] },
      { onSuccess:() => confirm(r.pay.reference), onCancel:() => stop("Payment cancelled"), onError:() => stop("Payment couldn't open. Check your data and try again.") });
  }catch(e){ stop(e.code === "no_order" ? FK_ERR.closed : why(e.code)); }
}
/* first time in, show the photo step before the dashboard */
const _fkGoTo = window.goTo;
window.goTo = function(s){ if(s === "dash" && S._next){ s = S._next; S._next = ""; } _fkGoTo(s); };

/* ── chat: look for new messages every few seconds ── */
let _fkLast = null, _fkPoll = null;
function startChallengerRealtime(){
  if(_fkPoll) return;
  _fkPoll = setInterval(async () => {
    if(document.hidden || !S.user?.supabaseId) return;
    const { data } = await sb.from("chat_messages").select("id,read_at").eq("challenger_id", S.user.supabaseId).order("created_at", { ascending:false }).limit(1);
    const k = data && data[0] ? data[0].id + data[0].read_at : ""; if(_fkLast !== null && k !== _fkLast){ renderChat(); updateMsgBadge(); } _fkLast = k;
  }, 6000);
}

/* ── admin: discount codes ── */
window.loadAccessCodes = async () => (await fkRpc("fk_codes_list").catch(() => [])) || [];
const fkCodes = async (r, m) => { if(!r || !r.ok) return showToast((r && r.error) || "That didn't save", "error"); showToast(m, "success"); await renderAdminSettings(); const s = el("set-codes"); if(s) s.style.display = "block"; };
window.createAccessCode = async () => fkCodes(await fkRpc("fk_code_make", { p_code:el("nc-code").value, p_percent:parseInt(el("nc-pct").value) || 0, p_uses:parseInt(el("nc-uses").value) || 0 }).catch(() => null), "Code ready to share");
window.toggleAccessCode = async (id, on) => fkCodes(await fkRpc("fk_code_set", { p_code:id, p_active:!on }).catch(() => null), on ? "Code turned off" : "Code turned on");
window.deleteAccessCode = async id => { if(confirm("Delete " + id + "?")) fkCodes(await fkRpc("fk_code_set", { p_code:id, p_active:false, p_delete:true }).catch(() => null), "Deleted"); };

/* ── admin ── */
const _fkLoadAdmin = window.loadAdminData;
window.loadAdminData = async function(){
  if(getAdminToken() && !FK._adm){
    FK_ADMIN = (await adminFetch("session")).session || ""; try{ sessionStorage.setItem("flk_admin", FK_ADMIN); }catch(e){}
    FK = { ...FK, ...(await fkRpc("fk_app")), _adm:true }; initAdminPushNotifications();
  }
  return _fkLoadAdmin();
};
function fkAccessCard(){
  const sw = (k, t, s) => `<label style="display:flex;justify-content:space-between;align-items:center;gap:14px;padding:12px 0;border-top:1px solid #1c1c1c;cursor:pointer"><span><b style="font-size:14px;color:#ededed">${t}</b><br><span style="font-size:12px;color:#8a8a8a">${s}</span></span><input type="checkbox" ${FK[k] ? "checked" : ""} style="width:22px;height:22px;accent-color:#E2492A;flex:none" onchange="fkSwitch('${k}',this)"></label>`;
  return `<div style="border:1px solid rgba(226,73,42,.4);border-radius:12px;padding:14px 16px;margin-bottom:12px;background:#0e0e0e">
    <p style="font-size:16px;font-weight:800;margin-bottom:8px">Who can get in</p>
    ${sw("open", "Let members in", "On: members can fill the form. They reach the dashboard only after you accept them in Approvals. Off: only you can get in.")}
    ${sw("signups", "Joining open", "Off: the join button says \"Begins " + fkStart() + "\". On: people can join for " + fkNaira(FK.price) + " or with a code. It closes by itself on " + fkStart() + ", then the button becomes the " + fkMonth(FK.next_on) + " waitlist.")}
    ${sw("community", "Community open", "Off: members see that Community isn't open yet, and only you can go in. On: every accepted member can post, reply and cheer.")}</div>`;
}
async function fkSwitch(k, box){
  if(box.checked && !confirm(k === "open" ? "Let members in to fill the form now?" : k === "community" ? "Open Community for every member now?" : "Let people join and pay now?")){ box.checked = false; return; }
  box.disabled = true;
  try{ if(k === "community"){ const r = await fkRpc("fk_comm_open", { p_on:box.checked }); if(!r?.ok) throw 0; } else await adminFetch("set_access", { [k]:box.checked }); FK[k] = box.checked; showToast("Saved", "success"); }catch(e){ box.checked = !box.checked; showToast("That didn't save", "error"); }
  box.disabled = false;
}

/* No AI on Flockr. Anything in the shared files that used to ask Lil gets nothing back and uses its plain words instead. */
async function lil(){ return null; }
FB.ack = (note, d) => `Day ${d} is in. That's what counts.`;
FB.proof = n => `${(n || "").split(" ")[0]}, you showed up and you have the proof.`;
function _witnessShareText(token, mode){
  const l = _witnessLink(token), g = S._row?.goal_raw || (typeof FkForm !== "undefined" && FkForm.data().goal) || "";
  return mode === "progress" ? `Here's how I'm doing on my 28 days: ${l}` : `I'm giving myself 28 days to get this done: ${g}\n\nI want you to be the person who sees if I show up. There's nothing to do on your side. Tap here to say yes: ${l}`;
}

/* No automatic "From Genie" / Lil box on the Flockr dashboard: Genie asked for it out. */
function renderCoachNotes(){ const c = el("coach-notes"); if(c) c.innerHTML = ""; }
