/* ── SUPABASE CLIENT ── */
let sb=null;
function initSupabase(){
  try{
    if(SUPABASE_URL&&SUPABASE_ANON_KEY&&window.supabase){
      sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
    }
  }catch(e){console.warn("Supabase init failed:",e);}
}

async function syncToSupabase(){
  if(!sb||!S.user)return;
  try{
    const u=S.user;
    /* Auto-detect IANA timezone from browser. send-reminders uses this so
       reminders fire at the user's local morning/afternoon/evening instead
       of West Africa Time. Detected once and stored; users can stay paused
       across timezones without re-detecting. */
    if(!u.timezone){
      try{
        const tz=Intl.DateTimeFormat().resolvedOptions().timeZone;
        if(tz) u.timezone=tz;
      }catch(e){}
    }
    /* Only persist photo_url to the DB if it's a real (https) storage URL.
       Data URLs would bloat the row and break across devices, so we hold
       them in localStorage until the storage upload promotes to a URL. */
    const photoForDb=(u.photo&&typeof u.photo==="string"&&u.photo.startsWith("http"))?u.photo:null;
    const row={
      id:u.supabaseId||undefined,
      name:u.name,email:u.email||null,phone:u.phone||null,
      photo_url:photoForDb,
      goal_raw:u.answers.goal,goal_summary:u.answers.goalSummary||u.answers.goal,
      proof_description:u.answers.proof||null,proof_methods:u.answers.proofMethods||[],
      proof_type:u.answers.proofType||"output",threat:u.answers.threat||null,
      duration:u.duration,signature:u.sig,
      payment_ref:u.paymentRef||null,payment_status:u.paymentStatus||"pending",
      amount_paid:u.amountPaid||0,access_code:u.accessCode||null,
      timezone:u.timezone||null,
      status:"active",current_day:S.day
    };
    if(u.startDate) row.start_date=u.startDate;
    const {data}=await sb.from("challengers").upsert(row,{onConflict:"id"}).select().single();
    if(data&&!u.supabaseId){S.user.supabaseId=data.id;saveState();initPushNotifications();}
  }catch(e){console.error("Sync error:",e);}
}

