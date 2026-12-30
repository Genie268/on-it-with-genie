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
const fkNaira = n => "₦" + Number(n).toLocaleString("en-NG");

/* ── start-up ── */
function fkPaint(){
  const c = document.getElementById("fk-cta"), n = document.getElementById("fk-note"), p = document.getElementById("fk-price"), t = document.getElementById("fk-tiles");
  if(p) p.textContent = fkNaira(FK.price);
  TIERS[28].price = fkNaira(FK.price); PRICES[28] = FK.price * 100;
  if(c){ c.disabled = !FK.signups; c.textContent = FK.signups ? "Join Flockr →" : "Begins " + fkStart(); }
  if(n) n.textContent = FK.signups ? `28 days, ${fkNaira(FK.price)}` : "Joining isn't open yet.";
  if(t && !t.children.length) t.innerHTML = Array.from({ length:28 }, (_, i) => { const d = i + 1; return `<div class="oi-t ${d < 8 ? "done" : d === 8 ? "up" : d === 9 ? "today" : ""}" style="--i:${d}"><small>${d}</small><b>${d < 8 ? "✓✓" : d === 8 ? "✓" : d === 9 ? "+" : ""}</b></div>`; }).join("");
}
async function fkBoot(){
  fkPaint();
  try{ FK = { ...FK, ...(await fkRpc("fk_app")) }; }catch(e){}
  fkPaint();
  if(FK_TOKEN) return fkEnter();
  if(FK.signups && loadState() && S.user && S.user.paymentStatus !== "paid" && S.user.paymentStatus !== "free") _activateScreen("pay");
}
/* opens the person's dashboard, their goal questions, or the waiting page */
async function fkEnter(next){
  let r;
  try{ r = await fkRpc("fk_open", { p_token:FK_TOKEN }); }
  catch(e){ if(loadState() && _cachedPaidOk()) goTo("dash"); else showToast("Connection is slow. Refresh to try again.", "error", 5000); return; }
  if(!r.ok){ fkSetToken(""); try{ localStorage.removeItem("flk_state"); }catch(e){} _activateScreen("land"); return; }
  if(r.locked) return fkWait(r);
  S._row = r.row;
  if(!r.row.goal_raw){ S.stepIdx = 0; S.ans = { name:(r.row.name || "").split(" ")[0] }; S.inFU = false; goTo("ob"); renderOB(); return; }
  S._next = next || "";
  await _restoreSession(r.row);
}
function fkWait(r){
  const first = (r.name || "").split(" ")[0];
  try{ localStorage.removeItem("flk_state"); }catch(e){}
  document.querySelectorAll(".screen").forEach(x => x.classList.remove("active"));
  el("s-wait").classList.add("active");
  el("wait-h").textContent = "Flockr begins " + fkStart() + ".";
  el("wait-p").textContent = `${first ? first + ", you're" : "You're"} in. Come back here on ${fkStart()} and your dashboard will be waiting.`;
  el("wait-goal").hidden = !r.goal; el("wait-goal-t").textContent = r.goal || "";
  el("signin-mod").classList.remove("show");
}
/* the server decides every time; a saved copy on the phone can't get past the lock */
async function verifyResumeAllowed(){
  if(!S.user || !FK_TOKEN) return false;
  let r; try{ r = await fkRpc("fk_open", { p_token:FK_TOKEN }); }catch(e){ return _cachedPaidOk(); }
  if(!r.ok) return false;
  if(r.locked){ setTimeout(() => fkWait(r), 0); return new Promise(() => { _dashGateInFlight = false; _hideDashVerifying(); }); }
  S.user.duration = r.row.duration; S.user.startDate = r.row.start_date; S.user.paymentStatus = r.row.payment_status; S.user.supabaseId = r.row.id;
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
const _fkStartOB = window.startOB;
window.startOB = function(){ if(!FK.signups) return showToast("Joining isn't open yet. Flockr begins " + fkStart() + ".", "info", 4000); S._row = null; _fkStartOB(); };
async function finishOB(){
  S.ans.duration = 28;
  S.user = { name:S.ans.name, answers:{ ...S.ans }, sig:null, startDate:null, duration:28, energyLog:{}, genieMessages:[] };
  S.uploads = Array(28).fill(null); S.day = 1; S.lilDone = false;
  if(S._row){ goTo("commit"); _prepareCommitScreen(); return; }   // already has a place (ticket or code): no payment
  saveState(); goTo("pay");
}
function initPayment(){
  el("pay-tier-name").textContent = "Flockr"; el("pay-tier-desc").textContent = "28 days · 1 goal"; el("pay-price").textContent = fkNaira(FK.price);
  el("pay-btn").disabled = false; el("pay-btn").textContent = `Pay ${fkNaira(FK.price)} and join`; el("pay-status").textContent = ""; el("access-code-msg").style.display = "none";
}
function applyAccessCode(){
  const c = el("access-code-input").value.trim(), m = el("access-code-msg"); m.style.display = "block";
  if(!c){ m.style.color = "#E0A030"; m.textContent = "Type your code first"; el("pay-btn").textContent = `Pay ${fkNaira(FK.price)} and join`; return; }
  m.style.color = "#4dc98a"; m.textContent = "Now add your email and phone, then tap Join with my code."; el("pay-btn").textContent = "Join with my code";
}
const FK_ERR = { name:"Go back and type your name.", email:"Check your email address.", phone:"Enter your phone number.", code:"That code isn't right. Check it with whoever gave it to you.", code_used:"That code has already been used.", have:"You already have a place on Flockr. Sign in with your email and phone number.", closed:"Joining is closed right now.", unpaid:"We haven't seen your payment yet. If you paid, wait a minute and tap again." };
async function initiatePayment(){
  const stop = m => { payStop(m); el("pay-btn").textContent = el("access-code-input").value.trim() ? "Join with my code" : `Pay ${fkNaira(FK.price)} and join`; };
  const email = el("pay-email").value.trim().toLowerCase(), phone = el("pay-phone").value.trim(), code = el("access-code-input").value.trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return stop(FK_ERR.email);
  if(phone.replace(/\D/g, "").length < 9) return stop(FK_ERR.phone);
  const post = b => fetch(FK_JOIN, { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(b) }).then(r => r.json()).catch(() => ({ ok:false, error:"network" }));
  const why = e => FK_ERR[e] || (window.gateMessage && gateMessage(e)) || "Something went wrong. Try again in a moment.";
  el("pay-btn").disabled = true; el("pay-btn").textContent = "One moment..."; el("pay-status").textContent = "";
  const inside = async url => {
    fkSetToken(new URL(url).searchParams.get("me"));
    await fkRpc("fk_setup", { p_token:FK_TOKEN, p:{ ...S.ans, sig:S.ans.name, tz:Intl.DateTimeFormat().resolvedOptions().timeZone } }).catch(() => {});
    S._joined = true; goTo("commit"); _prepareCommitScreen();
  };
  const confirm = async ref => { el("pay-btn").disabled = true; el("pay-btn").textContent = "Confirming your payment...";
    for(let i = 0; i < 6; i++){ const c = await post({ action:"confirm", reference:ref }); if(c.ok) return inside(c.url); if(c.error !== "unpaid" && c.error !== "network") break; await new Promise(r => setTimeout(r, 3000)); }
    stop("We couldn't confirm it yet. If you paid, email genie@eugeneobo.com with this reference: " + ref); };
  let cf; if(!code){ try{ cf = await window.humanToken(); }catch(e){ return stop("We couldn't run a quick check. Refresh the page and try again."); } }
  const r = await post({ action:"join", name:S.ans.name || S.user?.name, email, phone, code, cf_token:cf });
  if(!r.ok) return stop(why(r.error));
  if(r.url) return inside(r.url);
  const m = document.querySelector("[name=paym]:checked")?.value || "transfer";
  try{
    await window.openPay({ reference:r.pay.reference, channels:({ transfer:["bank_transfer"], card:["card", "apple_pay"], other:["ussd", "bank"] })[m] },
      { onSuccess:() => confirm(r.pay.reference), onCancel:() => stop("Payment cancelled"), onError:() => stop("Payment couldn't open. Check your data and try again.") });
  }catch(e){ stop(e.code === "no_order" ? FK_ERR.closed : why(e.code)); }
}
const _fkCommit = window.doCommit;
window.doCommit = async function(){
  if(S._newRoundDays) return _fkCommit();
  const sig = el("sig").value.trim(); if(!sig) return;
  el("commit-btn").disabled = true;
  if(!S._joined){
    let r; try{ r = await fkRpc("fk_setup", { p_token:FK_TOKEN, p:{ ...S.ans, sig, tz:Intl.DateTimeFormat().resolvedOptions().timeZone } }); }catch(e){}
    if(!r || !r.ok){ el("commit-btn").disabled = false; return showToast("That didn't save. Try again.", "error"); }
  }
  fkEnter("photo");
};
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
    ${sw("open", "Dashboard open to everyone", "Off: only you can get in. Everyone else sees \"Flockr begins " + fkStart() + "\".")}
    ${sw("signups", "Joining open", "Off: the join button says \"Begins " + fkStart() + "\". On: people can join for " + fkNaira(FK.price) + " or with a code.")}</div>`;
}
async function fkSwitch(k, box){
  if(box.checked && !confirm(k === "open" ? "Open the dashboard to everyone now?" : "Let people join and pay now?")){ box.checked = false; return; }
  box.disabled = true;
  try{ await adminFetch("set_access", { [k]:box.checked }); FK[k] = box.checked; showToast("Saved", "success"); }catch(e){ box.checked = !box.checked; showToast("That didn't save", "error"); }
  box.disabled = false;
}

/* No automatic "From Genie" / Lil box on the Flockr dashboard: Genie asked for it out. */
function renderCoachNotes(){ const c = el("coach-notes"); if(c) c.innerHTML = ""; }
