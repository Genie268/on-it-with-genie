/* Flockr's tabs: Dashboard, Community, Updates, Profile. Posts, cheers, replies, Genie's updates and the monthly cover.
   All data comes through functions that check who is asking; nobody's email or number is ever sent here. */
const CI = {
  dash:'<rect x="4" y="4" width="7" height="7" rx="1.800"/><rect x="13" y="4" width="7" height="7" rx="1.800"/><rect x="4" y="13" width="7" height="7" rx="1.800"/><path d="M13.500 16.800l2.300 2.300 4.200-4.600"/>',
  comm:'<circle cx="9" cy="8.500" r="3.200"/><path d="M3 19c.5-3.800 2.800-5.600 6-5.600s5.500 1.800 6 5.600"/><path d="M15.500 5.600a3.200 3.200 0 0 1 0 5.800M17.500 14c2 .7 3.200 2.300 3.500 5"/>',
  upd:'<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15z"/><path d="M10 20.500a2.200 2.200 0 0 0 4 0"/>', me:'<circle cx="12" cy="8.500" r="3.800"/><path d="M4.500 20c.7-4.400 3.600-6.500 7.500-6.500s6.800 2.100 7.500 6.500"/>',
  cheer:'<path d="M12 20C6.500 16 4 12.800 4 9.400 4 6.700 6 5 8.200 5c1.700 0 3 .9 3.800 2.400C12.800 5.900 14.100 5 15.800 5 18 5 20 6.700 20 9.400c0 3.400-2.500 6.600-8 10.600z"/>', reply:'<path d="M20 11.500c0 4-3.600 7-8 7-1 0-2-.1-2.900-.4L4.500 20l1.300-3.700A6.600 6.600 0 0 1 4 11.500c0-4 3.600-7 8-7s8 3 8 7z"/>',
  img:'<rect x="4" y="5" width="16" height="14" rx="2.500"/><circle cx="9" cy="10" r="1.500"/><path d="M5 17l4.500-4 3 2.500 3-3L20 16"/>', more:'<circle cx="6" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18" cy="12" r="1"/>', gear:'<circle cx="12" cy="12" r="3"/><path d="M12 3.500v3M12 17.500v3M3.500 12h3M17.500 12h3M6 6l2.100 2.100M15.900 15.900L18 18M18 6l-2.100 2.100M8.100 15.900L6 18"/>',
  check:'<path d="M4 12.500l4 4 8-9M11.500 16l.5.500 8-9"/>', back:'<path d="M15 5l-7 7 7 7"/>', play:'<path d="M9 6.500v11l9-5.500z" fill="currentColor"/>', pin:'<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>' };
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
function fkNav(t){ fkTabNow = t; const n = document.getElementById("fk-nav"); if(!n) return; n.hidden = !t; document.body.classList.toggle("fk-tabs", !!t); n.querySelectorAll("button").forEach(b => b.dataset.t === t ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")); }
function fkTab(t){
  if(t === fkTabNow && t !== "dash"){ document.getElementById(TABS[t][0]).scrollTo({ top:0, behavior:"smooth" }); if(t === "comm") commLoad(); return; }
  document.querySelectorAll(".screen").forEach(x => x.classList.remove("active")); document.getElementById(TABS[t][0]).classList.add("active");
  const fab = el("chat-fab"), cf = el("chat-float"); if(t !== "dash"){ if(fab) fab.style.display = "none"; if(cf) cf.style.display = "none"; _chatOpen = false; } else { showChatFab(); if(S.user) renderDash(); }
  fkNav(t); if(t === "comm") commLoad(); if(t === "upd") updLoad(); if(t === "me") meLoad(); trackEvent("tab", { tab:t });
}
const _fkAct = window._activateScreen;
window._activateScreen = function(s){ _fkAct(s); fkNav(s === "dash" ? "dash" : null); if(s === "dash"){ fkDot(); if(!window._fkDotT) window._fkDotT = setInterval(() => { if(!document.hidden && fkTabNow) fkDot(); }, 45000); } };
async function fkDot(){ try{ const n = await fkRpc("fk_unseen"), d = el("fk-dot"); d.hidden = !n; d.textContent = n > 9 ? "9+" : n; }catch(e){} }

/* ── community ── */
const COVER = `<svg viewBox="0 0 600 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="600" height="260" fill="#17110F"/><circle cx="430" cy="214" r="128" fill="#E2492A"/><path d="M0 214h600v46H0z" fill="#0B0908"/><g stroke="#E2492A" stroke-width="5" stroke-linecap="round" opacity=".8"><path d="M350 228h160M382 241h96M408 253h44"/></g><defs><g id="cvb"><path d="M-118,44 C-70,34 -52,-4 -4,-14 C26,-20 44,-34 70,-34 C88,-34 98,-24 122,-18 C98,-10 92,2 78,20 C54,52 6,62 -34,50 C-62,46 -88,58 -126,72 C-112,60 -108,52 -118,44Z"/><path d="M44,-24 C30,-74 -18,-112 -86,-122 C-72,-72 -50,-30 -12,2 C10,4 36,-4 44,-24Z"/></g></defs><g fill="#FFFDF8"><use href="#cvb" transform="translate(446 104) rotate(-14) scale(.5)"/><use href="#cvb" transform="translate(344 128) rotate(-14) scale(.32)" opacity=".85"/><use href="#cvb" transform="translate(526 62) rotate(-14) scale(.27)" opacity=".85"/><use href="#cvb" transform="translate(276 92) rotate(-14) scale(.2)" opacity=".6"/></g></svg>`;
const coverHTML = t => `<div class="cover">${t.image ? `<img src="${ce(t.image)}" alt="">` : COVER}<div class="ct"><small>${new Date(Math.max(Date.now(), Date.parse(FK.starts_on))).toLocaleDateString("en-GB", { month:"long", year:"numeric" })}</small><h1>${ce(t.title)}</h1><p>${ce(t.line)}</p></div></div>`;
let CF = { posts:[], more:false };
const err = (id, f) => { el(id).innerHTML = `<div class="none"><b>Couldn't load this</b><p>Check your data and try again.</p><button class="pb">Try again</button></div>`; el(id).querySelector("button").onclick = f; };
const wait = '<div class="none"><span class="spinner"></span></div>';
async function commLoad(){
  if(!CF.posts.length && !el("s-comm").children.length) el("s-comm").innerHTML = wait;
  let r; try{ r = await fkRpc("fk_feed"); }catch(e){} if(!r || !r.ok) return CF.theme ? 0 : err("s-comm", commLoad);
  const typed = el("cp-t")?.value || ""; CF = { ...r, more:r.posts.length === 20 };
  const pct = r.total ? Math.round(r.today / r.total * 100) : 0;
  el("s-comm").innerHTML = `${coverHTML(r.theme)}<div class="wrap">
    <div class="tdy"><div><b>${r.today}</b> of ${r.total} showed up today</div><span class="fcs">${r.faces.map(f => face(f, 28)).join("")}</span><div class="barx"><i style="width:${pct}%"></i></div></div>
    <form class="cmp" id="cmp">${face({ name:S.user?.name, photo:S.user?.photo }, 38)}<div><textarea id="cp-t" rows="1" maxlength="1500" placeholder="Share a win, or ask for help" aria-label="Write a post">${ce(typed)}</textarea><div id="cp-i"></div><div class="ca" hidden><label class="ib">${ci("img")}<span>Photo</span><input type="file" id="cp-f" accept="image/*" hidden></label><button class="pb red">Post</button></div></div></form>
    <div id="cfeed"></div></div>`;
  const f = el("cmp"), t = el("cp-t"), a = f.querySelector(".ca"); let blob = null;
  const grow = () => { a.hidden = !(t.value || blob || document.activeElement === t); t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 220) + "px"; }; t.onfocus = t.oninput = grow; grow();
  el("cp-f").onchange = async e => { const x = e.target.files[0]; if(!x) return; const p = await _compressProofImage(x, 1280, .82); blob = p.blob; el("cp-i").innerHTML = `<div class="pv"><img src="${p.dataUrl || URL.createObjectURL(x)}" alt=""><button type="button" aria-label="Remove photo">×</button></div>`; el("cp-i").querySelector("button").onclick = () => { blob = null; el("cp-i").innerHTML = ""; grow(); }; grow(); };
  f.onsubmit = async e => {
    e.preventDefault(); if(!t.value.trim() && !blob) return; const b = f.querySelector(".pb"); b.disabled = true; b.textContent = "Posting...";
    const url = blob ? await uploadToStorage("uploads", `${S.user.supabaseId}/post-${Date.now()}.jpg`, blob, "image/jpeg") : null; let r2;
    if(!blob || url) try{ r2 = await fkRpc("fk_post", { p_body:t.value, p_image:url }); }catch(x){}
    if(!r2 || !r2.ok){ b.disabled = false; b.textContent = "Post"; return showToast(r2?.error === "many" ? "That's a lot of posts for one day. Come back tomorrow." : "That didn't post. Try again.", "error"); }
    t.value = ""; blob = null; showToast("Posted", "success"); commLoad();
  };
  feed(el("cfeed"), CF.posts, true);
}
function feed(box, posts, more){
  box.innerHTML = posts.length ? posts.map(postHTML).join("") + (more && CF.more ? '<button class="pb wide" id="cf-m">Show older posts</button>' : "") : `<div class="none">${ci("comm", 44)}<b>Nothing here yet</b><p>Be the first. Tell everybody what you're finishing in these 28 days.</p></div>`;
  wire(box); if(el("cf-m")) el("cf-m").onclick = async e => { e.target.disabled = true; try{ const r = await fkRpc("fk_feed", { p_before:CF.posts[CF.posts.length - 1].at }); CF.posts.push(...r.posts); CF.more = r.posts.length === 20; feed(box, CF.posts, true); }catch(x){ e.target.disabled = false; } };
}
const vid = p => p.video ? `<button class="yt" data-yt="${ce(p.video)}" aria-label="Play ${ce(p.title || "video")}"><img src="https://i.ytimg.com/vi/${ce(p.video)}/hqdefault.jpg" alt="" loading="lazy"><span>${ci("play", 34)}</span></button>` : "";
function postHTML(p){
  return `<article class="po" data-id="${p.id}"><button class="av" data-who="${p.who.id}" aria-label="${ce(p.who.name)}">${face(p.who)}</button><div class="pm"><header><button data-who="${p.who.id}"><b>${ce(p.who.name)}</b></button>${p.who.host ? '<span class="tg">Host</span>' : p.kind === "proof" ? `<span class="tg d">Day ${p.day}</span>` : ""}<time>${ago(p.at)}</time><button class="mo3" data-more aria-label="More">${ci("more", 20)}</button></header>
    ${p.goal ? `<p class="gl">${ce(p.goal)}</p>` : ""}${p.body ? `<p class="ptx">${link(p.body)}</p>` : ""}${p.image ? `<button class="im" data-im="${ce(p.image)}" aria-label="Open photo"><img src="${ce(p.image)}" alt="" loading="lazy"></button>` : ""}${p.voice ? `<audio controls preload="none" src="${ce(p.voice)}"></audio>` : ""}${acts(p)}</div></article>`;
}
const acts = p => `<footer><button data-ch aria-pressed="${p.cheered}">${ci("cheer")}<span>${p.cheers || "Cheer"}</span></button><button data-th>${ci("reply")}<span>${p.replies || "Reply"}</span></button></footer>`;
function wire(box){
  box.onclick = async e => {
    const b = e.target.closest("button"); if(!b) return; const id = b.closest("[data-id]")?.dataset.id;
    if(b.dataset.who) return person(b.dataset.who);
    if(b.dataset.im) return sheet(`<img class="full" src="${b.dataset.im}" alt="">`, "Photo");
    if(b.dataset.yt) { b.outerHTML = `<div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0&playsinline=1" title="Video" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe></div>`; return; }
    if("ch" in b.dataset){ const on = b.getAttribute("aria-pressed") !== "true", s = b.querySelector("span"), n = (+s.textContent || 0) + (on ? 1 : -1); b.setAttribute("aria-pressed", on); s.textContent = n > 0 ? n : "Cheer"; try{ const r = await fkRpc("fk_cheer", { p_post:id }); s.textContent = r.cheers || "Cheer"; b.setAttribute("aria-pressed", r.cheered); }catch(x){ showToast("That didn't go through", "error"); } return; }
    if("th" in b.dataset) return thread(id);
    if("more" in b.dataset) return more({ p_post:id }, [...CF.posts].find(p => p.id === id)?.mine, () => b.closest("article").remove());
  };
}
function sheet(html, title){
  let s = el("fk-sheet"); if(!s){ s = document.createElement("div"); s.id = "fk-sheet"; document.body.append(s); s.onclick = e => { if(e.target === s) shut(); }; }
  s.innerHTML = `<div class="in" role="dialog" aria-modal="true" aria-label="${ce(title)}"><header><b>${ce(title)}</b><button aria-label="Close">×</button></header><div class="bx">${html}</div></div>`; s.hidden = false; s.querySelector("header button").onclick = shut; return s.querySelector(".bx");
}
const shut = () => { const s = el("fk-sheet"); if(s){ s.hidden = true; s.innerHTML = ""; } };
document.addEventListener("keydown", e => { if(e.key === "Escape") shut(); });
function more(arg, mine, gone){
  const b = sheet(`<div class="opts">${mine ? '<button data-d>Delete</button>' : ""}<button data-r>Report to Genie's team</button></div>`, "Options");
  const act = async (fn, msg, after) => { try{ await fkRpc(fn, arg); shut(); showToast(msg, "success"); after && after(); }catch(e){ showToast("That didn't go through", "error"); } };
  b.querySelector("[data-d]")?.addEventListener("click", () => { if(confirm("Delete this for everybody?")) act("fk_remove", "Deleted", gone); }); b.querySelector("[data-r]").onclick = () => act("fk_report", "Thank you. We'll look at it.");
}
async function thread(id){
  const b = sheet(wait, "Replies"); let r; try{ r = await fkRpc("fk_thread", { p_post:id }); }catch(e){} if(!r || !r.ok){ b.innerHTML = '<div class="none"><p>This post is no longer here.</p></div>'; return; }
  b.innerHTML = `<div class="tp">${r.post.kind === "genie" ? `<b>${ce(r.post.title || "Genie")}</b>` : `<b>${ce(r.post.who.name)}</b>`}<p>${link((r.post.body || "").slice(0, 220))}</p></div><div class="rl">${r.replies.length ? r.replies.map(x => `<div class="rp" data-r="${x.id}" data-m="${x.mine ? 1 : ""}">${face(x.who, 34)}<div><b>${ce(x.who.name)}</b><time>${ago(x.at)}</time><p>${link(x.body)}</p></div><button aria-label="More">${ci("more", 18)}</button></div>`).join("") : '<div class="none"><p>No replies yet. Say something useful.</p></div>'}</div><form class="rf"><input maxlength="600" placeholder="Write a reply" aria-label="Write a reply"><button class="pb red">Send</button></form>`;
  b.querySelectorAll(".rp>button").forEach(x => x.onclick = () => { const p = x.closest(".rp"); more({ p_reply:p.dataset.r }, !!p.dataset.m, () => thread(id)); });
  const f = b.querySelector("form"), i = f.querySelector("input"); b.scrollTop = b.scrollHeight;
  f.onsubmit = async e => { e.preventDefault(); if(!i.value.trim()) return; f.querySelector("button").disabled = true; let k; try{ k = await fkRpc("fk_reply", { p_post:id, p_body:i.value }); }catch(x){} if(!k || !k.ok){ f.querySelector("button").disabled = false; return showToast("That didn't send. Try again.", "error"); }
    document.querySelectorAll(`[data-id="${id}"] [data-th] span`).forEach(s => s.textContent = (+s.textContent || 0) + 1); thread(id); };
}
const strip = (days, day) => `<div class="st28">${Array.from({ length:28 }, (_, i) => `<i class="${days.includes(i + 1) ? "on" : i + 1 < day ? "ms" : ""}"></i>`).join("")}</div>`;
async function person(id){
  if(id === S.user?.supabaseId){ shut(); return fkTab("me"); }
  const b = sheet(wait, "Member"); let r, f; try{ [r, f] = await Promise.all([fkRpc("fk_member", { p_id:id }), fkRpc("fk_feed", { p_member:id })]); }catch(e){} if(!r || !r.ok){ b.innerHTML = '<div class="none"><p>This profile is no longer here.</p></div>'; return; }
  b.innerHTML = `<div class="ph">${face(r.who, 72)}<div><h2>${ce(r.who.name)}</h2><p>${r.who.host ? "Host of Flockr" : r.day > 0 ? `Day ${Math.min(28, r.day)} of 28` : "Starts soon"}</p></div></div>${r.goal ? `<div class="echo"><small>28-day goal</small>${ce(r.goal)}</div>` : ""}${r.days ? strip(r.days, r.day) + `<p class="mut">${r.days.length} ${r.days.length === 1 ? "day" : "days"} shown up</p>` : '<p class="mut">Keeps their progress private.</p>'}${r.phone ? `<a class="pb red wide wa" href="https://wa.me/${ce(String(r.phone).replace(/\D/g, "").replace(/^0/, "234"))}" target="_blank" rel="noopener">Message on WhatsApp</a>` : ""}<div id="mfeed"></div>`;
  if(f.posts.length) feed(el("mfeed"), f.posts);
}

/* ── updates: from Genie, and what happened on your own posts ── */
let updSeg = "genie";
async function updLoad(){
  if(!el("s-upd").children.length) el("s-upd").innerHTML = wait; let r; try{ r = await fkRpc("fk_updates"); }catch(e){} if(!r || !r.ok) return err("s-upd", updLoad); el("fk-dot").hidden = true;
  const nw = r.mine.filter(x => x.at > r.seen).length;
  el("s-upd").innerHTML = `<div class="wrap pt"><h1 class="pg">Updates</h1><div class="seg"><button data-s="genie">From Genie</button><button data-s="mine">For you${nw ? `<em>${nw}</em>` : ""}</button></div><div id="ub"></div></div>`;
  const paint = () => { el("s-upd").querySelectorAll("[data-s]").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === updSeg)); const u = el("ub");
    if(updSeg === "genie"){ u.innerHTML = r.posts.length ? r.posts.map(p => `<article class="up" data-id="${p.id}"><header>${p.pinned ? `<span class="tg">${ci("pin", 14)} Pinned</span>` : ""}<time>${ago(p.at)}</time></header>${vid(p)}${p.image ? `<img class="ui" src="${ce(p.image)}" alt="" loading="lazy">` : ""}${p.title ? `<h2>${ce(p.title)}</h2>` : ""}${p.body ? `<p class="ptx">${link(p.body)}</p>` : ""}${acts(p)}</article>`).join("") : `<div class="none">${ci("upd", 44)}<b>Nothing from Genie yet</b><p>His videos, session replays and messages will land here.</p></div>`; wire(u); }
    else { const say = { cheer:x => `<b>${ce(x.who.name)}</b> cheered your ${x.day ? "day " + x.day : "post"}`, reply:x => `<b>${ce(x.who.name)}</b> replied: ${ce(x.txt)}`, check:x => `<b>Your day ${x.day} was checked</b>${x.txt ? ": " + ce(x.txt) : ""}` };
      u.innerHTML = r.mine.length ? r.mine.map((x, i) => `<button class="nt ${x.at > r.seen ? "nw" : ""}" data-i="${i}">${x.who ? face(x.who, 40) : `<span class="fc ck">${ci("check", 22)}</span>`}<p>${say[x.kind](x)}<time>${ago(x.at)}</time></p></button>`).join("") : `<div class="none">${ci("cheer", 44)}<b>Nothing yet</b><p>When someone cheers you, replies, or checks your proof, you'll see it here.</p></div>`;
      u.onclick = e => { const b = e.target.closest("[data-i]"); if(!b) return; const x = r.mine[b.dataset.i]; if(x.post) thread(x.post); else { fkTab("dash"); if(S.uploads[x.day - 1]) openViewMod(x.day - 1); } }; } };
  el("s-upd").querySelector(".seg").onclick = e => { const b = e.target.closest("[data-s]"); if(b){ updSeg = b.dataset.s; paint(); } }; paint();
}

