/* Flockr's tabs: Dashboard, Community, Updates, Profile. Posts, cheers, replies, Genie's updates and the monthly cover.
   All data comes through functions that check who is asking; nobody's email or number is ever sent here. */
const CI = { bird:'<path d="M16 7h.010M3.400 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.280-2.300L2 20"/><path d="M20 7l2 .500-2 .500M10 18v3M14 17.750V21M7 18a6 6 0 0 0 3.840-10.610"/>', lock:'<rect x="5" y="10.500" width="14" height="9.500" rx="2.500"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>', plan:'<path d="M9 5h11M9 12h11M9 19h11"/><path d="M3.500 5l1 1 2-2.200M3.500 12l1 1 2-2.200M3.500 19l1 1 2-2.200"/>', posts:'<path d="M14.500 4.500l5 5L9 20H4v-5z"/><path d="M12 7l5 5"/>', flag:'<path d="M5 21V4"/><path d="M5 4.500c4-2 7 2 14 0v9c-7 2-10-2-14 0"/>', why:'<path d="M12 20.500s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.500a4.300 4.300 0 0 1 7.500 2.800c0 5.600-7.500 10.200-7.500 10.200z"/>', hand:'<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.500V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.800 0-4.500-.860-5.990-2.340l-3.600-3.600a2 2 0 0 1 2.830-2.820L7 15"/>', flame:'<path d="M8.500 14.500A2.500 2.500 0 0 0 11 12c0-1.380-.500-2-1-3-1.072-2.143-.224-4.054 2-6 .500 2.500 2 4.900 4 6.500s3 3.500 3 5.500a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.500 2.500 0 0 0 2.500 2.500z"/>', thumb:'<path d="M7 10v12M15 5.880L14 10h5.830a2 2 0 0 1 1.920 2.560l-2.330 8A2 2 0 0 1 17.500 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.760a2 2 0 0 0 1.790-1.110L12 2a3.130 3.130 0 0 1 3 3.880z"/>', eye:'<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', rep:'<path d="M19.500 8.500A8 8 0 0 0 5 8M4.500 15.500A8 8 0 0 0 19 16M19.500 4v4.500H15M4.500 20v-4.500H9"/>',
  dash:'<rect x="4" y="4" width="7" height="7" rx="1.800"/><rect x="13" y="4" width="7" height="7" rx="1.800"/><rect x="4" y="13" width="7" height="7" rx="1.800"/><path d="M13.500 16.800l2.300 2.300 4.200-4.600"/>',
  comm:'<circle cx="9" cy="8.500" r="3.200"/><path d="M3 19c.5-3.800 2.800-5.600 6-5.600s5.500 1.800 6 5.600"/><path d="M15.500 5.600a3.200 3.200 0 0 1 0 5.800M17.500 14c2 .7 3.200 2.300 3.500 5"/>',
  upd:'<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15z"/><path d="M10 20.500a2.200 2.200 0 0 0 4 0"/>', me:'<circle cx="12" cy="8.500" r="3.800"/><path d="M4.500 20c.7-4.400 3.600-6.500 7.500-6.500s6.800 2.100 7.500 6.500"/>',
  cheer:'<path d="M12 20C6.500 16 4 12.800 4 9.400 4 6.700 6 5 8.200 5c1.700 0 3 .9 3.800 2.400C12.800 5.900 14.100 5 15.800 5 18 5 20 6.700 20 9.400c0 3.400-2.500 6.600-8 10.600z"/>', reply:'<path d="M20 11.500c0 4-3.600 7-8 7-1 0-2-.1-2.900-.4L4.500 20l1.300-3.700A6.600 6.600 0 0 1 4 11.500c0-4 3.600-7 8-7s8 3 8 7z"/>',
  img:'<rect x="4" y="5" width="16" height="14" rx="2.500"/><circle cx="9" cy="10" r="1.500"/><path d="M5 17l4.500-4 3 2.500 3-3L20 16"/>', more:'<circle cx="6" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18" cy="12" r="1"/>', gear:'<path d="M10.300 4.100a1.800 1.800 0 0 1 3.400 0l.2.700a1.800 1.800 0 0 0 2.600 1.100l.6-.3a1.800 1.800 0 0 1 2.400 2.400l-.3.6a1.800 1.800 0 0 0 1.100 2.600l.7.2a1.800 1.800 0 0 1 0 3.400l-.7.2a1.800 1.800 0 0 0-1.100 2.600l.3.6a1.800 1.800 0 0 1-2.400 2.400l-.6-.3a1.800 1.800 0 0 0-2.600 1.100l-.2.7a1.800 1.800 0 0 1-3.400 0l-.2-.7a1.800 1.800 0 0 0-2.600-1.100l-.6.3a1.800 1.800 0 0 1-2.400-2.400l.3-.6a1.800 1.800 0 0 0-1.100-2.600l-.7-.2a1.800 1.800 0 0 1 0-3.400l.7-.2a1.800 1.800 0 0 0 1.100-2.600l-.3-.6a1.800 1.800 0 0 1 2.400-2.400l.6.3a1.800 1.800 0 0 0 2.600-1.100z" transform="translate(0 -.9)"/><circle cx="12" cy="12.200" r="3.100"/>', sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400"/>', phone:'<rect x="6.500" y="2.500" width="11" height="19" rx="2.800"/><path d="M10.800 18.300h2.400"/>',
  check:'<path d="M4 12.500l4 4 8-9M11.500 16l.5.500 8-9"/>', back:'<path d="M15 5l-7 7 7 7"/>', play:'<path d="M9 6.500v11l9-5.500z" fill="currentColor"/>', mic:'<rect x="9" y="3.500" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>', poll:'<path d="M5 20v-7M12 20V4M19 20v-10"/>', send:'<path d="M12 19.500V5M6 11l6-6 6 6"/>', pause:'<path d="M9 6.500v11M15 6.500v11" stroke-width="3"/>', pin:'<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>' };
const ci = (k, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CI[k]}</svg>`;
const ce = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const link = s => ce(s).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener nofollow">${u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40)}</a>`).replace(/\n/g, "<br>");
const ago = t => { const m = Math.max(0, (Date.now() - Date.parse(t)) / 6e4); return m < 1 ? "now" : m < 60 ? Math.floor(m) + "m" : m < 1440 ? Math.floor(m / 60) + "h" : m < 10080 ? Math.floor(m / 1440) + "d" : new Date(t).toLocaleDateString("en-GB", { day:"numeric", month:"short" }); };
const face = (w, s = 42) => `<span class="fc" style="width:${s}px;height:${s}px;font-size:${Math.round(s * .4)}px">${w && w.photo ? `<img src="${ce(w.photo)}" alt="" loading="lazy">` : ce((w?.name || "?")[0].toUpperCase())}</span>`;
const YT = s => (String(s || "").match(/(?:youtu\.be\/|v=|live\/|embed\/|shorts\/)([\w-]{11})/) || String(s || "").match(/^([\w-]{11})$/) || [])[1] || null;