/* ── STORAGE UPLOAD (REST — works with anon key) ── */
async function uploadToStorage(bucket,path,blob,contentType){
  try{
    /* Strip codec suffix (e.g. "audio/webm;codecs=opus" → "audio/webm") — Supabase Storage rejects MIME types with parameters */
    const cleanType=contentType.split(";")[0].trim();
    const encodedPath=path.split("/").map(s=>encodeURIComponent(s)).join("/");
    const url=`${SUPABASE_URL}/storage/v1/object/${bucket}/${encodedPath}`;
    const res=await fetch(url,{method:"POST",headers:{"Authorization":`Bearer ${SUPABASE_ANON_KEY}`,"Content-Type":cleanType,"x-upsert":"true"},body:blob});
    if(!res.ok){console.error("Storage upload failed",res.status,await res.text());return null;}
    return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${encodedPath}`;
  }catch(e){console.error("Storage upload error",e);return null;}
}

async function syncUploadToSupabase(dayNum,upload){
  if(!sb||!S.user)return;
  if(!S.user.supabaseId){try{await syncToSupabase();}catch(e){}}
  if(!S.user.supabaseId)return;
  /* Tag every proof with the goal it belongs to, so two goals can each
     have their own proof on the same day. Falls back to the slot-1 goal. */
  const _gid=(typeof activeGoalRow==="function"&&activeGoalRow()?.id)||null;
  const _row={challenger_id:S.user.supabaseId,day_number:dayNum,note:upload.note||null,link_url:upload.link||null,file_name:upload.fileName||null,file_url:upload.fileUrl||null,voice_url:upload.voiceUrl||null,proof_type:upload.proofType||null,behavior_answer:upload.behavior||null};
  if(_gid)_row.goal_id=_gid;
  /* uploads only has a UNIQUE(challenger_id,day_number) constraint — there's
     no (challenger_id,day_number,goal_id) constraint for .upsert()'s
     onConflict to target, so upsert() errors on every call (42P10, confirmed
     live against the database). Do the find-then-insert/update by hand
     instead; no schema change needed. When _gid is unknown (single-goal
     accounts, or goals not loaded yet) fall back to matching by day alone,
     same as the original single-goal design. */
  try{
    let q=sb.from("uploads").select("id").eq("challenger_id",S.user.supabaseId).eq("day_number",dayNum);
    if(_gid) q=q.eq("goal_id",_gid);
    const {data:existing}=await q.limit(1);
    if(existing?.[0]) await sb.from("uploads").update(_row).eq("id",existing[0].id);
    else await sb.from("uploads").insert(_row);
  }catch(e){}
}


async function syncPlanToSupabase(dayNum,plan){
  if(!sb||!S.user?.supabaseId||!plan)return;
  try{await sb.from("daily_plans").upsert({
    challenger_id:S.user.supabaseId,
    day_number:dayNum,
    main_step:plan.mainStep||"",
    sub_steps:plan.subSteps||[],
    ai_assisted:!!plan.aiAssisted,
    skipped:!!plan.skipped,
    completed_count:(plan.subSteps||[]).filter(s=>s.done).length
  },{onConflict:"challenger_id,day_number"});}catch(e){}
}



/* ── PAYMENT GATE ── */
function initPayment(){
  const dur=S.user?.duration||S.ans?.duration||15;
  const t=TIERS[dur];
  const callDays=CALL_DAYS[dur]||[];
  el("pay-tier-name").textContent=t.name;
  el("pay-tier-desc").textContent=`${dur} days · ${t.goals} goal${t.goals>1?"s":""}`;
  el("pay-price").textContent=t.price;
  el("pay-call-info").textContent=callDays.length>0?`${callDays.length} strategy session${callDays.length>1?"s":""} with Genie`:"Genie batch review";
  el("pay-btn").textContent=`Pay ${t.price} & Start Challenge →`;
  el("pay-btn").disabled=false;
  el("pay-status").textContent="";
  S._accessDiscount=0;S._accessCode=null;S._accessGrantStatus=null;
  el("access-code-msg").style.display="none";
}

async function applyAccessCode(){
  const code=el("access-code-input").value.trim().toUpperCase();
  const msg=el("access-code-msg");
  if(!code){msg.style.display="block";msg.style.color="#d9503a";msg.textContent="Enter a code";return;}
  if(!sb){msg.style.display="block";msg.style.color="#d9503a";msg.textContent="Not connected";return;}
  try{
    const {data}=await sb.from("access_codes").select("*").eq("code",code).eq("active",true).single();
    if(!data){msg.style.display="block";msg.style.color="#d9503a";msg.textContent="Invalid code";return;}
    if(data.max_uses>0&&data.times_used>=data.max_uses){msg.style.display="block";msg.style.color="#d9503a";msg.textContent="Code fully used";return;}
    if(data.valid_until&&new Date(data.valid_until)<new Date()){msg.style.display="block";msg.style.color="#d9503a";msg.textContent="Code expired";return;}
    S._accessDiscount=data.discount_percent;
    S._accessCode=code;
    S._accessCodeId=data.id;
    /* Capture the grant_status so downstream UI + completePayment know
       whether this 100% code is a free giveaway or a paid comp. */
    S._accessGrantStatus=data.grant_status==="paid"?"paid":"free";
    /* times_used is incremented server-side by verify-payment, NOT here. Anon
       writes to access_codes are denied by RLS so a client-side increment
       would silently fail anyway. */
    updatePayAfterDiscount(data.discount_percent,S._accessGrantStatus);
    msg.style.display="block";msg.style.color="#4dc98a";
    if(data.discount_percent===100){
      msg.textContent=S._accessGrantStatus==="paid"?"Paid access confirmed":"Free access applied!";
    }else{
      msg.textContent=data.discount_percent+"% off applied!";
    }
  }catch(e){
    msg.style.display="block";msg.style.color="#d9503a";msg.textContent="Invalid code";
  }
}

function updatePayAfterDiscount(pct,grantStatus){
  const dur=S.user?.duration||15;const t=TIERS[dur];
  if(pct===100){
    /* PAID grant looks different from FREE — same "no card charged" flow
       but the price tag reads PAID so the user sees they've been comped
       as a real customer, not just given a freebie. */
    if(grantStatus==="paid"){
      el("pay-price").innerHTML=`<s style="color:#5a5a5a">${t.price}</s> <span class="ok" style="color:#c49a1c">PAID</span>`;
      el("pay-btn").textContent="Start Challenge →";
    }else{
      el("pay-price").innerHTML=`<s style="color:#5a5a5a">${t.price}</s> <span class="ok">FREE</span>`;
      el("pay-btn").textContent="Start Challenge (Free) →";
    }
  }else{
    const dk=Math.round(PRICES[dur]*(1-pct/100));const dn="₦"+(dk/100).toLocaleString();
    el("pay-price").innerHTML=`<s style="color:#5a5a5a">${t.price}</s> ${dn}`;
    el("pay-btn").textContent=`Pay ${dn} →`;
  }
}

/* Call the verify-payment edge function. Returns {ok, data, status}. */
/* stop a checkout and say why (button back to normal) */
function payStop(msg){ el("pay-btn").disabled=false; el("pay-btn").textContent="Pay & Start →"; el("pay-status").textContent=msg; el("pay-status").style.color="#d9503a"; }
async function verifyPaymentServerside(body){
  try{
    const res=await fetch(VERIFY_PAYMENT_URL,{
      method:"POST",
      headers:{
        "Content-Type":"application/json",
        "apikey":SUPABASE_ANON_KEY,
        "Authorization":"Bearer "+SUPABASE_ANON_KEY,
      },
      body:JSON.stringify(body),
    });
    let data=null;
    try{data=await res.json();}catch(e){}
    return {ok:res.ok&&data&&data.ok===true, data, status:res.status};
  }catch(e){
    return {ok:false, data:{error:"network"}, status:0};
  }
}

/* Ensure a pending challenger row exists in supabase (so verify-payment has
   something to update). Returns true if S.user.supabaseId is populated. */
async function ensureChallengerRow(){
  if(!sb||!S.user) return false;
  if(!S.user.supabaseId){
    try{ await syncToSupabase(); }catch(e){}
  }
  return !!S.user?.supabaseId;
}

function payError(text){
  const btn=el("pay-btn");
  if(btn){btn.disabled=false;btn.textContent="Pay & Start →";}
  const st=el("pay-status");
  if(st){st.textContent=text;st.style.color="#d9503a";}
}

async function initiatePayment(){
  const dur=S.user?.duration||15;
  const email=el("pay-email")?.value?.trim();
  trackEvent("checkout_started",{duration:dur,has_discount:S._accessDiscount>0});

  if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
    trackEvent("payment_blocked",{reason:"email"});
    payError("Enter a valid email to continue");
    return;
  }
  if(S.user) S.user.email=email;

  el("pay-btn").disabled=true;
  el("pay-btn").textContent="Preparing...";
  el("pay-status").textContent="";

  /* Create the pending row first so verify-payment can promote it. */
  const hasRow=await ensureChallengerRow();
  if(!hasRow){trackEvent("payment_blocked",{reason:"no_row"});payError("Connection problem. Try again.");return;}

  /* ── 100% ACCESS CODE PATH ───────────────────────────────────────
     The server decides whether this becomes a 'paid' or 'free' seat
     (based on the code's grant_status). We just pass through whatever
     it returns — status, amount, and payment ref — so the challenger's
     row is populated consistently regardless of the grant kind. */
  if(S._accessDiscount===100){
    const result=await verifyPaymentServerside({
      method:"access_code",
      challenger_id:S.user.supabaseId,
      access_code:S._accessCode,
    });
    if(!result.ok){
      payError("Access code rejected ("+(result.data?.error||"error")+").");
      return;
    }
    const grantedStatus=result.data?.status==="paid"?"paid":"free";
    const grantedAmount=typeof result.data?.amount==="number"?result.data.amount:0;
    const grantedRef=result.data?.ref||null;
    await completePayment({status:grantedStatus,reference:grantedRef,amount:grantedAmount,email});
    return;
  }

  /* ── PAYSTACK PATH ─────────────────────────────────────────────── */
  const fk=S._accessDiscount>0?Math.round(PRICES[dur]*(1-S._accessDiscount/100)):PRICES[dur];
  const payMethod=document.querySelector("[name=paym]:checked")?.value||"transfer";

  /* Bank transfer: our own screen with a one-time account number. Falls
     back to Paystack's popup if the account can't be created. */
  if(payMethod==="transfer"){
    el("pay-btn").textContent="Getting your account number...";
    let tok0=""; try{tok0=await window.humanToken();}catch(_){return payStop("We couldn't run a quick check. Refresh the page and try again.");}
    const t=await verifyPaymentServerside({method:"transfer_start",challenger_id:S.user.supabaseId,email,access_code:S._accessCode||undefined,cf_token:tok0});
    if(!t.ok&&window.gateMessage(t.data?.error)) return payStop(window.gateMessage(t.data.error));
    if(t.ok){ trackEvent("payment_opened",{duration:dur,method:"transfer_own"}); return showAppTransfer(t.data,email,fk); }
  }
  el("pay-btn").textContent="Opening payment...";
  let tok1=""; try{tok1=await window.humanToken();}catch(_){return payStop("We couldn't run a quick check. Refresh the page and try again.");}
  const st=await verifyPaymentServerside({method:"card_start",challenger_id:S.user.supabaseId,email,cf_token:tok1});
  if(!st.ok||!st.data?.reference) return payStop(window.gateMessage(st.data?.error)||"Couldn't start the payment. Try again in a moment.");
  try{
    const h=PaystackPop.setup({
      key:PAYSTACK_PUBLIC_KEY,email,amount:fk,currency:"NGN",
      channels:({transfer:["bank_transfer"],card:["card","apple_pay"],other:["ussd","bank"]})[document.querySelector("[name=paym]:checked")?.value||"transfer"],
      ref:st.data.reference,
      metadata:{challenger_id:S.user.supabaseId,access_code:S._accessCode||undefined,custom_fields:[{display_name:"Challenger",variable_name:"name",value:S.user?.name||""},{display_name:"Tier",variable_name:"tier",value:TIERS[dur].name}]},
      onClose:()=>{trackEvent("payment_closed",{duration:dur,method:document.querySelector("[name=paym]:checked")?.value||"transfer"});el("pay-btn").disabled=false;el("pay-btn").textContent="Pay & Start →";el("pay-status").textContent="Payment cancelled";el("pay-status").style.color="#d9503a";},
      callback:async(r)=>{
        el("pay-btn").textContent="Verifying payment...";
        /* Paystack's client-side callback is NOT trustworthy on its own —
           we re-verify the reference against Paystack's API server-side
           via the verify-payment edge function. Only that call can flip
           payment_status to 'paid' in supabase. */
        const result=await verifyPaymentServerside({
          method:"paystack",
          challenger_id:S.user.supabaseId,
          reference:r.reference,
          access_code:S._accessCode||undefined,
        });
        if(!result.ok){
          payError("Payment could not be verified ("+(result.data?.error||"error")+"). Contact support with ref "+r.reference+".");
          return;
        }
        return finishPaystack(result,r.reference,email,fk);
      }
    });
    h.openIframe();
    trackEvent("payment_opened",{duration:dur,method:payMethod});
  }catch(e){
    trackEvent("payment_error",{duration:dur,msg:String(e&&e.message||e).slice(0,120)});
    payError("Payment failed. Check connection.");
  }
}

async function finishPaystack(result,reference,email,fk){
  const dur=S.user?.duration||15;
  {
      {
        /* Best-effort welcome email */
        fetch('https://vbafqulhbskaswkyjjdn.supabase.co/functions/v1/send-welcome-email',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            email:email,
            first_name:(S.user?.name||"").split(" ")[0]||"there",
            tier:TIERS[dur].name.toLowerCase().replace("the ","")
          })
        }).catch(()=>{});
        /* Use the server's echoed status/amount/ref rather than the
           client-side hopeful values, so completePayment always
           records what actually landed in the DB. */
        const paidStatus=result.data?.status||"paid";
        const paidAmount=typeof result.data?.amount==="number"?result.data.amount:fk;
        const paidRef=result.data?.ref||reference;
        await completePayment({status:paidStatus,reference:paidRef,amount:paidAmount,email});
      }
  }
}

/* Our own "pay by transfer" panel, shown in place of the pay button. */
function showAppTransfer(t,email,fk){
  const box=el("pay-transfer")||(()=>{const d=document.createElement("div");d.id="pay-transfer";el("pay-btn").parentNode.insertBefore(d,el("pay-btn"));return d;})();
  el("pay-btn").style.display="none";
  const pm=document.querySelector(".paym");if(pm)pm.parentNode.style.display="none";
  const end=Date.parse(t.expires_at)||Date.now()+30*60000;
  const amt="₦"+Math.round(t.amount/100).toLocaleString("en-NG");
  const acct=String(t.account_number||""),grouped=acct.length===10?`${acct.slice(0,3)} ${acct.slice(3,6)} ${acct.slice(6)}`:acct;
  const what=TIERS[S.user?.duration||15]?.name||"The Challenge";
  box.innerHTML=`<style>
    .atx{border-radius:20px;padding:18px 18px 14px;background:#0b0b0a;background-image:radial-gradient(120% 90% at 100% 0%,rgba(196,154,28,.22),transparent 55%);border:1px solid rgba(196,154,28,.28);margin-bottom:14px}
    .atx-top{display:flex;justify-content:space-between;align-items:center;font-size:10.5px;font-weight:700;letter-spacing:.14em;color:#8a8a8a}
    .atx-clock{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;background:rgba(255,255,255,.06);color:#fff;letter-spacing:.04em;font-variant-numeric:tabular-nums}
    .atx-clock i{width:6px;height:6px;border-radius:50%;background:#c49a1c}
    .atx-amt{font-size:38px;font-weight:900;letter-spacing:-.03em;line-height:1;margin-top:14px;color:#fff}
    .atx-what{font-size:12.5px;color:#8a8a8a;margin-top:5px}
    .atx-cut{height:1px;margin:16px -18px 12px;background-image:linear-gradient(90deg,rgba(255,255,255,.18) 50%,transparent 0);background-size:9px 1px}
    .atx-acct{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:11px 10px 11px 13px;border:0;border-radius:14px;background:rgba(255,255,255,.06);color:#fff;font:inherit;text-align:left;cursor:pointer}
    .atx-acct small{display:block;font-size:10.5px;color:#8a8a8a}
    .atx-acct b{display:block;font-family:ui-monospace,Menlo,monospace;font-weight:600;font-size:clamp(19px,5.6vw,23px);letter-spacing:.03em;margin-top:2px;white-space:nowrap}
    .atx-acct em{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:#c49a1c;color:#0b0b0a;flex:none}
    .atx-row{padding:2px 13px 12px}
    .atx-row small{display:block;font-size:10.5px;color:#8a8a8a}
    .atx-row b{display:block;font-size:18px;font-weight:800;color:#fff;margin-top:2px;overflow-wrap:anywhere}
    .atx-row span{display:block;font-size:11.5px;color:#c49a1c;margin-top:3px}
    .atx-wait{display:flex;align-items:center;justify-content:center;gap:9px;font-size:14px;font-weight:700;color:#fff;margin-top:4px}
    .atx-dot{width:9px;height:9px;border-radius:50%;background:#4dc98a;animation:atxp 1.6s infinite}
    @keyframes atxp{0%{box-shadow:0 0 0 0 rgba(77,201,138,.45)}70%{box-shadow:0 0 0 9px rgba(77,201,138,0)}100%{box-shadow:0 0 0 0 rgba(77,201,138,0)}}
  </style>
  <div class="atx">
    <div class="atx-top"><span>BANK TRANSFER</span><span class="atx-clock"><i></i><span id="tx-clock">30:00</span></span></div>
    <div class="atx-amt">${amt}</div>
    <div class="atx-what">${what} · ${S.user?.duration||15} days</div>
    <div class="atx-cut"></div>
    <div class="atx-row"><small>1. Bank</small><b>${t.bank||""}</b>${/titan/i.test(t.bank||"")?`<span>In your bank app, search "Titan"</span>`:""}</div>
    <button type="button" class="atx-acct" data-copy="${acct}"><span><small>2. Account number</small><b>${grouped}</b></span><em><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg></em></button>
    ${t.account_name?`<div class="atx-row" style="padding-top:12px;padding-bottom:0"><small>3. Name you'll see</small><b>${t.account_name}</b><span style="color:#8a8a8a">That's our payment partner. It's safe to send.</span></div>`:""}
  </div>
  <div class="atx-wait" id="tx-wait"><span class="atx-dot"></span><span>Waiting for your transfer</span></div>
  <p class="muted" style="font-size:11.5px;text-align:center;margin-top:6px">Send the exact amount. This page moves on by itself.</p>
  <p style="text-align:center;margin:12px 0 4px"><a href="#" id="tx-other" style="font-size:12.5px;font-weight:700;color:#c49a1c;text-decoration:underline">Pay with card instead</a></p>`;
  box.querySelectorAll("[data-copy]").forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(b.dataset.copy);const sm=b.querySelector("small");if(sm){sm.textContent="Copied";setTimeout(()=>sm.textContent="2. Account number",1500);}}catch(e){}});
  clearInterval(S._txClock);clearInterval(S._txPoll);
  const clock=()=>{const left=Math.max(0,end-Date.now()),m=Math.floor(left/60000),sec=Math.floor(left/1000)%60;const c=el("tx-clock");if(c)c.textContent=left?`${m}:${String(sec).padStart(2,"0")}`:"Closed";if(!left)clearInterval(S._txClock);};
  clock();S._txClock=setInterval(clock,1000);
  let busy=false;
  const check=async()=>{
    if(busy||!el("tx-wait"))return;busy=true;
    const result=await verifyPaymentServerside({method:"paystack",challenger_id:S.user.supabaseId,reference:t.reference,access_code:S._accessCode||undefined});
    busy=false;
    if(result.ok){clearInterval(S._txPoll);clearInterval(S._txClock);box.innerHTML="";el("pay-btn").style.display="";el("pay-btn").disabled=true;el("pay-btn").textContent="Payment received...";return finishPaystack(result,t.reference,email,fk);}
  };
  S._txPoll=setInterval(check,5000);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")check();});
  el("tx-other").onclick=(e)=>{e.preventDefault();clearInterval(S._txPoll);clearInterval(S._txClock);box.innerHTML="";const pm2=document.querySelector(".paym");if(pm2)pm2.parentNode.style.display="";const c=document.querySelector("[name=paym][value=card]");if(c)c.checked=true;el("pay-btn").style.display="";el("pay-btn").disabled=false;el("pay-btn").textContent="Pay & Start →";};
}

async function completePayment(d){
  trackEvent("payment_completed",{status:d.status,duration:S.user?.duration});
  if(S.user){
    if(!S.user.startDate){
      const watHour=(new Date().getUTCHours()+1)%24;
      if(watHour>=20){
        const tmr=new Date();tmr.setUTCDate(tmr.getUTCDate()+1);tmr.setUTCHours(6,0,0,0);
        S.user.startDate=tmr.toISOString();
        S.user._lateSignup=true;
      } else {
        S.user.startDate=new Date().toISOString();
      }
    }
    S.user.paymentRef=d.reference||S.user.paymentRef;
    S.user.paymentStatus=d.status;
    S.user.amountPaid=d.amount||0;
    S.user.email=d.email||S.user.email;
    S.user.phone=el("pay-phone")?.value?.trim()||S.user.phone||null;
    S.user.accessCode=S._accessCode||null;
    saveState();
    try{await syncToSupabase();}catch(e){}
  }
  goTo("commit");
  _prepareCommitScreen();
}


/* ── GENIE IN-APP MESSAGES ── */
/* ── RETURNING USER SIGN-IN ── */
function showSignIn(){
  el("signin-mod").classList.add("show");
  setTimeout(()=>el("signin-email")?.focus(),200);
}

/* Sign out of this device WITHOUT ending the challenge. Progress lives on the
   server, so clearing the local session is non-destructive: signing back in
   restores everything. This is deliberately separate from clearState()
   ("End My Challenge") so the wording and intent stay unambiguous. */
function logOut(){
  try{ localStorage.removeItem("oiwg_state"); }catch(e){}
  S.user=null; S.ans={}; S.uploads=null; S.day=1; S.lilDone=false; S.devMode=false;
  S.plans={}; S.uploadsBySlot=null; S.goals=null; S.activeGoal=1; S._uploadsOwner=null; S.witnesses=null;
  /* Drop miss-handling caches too, so the next account can't inherit them. */
  S.gapNotes=null; S.coach=null; S._cleared=false; S._reentryConsumed=false;
  S._runResolved=false; S.uploadBlocked=false;
  try{ localStorage.removeItem("oiwg_coach"); }catch(e){}
  if(typeof closeProfile==="function"){ try{ closeProfile(); }catch(e){} }
  if(typeof showToast==="function") showToast("Logged out. Your challenge is safe, sign back in anytime.","success",4000);
  goTo("land");
}

async function attemptSignIn(){
  trackEvent("sign_in_attempt");
  const input=el("signin-email")?.value?.trim();
  const msg=el("signin-msg");
  const btn=el("signin-btn");
  const resultsDiv=el("signin-results");
  if(resultsDiv)resultsDiv.style.display="none";
  if(!input||input.length<2){msg.textContent="Enter your email or full name";msg.style.color="#d9503a";return;}

  if(!sb){msg.textContent="Database not connected. Clear your browser data and start fresh.";msg.style.color="#d9503a";return;}

  btn.disabled=true;btn.textContent="Looking up...";
  msg.textContent="";
  try{
    const isEmail=input.includes("@");
    let rows=[];
    if(isEmail){
      const {data}=await sb.from("challengers").select("*").eq("email",input).order("created_at",{ascending:false}).limit(5);
      rows=data||[];
    }else{
      const {data}=await sb.from("challengers").select("*").ilike("name",`%${input}%`).order("created_at",{ascending:false}).limit(5);
      rows=data||[];
    }

    const paid=rows.filter(r=>r.payment_status==="paid"||r.payment_status==="free");
    if(paid.length===0){
      const hint=rows.length>0?"We found your profile but no paid challenge yet. Start a new one from the homepage.":"No challenge found. Check your spelling or start a new one.";
      msg.textContent=hint;msg.style.color="#d9503a";
      btn.disabled=false;btn.textContent="Find My Challenge →";
      return;
    }
    if(paid.length===1){
      await _restoreSession(paid[0]);
      return;
    }
    _showSignInPicker(paid);
    btn.disabled=false;btn.textContent="Find My Challenge →";
  }catch(e){
    console.error("Sign in error:",e);
    msg.textContent="Something went wrong. Try again.";
    msg.style.color="#d9503a";
    btn.disabled=false;btn.textContent="Find My Challenge →";
  }
}

function _showSignInPicker(rows){
  const div=el("signin-results");
  if(!div)return;
  const msg=el("signin-msg");
  if(msg){msg.textContent="Multiple challenges found. Pick yours:";msg.style.color="#b0b0b0";}
  div.innerHTML=rows.map((r,i)=>{
    const d=r.duration||15;
    const goal=(r.goal_summary||r.goal_raw||"").substring(0,50);
    const date=new Date(r.created_at).toLocaleDateString();
    return `<button onclick="_pickSignInResult(${i})" style="width:100%;text-align:left;padding:10px 12px;margin-bottom:6px;background:#1a1a1a;border:1px solid #333;border-radius:8px;color:#fff;cursor:pointer;font-size:13px"><strong>${r.name||"Challenger"}</strong> · ${d}-day<br><span style="color:#888;font-size:11px">${goal}${goal.length>=50?"…":""} · Started ${date}</span></button>`;
  }).join("");
  div.style.display="block";
  div._rows=rows;
}

async function _pickSignInResult(idx){
  const div=el("signin-results");
  const rows=div?._rows;
  if(!rows||!rows[idx])return;
  div.style.display="none";
  const btn=el("signin-btn");
  if(btn){btn.disabled=true;btn.textContent="Restoring...";}
  await _restoreSession(rows[idx]);
}

async function _restoreSession(data){
  const msg=el("signin-msg");
  const btn=el("signin-btn");
  try{
    const dur=data.duration||15;
    /* Normalize both dates to midnight before diffing, identical to calcDay(),
       so the current day doesn't shift by ±1 between sign-in and the next
       reload (which recomputes it via calcDay). */
    const startDate=new Date(data.start_date); startDate.setHours(0,0,0,0);
    const now=new Date(); now.setHours(0,0,0,0);
    const curDay=Math.min(Math.max(Math.floor((now-startDate)/(1000*60*60*24))+1,1),dur);

    const {data:uploads}=await sb.from("uploads").select("*").eq("challenger_id",data.id).order("day_number",{ascending:true});
    const uploadArr=Array(dur).fill(null);
    (uploads||[]).forEach(u=>{
      if(u.day_number>=1&&u.day_number<=dur){
        uploadArr[u.day_number-1]={note:u.note,hasFile:!!u.file_url,fileName:u.file_name,fileUrl:u.file_url||null,proofType:u.proof_type,link:u.link_url,behavior:u.behavior_answer,hasVoice:!!u.voice_url,voiceUrl:u.voice_url||null,reviewNote:u.review_note||null};
      }
    });

    const {data:energyData}=await sb.from("energy_logs").select("*").eq("challenger_id",data.id);
    const energyLog={};
    (energyData||[]).forEach(e=>{energyLog[e.day_number]={type:e.log_type,value:e.value};});

    const {data:planData}=await sb.from("daily_plans").select("*").eq("challenger_id",data.id);
    const plans={};
    (planData||[]).forEach(p=>{plans[p.day_number]={mainStep:p.main_step,subSteps:p.sub_steps||[],aiAssisted:p.ai_assisted,skipped:p.skipped};});

    S.user={
      name:data.name,email:data.email,phone:data.phone,photo:data.photo_url,
      answers:{goal:data.goal_raw,goalSummary:data.goal_summary,proof:data.proof_description,proofMethods:data.proof_methods||[],proofType:data.proof_type,threat:data.threat},
      sig:data.signature,startDate:data.start_date,duration:dur,
      paymentRef:data.payment_ref,paymentStatus:data.payment_status,
      amountPaid:data.amount_paid,accessCode:data.access_code,
      timezone:data.timezone||null,
      witnessesEnabled:data.witnesses_enabled===true,
      roundStatus:data.round_status||"active",
      completedOn:data.completed_on||null,
      completionRequestedAt:data.completion_requested_at||null,
      supabaseId:data.id,energyLog,genieMessages:[]
    };
    S.uploads=uploadArr;
    /* Tag these freshly-loaded uploads as owned by the signed-in account so a
       later resume can't confuse them with a different account's cache. */
    S._uploadsOwner=data.id;
    S.uploadsBySlot=null;
    /* Miss state is per-account — drop any prior account's cached gap notes,
       coach and clearance so the fresh session recomputes from this user. */
    S.gapNotes=null;
    S.coach=null;
    S._cleared=false;
    S._reentryConsumed=false;
    S._runResolved=false;
    S._gateGap=null;
    S._lockGap=null;
    S.uploadBlocked=false;
    S.plans=plans;
    S.day=curDay;
    S.ans=S.user.answers;
    saveState();
    trackEvent("sign_in_success",{method:data.email?"email":"name"});

    el("signin-mod").classList.remove("show");
    if(isChallengeComplete()){
      _markCompleted();
      goTo("d15");
    } else {
      goTo("dash");
    }
  }catch(e){
    console.error("Restore error:",e);
    if(msg){msg.textContent="Failed to restore your session. Try again.";msg.style.color="#d9503a";}
    if(btn){btn.disabled=false;btn.textContent="Find My Challenge →";}
  }
}


/* ── PUSH NOTIFICATIONS ─────────────────────────────────── */
function urlBase64ToUint8Array(base64String){
  const padding="=".repeat((4-base64String.length%4)%4);
  const base64=(base64String+padding).replace(/-/g,"+").replace(/_/g,"/");
  const raw=atob(base64);
  return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)));
}

function _pushSupported(){
  return "serviceWorker" in navigator && "PushManager" in window;
}

async function initPushNotifications(){
  if(!_pushSupported()||!S.user?.supabaseId)return;
  try{
    const reg=await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    let sub=await reg.pushManager.getSubscription();
    if(sub){
      await _syncPushSub(sub);
      return;
    }
    if(Notification.permission==="granted"){
      sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});
      await _syncPushSub(sub);
      return;
    }
    if(Notification.permission==="denied")return;
    try{
      const perm=await Notification.requestPermission();
      if(perm==="granted"){
        sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});
        await _syncPushSub(sub);
        return;
      }
    }catch(e){
      setTimeout(()=>_showPushPrompt(),1500);
    }
  }catch(e){console.warn("Push init:",e);}
}

async function _subscribePush(){
  if(!_pushSupported())return false;
  try{
    const perm=await Notification.requestPermission();
    if(perm!=="granted")return false;
    const reg=await navigator.serviceWorker.ready;
    let sub=await reg.pushManager.getSubscription();
    if(!sub){
      sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});
    }
    await _syncPushSub(sub);
    return true;
  }catch(e){console.warn("Push subscribe:",e);return false;}
}

async function _syncPushSub(sub){
  if(!sb||!S.user?.supabaseId||!sub)return;
  const k=sub.toJSON().keys||{};
  await sb.from("push_subscriptions").upsert({
    challenger_id:S.user.supabaseId,
    role:"challenger",
    endpoint:sub.endpoint,
    p256dh:k.p256dh||"",
    auth:k.auth||"",
    is_active:true
  },{onConflict:"endpoint,role",ignoreDuplicates:false});
}

async function initAdminPushNotifications(){
  if(!_pushSupported()||!sb)return;
  try{
    const reg=await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    let sub=await reg.pushManager.getSubscription();
    if(sub){
      await _syncAdminPushSub(sub);
      return;
    }
    if(Notification.permission==="granted"){
      sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});
      await _syncAdminPushSub(sub);
      return;
    }
    if(Notification.permission==="denied")return;
    if(Notification.permission==="default"){
      const perm=await Notification.requestPermission();
      if(perm==="granted"){
        sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});
        await _syncAdminPushSub(sub);
      }
    }
  }catch(e){console.warn("Admin push init:",e);}
}

async function _syncAdminPushSub(sub){
  if(!sb||!sub)return;
  const k=sub.toJSON().keys||{};
  await sb.from("push_subscriptions").upsert({
    challenger_id:null,
    role:"admin",
    endpoint:sub.endpoint,
    p256dh:k.p256dh||"",
    auth:k.auth||"",
    is_active:true
  },{onConflict:"endpoint,role",ignoreDuplicates:false});
}

async function _enableAdminPush(){
  if(!_pushSupported())return;
  try{
    const perm=await Notification.requestPermission();
    if(perm==="granted"){
      const reg=await navigator.serviceWorker.ready;
      let sub=await reg.pushManager.getSubscription();
      if(!sub) sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});
      await _syncAdminPushSub(sub);
    }
    if(typeof renderAdminSettings==="function") renderAdminSettings();
  }catch(e){console.warn("Enable admin push:",e);}
}

function _showPushPrompt(){
  if(document.getElementById("push-prompt"))return;
  const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone=window.navigator.standalone||window.matchMedia("(display-mode: standalone)").matches;
  const banner=document.createElement("div");
  banner.id="push-prompt";
  banner.style.cssText="position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#1a1a1a;border:1px solid rgba(196,154,28,.3);color:#e0e0e0;font-size:13px;padding:16px 18px;border-radius:14px;z-index:9999;max-width:320px;width:calc(100% - 32px);text-align:center;box-shadow:0 8px 30px #0008;animation:popIn .25s ease";
  if(isIOS&&!isStandalone){
    banner.innerHTML=`<p style="font-weight:700;color:#c49a1c;margin-bottom:6px">Enable Notifications</p>
      <p style="font-size:12px;color:#999;line-height:1.5;margin-bottom:12px">To get reminders and updates, add this app to your Home Screen: tap <strong style="color:#ddd">Share</strong> → <strong style="color:#ddd">Add to Home Screen</strong></p>
      <button onclick="this.parentElement.remove()" style="padding:8px 20px;border-radius:8px;background:#c49a1c;border:none;color:#000;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit">Got it</button>`;
  }else{
    banner.innerHTML=`<p style="font-weight:700;color:#c49a1c;margin-bottom:6px">Enable Notifications</p>
      <p style="font-size:12px;color:#999;line-height:1.5;margin-bottom:12px">Genie needs to send you daily reminders, reviews, and updates. Tap below to enable.</p>
      <button onclick="_acceptPushPrompt()" style="padding:10px 28px;border-radius:8px;background:#c49a1c;border:none;color:#000;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit">Enable Notifications</button>`;
  }
  document.body.appendChild(banner);
}

async function _acceptPushPrompt(){
  const banner=document.getElementById("push-prompt");
  if(banner) banner.remove();
  const ok=await _subscribePush();
  if(ok){
    showToast("Notifications enabled","success");
    if(typeof _renderNotifToggle==="function") _renderNotifToggle();
  }else if(Notification.permission==="denied"){
    showToast("Blocked by browser. Check your browser's notification settings","error",5000);
  }
}

async function triggerPush(challengerId,title,body){
  if(typeof adminFetch!=="function"||!getAdminToken())return;
  try{
    await adminFetch("send_push",{push_type:"personal",challenger_id:challengerId,title,body:body.slice(0,120)});
  }catch(e){}
}

async function triggerPushBroadcast(title,body){
  if(typeof adminFetch!=="function"||!getAdminToken())return;
  try{
    await adminFetch("send_push",{push_type:"broadcast",title,body:body.slice(0,120)});
  }catch(e){}
}

/* Admin: Send feedback to a specific challenger */
async function sendFBLive(uid){
  const ta=el("fb-ta-"+uid);if(!ta||!ta.value.trim())return;
  const msg=ta.value.trim();
  const u=getAM().find(x=>x.id===uid);
  let sent=false;
  try{
    await adminFetch("send_message",{challenger_id:uid,message:msg});
    sent=true;
  }catch(e){}
  if(S.user&&S.user.supabaseId===uid&&typeof sendGenieMessage==="function"){sendGenieMessage(msg);}
  if(sent){triggerPush(uid,"Message from Genie 💬",msg);}
  el("fb-area-"+uid).innerHTML=`<div style="padding:10px 12px;background:rgba(77,201,138,.07);border:1px solid rgba(77,201,138,.22);border-radius:8px"><p class="ok" style="font-size:12px">${sent?"✓ Message sent to "+(u?.name||"challenger"):"⚠ Could not send"}</p></div>`;
  ta.value="";
}

/* Admin: Broadcast message to all active challengers */
async function broadcastMessage(){
  const ta=el("broadcast-ta");if(!ta||!ta.value.trim())return;
  const msg=ta.value.trim();
  const btn=el("broadcast-btn");
  btn.disabled=true;btn.textContent="Sending...";
  let sent=0;
  for(const u of getAM()){
    try{
      await adminFetch("send_message",{challenger_id:u.id,message:msg});
      sent++;
    }catch(e){}
  }
  btn.disabled=false;btn.textContent="Broadcast to All";
  if(sent>0){triggerPushBroadcast("Message from Genie 💬",msg);}
  ta.value="";
  el("broadcast-status").innerHTML=`<p class="ok" style="font-size:12px;margin-top:8px">✓ Sent to ${sent} challenger${sent!==1?"s":""}</p>`;
  setTimeout(()=>{const s=el("broadcast-status");if(s)s.innerHTML="";},3000);
}