/* ── profile ── */
async function meLoad(){
  const u = S.user, row = S._row || {}; if(!u) return; const up = S.uploads.filter(Boolean).length; let sk = 0; for(let i = S.day - 1; i >= 0; i--){ if(S.uploads[i]) sk++; else if(i !== S.day - 1) break; }
  const can = Date.now() < Date.parse(u.startDate) + 3 * 864e5, wit = _witList().filter(w => w.status === "accepted" || w.status === "pending"), w0 = wit[0];
  const pr = (i, t, s, b) => `<button class="pr" data-p="${i}"><span>${i}</span><p><b>${ce(t)}</b>${ce(s)}</p><em>${b}</em></button>`;
  el("s-me").innerHTML = `<div class="wrap pt"><div class="ph"><label class="pe">${face({ name:u.name, photo:u.photo }, 84)}<i>${ci("img", 16)}</i><input type="file" accept="image/*" hidden id="me-f"></label><div><h1 class="pg">${ce(u.name)}</h1><p>${fkEarly() ? "Starts " + fkStart() : `Day ${S.day} of ${getDur()}`}</p></div><button class="ib" id="me-s" aria-label="Settings">${ci("gear", 24)}</button></div>
    <div class="sts"><div><b>${up}</b>days shown up</div><div><b>${sk}</b>in a row</div><div><b>${Math.max(0, getDur() - S.day + 1)}</b>days left</div></div>
    ${FkForm.goalCard({ ...FkForm.fromRow(row), goal:row.goal_raw || u.answers.goal })}${can ? '<button class="pb wide" id="me-e">Change my goal</button><p class="mut c">You can change it in the first 3 days.</p>' : ""}
    <h2 class="hh">Your 3 people</h2>${pr(1, w0?.witness_name || row.person_name || "Someone you respect", w0 ? (w0.status === "accepted" ? "They're watching" : "Waiting for them to say yes") : "Not told yet", w0?.status === "accepted" ? "See" : w0 ? "Remind" : "Tell them")}${pr(2, "Your coach", "Genie and his team", "Message")}${pr(3, `The ${fkMonth()} Flock`, row.contact_on ? "They can see your WhatsApp number" : "They can't see your number", "Change")}
    <h2 class="hh">Your posts</h2><div id="me-p">${wait}</div>${row.owner || row.tester ? `<button class="pb wide" id="me-r">Start the form again (${row.tester ? "demo account only" : "only you see this"})</button>` : ""}</div>`;
  el("me-r")?.addEventListener("click", fkRestart);
  el("me-s").onclick = openProfile; el("me-e")?.addEventListener("click", () => FkForm.start(S._row));
  el("me-f").onchange = async e => { await handleProfilePhoto(e.target); meLoad(); };
  el("s-me").querySelectorAll("[data-p]").forEach(b => b.onclick = () => { const i = b.dataset.p; if(i === "1") return w0 && w0.status === "pending" ? _witnessShareStep(w0) : openWitnesses(); if(i === "2"){ fkTab("dash"); if(!_chatOpen) toggleFloatingChat(); return; }
    const s = sheet(`<p class="mut">Members see your name, photo, goal and daily proof. Should they also see your WhatsApp number?</p><div class="yn"><button data-v="1" aria-pressed="${!!row.contact_on}">Show my number</button><button data-v="0" aria-pressed="${!row.contact_on}">Hide my number</button></div>`, "Your contact"); s.querySelectorAll("[data-v]").forEach(x => x.onclick = async () => { const on = x.dataset.v === "1"; try{ await fkRpc("fk_contact", { p_on:on }); S._row = { ...row, contact_on:on }; shut(); showToast("Saved", "success"); meLoad(); }catch(z){ showToast("That didn't save", "error"); } }); });
  try{ const r = await fkRpc("fk_feed", { p_member:u.supabaseId }); if(el("me-p")){ if(r.posts.length){ CF.posts = CF.posts.concat(r.posts.filter(p => !CF.posts.some(q => q.id === p.id))); feed(el("me-p"), r.posts); } else el("me-p").innerHTML = '<p class="mut">You haven\'t posted yet.</p>'; } }catch(e){}
}