/* ── tabs ── */
const TABS = { dash:["s-dash", "Dashboard"], comm:["s-comm", "Community"], upd:["s-upd", "Updates"], me:["s-me", "Profile"] };
let fkTabNow = null;
(function(){
  const app = document.getElementById("s-dash"); if(!app) return;
  app.insertAdjacentHTML("afterend", '<div id="s-comm" class="screen fkp"></div><div id="s-upd" class="screen fkp"></div><div id="s-me" class="screen fkp"></div>');
  document.getElementById("s-ob").insertAdjacentHTML("afterend", '<div id="s-form" class="screen"></div>');
  const n = document.createElement("nav"); n.id = "fk-nav"; n.hidden = true; n.setAttribute("aria-label", "Main");
  n.innerHTML = Object.entries(TABS).map(([k, v]) => `<button type="button" data-t="${k}">${ci(k, 25)}<span>${v[1]}</span>${k === "upd" ? '<em id="fk-dot" hidden></em>' : ""}</button>`).join("");
  document.body.append(n); n.onclick = e => { const b = e.target.closest("[data-t]"); if(b) fkTab(b.dataset.t); };
})();
/* Message Genie wears the photo on his own profile */
function hostFace(){ if(!FK.host_photo) return; const u = FK.host_photo, c = document.querySelector("#chat-float .chat-float-header span"); el("chat-fab")?.style.setProperty("--hp", `url("${encodeURI(decodeURI(u))}")`); if(c && !c.querySelector("img")) c.insertAdjacentHTML("afterbegin", `<img src="${ce(u)}" alt="">`); }
function fkNav(t){ hostFace(); fkTabNow = t; const n = document.getElementById("fk-nav"); if(!n) return; n.hidden = !t; document.body.classList.toggle("fk-tabs", !!t); n.querySelectorAll("button").forEach(b => b.dataset.t === t ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")); }
function fkTab(t){
  if(t === fkTabNow && t !== "dash"){ document.getElementById(TABS[t][0]).scrollTo({ top:0, behavior:"smooth" }); if(t === "comm") commLoad(); return; }
  document.querySelectorAll(".screen").forEach(x => x.classList.remove("active")); document.getElementById(TABS[t][0]).classList.add("active");
  const fab = el("chat-fab"), cf = el("chat-float"); if(t !== "dash"){ if(fab) fab.style.display = S._row?.owner ? "flex" : "none"; if(cf) cf.style.display = "none"; _chatOpen = false; } else { showChatFab(); if(S.user) renderDash(); }
  fkNav(t); if(t === "comm") commLoad(); if(t === "upd") updLoad(); if(t === "me") meLoad(); trackEvent("tab", { tab:t });
}
const _fkAct = window._activateScreen;
window._activateScreen = function(s){ _fkAct(s); fkNav(s === "dash" ? "dash" : null); if(s === "dash"){ if(fkGoPost){ const g = fkGoPost; fkGoPost = null; history.replaceState(null, "", location.pathname); setTimeout(() => { fkTab("comm"); thread(g, "end"); }, 60); } fkDot(); if(!window._fkDotT) window._fkDotT = setInterval(() => { if(!document.hidden && fkTabNow) fkDot(); }, 25000); } };
/* the number on Updates, the number on the app icon, and old phone notifications all go together */
function setDot(n){ const d = el("fk-dot"); if(d){ d.hidden = !n; d.textContent = n > 9 ? "9+" : n || ""; } try{ if(n) navigator.setAppBadge?.(n)?.catch?.(() => {}); else { navigator.clearAppBadge?.()?.catch?.(() => {}); navigator.serviceWorker?.getRegistration?.().then(r => r?.getNotifications?.()).then(l => l?.forEach(x => { if(x.tag === "flockr" || /^\/flockr/.test(x.data?.url || "")) x.close(); })).catch(() => {}); } }catch(e){} }
async function fkDot(){ try{ const r = await fkRpc("fk_pulse", { p_since:CF.since || null }); if(!r.ok) return; setDot(r.unseen); const c = el("cnew"); if(c && r.fresh && !CF.topic){ c.hidden = false; c.textContent = r.fresh === 1 ? "1 new post" : `${r.fresh} new posts`; } }catch(e){} }
document.addEventListener("visibilitychange", () => { if(!document.hidden && fkTabNow) fkDot(); });
/* a tapped phone notification opens the exact post */
let fkGoPost = (new URLSearchParams(location.search).get("post") || "").match(/^[0-9a-f-]{36}$/i)?.[0];

/* ── community ── */
const COVER = `<svg viewBox="0 0 600 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="600" height="260" fill="#17110F"/><circle cx="430" cy="214" r="128" fill="#E2492A"/><path d="M0 214h600v46H0z" fill="#0B0908"/><g stroke="#E2492A" stroke-width="5" stroke-linecap="round" opacity=".8"><path d="M350 228h160M382 241h96M408 253h44"/></g><defs><g id="cvb"><path d="M-118,44 C-70,34 -52,-4 -4,-14 C26,-20 44,-34 70,-34 C88,-34 98,-24 122,-18 C98,-10 92,2 78,20 C54,52 6,62 -34,50 C-62,46 -88,58 -126,72 C-112,60 -108,52 -118,44Z"/><path d="M44,-24 C30,-74 -18,-112 -86,-122 C-72,-72 -50,-30 -12,2 C10,4 36,-4 44,-24Z"/></g></defs><g fill="#FFFDF8"><use href="#cvb" transform="translate(446 104) rotate(-14) scale(.5)"/><use href="#cvb" transform="translate(344 128) rotate(-14) scale(.32)" opacity=".85"/><use href="#cvb" transform="translate(526 62) rotate(-14) scale(.27)" opacity=".85"/><use href="#cvb" transform="translate(276 92) rotate(-14) scale(.2)" opacity=".6"/></g></svg>`;
/* quiet covers for people who haven't added one */
const CB = (x, y, z, f) => `<g transform="translate(${x} ${y}) rotate(-14) scale(${z})" fill="${f}"><path d="M-118,44 C-70,34 -52,-4 -4,-14 C26,-20 44,-34 70,-34 C88,-34 98,-24 122,-18 C98,-10 92,2 78,20 C54,52 6,62 -34,50 C-62,46 -88,58 -126,72 C-112,60 -108,52 -118,44Z"/><path d="M44,-24 C30,-74 -18,-112 -86,-122 C-72,-72 -50,-30 -12,2 C10,4 36,-4 44,-24Z"/></g>`;
const COVER2 = [["#26211E", "#F1E9DD", "#C9553A", "#3A2A24"], ["#1F2622", "#F1E9DD", "#93BFA0", "#2C3831"], ["#25222B", "#F1E9DD", "#C3A6D8", "#35303E"]].map(([bg, a, c, d], i) => `<svg viewBox="0 0 600 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="600" height="260" fill="${bg}"/><circle cx="${[455, 330, 400][i]}" cy="${[150, 260, 120][i]}" r="${[150, 190, 170][i]}" fill="${d}"/>${CB([430, 380, 440][i], [130, 120, 140][i], .8, a)}${CB([285, 240, 300][i], [90, 150, 80][i], .36, c)}${CB([520, 520, 540][i], [55, 70, 200][i], .28, c)}</svg>`);
const coverHTML = t => `<div class="cover">${t.image ? `<img src="${ce(t.image)}" alt="">` : COVER}<div class="ct"><small>${new Date(Math.max(Date.now(), Date.parse(FK.starts_on))).toLocaleDateString("en-GB", { month:"long", year:"numeric" })}</small><h1>${ce(t.title)}</h1><p>${ce(t.line)}</p></div></div>`;
const TAG = { win:"Win", help:"Needs help", learned:"Learned" };
let CF = { posts:[], more:false, topic:"" }, PS = {};          // PS: every post on screen, by id
const meId = () => S.user?.supabaseId, buzz = n => { try{ navigator.vibrate && navigator.vibrate(n); }catch(e){} }, first1 = n => String(n || "").split(" ")[0];
const keep = l => (l.forEach(p => PS[p.id] = p), l);
const err = (id, f) => { el(id).innerHTML = `<div class="none"><b>Couldn't load this</b><p>Check your data and try again.</p><button class="pb">Try again</button></div>`; el(id).querySelector("button").onclick = f; };
const wait = '<div class="none"><span class="spinner"></span></div>';
const ghost = '<div class="gh"><i></i><div><u></u><u></u><u></u></div></div>'.repeat(3);

/* Genie opens Community himself in admin > Settings. Until then only his own account can look around */
const commOpen = () => !!FK.community || !!S._row?.owner;
/* the faces already in, going round the logo. Accepted members only */
function ringHTML(l, me){
  const all = [me, ...l.filter(p => p.id !== me.id)].slice(0, 13), A1 = all.slice(0, 5), A2 = all.slice(5);
  const put = (a, r, off, z) => a.map((p, i) => { const t = off + i * 360 / Math.max(a.length, r > 40 ? 6 : 3); return `<span class="rf1" style="--a:${t}deg;--r:${r}"><i>${p.photo ? `<img src="${ce(p.photo)}" alt="">` : `<b>${ce(first1(p.name)[0] || "")}</b>`}</i></span>`; }).join("");
  return `<div class="ring" aria-hidden="true"><u></u><u></u><div class="rin">${put(A1, 26, -90)}</div><div class="rout">${put(A2, 44, -70)}</div><img class="rlg" src="/flockr.svg" alt=""></div>`;
}
async function commLocked(){
  const u = S.user || {}, me = { id:meId(), name:u.name, photo:u.photo }, paint = (l, n) => { const more = n - 1; el("s-comm").innerHTML = `<div class="wrap pt rwr">${ringHTML(l, me)}<h1>${n > 1 ? `${n} people are in.` : "You're in."}</h1><p>${more > 0 ? `You and ${more} ${more === 1 ? "other" : "others"} are doing these 28 days together.` : "Everybody is doing the same 28 days."} We'll tell you when Community opens.</p>${me.photo ? "" : '<label class="pb red wide rad">Add my photo<input type="file" accept="image/*" hidden id="rg-f"></label>'}</div>`; const f = el("rg-f"); if(f) f.onchange = async e => { await handleProfilePhoto(e.target); commLocked(); }; };
  if(!document.querySelector("#s-comm .ring")) paint([], 1);
  try{ const r = await fkRpc("fk_ring"); if(r?.ok && !commOpen()) paint(r.faces, r.n); }catch(e){}
}
async function commLoad(){
  fkTheme(() => { const v = document.querySelector("#s-comm .ccv"); if(v) v.innerHTML = coverHTML(FT); });
  if(!commOpen()){ commLocked(); try{ FK = { ...FK, ...(await fkRpc("fk_app")) }; }catch(e){} if(!commOpen()) return; el("s-comm").innerHTML = ""; }
  const s = el("s-comm"); if(!s.children.length) s.innerHTML = `<div class="wrap pt"><h1 class="pg">Community</h1>${ghost}</div>`;
  let r; try{ r = await fkRpc("fk_feed", CF.topic ? { p_topic:CF.topic } : {}); }catch(e){} if(!r || !r.ok) return CF.theme ? showToast("Couldn't refresh. Check your data.", "error") : err("s-comm", commLoad);
  CF = { ...r, topic:CF.topic, more:r.posts.length === 20, since:r.posts.reduce((a, p) => p.at > a ? p.at : a, CF.since || "2026-01-01") }; keep(r.posts);
  if(!el("cfeed")){
    s.innerHTML = `<div class="wrap pt"><div class="ccv">${coverHTML(FT)}</div>${FK.community ? "" : `<a class="onlyu" href="/flockr/admin"><span><b>Members can't come in here yet</b>Switch it on when you're ready</span><em>Open settings</em></a>`}<div id="cppl"></div><div id="cask"></div>
      <div class="cbar"><button class="cw" data-new>${face({ name:S.user?.name, photo:S.user?.photo }, 40)}<span>Share something</span></button><button data-new="photo" aria-label="Post a photo">${ci("img", 24)}</button><button data-new="voice" aria-label="Post a voice note">${ci("mic", 24)}</button><button data-new="poll" aria-label="Ask with a poll">${ci("poll", 24)}</button></div>
      <div id="ctip"></div>
      <button id="cnew" hidden></button><div id="cfeed"></div></div>`;
    s.querySelector(".cbar").onclick = e => { const b = e.target.closest("[data-new]"); if(b) compose({ open:b.dataset.new }); };
    el("cnew").onclick = () => { el("cnew").hidden = true; el("cfeed").scrollIntoView({ behavior:"smooth", block:"start" }); commLoad(); };
    el("cppl").onclick = e => { const b = e.target.closest("[data-who]"); if(b) person(b.dataset.who); }; tip();
  }
 el("cnew").hidden = true; people(); askCard(); feed(el("cfeed"), CF.posts, true);
}
/* a birthday: a cake on their ring, first in the row, and one tap to wish them well. Only the day is shared, never the year */
const CAKE = s => `<svg width="${s}" height="${s}" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3.200c1.900 2.200 2.600 3.300 2.600 4.600a2.600 2.600 0 0 1-5.200 0c0-1.300.7-2.400 2.600-4.600z" fill="#F0603F"/><rect x="14.600" y="10" width="2.800" height="5.500" rx="1.200" fill="#8E7AE6"/><path d="M5 19.500A4.500 4.500 0 0 1 9.500 15h13a4.500 4.500 0 0 1 4.500 4.500V27a1.800 1.800 0 0 1-1.800 1.800H6.800A1.800 1.800 0 0 1 5 27z" fill="#8A4B2F"/><path d="M5 19.500A4.500 4.500 0 0 1 9.500 15h13a4.500 4.500 0 0 1 4.500 4.500v1.600c0 1.500-1.300 2.300-2.500 2.300s-1.900-1.300-2.900-1.300-1.600 1.900-2.900 1.900-1.700-1.900-2.800-1.900-1.600 1.900-2.900 1.900-1.800-1.900-2.800-1.900-1.600 1.300-2.700 1.300S5 22.600 5 21.100z" fill="#FFF3E2"/></svg>`;
function people(){
  const P = (CF.people || []).map((x, i) => [x, i]).sort((a, b) => (b[0].w.bd && b[0].w.id !== meId() ? 1 : 0) - (a[0].w.bd && a[0].w.id !== meId() ? 1 : 0) || a[1] - b[1]).map(x => x[0]), here = P.filter(x => x.here).length, up = P.filter(x => x.up).length;
  const line = CF.total ? `<b>${CF.today}</b> of ${CF.total} showed up today` : `<b>${P.length}</b> ${P.length === 1 ? "person" : "people"} here so far`;
  el("cppl").innerHTML = `<div class="hl"><span>${line}</span>${here > 1 ? `<span class="on">${here} online</span>` : ""}</div><div class="ppl">${P.slice(0, 60).map(x => `<button data-who="${x.w.id}" ${x.w.bd ? "data-bd" : ""} aria-label="${ce(x.w.name)}${x.w.bd ? ", birthday today" : ""}${x.up ? ", showed up today" : ""}"><span class="rg ${x.up ? "up" : ""} ${x.w.bd ? "bd" : ""}">${face(x.w, 58)}${x.w.bd ? `<em>${CAKE(23)}</em>` : ""}${x.here && x.w.id !== meId() ? "<i></i>" : ""}</span><small>${x.w.id === meId() ? "You" : ce(first1(x.w.name))}</small></button>`).join("")}</div><button class="ar l" aria-label="Show the people before" hidden>${ci("back", 20)}</button><button class="ar r" aria-label="Show more people" hidden>${ci("back", 20)}</button>`;
  /* arrows for a mouse; on a phone you swipe */
  const q = el("cppl").querySelector(".ppl"), [l, g] = el("cppl").querySelectorAll(".ar"), at = () => { l.hidden = q.scrollLeft < 8; g.hidden = q.scrollLeft + q.clientWidth > q.scrollWidth - 8; }, mv = d => e => { e.stopPropagation(); q.scrollBy({ left:d * q.clientWidth * .75, behavior:"smooth" }); };
  q.onscroll = at; l.onclick = mv(-1); g.onclick = mv(1); at(); setTimeout(at, 300);
}
function askCard(){
  const a = CF.ask, b = el("cask"); if(!a){ b.innerHTML = ""; return; }
  b.innerHTML = a.mine ? `<button class="askd" data-s>${ci("check", 20)}<span>You answered today's question</span><em>${a.n} ${a.n === 1 ? "answer" : "answers"}</em></button>` : `<div class="askc"><small>Today's question</small><h2>${ce(a.q)}</h2><div><button class="pb">Answer</button><span>${a.n ? `${a.n} ${a.n === 1 ? "person has" : "people have"} answered` : "Be the first to answer"}</span></div></div>`;
  b.querySelector(".pb")?.addEventListener("click", () => compose({ ask:a.q })); b.querySelector("[data-s]")?.addEventListener("click", () => el("cfeed").scrollIntoView({ behavior:"smooth" }));
}
function tip(){
  if(fkSeen("flk_tip_comm")) return;
  el("ctip").innerHTML = `<div class="tipc"><b>How this works</b><ul><li>${ci("cheer")}Tap the heart to cheer someone</li><li>${ci("reply")}Tap Reply to talk under a post</li><li><i></i>A red ring means they showed up today</li></ul><button class="pb">Got it</button></div>`;
  el("ctip").querySelector("button").onclick = () => { fkOnce("flk_tip_comm"); el("ctip").innerHTML = ""; };
}
function feed(box, posts, more){
  const e0 = "Be the first. Tell everybody what you're finishing.";
  box.innerHTML = posts.length ? posts.map(p => postHTML(p)).join("") + (more && CF.more ? '<button class="pb wide" id="cf-m">Show older posts</button>' : "") : `<div class="none">${ci("comm", 44)}<b>Nothing here yet</b><p>${e0}</p><button class="pb red" data-new>Write a post</button></div>`;
  wire(box); box.querySelector("[data-new]")?.addEventListener("click", () => compose());
  if(more && el("cf-m")) el("cf-m").onclick = async e => { e.target.disabled = true; try{ const l = CF.posts.filter(p => !p.pinned), r = await fkRpc("fk_feed", { p_before:l[l.length - 1].at, ...(CF.topic ? { p_topic:CF.topic } : {}) }); CF.posts.push(...keep(r.posts)); CF.more = r.posts.length === 20; feed(box, CF.posts, true); }catch(x){ e.target.disabled = false; } };
}
/* on a profile the posts go sideways, newest first. In Community they go down */
function side(box, posts, id){
  box.innerHTML = `<div class="hz ${posts.length > 1 ? "" : "one"}"></div>${posts.length > 1 ? `<div class="hzn"><button type="button" aria-label="Newer posts">${CHV("M15 5l-7 7 7 7")}</button><span></span><button type="button" aria-label="Older posts">${CHV("M9 5l7 7-7 7")}</button></div>` : ""}`;
  const z = box.querySelector(".hz"), n = box.querySelector(".hzn"), step = () => z.children.length > 1 ? z.children[1].offsetLeft - z.children[0].offsetLeft : 1; let more = posts.length >= 20, busy = false; feed(z, posts); z.addEventListener("click", e => { const t = e.target.closest(".ptx"); if(t && !e.target.closest("a,button") && t.scrollHeight > t.clientHeight + 2) t.closest(".po").querySelector("footer [data-th]")?.click(); }); if(!n) return;
  const [a, b] = n.querySelectorAll("button"), at = () => z.scrollLeft + z.clientWidth >= z.scrollWidth - 4 ? posts.length : Math.round(z.scrollLeft / step()) + 1;
  const paint = async () => { const i = at(); n.querySelector("span").textContent = `${i} of ${posts.length}${more ? "+" : ""}`; a.disabled = i <= 1; b.disabled = i >= posts.length; if(!more || busy || i < posts.length - 3) return; busy = true; try{ const k = await fkRpc("fk_feed", { p_before:posts[posts.length - 1].at, p_member:id }), x = z.scrollLeft; more = k.posts.length >= 20; posts.push(...keep(k.posts)); feed(z, posts); z.scrollLeft = x; }catch(e){ more = false; } busy = false; paint(); };
  z.onscroll = paint; a.onclick = () => z.scrollBy({ left:-step(), behavior:"smooth" }); b.onclick = () => z.scrollBy({ left:step(), behavior:"smooth" }); n.querySelector("span").textContent = `1 of ${posts.length}${more ? "+" : ""}`; a.disabled = true; box.closest("details")?.addEventListener("toggle", paint);
}
const CHV = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const vid = p => p.video ? `<button class="yt" data-yt="${ce(p.video)}" aria-label="Play ${ce(p.title || "video")}"><img src="https://i.ytimg.com/vi/${ce(p.video)}/hqdefault.jpg" alt="" loading="lazy"><span>${ci("play", 34)}</span></button>` : "";
const voiceHTML = u => `<div class="vn"><button data-au aria-label="Play voice note">${ci("play", 26)}</button><div class="wv">${[8,14,22,12,18,26,16,10,20,28,18,12,24,16,9,19,25,13,21,11,17,23,10,15].map(h => `<i style="height:${h}px"></i>`).join("")}</div><time>0:00</time><audio preload="none" src="${ce(u)}"></audio></div>`;
function pollHTML(p){
  const t = p.poll.o.reduce((a, o) => a + o.n, 0), my = p.poll.my, done = my !== null;
  return `<div class="pl ${done ? "dn" : ""}">${p.poll.o.map((o, i) => { const c = t ? Math.round(o.n / t * 100) : 0; return `<button data-v="${i}" aria-pressed="${my === i}">${done ? `<i style="width:${c}%"></i>` : ""}<span>${ce(o.t)}</span>${done ? `<b>${c}%</b>` : ""}</button>`; }).join("")}<small>${t} ${t === 1 ? "vote" : "votes"}${done ? ". Tap another to change yours." : ""}</small></div>`;
}
/* the pinned post folds to three lines once somebody has had it on screen */
const PINS = {}, pinSeen = p => { if((p.body || "").length < 200) return false; const k = "flk_pin_" + p.id; if(!(k in PINS)){ try{ PINS[k] = !!localStorage.getItem(k); }catch(e){ PINS[k] = false; } if(!PINS[k]) setTimeout(() => { if(document.querySelector(`#cfeed [data-id="${p.id}"]`)) try{ localStorage.setItem(k, "1"); }catch(e){} }, 6000); } return PINS[k]; };
function postHTML(p, full){
  let lk = ""; if(p.kind === "proof" && p.body){ lk = (p.body.match(/Link:\s*(https?:\/\/\S+)\s*$/i) || [])[1] || ""; if(lk) p = { ...p, body:noteOf({ note:p.body }) }; }
  const pf = p.pinned && !full && pinSeen(p), long = !full && !p.who?.host && (p.body || "").length > 420, body = long ? p.body.slice(0, 360).replace(/\s+\S*$/, "") + "..." : p.body;
  return `<article class="po ${pf ? "pfd" : ""}" data-id="${p.id}"><button class="av" data-who="${p.who.id}" aria-label="${ce(p.who.name)}">${face(p.who, 44)}</button><div class="pm"><header><button data-who="${p.who.id}"><b>${ce(p.who.name)}</b></button>${p.who.host ? '<span class="tg">Host</span>' : ""}${p.kind === "proof" ? `<span class="tg d">Day ${p.day}</span>` : ""}<time>${ago(p.at)}${p.edited ? ", edited" : ""}</time><button class="mo3" data-more aria-label="More">${ci("more", 20)}</button></header>
    ${p.pinned || p.topic ? `<p class="mk">${p.pinned ? `<span>${ci("pin", 14)}Pinned</span>` : ""}${p.topic ? `<span class="${p.topic}">${TAG[p.topic]}</span>` : ""}</p>` : ""}${p.goal ? `<p class="gl">${ce(p.goal)}</p>` : ""}${p.why ? `<p class="gwy">${ce(p.why)}</p>` : ""}${p.ask ? `<p class="qa">${ce(p.ask)}</p>` : ""}${body ? `<p class="ptx ${!p.image && !p.voice && !p.poll && !p.ask && body.length < 70 && !/https?:/.test(body) ? "shrt" : ""}">${golink({ ...p, body })}${long ? ' <button class="rm" data-th>Read more</button>' : ""}</p>${pf ? '<button class="rm pfm" data-th>Read more</button>' : ""}` : ""}${p.image ? `<button class="im" data-im="${ce(p.image)}" aria-label="Open photo"><img src="${ce(p.image)}" alt="" loading="lazy"></button>` : ""}${lk ? YTS(lk)[0] ? vid({ video:YTS(lk)[0], title:`${p.who.name}'s video` }) : linkCard(lk) : ""}${p.voice ? voiceHTML(p.voice) : ""}${p.poll ? `<div data-poll>${pollHTML(p)}</div>` : ""}${acts(p)}${full ? "" : lastHTML(p)}</div></article>`;
}
const lastHTML = p => `<div class="lr" data-lr>${(p.last || []).length ? `<button data-th>${p.replies > p.last.length ? `<small>See all ${p.replies} replies</small>` : ""}${p.last.map(x => `<span><b>${ce(x.n)}</b> ${ce(x.b)}</span>`).join("")}</button>` : ""}</div>`;
const actIn = p => `<button data-ch aria-pressed="${!!p.cheered}" aria-label="${p.cheered ? "Take back your cheer" : "Cheer"}">${ci("cheer")}<span>${p.cheered ? "Cheered" : "Cheer"}</span></button><button data-th>${ci("reply")}<span>${p.replies ? p.replies + (p.replies === 1 ? " reply" : " replies") : "Reply"}</span></button>${p.cheers ? `<button class="rx" data-rx aria-label="${p.cheers} cheers. See who">${ci("cheer", 16)}<b>${p.cheers}</b></button>` : ""}`;
const acts = p => `<footer>${actIn(p)}</footer>`;
/* tap links: a word in [square brackets] in Genie's own posts and updates takes people straight to the thing. Nobody else's brackets do anything */
const GO = [["ntf", /notif/i, "Notifications", "turn on notifications"], ["phone", /phone|home screen|install/i, "Put on phone", "put Flockr on your phone"], ["proof", /proof|upload/i, "Upload proof", "upload your proof"], ["dash", /dashboard/i, "Dashboard", "open your dashboard"], ["set", /settings/i, "Settings", "open your settings"]];
/* a member's name in square brackets opens their page. Only when one person has that name */
const goWho = t => { const k = t.trim().toLowerCase(), L = (CF.people || []).filter(x => x.w.name.toLowerCase() === k || first1(x.w.name).toLowerCase() === k); return L.length === 1 ? L[0].w.id : ""; };
const golink = p => { const h = link(p.body); return p.kind === "genie" || p.who?.host ? h.replace(/\[([^\[\]<>]{2,60})\]/g, (m, t) => { const w = goWho(t); if(w) return `<button type="button" class="golk" data-go="who" data-id="${w}">${t}</button>`; const g = GO.find(x => x[1].test(t)); return g ? `<button type="button" class="golk" data-go="${g[0]}">${t}</button>` : m; }) : h; };
const goPlain = s => String(s || "").replace(/\[([^\[\]]{2,60})\]/g, "$1");
document.addEventListener("click", e => { const b = e.target.closest?.("[data-go]"); if(!b) return; e.preventDefault(); e.stopPropagation(); const k = b.dataset.go; trackEvent("tap_link", { to:k }); if(k === "who") return person(b.dataset.id); if(k === "ntf") return fkNotify(); if(k === "phone") return fkPhone.installed ? showToast("Flockr is already on your phone.", "success") : openInstall(); if(k === "set") return openProfile(); shut(); fkTab("dash"); if(k === "proof") setTimeout(() => document.getElementById("up-btn")?.click(), 350); }, true);
/* the buttons that write them, for Genie only */
const goBar = '<div class="gob" role="group" aria-label="Add a tap link"><span>Add a link</span>' + GO.map(g => `<button type="button" data-gi="${g[0]}">${g[2]}</button>`).join("") + "</div>";
function goBarOn(box, t){ box.querySelectorAll("[data-gi]").forEach(b => b.onclick = () => { const w = "[" + GO.find(g => g[0] === b.dataset.gi)[3] + "]", a = t.selectionStart ?? t.value.length, z = t.selectionEnd ?? a, pre = t.value.slice(0, a), gap = pre && !/\s$/.test(pre) ? " " : ""; t.value = pre + gap + w + t.value.slice(z); const n = a + gap.length + w.length; t.focus(); t.setSelectionRange(n, n); t.dispatchEvent(new Event("input")); }); }

/* one post can be on screen twice (feed and open post): refresh both */
function repaint(id){ const p = PS[id]; if(!p) return; document.querySelectorAll(`[data-id="${id}"]`).forEach(a => { const f = a.querySelector("footer"), v = a.querySelector("[data-poll]"), l = a.querySelector("[data-lr]"); if(f) f.innerHTML = actIn(p); if(v) v.innerHTML = pollHTML(p); if(l) l.outerHTML = lastHTML(p); }); }
const fresh = p => { if(!p) return; PS[p.id] = p; const i = CF.posts.findIndex(q => q.id === p.id); if(i > -1) CF.posts[i] = p; repaint(p.id); };
async function react(id, kind){
  const p = PS[id]; if(!p) return; const old = { ...p }, k = kind || p.my || "love", off = p.my === k;
  Object.assign(p, { my:off ? null : k, cheered:!off, cheers:p.cheers + (off ? -1 : p.my ? 0 : 1), rx:off ? (p.cheers > 1 ? p.rx : []) : [...new Set([...(p.rx || []), k])] }); repaint(id); if(!off){ buzz(12); document.querySelectorAll(`[data-id="${id}"] [data-ch]`).forEach(b => b.classList.add("pop")); }
  try{ const r = await fkRpc("fk_cheer", { p_post:id, p_kind:k }); if(!r.ok) throw 0; fresh(r.post); }catch(e){ PS[id] = Object.assign(p, old); repaint(id); showToast("That didn't go through. Check your data.", "error"); }
}
let lastIm = 0, imT = null;
function wire(box){
  box.onclick = async e => {
    const b = e.target.closest("button"); if(!b) return; const art = b.closest("[data-id]"), id = art?.dataset.id;
    if(b.dataset.who) return person(b.dataset.who);
    if(b.dataset.im){ if(Date.now() - lastIm < 300){ clearTimeout(imT); lastIm = 0; b.insertAdjacentHTML("beforeend", `<span class="hb">${ci("cheer", 70)}</span>`); setTimeout(() => b.querySelector(".hb")?.remove(), 800); if(!PS[id]?.my) react(id, "love"); return; } lastIm = Date.now(); imT = setTimeout(() => photo(b.dataset.im), 300); return; }
    if(b.dataset.yt) { b.outerHTML = `<div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0&playsinline=1" title="Video" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe></div>`; return; }
    if("au" in b.dataset) return playVoice(b.closest(".vn"));
    if("ch" in b.dataset)return react(id);
    if("rx" in b.dataset) return whoCheered(id);
    if(b.dataset.v !== undefined && b.closest("[data-poll]")){ const n = +b.dataset.v, p = PS[id]; if(!p || p.poll.my === n) return; buzz(12); try{ const r = await fkRpc("fk_vote", { p_post:id, p_opt:n }); if(!r.ok) throw 0; fresh(r.post); }catch(x){ showToast("Your vote didn't go through", "error"); } return; }
    if("th" in b.dataset){ if(!b.closest("#fk-sheet .tp")) thread(id); else el("rf-i")?.focus(); return; }
    if("more" in b.dataset) return more({ p_post:id }, PS[id], () => { CF.posts = CF.posts.filter(p => p.id !== id); shut(); document.querySelectorAll(`[data-id="${id}"]`).forEach(x => x.remove()); });
  };
}
function playVoice(v){
  const a = v.querySelector("audio"), b = v.querySelector("button"), w = [...v.querySelectorAll(".wv i")], t = v.querySelector("time");
  if(!a.paused) return a.pause(); document.querySelectorAll(".vn audio").forEach(x => x !== a && x.pause());
  a.onplay = () => b.innerHTML = ci("pause", 26); a.onpause = () => b.innerHTML = ci("play", 26); a.onended = () => { w.forEach(i => i.className = ""); };
  a.ontimeupdate = () => { t.textContent = clock(a.currentTime); const d = isFinite(a.duration) ? a.duration : 60; w.forEach((i, n) => i.className = n / w.length < a.currentTime / d ? "on" : ""); };
  a.play().catch(() => showToast("That voice note didn't play", "error"));
}
const clock = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
function photo(u){ const d = document.createElement("div"); d.className = "lbx"; d.innerHTML = `<img src="${ce(u)}" alt=""><button aria-label="Close">×</button>`; d.onclick = () => d.remove(); document.body.append(d); }
function sheet(html, title){
  let s = el("fk-sheet"); if(!s){ s = document.createElement("div"); s.id = "fk-sheet"; document.body.append(s); s.onclick = e => { if(e.target === s) shut(); }; }
  clearInterval(thT); s.onleave?.(); s.onleave = null; s.className = "";
  s.innerHTML = `<div class="in" role="dialog" aria-modal="true" aria-label="${ce(title)}"><header><b>${ce(title)}</b><button aria-label="Close">×</button></header><div class="bx">${html}</div></div>`; s.hidden = false; s.querySelector("header button").onclick = shut; return s.querySelector(".bx");
}
let thT = null;
const shut = () => { clearInterval(thT); const s = el("fk-sheet"); if(s){ s.onleave?.(); s.onleave = null; s.hidden = true; s.innerHTML = ""; } };
document.addEventListener("keydown", e => { if(e.key === "Escape"){ const l = document.querySelector(".lbx"); l ? l.remove() : shut(); } });
async function whoCheered(id){
  const b = sheet(wait, "Cheers"); let r = []; try{ r = await fkRpc("fk_reacts", { p_post:id }); }catch(e){}
  b.innerHTML = r.length ? r.map(x => `<button class="wh" data-who="${x.w.id}">${face(x.w, 42)}<b>${ce(x.w.name)}</b><em>${ci("cheer", 18)}</em></button>`).join("") : '<div class="none"><p>No cheers yet.</p></div>'; b.onclick = e => { const w = e.target.closest("[data-who]"); if(w) person(w.dataset.who); };
}
function more(arg, p, gone){
  const own = p && p.who?.id === meId(), boss = !!S._row?.owner;
  const b = sheet(`<div class="opts">${own && p.kind === "post" && arg.p_post ? "<button data-e>Edit</button>" : ""}${boss && arg.p_post && p?.kind !== "genie" ? `<button data-pin>${p?.pinned ? "Unpin" : "Pin to the top"}</button>` : ""}${p?.mine ? '<button data-d class="rdt">Delete</button>' : ""}${own ? "" : "<button data-r>Report to Genie's team</button>"}</div>`, "Options");
  const act = async (fn, msg, after) => { try{ const r = await fkRpc(fn, arg); if(r && r.ok === false) throw 0; shut(); showToast(msg, "success"); after && after(); }catch(e){ showToast("That didn't go through", "error"); } };
  b.querySelector("[data-e]")?.addEventListener("click", () => compose({ edit:p })); b.querySelector("[data-pin]")?.addEventListener("click", () => act("fk_pin", p.pinned ? "Unpinned" : "Pinned to the top", commLoad));
  b.querySelector("[data-d]")?.addEventListener("click", () => { if(confirm("Delete this for everybody?")) act("fk_remove", "Deleted", gone); }); b.querySelector("[data-r]")?.addEventListener("click", () => act("fk_report", "Thank you. We'll look at it."));
}

/* ── writing a post: words, a photo, a voice note or a poll ── */
const DRAFT = "flk_draft";
function compose(o = {}){
  const ed = o.edit, d = !ed && !o.ask ? (() => { try{ return sessionStorage.getItem(DRAFT) || ""; }catch(e){ return ""; } })() : ed?.body || "";
  const b = sheet(`<form class="cps">${o.ask ? `<p class="qa">${ce(o.ask)}</p>` : ""}<div class="cwr">${face({ name:S.user?.name, photo:S.user?.photo }, 42)}<textarea id="cp-t" rows="3" maxlength="1500" placeholder="${o.ask ? "Your answer" : "What do you want to say?"}" aria-label="Write your post">${ce(d)}</textarea></div>
    <div id="cp-x"></div>${S._row?.owner ? goBar : ""}
    <div class="cf2">${ed ? "<span></span>" : `<div><label class="ib" aria-label="Add a photo">${ci("img", 25)}<input type="file" id="cp-f" accept="image/*" hidden></label><button type="button" class="ib" data-voice aria-label="Record a voice note">${ci("mic", 25)}</button>${o.ask ? "" : `<button type="button" class="ib" data-poll2 aria-label="Add a poll">${ci("poll", 25)}</button>`}</div>`}<button class="pb red" id="cp-go">${ed ? "Save" : "Post"}</button></div></form>`, ed ? "Edit post" : o.ask ? "Today's question" : "New post");
  const f = b.querySelector("form"), t = el("cp-t"), x = el("cp-x"), go = el("cp-go"); let topic = o.topic || "", img = null, snd = null, poll = false, rec = null, tm = null;
  const ok = () => { t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, innerHeight * .34) + "px"; const ps = [...x.querySelectorAll(".pi")].filter(i => i.value.trim()).length; go.disabled = !!rec || !(t.value.trim() || img || snd) || (poll && (ps < 2 || !t.value.trim())); if(!ed && !o.ask) try{ sessionStorage.setItem(DRAFT, t.value); }catch(e){} };
  const clear = () => { img = snd = null; poll = false; x.innerHTML = ""; t.placeholder = o.ask ? "Your answer" : "What do you want to say?"; ok(); }, xb = '<button type="button" class="rx1" aria-label="Remove">×</button>';
  const stop = () => { clearInterval(tm); if(rec && rec.state !== "inactive") rec.stop(); };
  el("fk-sheet").onleave = () => { if(rec){ rec.onstop = null; stop(); rec.stream.getTracks().forEach(k => k.stop()); rec = null; } };
  const mkPoll = () => { stop(); clear(); poll = true; t.placeholder = "Ask your question"; x.innerHTML = `<div class="pb4">${[1, 2, 3, 4].map(i => `<input class="pi" maxlength="60" placeholder="${i < 3 ? "Choice " + i : "Choice " + i + " (optional)"}" aria-label="Choice ${i}">`).join("")}${xb}</div>`; x.oninput = ok; x.querySelector(".rx1").onclick = clear; ok(); t.focus(); };
  const mkVoice = async () => {
    if(rec) return; clear(); let st; try{ st = await navigator.mediaDevices.getUserMedia({ audio:true }); }catch(e){ return showToast("Allow the microphone to record", "error"); }
    if(!document.contains(f)) return st.getTracks().forEach(k => k.stop());
    const mt = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg"].find(m => MediaRecorder.isTypeSupported(m)) || "", ch = [], t0 = Date.now(); rec = new MediaRecorder(st, mt ? { mimeType:mt } : {}); buzz(20);
    x.innerHTML = '<div class="rcd"><i></i><b>0:00</b><span>Recording</span><button type="button" class="pb red">Stop</button></div>'; ok();
    tm = setInterval(() => { const s = (Date.now() - t0) / 1e3; x.querySelector("b").textContent = clock(s); if(s >= 120) stop(); }, 250);
    rec.ondataavailable = e => e.data.size && ch.push(e.data); rec.onstop = () => { clearInterval(tm); const ty = (rec.mimeType || mt || "audio/webm").split(";")[0]; st.getTracks().forEach(k => k.stop()); rec = null; snd = new Blob(ch, { type:ty }); x.innerHTML = `<div class="hv">${voiceHTML(URL.createObjectURL(snd))}${xb}</div>`; x.querySelector("[data-au]").onclick = () => playVoice(x.querySelector(".vn")); x.querySelector(".rx1").onclick = clear; ok(); };
    rec.start(500); x.querySelector("button").onclick = stop;
  };
  t.oninput = ok; if(S._row?.owner) goBarOn(f, t);
  f.querySelector("[data-voice]")?.addEventListener("click", mkVoice); f.querySelector("[data-poll2]")?.addEventListener("click", mkPoll);
  if(el("cp-f")) el("cp-f").onchange = async e => { const z = e.target.files[0]; e.target.value = ""; if(!z) return; try{ const p = await _compressProofImage(z, 1440, .84); stop(); clear(); img = p.blob; x.innerHTML = `<div class="pv"><img src="${p.dataUrl || URL.createObjectURL(z)}" alt="">${xb}</div>`; x.querySelector(".rx1").onclick = clear; ok(); }catch(q){ showToast("That picture didn't open. Try another.", "error"); } };
  f.onsubmit = async e => {
    e.preventDefault(); if(go.disabled) return; go.disabled = true; go.textContent = ed ? "Saving..." : "Posting..."; let r, url = null, vu = null, bad = false;
    try{
      if(ed) r = await fkRpc("fk_edit", { p_post:ed.id, p_body:t.value });
      else {
        const n = `${meId()}/post-${Date.now()}`; if(img) bad = !(url = await uploadToStorage("uploads", n + ".jpg", img, "image/jpeg")); if(snd) bad = !(vu = await uploadToStorage("chat-voice", n + (/mp4/.test(snd.type) ? ".m4a" : /ogg/.test(snd.type) ? ".ogg" : ".webm"), snd, snd.type));
        if(!bad) r = await fkRpc("fk_post", { p_body:t.value, p_image:url, p_voice:vu, p_poll:poll ? [...x.querySelectorAll(".pi")].map(i => i.value.trim()).filter(Boolean) : null, p_topic:topic || null, p_ask:o.ask || null });
      }
    }catch(q){}
    if(!r || !r.ok){ go.disabled = false; go.textContent = ed ? "Save" : "Post"; return showToast(r?.error === "many" ? "That's a lot of posts for one day. Come back tomorrow." : "That didn't post. Check your data and try again.", "error"); }
    if(!ed && !o.ask) try{ sessionStorage.removeItem(DRAFT); }catch(q){} shut(); buzz(15); showToast(ed ? "Saved" : "Posted", "success"); if(ed) PS[ed.id] = r.post; else CF.topic = "";
    if(fkTabNow === "comm"){ await commLoad(); if(!ed) el("cfeed").scrollIntoView({ behavior:"smooth", block:"start" }); } else if(fkTabNow === "me") meLoad();
  };
  ok(); if(o.open === "poll") mkPoll(); else if(o.open === "voice") mkVoice(); else { if(o.open === "photo") el("cp-f").click(); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
}

/* ── one post and everything said under it ── */
async function thread(id, target){
  const b = sheet(wait, "Post"); let r, to = null, n = -1, sig = ""; const get = async () => { try{ return await fkRpc("fk_thread", { p_post:id }); }catch(e){} };
  r = await get(); if(!r || !r.ok){ b.innerHTML = '<div class="none"><p>This post is no longer here.</p></div>'; return; } if(!document.contains(b)) return;
  if(r.post.kind === "wall") return r.post.who.id === meId() ? (shut(), fkTab("me")) : person(r.post.who.id); const g = r.post.kind === "genie"; PS[id] = r.post; b.classList.add("thr");
  b.innerHTML = `<div class="ts"><div class="tp">${g ? `<article class="up" data-id="${id}">${vid(r.post)}${r.post.title ? `<h2>${ce(r.post.title)}</h2>` : ""}${r.post.body ? `<p class="ptx">${golink(r.post)}</p>` : ""}${acts(r.post)}</article>` : postHTML(r.post, true)}</div><div class="rl"></div></div><form class="rf"><p class="rto" hidden></p><div>${face({ name:S.user?.name, photo:S.user?.photo }, 36)}<textarea id="rf-i" rows="1" maxlength="600" placeholder="${g ? "Write a reply" : `Reply to ${ce(first1(r.post.who.name))}`}" aria-label="Write a reply"></textarea><button class="sd" aria-label="Send" disabled>${ci("send", 22)}</button></div></form>`;
  const ts = b.querySelector(".ts"), rl = b.querySelector(".rl"), f = b.querySelector("form"), i = el("rf-i"), sd = f.querySelector(".sd"), rt = f.querySelector(".rto"); wire(b.querySelector(".tp"));
  const paint = down => { const s = JSON.stringify(r.replies.map(x => [x.id, x.likes, x.liked, x.body])); if(s === sig) return; sig = s;
    rl.innerHTML = r.replies.length ? r.replies.map(x => `<div class="rp ${x.to ? "in2" : ""}" data-r="${x.id}"><button data-who="${x.who.id}" aria-label="${ce(x.who.name)}">${face(x.who, x.to ? 30 : 36)}</button><div><div class="bb"><b>${ce(x.who.name)}</b>${x.who.host ? '<span class="tg">Host</span>' : ""}<p>${x.to ? `<u>${ce(x.to)}</u> ` : ""}${link(x.body)}</p></div><div class="ra"><time>${ago(x.at)}</time><button data-lk aria-pressed="${x.liked}">${x.liked ? "Liked" : "Like"}${x.likes ? ` · ${x.likes}` : ""}</button><button data-to>Reply</button><button data-rm aria-label="More">${ci("more", 17)}</button></div></div></div>`).join("") : '<div class="none sm"><b>No replies yet</b><p>Say something useful.</p></div>';
    if(down || (n > -1 && r.replies.length > n && ts.scrollHeight - ts.scrollTop - ts.clientHeight < 180)) ts.scrollTop = ts.scrollHeight; n = r.replies.length; };
  paint(target === "end"); thT = setInterval(async () => { if(document.hidden || !document.contains(b)) return; const x = await get(); if(x?.ok && document.contains(b)){ r = x; paint(); fresh(x.post); } }, 7000);
  rl.onclick = async e => { const q = e.target.closest("button"), row = q?.closest(".rp"); if(!row) return; const x = r.replies.find(z => z.id === row.dataset.r); if(!x) return; if(q.dataset.who) return person(q.dataset.who);
    if("to" in q.dataset){ to = x; rt.hidden = false; rt.innerHTML = `Replying to <b>${ce(x.who.name)}</b><button type="button" aria-label="Cancel">×</button>`; rt.querySelector("button").onclick = () => { to = null; rt.hidden = true; }; return i.focus(); }
    if("lk" in q.dataset){ buzz(10); try{ const k = await fkRpc("fk_like", { p_reply:x.id }); if(!k.ok) throw 0; x.likes = k.likes; x.liked = k.liked; paint(); }catch(z){ showToast("That didn't go through", "error"); } return; }
    if("rm" in q.dataset) more({ p_reply:x.id }, x, () => thread(id)); };
  const size = () => { i.style.height = "auto"; i.style.height = Math.min(i.scrollHeight, 120) + "px"; sd.disabled = !i.value.trim(); }; i.oninput = size; if(matchMedia("(pointer:fine)").matches) i.onkeydown = e => { if(e.key === "Enter" && !e.shiftKey){ e.preventDefault(); f.requestSubmit(); } };
  f.onsubmit = async e => { e.preventDefault(); if(!i.value.trim() || sd.disabled) return; sd.disabled = true; let k; try{ k = await fkRpc("fk_reply", { p_post:id, p_body:i.value, p_to:to?.id || null }); }catch(x){}
    if(!k || !k.ok){ sd.disabled = false; return showToast("That didn't send. Try again.", "error"); } buzz(12); i.value = ""; to = null; rt.hidden = true; size(); const x = await get(); if(x?.ok && document.contains(b)){ r = x; paint(true); fresh(x.post); } };
}
/* every row on the profile has its own icon */
const rowIc = k => `<i class="ric">${ci(k, 21)}</i>`;
const PLUS = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="3.200" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const strip = (days, day) => `<div class="st28">${Array.from({ length:28 }, (_, i) => `<i class="${days.includes(i + 1) ? "on" : i + 1 < day ? "ms" : ""}"></i>`).join("")}</div>`;
async function person(id){
  if(id === meId()){ shut(); return fkTab("me"); }
  const b = sheet(wait, "Member"); let r, f; try{ [r, f] = await Promise.all([fkRpc("fk_member", { p_id:id }), fkRpc("fk_feed", { p_member:id })]); }catch(e){} if(!r || !r.ok){ b.innerHTML = '<div class="none"><p>This profile is no longer here.</p></div>'; return; }
  const nm = first1(r.who.name), show = r.who.host ? "" : f?.posts?.length ? "" : r.days.length ? `${nm} is keeping the details private. You can still see the days they showed up.` : `${nm} hasn't uploaded yet. Their first proof will show here.`;
  b.innerHTML = `<div class="pcv">${coverTop(r.cover ? { cover_url:r.cover.url, cover_mode:r.cover.mode } : null, id)}</div><div class="ph up2">${face(r.who, 92)}<div><h2>${ce(r.who.name)}</h2><p>${r.who.host ? "Host of Flockr" : r.day > 0 ? `Day ${Math.min(28, r.day)} of 28` : "Starts soon"}</p></div><button type="button" class="cmb" aria-label="Comments">${ci("reply", 21)}<b hidden></b></button></div>${r.who.bd ? `<div class="bdc">${CAKE(40)}<span><b>It's ${ce(nm)}'s birthday today</b></span><button type="button" class="pb red" data-wish>Wish ${ce(nm)}</button></div>` : ""}${r.goal ? `<div class="tkg vis"><h2 class="${r.goal.length > 60 ? "s" : ""}">${ce(r.goal.replace(/\s*\n+\s*/g, " "))}${r.short ? ` by ${FkForm.lastDay()}` : ""}</h2>${r.why || r.why_p ? `<p>${ce(r.why || r.why_p)}</p>` : ""}${r.why_p ? "<small>Private. Only you can see this.</small>" : ""}</div>` : ""}${flAsk(r, id)}${chBtn(r, id)}${r.p ? tPage(r.p) : ""}${doneList(r.done)}${r.phone ? `<a class="pb wide wa" href="https://wa.me/${ce(String(r.phone).replace(/\D/g, "").replace(/^0/, "234"))}" target="_blank" rel="noopener">Message on WhatsApp</a>` : ""}<section class="mse"><h3>What ${ce(nm)} has done</h3>${show ? `<p class="mut">${ce(show)}</p>` : ""}<div id="mfeed"></div></section>`;
  el("fk-sheet").classList.add("full"); b.scrollTop = 0;
  if(f?.posts?.length) side(el("mfeed"), keep(f.posts), id);
  /* comments open from the button at the top, on their own page */
  const cm = b.querySelector(".cmb"), toWall = say => { const c = sheet(`<h1 class="pg">Comments for ${ce(nm)}</h1><div class="cmw"></div>`, `Comments for ${nm}`), s = el("fk-sheet"); s.classList.add("full"); s.querySelector("header button").onclick = () => person(id); wall(c.querySelector(".cmw"), id, r.who.name).then(() => { const t = c.querySelector("textarea"); if(say && t){ t.value = say; t.oninput(); } if(say || matchMedia("(pointer:fine)").matches) t?.focus(); }); }; cm.onclick = () => toWall(); b.querySelector("[data-wish]")?.addEventListener("click", () => toWall(`Happy birthday, ${nm}!`));
  fkRpc("fk_wall", { p_member:id }).then(w => { const n = w?.replies?.length, k = cm.querySelector("b"); if(n){ k.textContent = n; k.hidden = false; } }).catch(() => {});
}

/* ── updates: from Genie, and what happened on your own posts. Opening a side marks it as read, so its number goes away ── */
let updSeg = null;
async function updLoad(){
  if(!el("s-upd").children.length) el("s-upd").innerHTML = wait; let r; try{ r = await fkRpc("fk_updates"); }catch(e){} if(!r || !r.ok) return err("s-upd", updLoad); keep(r.posts);
  let ng = r.posts.filter(x => x.at > r.seen).length, nm = r.mine.filter(x => x.at > r.nseen).length; updSeg = nm && !ng ? "mine" : ng && !nm ? "genie" : updSeg || "mine";
  // cheers on the same post become one line: "Ada and 3 others cheered your post"
  const L = [], by = {}; r.mine.forEach(x => { const k = x.kind === "cheer" ? "c" + x.post : null; if(k && by[k]){ if(!by[k].all.includes(x.who.name)) by[k].all.push(x.who.name); return; } const y = { ...x, all:x.who ? [x.who.name] : [], nw:x.at > r.nseen }; if(k) by[k] = y; L.push(y); });
  el("s-upd").innerHTML = `<div class="wrap pt"><h1 class="pg">Updates</h1><div class="seg"><button data-s="mine">For you<em hidden></em></button><button data-s="genie">From Genie<em hidden></em></button></div><div id="ub"></div></div>`;
  const nums = () => [["genie", ng], ["mine", nm]].forEach(([k, n]) => { const e = el("s-upd").querySelector(`[data-s=${k}] em`); e.hidden = !n; e.textContent = n; });
  const read = async () => { const had = updSeg === "genie" ? ng : nm; if(updSeg === "genie") ng = 0; else nm = 0; nums(); setDot(ng + nm); if(!had) return; try{ setDot(await fkRpc("fk_seen", { p_tab:updSeg })); }catch(e){} if(updSeg === "mine"){ setTimeout(() => el("s-upd").querySelectorAll(".nt.nw").forEach(x => x.classList.add("rd")), 2500); L.forEach(x => x.old = true); } };
  const who = x => x.all.length > 1 ? `<b>${ce(x.all[0])}</b> and ${x.all.length === 2 ? `<b>${ce(x.all[1])}</b>` : x.all.length - 1 + " others"}` : `<b>${ce(x.who.name)}</b>`;
  const say = { cheer:x => `${who(x)} cheered your ${x.day ? "day " + x.day : "post"}${x.txt && !x.day ? `<q>${ce(x.txt)}</q>` : ""}`, reply:x => `${who(x)} replied to your ${x.day ? "day " + x.day : "post"}<q>${ce(x.txt)}</q>`, back:x => `${who(x)} replied to you<q>${ce(x.txt)}</q>`, like:x => `${who(x)} liked your reply<q>${ce(x.txt)}</q>`, ask:x => `${who(x)} wants to team up with you`, yes:x => `${who(x)} said yes. You're a team now`, nudge:x => `${who(x)} is reminding you to upload today`, wall:x => `${who(x)} commented on your profile<q>${ce(x.txt)}</q>`, check:x => `<b>Your coach saw your day ${x.day}</b>${x.txt ? `<q>${ce(x.txt)}</q>` : ""}`, coach:x => `<b>Your coach</b> sent you a message<q>${ce(x.txt)}</q>`, msg:x => `${who(x)} sent you a private message<q>${ce(x.txt)}</q>` };
  const ic = x => x.who ? `<span class="nf">${face(x.who, 44)}<i>${ci(x.kind === "cheer" || x.kind === "like" ? "cheer" : ["ask", "yes", "nudge"].includes(x.kind) ? "bird" : "reply", 13)}</i></span>` : `<span class="fc ck">${ci(x.kind === "coach" ? "reply" : "check", 22)}</span>`;
  const paint = () => { el("s-upd").querySelectorAll("[data-s]").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === updSeg)); const u = el("ub");
    if(updSeg === "genie"){ u.innerHTML = r.posts.length ? r.posts.map(p => `<article class="up" data-id="${p.id}"><header>${p.pinned ? `<span class="tg">${ci("pin", 14)} Pinned</span>` : ""}<time>${ago(p.at)}</time></header>${vid(p)}${p.image ? `<img class="ui" src="${ce(p.image)}" alt="" loading="lazy">` : ""}${p.title ? `<h2>${ce(p.title)}</h2>` : ""}${p.body ? `<p class="ptx">${golink(p)}</p>` : ""}${acts(p)}</article>`).join("") : `<div class="none">${ci("upd", 44)}<b>Nothing from Genie yet</b><p>His videos, session replays and messages will land here.</p></div>`; wire(u); }
    else { u.onpointerdown = null;
      u.innerHTML = L.length ? L.map((x, i) => `<button class="nt ${x.nw && !x.old ? "nw" : ""}" data-i="${i}">${ic(x)}<p>${say[x.kind](x)}<time>${ago(x.at)}</time></p></button>`).join("") : `<div class="none">${ci("cheer", 44)}<b>Nothing yet</b><p>When someone cheers you, replies or comments, you'll see it here.</p></div>`;
      u.onclick = e => { const b = e.target.closest("[data-i]"); if(!b) return; b.classList.remove("nw"); const x = L[b.dataset.i]; x.nw = false; if(["ask", "yes", "nudge"].includes(x.kind)) openFlock(); else if(x.kind === "wall"){ fkTab("me"); setTimeout(() => { const w = el("me-w"); if(w) w.open = true; w?.scrollIntoView({ behavior:"smooth", block:"center" }) }, 700); } else if(x.post) thread(x.post, "end"); else if(x.kind === "msg") openChat(x.who.id); else if(x.kind === "coach") openChat(); else { fkTab("dash"); if(S.uploads[x.day - 1]) openViewMod(x.day - 1); } }; } };
  el("s-upd").querySelector(".seg").onclick = e => { const b = e.target.closest("[data-s]"); if(b){ updSeg = b.dataset.s; paint(); read(); } }; nums(); paint(); read();
}

