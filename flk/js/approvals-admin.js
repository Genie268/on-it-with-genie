/* Flockr admin > Approvals: read each form, then accept it, ask for a change, move it to next month, or say no.
   Nobody reaches the dashboard until they're accepted here. The decision emails them by itself. */
const _apAdminTab = window.adminTab;
window.adminTab = function(t){
  const b = el("tab-approvals");
  if(t !== "approvals"){ if(b) b.classList.remove("active"); return _apAdminTab(t); }
  const again = adminCurrentTab === "approvals" && document.querySelector(".apr"); adminCurrentTab = "approvals";
  document.querySelectorAll("#admin-tab-bar .admin-tab").forEach(x => x.className = "admin-tab" + (x === b ? " active" : ""));
  if(!again) aprLoad();
};
let AP = { seg:"waiting", rows:[], wait:[] };
const apWhen = t => t ? new Date(t).toLocaleString("en-GB", { day:"numeric", month:"short", hour:"numeric", minute:"2-digit" }) : "";
const apWa = p => "https://wa.me/" + String(p || "").replace(/\D/g, "").replace(/^0/, "234");
async function aprLoad(){
  const c = el("admin-content"); if(!document.querySelector(".apr")) c.innerHTML = wait;
  const [a, w] = await Promise.all([sb.from("fk_challengers").select("id,name,email,phone,photo_url,signature,review,review_note,reviewed_at,submitted_at,goal_raw,daily,avoiding,threat,if_then,person_name,form,owner,tester").eq("removed", false).order("submitted_at", { ascending:true }), sb.from("fk_waitlist").select("*").order("created_at", { ascending:false })]);
  if(a.error){ c.innerHTML = '<div class="none"><b>Couldn\'t load this</b><p>Check your data and tap the tab again.</p></div>'; return; }
  AP.rows = a.data; AP.wait = w.data || []; aprPaint();
}
function aprPaint(){
  const R = AP.rows, by = { waiting:R.filter(r => r.review === "waiting"), approved:R.filter(r => r.review === "approved"), other:R.filter(r => ["changes", "next", "declined"].includes(r.review)), none:R.filter(r => !r.review && !r.owner), list:AP.wait };
  const T = [["waiting", "To read"], ["approved", "Accepted"], ["none", "No form yet"], ["other", "Sent back or moved"], ["list", "Waitlist"]], L = by[AP.seg];
  const tb = el("tab-approvals"); if(tb) tb.textContent = by.waiting.length ? `Approvals (${by.waiting.length})` : "Approvals";
  const line = (k, v) => v ? `<div class="al"><small>${k}</small>${ce(v)}</div>` : "";
  const full = r => { const f = r.form || {}; return `<article class="ap" data-id="${r.id}"><header>${face({ name:r.name, photo:r.photo_url }, 46)}<div><b>${ce(r.name)}${r.owner ? " (you)" : r.tester ? " (demo)" : ""}</b><small>${r.review === "waiting" ? "Sent " + apWhen(r.submitted_at) : { approved:"Accepted", changes:"Asked to fix", next:"Moved to next month", declined:"Said no" }[r.review] + " " + apWhen(r.reviewed_at)}</small></div><a class="bs" href="${apWa(r.phone)}" target="_blank" rel="noopener">WhatsApp</a></header>
    <p class="ag">${ce(r.goal_raw)}</p>${f.size === "easy" ? '<p class="aw">Looks too easy. This could be finished in a day or two, and they chose to keep it.</p>' : f.size === "big" ? '<p class="aw">Looks too big for 28 days, and they chose to keep it.</p>' : ""}${line("Every day", [r.daily, f.when].filter(Boolean).join(", "))}${line("How sure they are", f.sure ? f.sure + " out of 10" : "")}
    <details ${r.review === "waiting" ? "open" : ""}><summary>Everything they wrote</summary>${line("By December", f.year)}${line("Been putting off", r.avoiding)}${line("Why now", f.reason)}${line("What it costs them", f.cost)}${line("Tried before?", f.tried)}${line("What stops them", r.threat)}${line("Their plan for it", r.if_then)}${line("Person they respect", [r.person_name, f.personPhone, f.personEmail].filter(Boolean).join(", "))}${line("Their own contact", [r.phone, r.email].filter(Boolean).join(", "))}${line("Your note", r.review_note)}</details>
    <div class="ab">${r.review !== "approved" ? '<button class="bp" data-do="approved">Accept</button>' : ""}${r.review !== "changes" ? '<button class="bs" data-do="changes">Ask them to fix something</button>' : ""}<button class="bs" data-more aria-expanded="false">More</button></div><div class="ab" data-m hidden><button class="bs" data-do="next">Move to ${fkMonth(FK.next_on)}</button><button class="bs" data-do="declined">Say no</button></div>
    <div class="an" hidden><label>What should they fix?<textarea rows="3" maxlength="600" placeholder="e.g. 50 orders is a lot for 28 days. What number could you really hit?"></textarea></label><button class="bp">Send it back</button></div></article>`; };
  const small = r => `<div class="ln"><span><b>${ce(r.name)}</b><small>${ce([r.phone, r.email].filter(Boolean).join(", "))}</small></span><a class="bs" href="${apWa(r.phone)}" target="_blank" rel="noopener">WhatsApp</a></div>`;
  const empty = { waiting:"Nothing to read. New forms land here.", approved:"Nobody accepted yet.", none:"Everybody has sent their form.", other:"Nothing here.", list:`Nobody yet. It opens by itself on ${fkStart()}.` }[AP.seg];
  el("admin-content").innerHTML = `<div class="apr cad"><details class="how"><summary>How this page works</summary><ol><li>When someone signs their form, it lands in <b>To read</b> and your phone gets a notification.</li><li><b>Accept</b> lets them into the dashboard. We email them, then we email the person they respect to say yes.</li><li><b>Ask them to fix something</b> sends your note back to them. They edit and send again.</li><li><b>More</b> has Move to next month and Say no. Both email them.</li><li>From ${fkStart()}, new people can only join the waitlist for the next month.</li></ol></details>
    <div class="aseg">${T.map(([k, t]) => `<button type="button" data-g="${k}" aria-pressed="${k === AP.seg}">${t} <b>${by[k].length}</b></button>`).join("")}</div>${L.length ? L.map(["none", "list"].includes(AP.seg) ? small : full).join("") : `<div class="none"><p>${empty}</p></div>`}</div>`;
  document.querySelector(".apr").onclick = async e => {
    const b = e.target.closest("button"); if(!b) return; if(b.dataset.g){ AP.seg = b.dataset.g; return aprPaint(); }
    const a = b.closest(".ap"), r = AP.rows.find(x => x.id === a.dataset.id), n = r.name.split(" ")[0], note = a.querySelector(".an");
    if("more" in b.dataset){ const m = a.querySelector("[data-m]"); m.hidden = !m.hidden; b.setAttribute("aria-expanded", !m.hidden); return; }
    let act = b.dataset.do, txt = null; if(act === "changes"){ note.hidden = !note.hidden; if(!note.hidden) note.querySelector("textarea").focus(); return; }
    if(!act){ act = "changes"; txt = note.querySelector("textarea").value.trim(); if(!txt) return showToast("Write what they should fix", "error"); }
    if(act === "next" && !confirm(`Move ${n} to ${fkMonth(FK.next_on)}? We'll email them.`)) return; if(act === "declined" && !confirm(`Say no to ${n}? We'll email them.`)) return;
    a.querySelectorAll("button").forEach(x => x.disabled = true); let k; try{ k = await fkRpc("fk_review", { p_id:r.id, p_do:act, p_note:txt }); }catch(x){}
    if(!k || !k.ok){ a.querySelectorAll("button").forEach(x => x.disabled = false); return showToast("That didn't save. Try again.", "error"); }
    showToast({ approved:`${n} is in`, changes:`Sent back to ${n}`, next:`${n} moved to ${fkMonth(FK.next_on)}`, declined:"Done" }[act], "success"); aprLoad();
  };
}