/* ── sharing a day's proof ── */
const _fkOpenMod = window.openMod;
window.openMod = function(){
  _fkOpenMod(); const b = el("mod-sub"); if(!b || el("mod-share")) return; const on = true;
  b.insertAdjacentHTML("beforebegin", `<label class="shr"><span><b>Show this in the community</b><small>${on ? "Turn it off to keep today private" : "Off: only your coach sees it"}</small></span><input type="checkbox" id="mod-share" ${on ? "checked" : ""}></label>`);
};
const _fkSyncUp = window.syncUploadToSupabase;
window.syncUploadToSupabase = async function(day, up){ const on = !!el("mod-share")?.checked; await _fkSyncUp(day, up); try{ await fkRpc("fk_share", { p_day:day, p_on:on }); CF.theme = CF.theme || null; }catch(e){} };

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
  if(fkEarly()){ el("plan-area").innerHTML = `<section class="card mb10 early">${ci("dash", 34)}<div><b>We all start on ${fkStart()}</b><p>Nothing to upload yet.${S._row?.daily ? ` On day 1: ${ce(S._row.daily)}` : ""}</p></div></section>`; return; }
  _fkPlan(d); const t = el("plan-main-input"); if(t && !t.value && S._row?.daily) t.value = S._row.daily; };
const _fkPlan2 = window._planStep2;
window._planStep2 = function(){ _fkPlan2(); el("plan-ai-btn")?.remove(); };
WT_STEPS.splice(0, WT_STEPS.length,
  { target:"d-grid", title:"YOUR 28 DAYS", text:"Each box is one day. Today has a red outline.", pos:"below" },
  { target:"up-btn", title:"SHOW YOUR PROOF", text:"Every day, tap here and show what you did. A photo, a voice note, a link or a few words.", pos:"above" },
  { target:"fk-nav", title:"GET AROUND", text:"Community is where everybody shares. Updates is where Genie sends videos and messages. Your goal lives in Profile.", pos:"above" });
