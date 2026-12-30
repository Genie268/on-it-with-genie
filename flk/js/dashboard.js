/* made by tools/make-flockr.py from js/dashboard.js */
/* ── TRANSITION SCREEN ── */
function renderTransition(){
  const u=S.user;
  const dur=u.duration||28;
  const msg=el("genie-transition-msg");
  if(u._lateSignup){
    msg.textContent=`${u.name}, the commitment is signed. It's late, so your challenge starts tomorrow morning. Rest up — Day 1 begins first thing.`;
    delete u._lateSignup;
    saveState();
  } else {
    msg.textContent=`${u.name}, the commitment is signed. I'm watching. The only thing that matters now is what you upload today, and every day after it for the next ${dur} days.`;
  }
}


/* ── DASHBOARD ── */
function renderDash(){
  if(!S.user)return;
  const dur0=(typeof S.user.duration==="number"&&S.user.duration>0)?S.user.duration:15;
  /* Defensively backfill anything a half-restored session might be missing
     so we never throw out of here — throwing here was bouncing paid users
     to the recovery screen or leaving the dashboard half-rendered. */
  if(!S.user.answers||typeof S.user.answers!=="object") S.user.answers={};
  if(!Array.isArray(S.uploads)) S.uploads=Array(dur0).fill(null);
  /* Extend the uploads array if it's shorter than the duration so renderGrid
     can iterate the full window even when localStorage holds a stale length. */
  while(S.uploads.length<dur0) S.uploads.push(null);
  if(!S.plans||typeof S.plans!=="object") S.plans={};
  /* The challenge is FINISHED when the day window elapses — whether or not
     the 80% bar was cleared (that's a result shown on the finish screen, not
     a gate). Gating completion on bothGoalsComplete() used to strand a
     multi-goal user who ran out of days below the bar on the dashboard
     forever, and disagreed with the resume path (which uses the time check
     alone). Both paths now agree: time elapsed → finish screen. */
  /* An early-completed or ended round is NOT sent to the time-based finish
     screen when its original window elapses. It stays on its clean closed
     dashboard (medal + neutral days). */
  const _closedRound=(typeof isRoundClosed==="function")&&isRoundClosed();
  /* A finished member can choose to look back at their dashboard from the
     proof card. That view is read-only and lasts for this session only. */
  const _finishedView=!!S._viewFinishedDash && isChallengeComplete() && !_closedRound;
  if(isChallengeComplete() && !_closedRound && !_finishedView){
    if(typeof _markCompleted==="function") _markCompleted();
    _activateScreen("d15");
    return;
  }
  calcDay();
  /* Every day is in the past once the window closes: no NOW tile, and any
     empty day reads as missed. */
  if(_finishedView) S.day=getDur()+1;
  /* Early completion sits in front of everything: it may show the medal grid,
     the congratulations modal, or the closed state. When the round is closed,
     miss handling is skipped entirely (a finished member is never gated). */
  try{ if(typeof renderCompletionState==="function") renderCompletionState(); }catch(e){ console.warn("renderCompletionState failed:",e); }
  /* Miss handling sits in FRONT of the upload: it may gate or lock the
     dashboard before anything else renders. It never rewrites the upload
     flow, only decides whether forward motion is open. */
  if(_finishedView){ _renderFinishedBanner(); }
  /* Finished and closed profiles skip miss handling, which is where reopened
     days normally load. Load them here so a reactivated profile can upload. */
  if((_finishedView||_closedRound) && typeof _refreshReopenedDays==="function") _refreshReopenedDays(S.user.supabaseId);
  else try{ if(typeof renderMissState==="function" && !(typeof isRoundClosed==="function"&&isRoundClosed())) renderMissState(); }catch(e){ console.warn("renderMissState failed:",e); }
  try{ if(typeof renderGoalBar==="function") renderGoalBar(); }catch(e){ console.warn("renderGoalBar failed:",e); }
  const u=S.user,d=S.day;
  const dur=u.duration||28;
  const ans=u.answers||{};
  const dbg=el("day-bdg"); if(dbg) dbg.textContent=_finishedView?`Finished · ${dur} days`:`Day ${d} / ${dur}`;
  const gl=el("grid-lbl"); if(gl) gl.textContent=`${dur}-DAY GRID`;
  const uc=el("dash-user-circle");
  if(uc){
    if(u.photo){uc.innerHTML=`<img src="${u.photo}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;uc.style.background="none";}
    else{uc.textContent=u.name?u.name[0].toUpperCase():"?";}
  }
  const un=el("dash-user-name"); if(un) un.textContent=u.name||"Challenger";
  const goalDisplay=ans.goalSummary||ans.goal||"Your goal";
  /* Streak — consecutive uploads ending at today */
  let sk=0;for(let i=S.day-1;i>=0;i--){if(S.uploads[i])sk++;else break;}
  const skColor=sk>0?"#E2492A":"#3a3a3a";
  const skText=sk===0?"No streak yet":sk===1?"1 day streak":`${sk} day streak`;
  /* The goals module owns the goal card (cover + switcher). If it isn't
     ready yet, fall through to the classic card below. */
  let _goalCardDone=false;
  try{ if(typeof renderGoalCard==="function") _goalCardDone=renderGoalCard(); }catch(e){ console.warn("renderGoalCard failed:",e); }
  const gc=el("goal-c");
  if(gc && !_goalCardDone){ gc.className="card mb10"; gc.removeAttribute("style"); }
  if(gc && !_goalCardDone) gc.innerHTML=`<span class="lbl">CURRENT GOAL</span><p style="font-size:15px;font-weight:600;line-height:1.5">${goalDisplay}</p><div class="row mt8" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><div class="row" style="gap:6px"><span class="tag">${(typeof PT!=="undefined"&&PT[ans.proofType])||"Proof"}</span><span class="muted" style="font-size:11px">${u.name||""}</span></div><span style="font-size:11px;font-weight:700;color:${skColor}">🔥 ${skText}</span></div>`;
  /* Each render section is isolated — one failing helper must not stop
     the rest of the dashboard from drawing. */
  const tries=_finishedView?[
    ["renderGrid",renderGrid],["showChatFab",showChatFab],
  ]:[
    ["renderGrid",renderGrid],["renderRecCard",renderRecCard],
    ["renderPlanArea",renderPlanArea],["showChatFab",showChatFab],
    ["updateUpBtn",updateUpBtn],["renderCoachNotes",renderCoachNotes],
  ];
  if(_finishedView){
    /* Nothing to plan or upload today. Clear anything a previous render left. */
    const ub=el("up-btn"); if(ub) ub.style.display="none";
    ["plan-area","coach-notes","rec-c"].forEach(id=>{ const x=el(id); if(x) x.innerHTML=""; });
    const cb=el("call-day-banner"); if(cb) cb.style.display="none";
  }
  for(const [name,fn] of tries){
    try{ fn(); }catch(e){ console.warn("renderDash:",name,"failed:",e); }
  }
  try{ updateMsgBadge(); }catch(e){}
  try{ initPushNotifications(); }catch(e){}
  try{ if(typeof startChallengerPoll==="function") startChallengerPoll(); }catch(e){}
  try{ if(typeof startHeartbeat==="function") startHeartbeat(); }catch(e){}
  try{ if(!_chatRenderedOnce){_chatRenderedOnce=true;renderChat();} }catch(e){}
  try{ _check2ndVisitPush(); }catch(e){}
  const dnr=el("day-nav-row");
  if(dnr){
    if(S.devMode){dnr.style.display="flex";const sl=el("sim-l");if(sl)sl.textContent=`Sim day ${d}`;const pb=el("prev-b");if(pb)pb.disabled=d===1;const nb=el("next-b");if(nb)nb.disabled=d===getDur();}
    else{dnr.style.display="none";}
  }
  /* Call day reminder — shown inline, never blocks upload */
  const callReminderEl=el("call-day-banner");
  if(callReminderEl && !_finishedView){
    const isTodayCallDay=(typeof CALL_DAYS!=="undefined"?(CALL_DAYS[dur]||[]):[]).includes(d);
    callReminderEl.style.display=isTodayCallDay?"block":"none";
  }
  /* Call day banner link */
  const callLinkEl=el("call-day-link");
  if(callLinkEl) callLinkEl.href=(typeof CALENDLY_URL!=="undefined"?CALENDLY_URL:"")||"#";
  /* First-timer walkthrough (no overlay gate) */
  if(S.uploads.every(v=>!v)&&!S.devMode){
    const wtKey="flk_wt_"+S.user.startDate;
    if(!localStorage.getItem(wtKey)){
      localStorage.setItem(wtKey,"1");
      try{setTimeout(fireConfetti,600);}catch(e){}
      setTimeout(()=>{try{showWalkthrough(wtKey);}catch(e){}},2200);
    }
  }
}

/* ── FINISHED DASHBOARD (opened from the proof card) ── */
function openFinishedDash(){
  S._viewFinishedDash=true;
  goTo("dash");
}
function backToProofCard(){
  S._viewFinishedDash=false;
  _activateScreen("d15");
}
function _renderFinishedBanner(){
  const cont=el("miss-gate");
  S.uploadBlocked=false;
  if(!cont) return;
  cont.innerHTML=`<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;border-radius:10px;background:rgba(226,73,42,.06);border:1px solid rgba(226,73,42,.22);margin-bottom:10px">
    <p style="font-size:13px;font-weight:700;color:#e8e8e8;margin:0">Challenge finished. This is your record.</p>
    <button onclick="backToProofCard()" style="background:none;border:none;color:#E2492A;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;flex-shrink:0;padding:0">Proof card →</button>
  </div>`;
}

async function renderCoachNotes(){
  const cn=el("coach-notes");
  if(!cn||!S.user)return;
  const u=S.user,d=S.day,dur=getDur();
  const up=S.uploads.filter(v=>!!v).length;
  const mid=Math.ceil(dur/2);
  const near=dur-2>mid?dur-2:null;
  
  /* Genie speaks at milestones — fixed early-stage days + duration-relative ones */
  const genieNotes={};
  genieNotes[1]=`The commitment is signed. The only thing that matters now is whether you upload today.`;
  if(dur>=2) genieNotes[2]=`Day 2. The novelty's gone. This is where it starts being work.`;
  if(dur>=3) genieNotes[3]=`Three uploads. That's a pattern. Don't break it now.`;
  if(dur>=7&&mid!==7&&(near||0)!==7&&dur!==7) genieNotes[7]=`One week in. The baseline is set. Keep raising it.`;
  if(dur>=21&&mid!==21&&(near||0)!==21&&dur!==21) genieNotes[21]=`Three weeks. Research says this is where habits actually take. You're proof.`;
  if(mid>3) genieNotes[mid]=`Halfway. Most people quit right around here. That's the real test: showing up when it stops feeling new.`;
  if(near&&near>mid) genieNotes[near]=`${near} days of evidence. You have proven something. ${dur-near} day${dur-near===1?"":"s"} left.`;
  genieNotes[dur]=`${dur} days done. Whatever happens next, you now know you can execute.`;
  
  if(genieNotes[d]){
    cn.innerHTML=`<div class="card mb10" style="border-color:rgba(226,73,42,.15);background:rgba(226,73,42,.03)">
      <div class="row" style="gap:10px">
        <div style="width:28px;height:28px;border-radius:7px;background:#E2492A;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:12px;color:#000;flex-shrink:0">G</div>
        <div style="flex:1"><span style="font-size:9px;font-weight:700;letter-spacing:.06em;color:#E2492A;display:block;margin-bottom:3px">FROM GENIE</span><p style="font-size:13px;line-height:1.7">${genieNotes[d]}</p></div>
      </div>
    </div>`;
    return;
  }
  
  /* Lil nudge on non-milestone days when not yet uploaded */
  if(S.uploads[d-1]){cn.innerHTML="";return;}
  cn.innerHTML=`<div class="card mb10" style="border-color:rgba(226,73,42,.1)">
    <div class="row" style="gap:10px">
      <div style="width:28px;height:28px;border-radius:7px;background:rgba(226,73,42,.1);border:1px solid rgba(226,73,42,.2);display:flex;align-items:center;justify-content:center;font-size:11px;color:#E2492A;flex-shrink:0">✦</div>
      <div class="row" style="gap:8px;flex:1">${spn()}<span class="muted" style="font-size:13px">Thinking...</span></div>
    </div>
  </div>`;
  const recContext=u.recovery&&u.recovery.length>0?`\nRecovery insight: "${u.recovery[u.recovery.length-1].text}"`:"";
  const prompt=`One sentence only. Max 12 words. Sharp, direct. Name their threat or goal. No filler.\n\nGoal: "${u.answers.goal}"\nThreat: "${u.answers.threat||"unknown"}"\nDay: ${d}/${dur}${recContext}`;
  let msg=await lil(prompt,80);
  if(!msg) msg=FB.nudge(u.answers.goal,u.answers.threat||"what you described",d);
  cn.innerHTML=`<div class="card mb10" style="border-color:rgba(226,73,42,.1)">
    <div class="row" style="gap:10px">
      <div style="width:28px;height:28px;border-radius:7px;background:rgba(226,73,42,.1);border:1px solid rgba(226,73,42,.2);display:flex;align-items:center;justify-content:center;font-size:11px;color:#E2492A;flex-shrink:0">✦</div>
      <p style="font-size:13px;line-height:1.7;flex:1">${msg}</p>
    </div>
  </div>`;
}

function renderGrid(){
  /* Proof-mosaic grid (goals module). Falls back to the classic grid. */
  try{ if(typeof renderGoalGrid==="function" && renderGoalGrid()) return; }
  catch(e){ console.warn("renderGoalGrid failed, using classic grid:",e); }
  const g=el("d-grid"); g.innerHTML="";
  const dur=getDur();
  const callDays=CALL_DAYS[dur]||[];
  for(let i=0;i<dur;i++){
    const d=i+1,isUp=!!S.uploads[i],isT=d===S.day,isF=d>S.day,isM=d<S.day&&!isUp;
    /* Early completion overrides the normal rules: medal on the completion
       day, neutral closed days after it, never a miss. */
    if(typeof completionDayState==="function" && completionDayState(d)){
      const cc=document.createElement("div");
      paintCompletionCell(cc,d);
      g.appendChild(cc);
      continue;
    }
    const isCall=callDays.includes(d);
    const isRO=isM&&typeof isDayReopened==="function"&&isDayReopened(d);
    let cls="dc",ds="";
    if(isUp){cls+=" up";ds="✓";}
    else if(isT){cls+=" tod";ds="NOW";}
    else if(isRO){cls+=" ro";ds="OPEN";}
    else if(isM){cls+=" ms";ds="-";}
    else if(isF)cls+=" ft";
    if(isCall)cls+=" call-day";
    const c=document.createElement("div");
    c.className=cls;
    c.style.position="relative";
    let inner=`<span class="dn">D${d}</span>${ds?`<span class="ds">${ds}</span>`:""}`;
    if(isCall) inner+=`<span class="call-icon-anim" style="position:absolute;top:-2px;right:-2px;width:13px;height:13px;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:50%;opacity:0;animation:callIconPop .4s ease 2s forwards"><svg width="7" height="7" viewBox="0 0 24 24" fill="#111" stroke="none"><path d="M20.01 15.38c-1.23 0-2.42-.2-3.53-.56a.977.977 0 00-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99z"/></svg></span>`;
    c.innerHTML=inner;
    if(isT&&!isUp)c.onclick=openMod;
    if(isRO){const dd=d;c.onclick=()=>openReopenedMod(dd);}
    else if(isM){const dd=d;c.onclick=()=>_showGapNote(dd);c.style.cursor="pointer";}
    if(isUp){const idx=i;c.onclick=()=>openViewMod(idx);c.style.cursor="pointer";}
    if(isCall&&isF){c.onclick=()=>openCallModal(d);c.style.cursor="pointer";}
    g.appendChild(c);
  }
}


function renderRecCard(){
  /* Recovery Round has been removed. Miss handling (miss.js) now owns the
     miss experience via the gate and the lock. Keep the container empty. */
  const rc=el("rec-c");
  if(rc) rc.innerHTML="";
}

function updateUpBtn(){
  const btn=el("up-btn"),done=!!S.uploads[S.day-1];
  /* A closed round (early completion or ended) has nothing left to upload.
     Hide the button entirely so the closed state reads clean. */
  if(typeof isRoundClosed==="function" && isRoundClosed()){
    btn.style.display="none";
    return;
  }
  btn.style.display="";
  /* While a gate or lock is open, forward motion is blocked. The gate's own
     Continue button (or contacting Genie on the lock) is the only way past it. */
  if(S.uploadBlocked){
    btn.disabled=true;
    btn.classList.remove("up-btn-glow");
    btn.textContent=`Upload Day ${S.day} Proof ↑`;
    btn.onclick=null;
    return;
  }
  if(done){
    btn.textContent=`View / Edit Day ${S.day} ✓`;
    btn.disabled=false;
    btn.classList.remove("up-btn-glow");
    btn.onclick=()=>openViewMod(S.day-1);
  }else{
    const plan=S.plans[S.day];
    const planAllDone=plan&&plan.subSteps&&plan.subSteps.length&&plan.subSteps.every(s=>s.done);
    if(planAllDone){
      btn.textContent=`Upload Day ${S.day} Proof ↑ Plan complete`;
      btn.classList.add("up-btn-glow");
    }else{
      btn.textContent=`Upload Day ${S.day} Proof ↑`;
      btn.classList.remove("up-btn-glow");
    }
    btn.disabled=false;
    btn.onclick=openMod;
  }
}

function _updateUpBtnForPlanComplete(){
  const btn=el("up-btn");if(!btn)return;
  const done=!!S.uploads[S.day-1];
  if(done)return;
  btn.textContent=`Upload Day ${S.day} Proof ↑ Plan complete`;
  btn.classList.add("up-btn-glow");
}

function chDay(dir){ S.day=Math.min(getDur(),Math.max(1,S.day+dir)); S.lilDone=false; renderDash(); }


/* ── COMPLETION SCREEN ── */
/* A profile the coach reactivated lands on its dashboard (once per visit),
   where the reopened days can be uploaded. No wording mentions it. */
async function _routeIfReactivated(){
  if(S._reactivationRouted || !S.user) return;
  S._reactivationRouted=true;
  if(typeof _refreshReopenedDays==="function") await _refreshReopenedDays(S.user.supabaseId);
  const onD15=document.getElementById("s-d15")?.classList.contains("active");
  if(S.user.reactivated && onD15) openFinishedDash();
}

async function initD15(){
  _routeIfReactivated();
  const u=S.user;
  const dur=getDur();
  const uploads=S.uploads.filter(v=>!!v).length;
  let streak=0;for(let i=dur-1;i>=0;i--){if(S.uploads[i])streak++;else break;}
  el("pf-dur-lbl").textContent=`${dur} DAYS COMPLETE`;
  el("pf-lbl").textContent=`PROOF OF EXECUTION · ${(u?.name||"").toUpperCase()}`;
  el("pf-days").textContent=dur;
  el("pf-uploads").textContent=uploads;
  el("pf-streak").textContent=streak;
  el("pf-goal").textContent=`Goal: "${u.answers.goal}"`;
  /* User photo on proof card */
  const pfUser=el("pf-user-photo");
  if(u.photo){pfUser.innerHTML=`<img src="${u.photo}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;pfUser.style.background="none";}
  else{pfUser.textContent=u.name?u.name[0].toUpperCase():"?";}
  el("pf-txt").innerHTML=`<div class="row" style="gap:10px">${spn()}<span class="muted" style="font-size:13px">Lil is writing your summary...</span></div>`;
  const journey=buildJourneyNarrative();
  const planStats=_buildPlanStats();
  const proofPrompt=`Write ONE sentence, max 18 words, about what this person proved through action. Use "you" not their name. Don't repeat their goal words. Be specific about the character trait or capability they demonstrated. No fluff, no cliches.${journey?`\n\nJourney context: ${journey}`:""}\n\nGoal: "${u.answers.goal}"`;
  const pf=await lil(proofPrompt,80);
  let finalText=pf||FB.proof(u.name,u.answers.goal);
  if(journey) finalText+=`<br><br><span style="font-size:12px;color:#888;line-height:1.7">${journey}</span>`;
  if(planStats) finalText+=`<br><span style="font-size:12px;color:#888;line-height:1.7">${planStats}</span>`;
  el("pf-txt").innerHTML=finalText;
}
function _buildPlanStats(){
  if(!S.plans)return"";
  const days=Object.keys(S.plans).filter(k=>S.plans[k].mainStep&&!S.plans[k].skipped);
  if(!days.length)return"";
  const dur=getDur();
  const plannedDays=days.length;
  const uploadDaysWithPlan=days.filter(d=>S.uploads[+d-1]).length;
  const uploadDaysWithoutPlan=S.uploads.filter((v,i)=>v!==null&&!days.includes(String(i+1))).length;
  const totalUploads=S.uploads.filter(v=>!!v).length;
  let s=`You planned ${plannedDays} out of ${dur} days.`;
  if(plannedDays>=3&&totalUploads>0){
    const planRate=Math.round(uploadDaysWithPlan/plannedDays*100);
    const noPlanDays=dur-plannedDays;
    const noPlanRate=noPlanDays>0?Math.round(uploadDaysWithoutPlan/noPlanDays*100):0;
    if(planRate>noPlanRate) s+=` On days you planned, you uploaded ${planRate}% of the time vs ${noPlanRate}% when you didn't.`;
  }
  return s;
}




/* ── DAILY PLANNING ── */
function _todayPlan(){return S.plans[S.day]||null;}
var _planCollapsed=false;
var _planAutoCollapseScheduled=false;

/* Plan is rendered inline in the plan-area div (above goal card) — no modal overlay.
   These helpers write directly to that container so the dashboard remains visible
   and scrollable while the prompt sits at the top. */
function _writePlanArea(html){
  _closePlanOverlay();
  const area=el("plan-area");
  if(area) area.innerHTML=html;
}

function _closePlanOverlay(){
  const ov=document.getElementById("plan-overlay");
  if(ov)ov.remove();
}

function renderPlanArea(){
  const area=el("plan-area");if(!area)return;
  if(!S.user||!S.uploads)return;
  const d=S.day;
  const p=_todayPlan();
  if(p&&p.skipped){area.innerHTML="";_closePlanOverlay();return;}
  if(p&&p.mainStep){_closePlanOverlay();_renderPlanSummary(area,p,d);return;}
  if(d===1&&S.uploads.every(v=>!v)&&!localStorage.getItem("flk_wt_"+S.user?.supabaseId)){area.innerHTML="";return;}
  _renderPlanPrompt(d);
}

function _renderPlanPrompt(d){
  const goal=S.user.answers?.goalSummary||S.user.answers?.goal||"your goal";
  const firstName=(S.user.name||"").split(" ")[0]||"";
  const yest=S.plans[d-1];
  const hasYesterday=yest&&yest.mainStep&&!yest.skipped;
  const goalShort=goal.length>52?goal.slice(0,52).trim()+"…":goal;
  _writePlanArea(`<div class="plan-prompt-card" id="plan-prompt-card">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:6px">
      <h3 style="font-size:17px;font-weight:700;line-height:1.35;margin:0;letter-spacing:-0.01em">What are you doing today${firstName?", "+firstName:""}?</h3>
      <button onclick="_skipPlan()" style="background:none;border:none;color:#666;font-size:11px;cursor:pointer;padding:2px 0;font-family:inherit;flex-shrink:0">Skip</button>
    </div>
    <p style="font-size:11px;color:#888;margin:0 0 12px">Day ${d} · toward <span style="color:#E2492A">${_esc(goalShort)}</span></p>
    <textarea id="plan-main-input" rows="2" placeholder="One thing. Make it specific." style="font-size:14px;width:100%;margin-bottom:10px"></textarea>
    <div style="display:flex;gap:8px;align-items:center">
      ${hasYesterday?`<button class="same-yesterday-btn" onclick="_fillFromYesterday()">↻ Same as yesterday</button>`:`<div style="flex:1"></div>`}
      <button class="bp" id="plan-continue-btn" style="${hasYesterday?"margin-left:auto;padding:9px 18px":"flex:1;padding:10px"};font-size:13px" onclick="_planStep2()">Continue →</button>
    </div>
  </div>`);
}

function _fillFromYesterday(){
  const d=S.day;
  const yest=S.plans[d-1];
  if(!yest||!yest.mainStep)return;
  const ta=el("plan-main-input");
  if(ta)ta.value=yest.mainStep;
  /* Store yesterday's sub-steps so _planStep2 can pre-fill them */
  S._yesterdaySubs=yest.subSteps||[];
  /* Auto-advance to step 2 */
  _planStep2();
}

function _planStep2(){
  const input=el("plan-main-input");
  const mainStep=(input?.value||"").trim();
  if(mainStep.length<10){input.style.border="1px solid #E0A030";input.placeholder="Tell me more. What exactly?";return;}
  _writePlanArea(`<div class="plan-prompt-card plan-prompt-card-step2">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <span class="lbl lbl-a m0">YOUR ONE THING</span>
      <button onclick="_backToPlanStep1('${_esc(mainStep)}')" style="background:none;border:none;color:#666;font-size:11px;cursor:pointer;padding:0;font-family:inherit">← Back</button>
    </div>
    <p style="font-size:14px;font-weight:600;margin-bottom:14px;color:#e8e8e8;line-height:1.5">${_esc(mainStep)}</p>
    <p style="font-size:12px;color:#888;margin-bottom:8px">Break it into three steps.</p>
    <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px">
      <input id="plan-s1" type="text" placeholder="Step 1" style="font-size:14px;padding:10px 12px">
      <input id="plan-s2" type="text" placeholder="Step 2" style="font-size:14px;padding:10px 12px">
      <input id="plan-s3" type="text" placeholder="Step 3" style="font-size:14px;padding:10px 12px">
    </div>
    <div style="display:flex;gap:8px">
      <button class="bg" style="flex:1;font-size:12px;padding:9px" onclick="_planAISuggest('${_esc(mainStep)}')" id="plan-ai-btn">Stuck? Suggest some</button>
      <button class="bp" style="flex:1;font-size:13px;padding:9px" onclick="_submitPlan('${_esc(mainStep)}')">Set plan</button>
    </div>
  </div>`);
  /* Pre-fill from yesterday if triggered by "Same as yesterday?" */
  if(S._yesterdaySubs&&S._yesterdaySubs.length){
    if(S._yesterdaySubs[0])el("plan-s1").value=S._yesterdaySubs[0].text||"";
    if(S._yesterdaySubs[1])el("plan-s2").value=S._yesterdaySubs[1].text||"";
    if(S._yesterdaySubs[2])el("plan-s3").value=S._yesterdaySubs[2].text||"";
    S._yesterdaySubs=null;
  }
  el("plan-s1")?.focus();
}

/* Escapes the single quote too — plan text is interpolated into single-quoted
   onclick="…('${_esc(text)}')" handlers, so an apostrophe (e.g. "I'm writing")
   would otherwise break the Back / Suggest / Set-plan buttons. */
function _esc(s){return(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}

async function _planAISuggest(mainStep){
  const btn=el("plan-ai-btn");if(!btn)return;
  btn.innerHTML=spn();btn.disabled=true;
  try{
    const goal=S.user.answers?.goalSummary||S.user.answers?.goal||"";
    const threat=S.user.answers?.threat||"";
    const prompt=`Goal: "${goal}"\nToday's main step: "${mainStep}"\nBiggest blocker: "${threat}"\n\nSuggest 3 specific, actionable sub-steps for today. Each starts with a verb. Doable in under 2 hours. Return ONLY 3 lines, numbered 1-3. Max 12 words each. No intro.`;
    const res=await lil(prompt,100);
    const lines=(res||"").split("\n").map(l=>l.replace(/^\d+[\.\)]\s*/,"").trim()).filter(l=>l.length>3);
    if(lines[0])el("plan-s1").value=lines[0];
    if(lines[1])el("plan-s2").value=lines[1];
    if(lines[2])el("plan-s3").value=lines[2];
    S._planAiUsed=true;
  }catch(e){}
  btn.textContent="Stuck? Get suggestions";btn.disabled=false;
}

function _submitPlan(mainStep){
  const s1=(el("plan-s1")?.value||"").trim();
  const s2=(el("plan-s2")?.value||"").trim();
  const s3=(el("plan-s3")?.value||"").trim();
  if(!s1||!s2||!s3){
    [el("plan-s1"),el("plan-s2"),el("plan-s3")].forEach(i=>{if(i&&!i.value.trim())i.style.border="1px solid #E0A030";});
    return;
  }
  const plan={mainStep,subSteps:[{text:s1,done:false},{text:s2,done:false},{text:s3,done:false}],aiAssisted:!!S._planAiUsed,skipped:false};
  S.plans[S.day]=plan;
  S._planAiUsed=false;
  _planCollapsed=false;
  saveState();
  syncPlanToSupabase(S.day,plan);
  _closePlanOverlay();
  const area=el("plan-area");
  area.innerHTML=`<div class="card mb10" style="text-align:center;padding:14px;font-size:13px;color:#E2492A;border:1px solid rgba(226,73,42,.2);background:rgba(226,73,42,.06);animation:heroFadeUp .3s ease forwards">Plan set. Now go do it.</div>`;
  setTimeout(()=>_renderPlanSummary(area,plan,S.day),1500);
}

function _backToPlanStep1(prevMain){
  _renderPlanPrompt(S.day);
  const ta=el("plan-main-input");
  if(ta&&prevMain){ta.value=prevMain;}
}

function _renderPlanSummary(area,plan,d){
  const done=plan.subSteps.filter(s=>s.done).length;
  const total=plan.subSteps.length;
  const allDone=done===total;
  if(_planCollapsed){
    area.innerHTML=`<div class="card mb10" style="border:1px solid rgba(226,73,42,.08);padding:10px 14px;cursor:pointer" onclick="_expandPlan()">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="font-size:12px;color:#888">Today's plan set &#10003;</span>
        <span style="font-size:10px;color:#5a5a5a">${done}/${total} done</span>
      </div>
    </div>`;
    return;
  }
  const dots=plan.subSteps.map(s=>`<div class="plan-progress-dot" style="background:${s.done?"#E2492A":"#1e1e1e"};${s.done?"box-shadow:0 0 4px rgba(226,73,42,.3)":""}"></div>`).join("");
  area.innerHTML=`<div class="card mb10${allDone?" plan-card-pulse":""}" id="plan-summary-card" style="border:1px solid ${allDone?"rgba(226,73,42,.4)":"rgba(226,73,42,.1)"};padding:14px;cursor:pointer" onclick="_planHeaderTap(event)">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <span style="font-size:10px;font-weight:700;letter-spacing:.08em;color:#5a5a5a">TODAY'S PLAN · DAY ${d}</span>
      <div style="display:flex;align-items:center;gap:6px">
        <div style="display:flex;gap:4px">${dots}</div>
        <span style="font-size:10px;color:${allDone?"#4dc98a":"#888"}">${done}/${total}</span>
      </div>
    </div>
    <p style="font-size:12px;color:#999;margin-bottom:10px">${_esc(plan.mainStep)}</p>
    ${plan.subSteps.map((s,i)=>`<div class="plan-step-row" id="plan-step-${i}" style="display:flex;align-items:center;gap:10px;padding:8px 4px;border-radius:6px;${i<total-1?"border-bottom:1px solid #1a1a1a":""}">
      <div onclick="_togglePlanStep(${i})" style="width:20px;height:20px;border-radius:5px;border:1.5px solid ${s.done?"#4dc98a":"#333"};background:${s.done?"rgba(77,201,138,.15)":"transparent"};cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:12px;color:#4dc98a">${s.done?"✓":""}</div>
      <span style="font-size:13px;color:${s.done?"#666":"#ccc"};${s.done?"text-decoration:line-through":""}">${_esc(s.text)}</span>
    </div>`).join("")}
    ${allDone?`<div style="text-align:center;margin-top:12px;animation:planNudgeFade .3s ease forwards">
      <p style="font-size:14px;color:#4dc98a;font-weight:700;margin-bottom:4px">All done!</p>
      <p class="plan-nudge" style="font-size:12px;color:#E2492A">Time to upload your proof.</p>
    </div>`:""}
  </div>`;
  if(allDone&&!_planAutoCollapseScheduled){
    _planAutoCollapseScheduled=true;
    setTimeout(()=>{_planAutoCollapseScheduled=false;_collapsePlan();},5000);
  }
}

function _planHeaderTap(e){
  if(e.target.closest(".plan-step-row"))return;
  _collapsePlan();
}

function _collapsePlan(){
  _planCollapsed=true;
  const area=el("plan-area");if(!area)return;
  const plan=_todayPlan();if(!plan)return;
  _renderPlanSummary(area,plan,S.day);
}

function _expandPlan(){
  _planCollapsed=false;
  const area=el("plan-area");if(!area)return;
  const plan=_todayPlan();if(!plan)return;
  _renderPlanSummary(area,plan,S.day);
}

function _togglePlanStep(idx){
  const plan=S.plans[S.day];if(!plan||!plan.subSteps[idx])return;
  const wasChecked=plan.subSteps[idx].done;
  plan.subSteps[idx].done=!plan.subSteps[idx].done;
  saveState();
  syncPlanToSupabase(S.day,plan);
  _renderPlanSummary(el("plan-area"),plan,S.day);
  /* Flash the toggled step row gold on check */
  if(!wasChecked){
    const row=document.getElementById("plan-step-"+idx);
    if(row){row.classList.add("flash");setTimeout(()=>row.classList.remove("flash"),300);}
  }
  /* If all 3 done, update upload button state */
  const allDone=plan.subSteps.every(s=>s.done);
  if(allDone) _updateUpBtnForPlanComplete();
}

function _skipPlan(){
  S.plans[S.day]={mainStep:"",subSteps:[],aiAssisted:false,skipped:true};
  saveState();
  syncPlanToSupabase(S.day,S.plans[S.day]);
  _closePlanOverlay();
  const area=el("plan-area");
  if(area) area.innerHTML="";
}


/* ── CALL DAY MODAL ── */
function openCallModal(day){
  const u=S.user;
  el("view-mod-dl").textContent=`DAY ${day} · CALL`;
  el("view-mod-body").innerHTML=`
    <div style="text-align:center;padding:12px 0">
      <div style="width:56px;height:56px;border-radius:50%;border:2px solid #E2492A;overflow:hidden;margin:0 auto 14px;background:#E2492A">
        <img class="genie-photo-img" src="" style="width:100%;height:100%;object-fit:cover;object-position:top;display:block">
      </div>
      <p style="font-size:15px;font-weight:700;margin-bottom:4px">Call Day with Genie</p>
      <p class="muted" style="font-size:12px;line-height:1.6;margin-bottom:16px">Day ${day} is your scheduled check-in. Book a time that works for you. Genie will be there.</p>
      <a href="${CALENDLY_URL}" target="_blank" style="display:inline-flex;align-items:center;gap:8px;background:#E2492A;color:#000;padding:12px 24px;border-radius:9px;font-size:14px;font-weight:700;text-decoration:none">Book Your Call →</a>
      <p class="muted" style="font-size:10px;margin-top:10px">You'll pick a time slot. Genie gets notified automatically.</p>
    </div>`;
  el("view-mod-actions").innerHTML=`<button class="bs" style="width:100%;padding:10px;font-size:13px" onclick="closeViewMod()">Close</button>`;
  el("view-mod").classList.add("show");
  setTimeout(setGeniePhotos,50);
}


/* ── JOURNEY NARRATIVE (for completion screen) ── */
function buildJourneyNarrative(){
  if(!S.user?.energyLog) return "";
  const log=S.user.energyLog;
  const entries=Object.keys(log).filter(k=>log[k].type!=="skip").sort((a,b)=>+a - +b);
  if(entries.length===0) return "";
  let narrative="";
  const lowEnergy=entries.filter(k=>log[k].type==="energy"&&log[k].value<=2);
  const highEnergy=entries.filter(k=>log[k].type==="energy"&&log[k].value>=4);
  const toughMoods=entries.filter(k=>log[k].type==="mood"&&["Tired","Anxious","Struggling"].includes(log[k].value));
  if(lowEnergy.length>0) narrative+=`On Day${lowEnergy.length>1?"s":""} ${lowEnergy.join(", ")} your energy was at rock bottom, but you still showed up. `;
  if(toughMoods.length>0) narrative+=`You logged "${toughMoods.map(k=>log[k].value).join(", ")}" and pushed through anyway. `;
  if(highEnergy.length>0) narrative+=`Days ${highEnergy.join(", ")}: that's where the fire was. `;
  const reflections=entries.filter(k=>log[k].type==="reflection");
  if(reflections.length>0) narrative+=`You named what almost stopped you: "${log[reflections[0]].value}." And you uploaded anyway.`;
  return narrative;
}


/* ── CHALLENGE STATS ── */
function renderStats(){
  const sc=el("stats-card");if(!sc||!S.user)return;
  const u=S.user,d=S.day,dur=getDur();
  const uploads=S.uploads.filter(v=>!!v).length;
  /* Count only from the ACTIVE goal's start day — a goal added on day 10
     shouldn't count days 1-9 as missed or drag down its hit rate. */
  const startDay=(typeof startDayFor==="function"&&typeof activeSlot==="function")?Math.max(1,startDayFor(activeSlot())):1;
  const elapsed=Math.max(0,d-startDay); /* completed days for this goal, excluding today */
  const missed=Math.max(0,elapsed-uploads);
  const pct=elapsed>0?Math.round((uploads/elapsed)*100):0;
  const remaining=Math.max(0,dur-d);
  let sk=0;for(let i=S.day-1;i>=0;i--){if(S.uploads[i])sk++;else break;}

  sc.style.display="block";
  sc.innerHTML=`<div class="row mb8" style="justify-content:space-between">
    <span class="lbl m0">YOUR PROGRESS</span>
    <button class="bs" style="padding:4px 10px;font-size:10px" onclick="openShareCard()">Share</button>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:8px">
    <div style="text-align:center;padding:10px 4px;background:var(--card2,#131313);border-radius:8px;border:1px solid var(--bd,#1a1a1a)">
      <p style="font-size:20px;font-weight:900;color:#E2492A">${uploads}</p>
      <p style="font-size:9px;color:var(--muted,#5a5a5a);font-weight:600;letter-spacing:.04em">UPLOADS</p>
    </div>
    <div style="text-align:center;padding:10px 4px;background:var(--card2,#131313);border-radius:8px;border:1px solid var(--bd,#1a1a1a)">
      <p style="font-size:20px;font-weight:900;color:${sk>0?"#E2492A":"var(--muted,#5a5a5a)"}">${sk}</p>
      <p style="font-size:9px;color:var(--muted,#5a5a5a);font-weight:600;letter-spacing:.04em">STREAK</p>
    </div>
    <div style="text-align:center;padding:10px 4px;background:var(--card2,#131313);border-radius:8px;border:1px solid var(--bd,#1a1a1a)">
      <p style="font-size:20px;font-weight:900;color:${pct>=80?"#4dc98a":pct>=50?"#E2492A":"#E0A030"}">${pct}%</p>
      <p style="font-size:9px;color:var(--muted,#5a5a5a);font-weight:600;letter-spacing:.04em">HIT RATE</p>
    </div>
  </div>
  <div class="row" style="justify-content:space-between;font-size:11px;color:var(--muted,#5a5a5a)">
    ${missed>0?`<span style="color:#E0A030;font-weight:600">${missed} missed</span>`:`<span style="color:#4dc98a;font-weight:600">On track ✓</span>`}
    <span>${remaining} day${remaining!==1?"s":""} left</span>
  </div>`;
}


/* ── SHARE PROGRESS CARD ── */
function openShareCard(){
  generateShareCanvas();
  el("share-mod").classList.add("show");
}

function generateShareCanvas(){
  const c=el("share-canvas");if(!c)return;
  const u=S.user,d=S.day,dur=getDur();
  const uploads=S.uploads.filter(v=>!!v).length;
  let sk=0;for(let i=S.day-1;i>=0;i--){if(S.uploads[i])sk++;else break;}
  const pct=d>1?Math.round((uploads/Math.max(d-1,1))*100):0;

  const W=600,H=800;
  c.width=W;c.height=H;
  const ctx=c.getContext("2d");

  ctx.fillStyle="#0a0a0a";
  ctx.fillRect(0,0,W,H);

  const grd=ctx.createRadialGradient(W/2,200,0,W/2,200,400);
  grd.addColorStop(0,"rgba(226,73,42,.08)");
  grd.addColorStop(1,"transparent");
  ctx.fillStyle=grd;
  ctx.fillRect(0,0,W,H);

  ctx.fillStyle="#E2492A";
  ctx.font="bold 11px system-ui, -apple-system, sans-serif";
  ctx.letterSpacing="2px";
  ctx.textAlign="center";
  ctx.fillText("FLOCKR",W/2,60);
  ctx.letterSpacing="0px";

  ctx.fillStyle="#e0e0e0";
  ctx.font="bold 28px system-ui, -apple-system, sans-serif";
  ctx.fillText(u.name||"Challenger",W/2,110);

  ctx.fillStyle="#888";
  ctx.font="14px system-ui, -apple-system, sans-serif";
  const goalText=u.answers.goalSummary||u.answers.goal||"";
  const maxW=W-80;
  if(ctx.measureText(goalText).width>maxW){
    const words=goalText.split(" ");let line="",y=150;
    for(const w of words){
      const test=line?line+" "+w:w;
      if(ctx.measureText(test).width>maxW){ctx.fillText(line,W/2,y);line=w;y+=22;}
      else line=test;
    }
    if(line)ctx.fillText(line,W/2,y);
  }else{
    ctx.fillText(goalText,W/2,150);
  }

  const gridTop=200,cellSize=40,gap=6,cols=Math.min(dur,7);
  const rows=Math.ceil(dur/cols);
  const gridW=cols*cellSize+(cols-1)*gap;
  const gridX=(W-gridW)/2;
  for(let i=0;i<dur;i++){
    const col=i%cols,row=Math.floor(i/cols);
    const x=gridX+col*(cellSize+gap),y=gridTop+row*(cellSize+gap);
    const isUp=!!S.uploads[i];
    const isPast=i+1<d;
    ctx.beginPath();
    ctx.roundRect(x,y,cellSize,cellSize,6);
    ctx.fillStyle=isUp?"rgba(77,201,138,.15)":isPast?"rgba(224,160,48,.08)":"#131313";
    ctx.fill();
    ctx.strokeStyle=isUp?"rgba(77,201,138,.4)":isPast?"rgba(224,160,48,.2)":"#1a1a1a";
    ctx.lineWidth=1;
    ctx.stroke();
    if(isUp){
      ctx.fillStyle="#4dc98a";ctx.font="bold 16px system-ui";ctx.textAlign="center";
      ctx.fillText("✓",x+cellSize/2,y+cellSize/2+6);
    }else{
      ctx.fillStyle="#3a3a3a";ctx.font="bold 10px system-ui";ctx.textAlign="center";
      ctx.fillText("D"+(i+1),x+cellSize/2,y+cellSize/2+4);
    }
  }

  const statsY=gridTop+rows*(cellSize+gap)+40;
  const statBoxW=140,statBoxH=80,statGap=20;
  const totalW=3*statBoxW+2*statGap;
  const statX=(W-totalW)/2;

  [{v:String(uploads),l:"UPLOADS",c:"#E2492A"},{v:String(sk),l:"STREAK",c:sk>0?"#E2492A":"#5a5a5a"},{v:pct+"%",l:"HIT RATE",c:pct>=80?"#4dc98a":pct>=50?"#E2492A":"#E0A030"}].forEach((s,i)=>{
    const bx=statX+i*(statBoxW+statGap);
    ctx.beginPath();ctx.roundRect(bx,statsY,statBoxW,statBoxH,10);
    ctx.fillStyle="#131313";ctx.fill();
    ctx.strokeStyle="#1a1a1a";ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle=s.c;ctx.font="bold 28px system-ui";ctx.textAlign="center";
    ctx.fillText(s.v,bx+statBoxW/2,statsY+38);
    ctx.fillStyle="#5a5a5a";ctx.font="bold 9px system-ui";
    ctx.fillText(s.l,bx+statBoxW/2,statsY+60);
  });

  const dayY=statsY+statBoxH+30;
  ctx.fillStyle="#888";ctx.font="13px system-ui";ctx.textAlign="center";
  ctx.fillText(`Day ${d} of ${dur}`,W/2,dayY);

  ctx.fillStyle="#E2492A";ctx.font="bold 12px system-ui";
  ctx.fillText("flk.vercel.app",W/2,H-30);

  const preview=el("share-card-preview");
  if(preview) preview.innerHTML=`<img src="${c.toDataURL("image/png")}" style="width:100%;border-radius:10px">`;
}

function downloadShareCard(){
  const c=el("share-canvas");if(!c)return;
  const link=document.createElement("a");
  link.download=`flk-day${S.day}-progress.png`;
  link.href=c.toDataURL("image/png");
  link.click();
}

async function nativeShareCard(){
  const c=el("share-canvas");if(!c)return;
  try{
    const blob=await new Promise(r=>c.toBlob(r,"image/png"));
    const file=new File([blob],`flk-day${S.day}.png`,{type:"image/png"});
    if(navigator.canShare&&navigator.canShare({files:[file]})){
      await navigator.share({files:[file],title:"My Progress - Flockr",text:`Day ${S.day} of ${getDur()} done.`});
    }else{
      downloadShareCard();
    }
  }catch(e){
    if(e.name!=="AbortError") downloadShareCard();
  }
}


/* ── FLOATING CHAT ── */
let _chatRenderedOnce=false;
let _chatOpen=false;

function showChatFab(){
  const fab=el("chat-fab");
  if(fab)fab.style.display="flex";
}

function toggleFloatingChat(){
  const panel=el("chat-float");
  const fab=el("chat-fab");
  if(!panel)return;
  _chatOpen=!_chatOpen;
  if(_chatOpen){
    panel.style.display="flex";
    fab.style.display="none";
    renderChat();
    setTimeout(()=>{const s=el("chat-scroll");if(s)s.scrollTop=s.scrollHeight;},100);
    if(typeof _markChatRead==="function") _markChatRead();
  }else{
    panel.style.display="none";
    fab.style.display="flex";
  }
}



/* ── 2ND-VISIT PUSH NOTIFICATION CHECK ── */
function _check2ndVisitPush(){
  if(typeof _pushSupported!=="function"||!_pushSupported())return;
  if(localStorage.getItem("flk_push_check_done"))return;
  const key="flk_dash_visits";
  const visits=parseInt(localStorage.getItem(key)||"0")+1;
  localStorage.setItem(key,String(visits));
  if(visits!==2)return;
  if(!("serviceWorker" in navigator))return;
  navigator.serviceWorker.getRegistration("/sw.js").then(reg=>{
    if(!reg){setTimeout(_show2ndVisitPrompt,3000);return;}
    reg.pushManager.getSubscription().then(sub=>{
      if(!sub)setTimeout(_show2ndVisitPrompt,3000);
    });
  }).catch(()=>{});
}

function _show2ndVisitPrompt(){
  if(document.getElementById("push-check-prompt"))return;
  localStorage.setItem("flk_push_check_done","1");
  const banner=document.createElement("div");
  banner.id="push-check-prompt";
  banner.style.cssText="position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#1a1a1a;border:1px solid rgba(226,73,42,.3);color:#e0e0e0;font-size:13px;padding:18px 20px;border-radius:14px;z-index:9999;max-width:340px;width:calc(100% - 32px);text-align:center;box-shadow:0 8px 30px #0008;animation:popIn .25s ease";
  banner.innerHTML=`<p style="font-weight:700;color:#E2492A;margin-bottom:6px">Quick question</p>
    <p style="font-size:12px;color:#999;line-height:1.6;margin-bottom:14px">Have you been receiving notifications from us? They help you stay on track with your challenge.</p>
    <div style="display:flex;gap:8px;justify-content:center">
      <button onclick="this.closest('#push-check-prompt').remove()" style="padding:8px 20px;border-radius:8px;background:#222;border:1px solid #333;color:#ccc;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">Yes, I have</button>
      <button onclick="_handle2ndVisitNo()" style="padding:8px 20px;border-radius:8px;background:#E2492A;border:none;color:#000;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit">No, not yet</button>
    </div>`;
  document.body.appendChild(banner);
}

function _handle2ndVisitNo(){
  const prompt=document.getElementById("push-check-prompt");
  if(!prompt)return;
  const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone=window.navigator.standalone||window.matchMedia("(display-mode: standalone)").matches;
  if(isIOS&&!isStandalone){
    prompt.innerHTML=`<p style="font-weight:700;color:#E2492A;margin-bottom:8px">Let's fix that</p>
      <p style="font-size:12px;color:#999;line-height:1.6;margin-bottom:6px">On iPhone, notifications work best when the app is on your Home Screen:</p>
      <div style="text-align:left;font-size:12px;color:#ccc;line-height:1.8;margin-bottom:14px;padding:10px 14px;background:#111;border-radius:8px">
        1. Tap the <strong>Share</strong> button (bottom bar)<br>
        2. Scroll down and tap <strong>Add to Home Screen</strong><br>
        3. Open the app from your Home Screen
      </div>
      <button onclick="this.closest('#push-check-prompt').remove()" style="padding:8px 20px;border-radius:8px;background:#222;border:1px solid #333;color:#888;font-size:12px;cursor:pointer;font-family:inherit">Got it</button>`;
  }else{
    prompt.innerHTML=`<p style="font-weight:700;color:#E2492A;margin-bottom:8px">Let's turn them on</p>
      <p style="font-size:12px;color:#999;line-height:1.6;margin-bottom:14px">Notifications help you stay consistent. Enable them so Genie can remind you when it matters.</p>
      <div style="display:flex;gap:8px;justify-content:center">
        <button onclick="_accept2ndVisitPush()" style="padding:8px 20px;border-radius:8px;background:#E2492A;border:none;color:#000;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit">Enable Notifications</button>
        <button onclick="this.closest('#push-check-prompt').remove()" style="padding:8px 20px;border-radius:8px;background:#222;border:1px solid #333;color:#888;font-size:12px;cursor:pointer;font-family:inherit">Not now</button>
      </div>`;
  }
}

async function _accept2ndVisitPush(){
  const prompt=document.getElementById("push-check-prompt");
  if(prompt)prompt.remove();
  if(typeof _subscribePush==="function"){
    const ok=await _subscribePush();
    if(ok){
      showToast("Notifications enabled, you're all set","success");
      if(typeof _renderNotifToggle==="function")_renderNotifToggle();
    }else if(Notification.permission==="denied"){
      showToast("Blocked by browser. Check notification settings","error",5000);
    }
  }
}


/* initD15 is defined above with the new proof card logic */

