/* flockr-admin.js: the "Flockr" view inside Admin > Bookings (Session 07 on).
   Talks to the flockr-api edge function with the same admin session token. */
const FLK = { d:null, loading:false, err:"", q:"" };
async function flkCall(a, p){
  const r = await fetch(SUPABASE_URL + "/functions/v1/flockr-api", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ a, admin:getAdminToken(), ...(p||{}) }) });
  const d = await r.json().catch(()=>({ ok:false, error:"network" }));
  if(d.error==="invalid_or_expired_token"){ setAdminToken(""); S._adminAuth=false; renderAdmin(); throw new Error("Session expired"); }
  if(!d.ok) throw new Error({ coaches:"Add a coach first.", email:"The email service refused it. Nothing more was sent.", name:"Type a name first." }[d.error] || d.error || "error");
  return d;
}
async function flkLoad(){
  if(FLK.loading) return; FLK.loading = true; FLK.err = "";
  try{ FLK.d = await flkCall("admin_get"); }catch(e){ FLK.err = e.message; }
  FLK.loading = false; if(BK.view==="flockr") bkRender();
}
async function flkDo(btn, a, p, msg){
  if(btn) btn.disabled = true;
  try{ const r = await flkCall(a, { group:FLK.d.group.id, ...(p||{}) }); showToast(typeof msg==="function" ? msg(r) : msg || "Saved", "success"); }
  catch(e){ showToast(e.message, "error"); }
  if(btn) btn.disabled = false; await flkLoad();
}
function flkSwitch(k, v){ flkDo(null, "admin_save", { [k]:v }); }
function flkSendAll(btn){
  const n = FLK.d.members.filter(m=>!m.sent).length;
  if(!confirm(`Email ${n} ${n===1?"person":"people"} their private Flockr link now? This can't be undone.`)) return;
  flkDo(btn, "links_send", {}, r=>`Sent to ${r.sent}`);
}
function flkSendOne(btn, id){ const m = FLK.d.members.find(x=>x.id===id); if(confirm(`Email ${m.name} their Flockr link${m.sent?" again":""}?`)) flkDo(btn, "links_send", { id }, "Sent"); }
function flkRemoveCoach(id){ const c = FLK.d.coaches.find(x=>x.id===id); if(confirm(`Remove ${c.name}? Their link stops working and their ${c.people} people will need a new coach.`)) flkDo(null, "coach_remove", { id }, "Removed"); }
function flkFilter(v){ FLK.q = v.toLowerCase(); document.querySelectorAll("[data-flk]").forEach(r=>{ r.style.display = r.dataset.flk.includes(FLK.q) ? "" : "none"; }); }
function bkFlockr(){
  if(!FLK.d){ if(!FLK.err) flkLoad(); return FLK.err ? `<div class="bk-empty">Couldn't load Flockr. <button class="bk-btn" onclick="flkLoad()">Try again</button></div>` : `<div class="bk-empty">Loading Flockr...</div>`; }
  const { group:g, coaches, members } = FLK.d, e = bkEsc, unsent = members.filter(m=>!m.sent).length, unass = members.filter(m=>!m.coach_id).length;
  const sw = (k, t, s, on) => `<label class="bk-switch" style="padding:10px 0;cursor:pointer"><span><b style="color:#ededed;font-size:14px">${t}</b><br><span style="font-size:12.5px;color:#8a8a8a">${s}</span></span><input type="checkbox" ${on?"checked":""} style="width:20px;height:20px;accent-color:#c49a1c;flex:none" onchange="flkSwitch('${k}',this.checked)"></label>`;
  const hr = h => `${h%12||12}${h<12?"am":"pm"}`;
  return `<div class="bk-card"><h4>${e(g.name)}</h4><div class="bk-code">${g.day<1?`Opens ${e(g.starts_on)}`:g.over?(g.next_on?`Closed. Opens again ${e(g.next_on)}`:"Finished"):`Day ${g.day} of ${g.days}`}</div>
      <div class="sq-stats"><span><b>${members.length}</b> profiles</span><span><b>${members.filter(m=>m.opened).length}</b> opened</span><span><b>${members.filter(m=>m.goal).length}</b> have a goal</span><span><b>${members.filter(m=>m.today).length}</b> in today</span><span><b>${members.filter(m=>m.person).length}</b> have their person watching</span></div>
      <details class="bk-give"><summary>How this works</summary><p class="h" style="line-height:1.6">1. Everyone who pays gets a profile by itself, including people who pay late.<br>2. Add your coaches below, then share people out. Send each coach their link on WhatsApp.<br>3. Send yourself a test email, then send everyone their link.<br>4. Turn on daily reminders. They only go to people who have their link and haven't checked in that day.<br>5. Flockr opens on the 1st and closes after 28 days by itself. People choose their next goal from day 27, and everyone starts fresh on the next 1st.<br>6. If someone needs to change a locked goal, find them below and tap Open goal.</p></details></div>
    <div class="bk-card"><h4>Send profile links</h4><p class="h">${unsent ? `${unsent} of ${members.length} haven't been sent their link.` : "Everyone has been sent their link."}</p>
      <div class="bk-acts"><button class="bk-btn" onclick="flkDo(this,'links_test',{},r=>'Test sent to '+r.to)">Send me a test</button>${unsent?`<button class="bk-btn gold" onclick="flkSendAll(this)">Send to ${unsent} ${unsent===1?"person":"people"}</button>`:""}</div></div>
    ${(FLK.d.reports||[]).length?`<div class="bk-card"><h4>Reported</h4><p class="h">Someone in the community flagged these.</p>${FLK.d.reports.map(x=>`<div style="padding:12px 0;border-top:1px solid #1c1c1c"><div class="bk-name">${x.what} by ${e(x.who)}</div><div style="font-size:13.5px;color:#b5b5b5;margin:4px 0 8px">${e(x.text)}</div><div class="bk-acts"><button class="bk-btn" onclick="flkDo(this,'report_done',{id:'${x.id}',remove:true},'Removed for everyone')">Remove it</button><button class="bk-btn" onclick="flkDo(this,'report_done',{id:'${x.id}'},'Left up')">Leave it up</button></div></div>`).join("")}</div>`:""}
    <div class="bk-card"><h4>Your note to the community</h4><p class="h">Sits at the top of the Community page as "From Genie". Change it as often as you like. Leave it empty to hide it.</p><textarea class="bk-in" id="flk-n" rows="3" maxlength="600" placeholder="e.g. Day 5 is where most people stop. Do the small version today.">${e(g.host_note||"")}</textarea><button class="bk-btn gold" onclick="flkDo(this,'admin_save',{host_note:el('flk-n').value},'Your note is up')">Save note</button></div>
    <div class="bk-card"><h4>Switches</h4>
      ${sw("monthly","Start again every 1st","Off means this month is the last one.",g.monthly)}
      ${sw("reminders_on","Daily reminders",`Email and phone, every day at ${hr(g.reminder_hour)}`,g.reminders_on)}${sw("buddies_on","Community partners","Two people check on each other. Both must agree.",g.buddies_on)}${sw("coach_sees_phone","Coaches can see phone numbers","Off means they can only nudge.",g.coach_sees_phone)}
      <div class="bk-grid3" style="margin-top:8px"><label class="bk-lab">First day<input class="bk-in" type="date" id="flk-s" value="${e(g.first_on||g.starts_on)}"></label><label class="bk-lab">Partners open<input class="bk-in" type="date" id="flk-b" value="${e(g.buddies_from||"")}"></label><label class="bk-lab">Reminder time<select class="bk-in" id="flk-h">${Array.from({length:18},(_,i)=>i+6).map(h=>`<option value="${h}" ${h===g.reminder_hour?"selected":""}>${hr(h)}</option>`).join("")}</select></label></div>
      <button class="bk-btn gold" onclick="flkDo(this,'admin_save',{starts_on:el('flk-s').value,buddies_from:el('flk-b').value,reminder_hour:+el('flk-h').value})">Save dates</button></div>
    <div class="bk-card"><h4>Coaches</h4>${coaches.map(c=>`<div class="bk-top" style="padding:10px 0;border-top:1px solid #1c1c1c;align-items:center"><div><div class="bk-name">${e(c.name)}</div><span style="font-size:12.5px;color:#8a8a8a">${c.people} ${c.people===1?"person":"people"}</span></div><div class="bk-acts" style="margin:0"><button class="bk-btn" onclick="bkCopy('${e(c.link)}','Coach link copied')">Copy link</button><button class="bk-btn" onclick="flkRemoveCoach('${c.id}')">Remove</button></div></div>`).join("")||'<p class="h">No coaches yet.</p>'}
      <div style="display:flex;gap:8px;margin-top:10px"><input class="bk-in" id="flk-c" placeholder="Coach's name" maxlength="40" style="margin:0"><button class="bk-btn gold" onclick="flkDo(this,'coach_add',{name:el('flk-c').value},'Coach added')">Add</button></div>
      ${coaches.length&&unass?`<button class="bk-btn" style="margin-top:10px" onclick="flkDo(this,'coach_spread',{},'Shared out')">Share out the ${unass} without a coach</button>`:""}</div>
    <div class="bk-card"><h4>People</h4><input class="bk-in" placeholder="Search a name" value="${e(FLK.q)}" oninput="flkFilter(this.value)">
      ${members.map(m=>`<div data-flk="${e((m.name+" "+m.email).toLowerCase())}" style="padding:12px 0;border-top:1px solid #1c1c1c;${FLK.q&&!(m.name+" "+m.email).toLowerCase().includes(FLK.q)?"display:none":""}"><div class="bk-top"><div style="min-width:0"><div class="bk-name">${e(m.name)}${m.wants_genie?'<span class="bk-tag ment">Wants you</span>':""}</div><div style="font-size:13px;color:#b5b5b5;margin-top:3px">${e(m.goal||"No goal yet")}</div></div><span class="bk-tag ${m.today?"free":"grey"}" style="flex:none">${m.today?({did:"Did it",partly:"Partly",missed:"Missed"})[m.today]:`${m.streak} in a row`}</span></div>
        <div class="bk-acts"><select class="bk-btn" aria-label="Coach for ${e(m.name)}" onchange="flkDo(null,'coach_assign',{id:'${m.id}',coach:this.value})"><option value="">No coach</option>${coaches.map(c=>`<option value="${c.id}" ${c.id===m.coach_id?"selected":""}>${e(c.name)}</option>`).join("")}</select><button class="bk-btn" onclick="bkCopy('${e(m.link)}','Private link copied')">Copy link</button><button class="bk-btn" onclick="flkSendOne(this,'${m.id}')">${m.sent?"Send again":"Email link"}</button>${m.can_goal?"":`<button class="bk-btn" onclick="flkDo(this,'goal_open',{id:'${m.id}'},'They can change it once')">Open goal</button>`}</div></div>`).join("")}</div>`;
}