/* ── profile ── */
async function meLoad(){
  const u = S.user, row = S._row || {}; if(!u) return; const up = S.uploads.filter(Boolean).length; let sk = 0; for(let i = S.day - 1; i >= 0; i--){ if(S.uploads[i]) sk++; else if(i !== S.day - 1) break; }
  const wit = _witList().filter(w => w.status === "accepted" || w.status === "pending"), w0 = wit[0];
  const pr = (i, t, s, b) => `<button class="pr" data-p="${i}"><span>${row.owner && i === 3 ? 2 : i}</span><p><b>${ce(t)}</b>${ce(s)}</p><em>${b}</em></button>`;
  el("s-me").innerHTML = `<div class="wrap pt"><div class="pcv">${coverTop(goalBySlot(activeSlot()), u.supabaseId)}<button type="button" id="me-c" aria-label="Change your cover photo">${ci("img", 20)}</button></div><div class="ph up2"><label class="pe">${face({ name:u.name, photo:u.photo }, 96)}<i>${PLUS}</i><input type="file" accept="image/*" hidden id="me-f" aria-label="Change your photo"></label><div><h1 class="pg">${ce(u.name)}</h1><p>${fkEarly() ? "Starts " + fkStart() : `Day ${S.day} of ${getDur()}`}</p></div></div>
    ${whyMine(row)}${planBlock(row)}
    <details class="fo"><summary>${rowIc("comm")}${row.owner ? "Your people" : "Your 3 people"}</summary>${pr(1, w0?.witness_name || row.person_name || "Someone you respect", w0 ? (w0.status === "accepted" ? "Said yes" : "Waiting for them to say yes") : row.review === "approved" ? "Not asked yet" : "We ask them once you're accepted", w0?.status === "accepted" ? "See" : w0 ? "Remind" : "Tell them")}${row.owner ? "" : pr(2, "Your coach", "Genie and his team", "Message")}${pr(3, "The community", row.contact_on ? "Your WhatsApp number is showing" : "Your phone number is hidden", "Change")}</details>
    ${flRow()}${chRow()}<details class="fo"><summary>${rowIc("posts")}Your posts</summary><div id="me-p">${wait}</div></details><details class="fo" id="me-w"><summary>${rowIc("reply")}Comments</summary><div></div></details><button type="button" class="fo fos" id="me-s">${rowIc("gear")}Settings</button>${doneList(row.done_goals)}${goalEnd(row)}</div>`;
  el("me-c").onclick = () => openCoverPicker(); el("me-s").onclick = openProfile; el("me-fl")?.addEventListener("click", () => openFlock()); el("me-ch").onclick = () => openChat(); goalEndOn(el("s-me")); whyOn(el("s-me")); if(commOpen()) wall(el("me-w").querySelector("div"), u.supabaseId, u.name, true); else el("me-w").hidden = true;
  el("me-f").onchange = async e => { await handleProfilePhoto(e.target); meLoad(); };
  el("s-me").querySelectorAll("[data-p]").forEach(b => b.onclick = () => { const i = b.dataset.p; if(i === "1") return w0 && w0.status === "pending" ? _witnessShareStep(w0) : openWitnesses(); if(i === "2"){ fkTab("dash"); if(!_chatOpen) toggleFloatingChat(); return; }
    const s = sheet(`<p class="mut">Members see your name, photo, goal and daily proof. Should they also see your WhatsApp number?</p><div class="yn"><button data-v="1" aria-pressed="${!!row.contact_on}">Show my number</button><button data-v="0" aria-pressed="${!row.contact_on}">Hide my number</button></div>`, "Your contact"); s.querySelectorAll("[data-v]").forEach(x => x.onclick = async () => { const on = x.dataset.v === "1"; try{ await fkRpc("fk_contact", { p_on:on }); S._row = { ...row, contact_on:on }; shut(); showToast("Saved", "success"); meLoad(); }catch(z){ showToast("That didn't save", "error"); } }); });
  try{ const r = await fkRpc("fk_feed", { p_member:u.supabaseId }); if(el("me-p")){ if(r.posts.length){ side(el("me-p"), keep(r.posts), u.supabaseId); } else el("me-p").innerHTML = '<p class="mut">You haven\'t posted yet.</p>'; } }catch(e){}
}

