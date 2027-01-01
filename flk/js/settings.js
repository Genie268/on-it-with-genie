/* Settings: one page, opened from its row on Profile. Anything about the goal, the plan or people lives on Profile, not here. */
window.openProfile = async function(){
  const u = S.user; if(!u) return; const r = S._row || {}, light = document.body.classList.contains("light"), on = window.fkPushOn ? await fkPushOn() : false, inst = !fkPhone.need() && (fkPhone.installed || !!r.installed_at);
  const sw = (k, i, t, s, v) => `<label class="stg"><i>${ci(i, 22)}</i><span><b>${t}</b><small>${s}</small></span><input type="checkbox" data-s="${k}" ${v ? "checked" : ""}></label>`;
  const b = sheet(`<h1 class="pg">Settings</h1>
    <button type="button" class="stg" data-s="phone"><i>${ci("phone", 22)}</i><span><b>Put Flockr on your phone</b><small>${inst ? "It's on your phone. Watch how again" : "Watch how. It takes 20 seconds"}</small></span><em></em></button>
    ${sw("push", "upd", "Notifications", on ? "On for this device" : "Off. Turn them on to hear from your coach and the community", on)}
    ${sw("light", "sun", "Light mode", "A white background instead of black", light)}
    <details class="fo"><summary>${rowIc("me")}Your details</summary><form class="gaf"><label class="fl2">Name<input id="st-n" maxlength="80" autocomplete="name" value="${ce(u.name || "")}"></label><label class="fl2">Email<input id="st-e" type="email" autocomplete="email" value="${ce(u.email || "")}"></label><label class="fl2">Phone number<input id="st-p" type="tel" autocomplete="tel" value="${ce(u.phone || "")}"></label><p class="mut">You sign in with this email and phone number.</p><button class="pb red wide">Save</button></form></details>
    <details class="fo"><summary>${rowIc("lock")}Your account</summary>${r.payment_status === "paid" ? `<p>Paid ₦${Number(r.amount_paid || 0).toLocaleString("en-NG")}<small>${ce(r.payment_ref || "")}</small></p>` : ""}<button type="button" class="pb wide" data-s="out">Sign out</button><button type="button" class="glk" data-s="del">Delete my account</button></details>`, "Settings");
  el("fk-sheet").classList.add("full");
  b.querySelector("[data-s=phone]").onclick = () => openInstall();
  b.querySelector("[data-s=light]").onchange = e => { if(document.body.classList.contains("light") !== e.target.checked) toggleTheme(); try{ localStorage.setItem("flk_light", e.target.checked ? "1" : "0"); }catch(x){} };
  b.querySelector("[data-s=push]").onchange = async e => { const x = e.target; x.disabled = true; try{ x.checked ? await fkNotify() : await toggleNotifications(); }catch(z){} x.disabled = false; x.checked = await fkPushOn(); x.closest(".stg").querySelector("small").textContent = x.checked ? "On for this device" : "Off. Turn them on to hear from your coach and the community"; };
  b.querySelector("[data-s=out]").onclick = () => { shut(); logOut(); }; b.querySelector("[data-s=del]").onclick = () => { shut(); deleteMyAccount(); };
  b.querySelector("form").onsubmit = e => { e.preventDefault(); const n = el("st-n").value.trim(), m = el("st-e").value.trim(), p = el("st-p").value.trim(); if(!n || !/^\S+@\S+\.\S+$/.test(m) || p.replace(/\D/g, "").length < 7) return showToast("Check your name, email and phone number", "error"); Object.assign(u, { name:n, email:m, phone:p }); saveState(); syncToSupabase(); shut(); showToast("Saved", "success"); renderDash(); if(fkTabNow === "me") meLoad(); };
};
try{ if(localStorage.getItem("flk_light") === "1") document.body.classList.add("light"); }catch(e){}