/* ── sharing a day's proof ── */
const _fkOpenMod = window.openMod;
window.openMod = function(){
  _fkOpenMod(); const b = el("mod-sub"); if(!b || el("mod-share")) return; const on = true;
  b.insertAdjacentHTML("beforebegin", `<label class="shr"><span><b>Show this in the community</b><small>${on ? "Turn it off to keep today private" : "Off: only your coach sees it"}</small></span><input type="checkbox" id="mod-share" ${on ? "checked" : ""}></label>`);
};
const _fkSyncUp = window.syncUploadToSupabase;
window.syncUploadToSupabase = async function(day, up){ const on = !!el("mod-share")?.checked; await _fkSyncUp(day, up); try{ await fkRpc("fk_share", { p_day:day, p_on:on }); }catch(e){} };

/* ── before the session starts: look around, but no uploading ── */
const fkEarly = () => { const a = new Date(S.user?.startDate || 0), b = new Date(); a.setHours(0,0,0,0); b.setHours(0,0,0,0); return b < a; };
const _fkUpBtn = window.updateUpBtn;
window.updateUpBtn = function(){ _fkUpBtn(); if(fkEarly()){ const b = el("up-btn"); b.disabled = true; b.onclick = null; b.classList.remove("up-btn-glow"); b.textContent = `Day 1 opens on ${fkStart()}`; el("day-bdg").textContent = `Starts ${fkStart()}`; setTimeout(() => { if(!fkEarly()) return; _renderPlanPrompt(1); const w = document.createTreeWalker(el("d-grid"), 4); while(w.nextNode()) if(w.currentNode.nodeValue.trim() === "NOW") w.currentNode.nodeValue = "1 JAN"; }, 0); } };
const _fkOpen2 = window.openMod;
window.openMod = function(){ if(fkEarly()) return showToast(`Day 1 opens on ${fkStart()}`, "success"); _fkOpen2(); };

/* ── the dashboard: their daily action on the goal card, and in today's plan ── */
const _fkGoal = window.renderGoalCard;
window.renderGoalCard = function(){ const ok = _fkGoal(), d = S._row?.daily, t = document.querySelector("#goal-c .goal-title"); if(ok && d && t && !document.querySelector("#goal-c .gd")) t.insertAdjacentHTML("afterend", `<p class="gd"><small>Every day</small>${ce(d)}</p>`); document.querySelector("#goal-c .goal-chip:not(.goal-chip-ok)")?.remove(); return ok; };
const _fkPlan = window._renderPlanPrompt;
window._renderPlanPrompt = function(d){
  if(fkEarly()){ el("plan-area").innerHTML = ""; return; }
  _fkPlan(d); const t = el("plan-main-input"); if(t && !t.value && S._row?.daily) t.value = S._row.daily; };
const _fkPlan2 = window._planStep2;
window._planStep2 = function(){ _fkPlan2(); el("plan-ai-btn")?.remove(); };
WT_STEPS.splice(0, WT_STEPS.length,
  { target:"d-grid", title:"YOUR 28 DAYS", text:"Each box is one day. Today has a red outline.", pos:"below" },
  { target:"up-btn", title:"SHOW YOUR PROOF", text:"Every day, tap here and show what you did. A photo, a voice note, a link or a few words.", pos:"above" },
  { target:"fk-nav", title:"GET AROUND", text:"Updates is where Genie sends videos and messages. Your plan, your people and your settings are in Profile.", pos:"above" });
