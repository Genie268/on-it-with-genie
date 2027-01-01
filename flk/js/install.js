/* "Put Flockr on your phone": a short drawn film, played in the page. Picks the steps for the phone and browser in use.
   Opens from the card on the dashboard, the waiting page and the profile menu. */
(function(){
  const UA = navigator.userAgent, IOS = /iphone|ipad|ipod/i.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), AND = /android/i.test(UA);
  const INAPP = /instagram|fban|fbav|fb_iab|tiktok|musical_ly|bytedance|snapchat|line\/|; wv\)/i.test(UA), CRIOS = /crios/i.test(UA), SAMSUNG = /samsungbrowser/i.test(UA);
  const NEWSAFARI = +((UA.match(/version\/(\d+)/i) || [])[1] || 26) >= 26;
  const INSTALLED = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true, KEY = "flk_a2hs_dismissed", SEC = 3600;
  let prompt = null, os = AND ? "android" : "iphone", at = 0, timer = null, list = [];

  /* ── drawing ── */
  const RED = "#E2492A", INK = "#121110", PAPER = "#FFFDF8";
  const T = (x, y, s, o = "") => `<text x="${x}" y="${y}" font-family="DM Sans,system-ui,sans-serif" ${o}>${s}</text>`;
  const icon = (x, y, w, cls = "") => `<g class="${cls}"><image href="/flockr.svg" x="${x}" y="${y}" width="${w}" height="${w}"/></g>`;
  const phone = all => { const [inner, hand = ""] = all.split("<!--hand-->"); return `<svg viewBox="0 0 320 400" role="img" aria-hidden="true"><defs><clipPath id="fs"><rect x="66" y="18" width="188" height="364" rx="24"/></clipPath></defs>
    <circle cx="160" cy="200" r="168" fill="${RED}"/><rect x="58" y="10" width="204" height="380" rx="32" fill="${INK}"/><g clip-path="url(#fs)">${inner}</g><rect x="58" y="10" width="204" height="380" rx="32" fill="none" stroke="#3a3632" stroke-width="2"/>${hand}</svg>`; };
  const tap = (x, y) => `<!--hand--><g transform="translate(${x} ${y})"><circle class="fi-ring" r="17" fill="none" stroke="#fff" stroke-width="4"/><g class="fi-hand"><g transform="rotate(-22)"><path d="M-11 8a11 11 0 0 1 22 0v46c4-5 13-5 16 1 5-4 13-2 15 4 6-2 12 3 12 9v24c0 20-14 32-32 32H6c-14 0-22-8-28-20l-13-26c-4-9 6-15 12-8l12 13z" fill="#7A4A2D"/><path d="M27 57v17M42 62v15" stroke="#5E3821" stroke-width="2.500" stroke-linecap="round"/><path d="M-6 10a6 6 0 0 1 12 0v7a6 5 0 0 1-12 0z" fill="#D9A58A"/></g></g></g>`;
  const page = `<rect x="66" y="18" width="188" height="364" fill="#0B0B0B"/>${icon(80, 62, 24)}${T(111, 79, "FLOCKR", 'font-size="12" font-weight="800" fill="#EDEDED"')}
    <rect x="80" y="100" width="160" height="50" rx="9" fill="#1D1412"/>${T(91, 130, "My goal", 'font-size="13" font-weight="700" fill="#EDEDED"')}
    ${Array.from({ length:28 }, (_, i) => `<rect x="${80 + (i % 7) * 23}" y="${164 + Math.floor(i / 7) * 23}" width="19" height="19" rx="4" fill="${i < 5 ? RED : "#1E1E1E"}"/>`).join("")}`;
  const share = (x, y, c = INK) => `<g transform="translate(${x} ${y})" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M-4 -3h-4v13h16v-13h-4M0 4v-14M-4 -7l4 -4 4 4"/></g>`;
  const dots = (x, y, up) => [-6, 0, 6].map(d => `<circle cx="${up ? x : x + d}" cy="${up ? y + d : y}" r="2.1" fill="${INK}"/>`).join("");
  const barB = right => `<rect x="66" y="328" width="188" height="54" fill="#E9E6DF"/><rect x="78" y="338" width="${right === "none" ? 164 : 126}" height="30" rx="15" fill="#fff"/>${T(right === "none" ? 160 : 141, 357, "eugeneobo.com", `font-size="10.5" font-weight="600" fill="${INK}" text-anchor="middle"`)}${right === "none" ? "" : `<circle cx="226" cy="353" r="15" fill="#fff"/>${right === "dots" ? dots(226, 353) : [-5, 0, 5].map(d => `<path d="M220 ${353 + d}h12" stroke="${INK}" stroke-width="2"/>`).join("")}`}`;
  const barT = right => `<rect x="66" y="18" width="188" height="38" fill="#E9E6DF"/><rect x="76" y="25" width="${right === "share" ? 168 : 146}" height="24" rx="12" fill="#fff"/>${T(88, 41, "eugeneobo.com", `font-size="10" font-weight="600" fill="${INK}"`)}${right === "share" ? share(230, 37) : right === "dots" ? dots(239, 37, true) : ""}`;
  const old = `<rect x="66" y="318" width="188" height="64" fill="#E9E6DF"/><rect x="78" y="325" width="164" height="22" rx="8" fill="#fff"/>${T(160, 340, "eugeneobo.com", `font-size="10" font-weight="600" fill="${INK}" text-anchor="middle"`)}<g stroke="#9b968c" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M92 359l-5 6 5 6M120 359l5 6 -5 6"/><rect x="190" y="359" width="13" height="12" rx="2"/><rect x="220" y="359" width="13" height="12" rx="2"/></g>${share(160, 365, "#1d5fd1")}`;
  const menu = (x, y, w, rows, hot) => `<g class="fi-up"><rect x="${x}" y="${y}" width="${w}" height="${rows.length * 34 + 10}" rx="14" fill="${PAPER}"/>${rows.map((r, i) => `${i === hot ? `<rect class="fi-hot" x="${x + 5}" y="${y + 5 + i * 34}" width="${w - 10}" height="34" rx="10" fill="#FFD9CF"/>` : ""}${T(x + 16, y + 27 + i * 34, r, `font-size="12.5" font-weight="${i === hot ? 800 : 500}" fill="${i === hot ? INK : "#8d877c"}"`)}`).join("")}</g>`;
  const dim = `<rect x="66" y="18" width="188" height="364" fill="#000" opacity=".5"/>`;
  const sheet = `${page}${dim}<g class="fi-up"><rect x="66" y="120" width="188" height="290" rx="20" fill="#F3F0E9"/><rect x="142" y="128" width="36" height="4" rx="2" fill="#c9c4b9"/>${icon(80, 142, 28)}${T(117, 161, "Flockr", `font-size="13" font-weight="800" fill="${INK}"`)}
    <clipPath id="fl"><rect x="76" y="184" width="168" height="198"/></clipPath><g clip-path="url(#fl)"><g class="fi-scroll">${["Copy", "Add to Favourites", "Find on Page", "Add to Home Screen", "Print"].map((r, i) => `<rect x="78" y="${190 + i * 48}" width="164" height="41" rx="11" fill="${i === 3 ? "#FFD9CF" : "#fff"}"/>${T(91, 215 + i * 48, r, `font-size="11.5" font-weight="${i === 3 ? 800 : 500}" fill="${i === 3 ? INK : "#8d877c"}"`)}${i === 3 ? `<rect x="215" y="${202 + i * 48}" width="17" height="17" rx="5" fill="none" stroke="${INK}" stroke-width="2"/><path d="M223.500 ${206 + i * 48}v9M219 ${210.5 + i * 48}h9" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>` : ""}`).join("")}</g></g></g>`;
  const home = `<rect x="66" y="18" width="188" height="364" fill="#26211D"/><circle cx="230" cy="330" r="120" fill="#3A2A23"/>${Array.from({ length:11 }, (_, i) => `<rect x="${82 + (i % 4) * 41}" y="${52 + Math.floor(i / 4) * 58}" width="32" height="32" rx="9" fill="#5a5049"/><rect x="${87 + (i % 4) * 41}" y="${89 + Math.floor(i / 4) * 58}" width="22" height="4" rx="2" fill="#5a5049"/>`).join("")}
    ${icon(199, 162, 44, "fi-pop")}${T(221, 219, "Flockr", `class="fi-late" font-size="11" font-weight="800" fill="#fff" text-anchor="middle"`)}`;
  const addBox = (btn, y) => `${page}${dim}<g class="fi-up"><rect x="78" y="${y}" width="164" height="118" rx="18" fill="${PAPER}"/>${icon(92, y + 18, 40)}${T(142, y + 36, "Flockr", `font-size="15" font-weight="800" fill="${INK}"`)}${T(142, y + 52, "eugeneobo.com", 'font-size="10" fill="#8d877c"')}<rect class="fi-hot" x="150" y="${y + 74}" width="80" height="32" rx="16" fill="${RED}"/>${T(190, y + 95, btn, `font-size="13" font-weight="800" fill="${INK}" text-anchor="middle"`)}</g>`;

  const S1 = { t:"Tap Add to Home Screen", s:"Scroll down the list to find it.", d:() => phone(sheet + tap(222, 266)) };
  const S2 = { t:"Tap Add", s:"Leave the name as it is.", d:() => phone(addBox("Add", 120) + tap(216, 216)) };
  const END = { t:"Done. Flockr is on your phone", s:"Open it from here every day.", d:() => phone(home), end:true };
  function film(){
    const real = IOS || AND, first = [];
    if(os === "iphone"){
      if(real && IOS && INAPP) first.push({ t:"First, open Flockr in Safari", s:"Tap Copy my link below, then paste it in Safari.", d:() => phone(page + barB("none") + tap(160, 356)) });
      if(IOS && CRIOS) return [{ t:"Tap the share button", s:"It's at the top, beside the web address.", d:() => phone(page + barT("share") + tap(230, 40)) }, S1, S2, END];
      if(IOS && !INAPP && !NEWSAFARI) return [{ t:"Tap the share button", s:"The square with an arrow, at the bottom.", d:() => phone(page + old + tap(160, 368)) }, S1, S2, END];
      return first.concat({ t:"Tap the three dots", s:"At the bottom right, in Safari.", d:() => phone(page + barB("dots") + tap(226, 356)) }, { t:"Tap Share", s:"", d:() => phone(page + barB("dots") + menu(106, 208, 138, ["Share", "Add Bookmark", "New Tab"], 0) + tap(222, 236)) }, S1, S2, END);
    }
    if(AND && INAPP) first.push({ t:"First, open Flockr in Chrome", s:"Tap Copy my link below, then paste it in Chrome.", d:() => phone(page + barT("") + tap(150, 40)) });
    if(AND && prompt) return [{ t:"Tap Install", s:"The button is just below this video.", d:() => phone(addBox("Install", 230) + tap(216, 326)) }, END];
    if(AND && SAMSUNG) return [{ t:"Tap the three lines", s:"At the bottom right.", d:() => phone(page + barB("lines") + tap(226, 356)) }, { t:"Tap Add page to", s:"Then choose Home screen.", d:() => phone(page + barB("lines") + menu(96, 200, 148, ["Add page to", "Downloads", "Settings"], 0) + tap(218, 230)) }, S2, END];
    return first.concat({ t:"Tap the three dots", s:"At the top right, in Chrome.", d:() => phone(page + barT("dots") + tap(239, 40)) }, { t:"Tap Add to Home screen", s:"", d:() => phone(page + barT("dots") + menu(94, 62, 152, ["New tab", "History", "Add to Home screen", "Settings"], 2) + tap(232, 160)) }, { t:"Tap Install", s:"", d:() => phone(addBox("Install", 230) + tap(216, 326)) }, END);
  }

  /* ── player ── */
  const css = document.createElement("style");
  css.textContent = `
  #fi{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.72);display:flex;align-items:flex-end;justify-content:center;font-family:"DM Sans",system-ui,sans-serif}#fi[hidden]{display:none}
  #fi .in{width:100%;max-width:440px;max-height:100dvh;overflow:auto;background:#0E0E0E;color:#EDEDED;border-radius:26px 26px 0 0;padding:16px 18px calc(18px + env(safe-area-inset-bottom));animation:fiIn .3s cubic-bezier(.2,.8,.25,1)}@media(min-width:600px){#fi{align-items:center}#fi .in{border-radius:26px}}
  #fi .top{display:flex;align-items:center;justify-content:space-between;gap:10px}#fi .os{display:flex;background:#1C1C1C;border-radius:12px;padding:3px}#fi .os button{border:0;background:none;color:#A8A8A8;font:700 14px "DM Sans",system-ui,sans-serif;min-height:38px;padding:0 16px;border-radius:9px;cursor:pointer}#fi .os .on{background:#EDEDED;color:#121110}
  #fi .x{border:0;background:#1C1C1C;color:#EDEDED;width:44px;height:44px;border-radius:50%;font-size:22px;line-height:1;padding:0;display:grid;place-items:center;cursor:pointer}
  #fi .why{padding:14px 2px 0;text-align:center}#fi .why b{display:block;font-size:20px;font-weight:900;letter-spacing:-.02em}#fi .why span{font-size:15px;color:#B0B0B0}#fi:has(.why) .view{height:min(38dvh,340px)}
  #fi .segs{display:flex;gap:5px;margin:14px 0 12px}#fi .segs i{flex:1;height:4px;border-radius:2px;background:#2C2C2C;overflow:hidden}#fi .segs b{display:block;height:100%;width:0;background:${RED}}#fi .segs .was b{width:100%}#fi .segs .now b{animation:fiBar ${SEC}ms linear forwards}
  #fi .view{position:relative;height:min(46dvh,400px)}#fi .view svg{display:block;width:100%;height:100%}#fi .view button{position:absolute;top:0;bottom:0;width:50%;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}#fi .view button:last-child{right:0}
  #fi h3{font-size:23px;font-weight:800;letter-spacing:-.02em;line-height:1.15;margin:14px 0 4px;text-align:center}#fi p{font-size:15px;color:#B0B0B0;text-align:center;min-height:23px;margin:0 0 14px}
  #fi .go{width:100%;min-height:52px;border:0;border-radius:14px;background:${RED};color:#121110;font:800 16px "DM Sans",system-ui,sans-serif;cursor:pointer}#fi .go.q{background:#1C1C1C;color:#EDEDED}#fi .go+.go{margin-top:8px}
  .fi-ring{opacity:0;transform-box:fill-box;transform-origin:center;animation:fiRing 1.7s 1s infinite}.fi-hand{animation:fiHand 1.7s .3s both infinite}.fi-up{animation:fiUp .45s cubic-bezier(.2,.8,.25,1) both}.fi-hot{animation:fiHot 1.7s 1s infinite}.fi-scroll{animation:fiScroll .8s .5s cubic-bezier(.4,0,.2,1) both}.fi-pop{transform-box:fill-box;transform-origin:center;animation:fiPop .6s .35s cubic-bezier(.2,.9,.3,1.5) both}.fi-late{animation:fiFade .3s .8s both}
  @keyframes fiIn{from{transform:translateY(40px);opacity:0}}@keyframes fiBar{to{width:100%}}@keyframes fiUp{from{transform:translateY(60px);opacity:0}}@keyframes fiHand{0%{transform:translate(22px,46px)}35%,60%{transform:none}100%{transform:translate(22px,46px)}}@keyframes fiRing{0%{opacity:0;transform:scale(.3)}12%{opacity:1}55%,100%{opacity:0;transform:scale(1.7)}}@keyframes fiHot{12%{opacity:.55}30%{opacity:1}}@keyframes fiScroll{to{transform:translateY(-78px)}}@keyframes fiPop{from{transform:scale(0)}}@keyframes fiFade{from{opacity:0}}
  @media(prefers-reduced-motion:reduce){#fi .in,.fi-hand,.fi-ring,.fi-up,.fi-hot,.fi-pop,.fi-late{animation:none}.fi-ring{opacity:1}.fi-scroll{animation-duration:1ms;animation-delay:0s}}
  #fi-card{margin:0 0 10px;padding:14px 14px 6px;border:1px solid var(--bd,#222);border-radius:14px;background:var(--card-bg,#131313);color:var(--text,#ebebeb);font-family:inherit}#fi-card[hidden]{display:none}#fi-card h4{margin:0 0 4px;font-size:16px;font-weight:800;letter-spacing:-.01em}
  #fi-card .o{display:flex;align-items:center;gap:13px;width:100%;min-height:62px;padding:9px 0;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}#fi-card .o+.o{border-top:1px solid var(--bd,#222)}#fi-card .o>i{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font:800 14px "DM Sans",system-ui,sans-serif;border:2px solid #4a4a4a}#fi-card .now>i{background:${RED};border-color:${RED};color:#121110}#fi-card .ok>i{background:#EDEDED;border-color:#EDEDED;color:#121110}#fi-card .ok{cursor:default}#fi-card .ok b{opacity:.6}
  #fi-card .o span{flex:1;min-width:0}#fi-card b{display:block;font-size:15px;font-weight:800}#fi-card small{display:block;font-size:13.5px;line-height:1.4;color:var(--muted,#8a8a8a);margin-top:2px}#fi-card .o .ar{flex:none;color:var(--muted,#8a8a8a);font-size:20px}`;
  document.head.append(css);
  const box = document.createElement("div"); box.id = "fi"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "How to put Flockr on your phone");
  document.body.append(box);
  const close = () => { clearTimeout(timer); box.hidden = true; };
  box.addEventListener("click", e => { if(e.target === box) close(); });
  document.addEventListener("keydown", e => { if(box.hidden) return; if(e.key === "Escape") close(); if(e.key === "ArrowRight") go(at + 1); if(e.key === "ArrowLeft") go(at - 1); });
  function open(auto){
    list = film(); at = 0;
    box.innerHTML = `<div class="in"><div class="top"><div class="os"><button data-os="iphone">iPhone</button><button data-os="android">Android</button></div><button class="x" aria-label="Close">×</button></div>${auto === true ? '<div class="why"><b>Put Flockr on your phone</b><span>It\'s how your reminders and your coach\'s messages reach you.</span></div>' : ""}
      <div class="segs">${list.map(() => "<i><b></b></i>").join("")}</div><div class="view"><div style="height:100%"></div><button aria-label="Previous step"></button><button aria-label="Next step"></button></div><h3 aria-live="polite"></h3><p></p><div class="acts"></div></div>`;
    box.querySelectorAll("[data-os]").forEach(b => { b.classList.toggle("on", b.dataset.os === os); b.onclick = () => { os = b.dataset.os; open(auto); }; });
    box.querySelector(".x").onclick = close;
    const [p, n] = box.querySelectorAll(".view button"); p.onclick = () => go(at - 1); n.onclick = () => go(at + 1);
    const a = box.querySelector(".acts"), add = (t, f, q) => { const b = document.createElement("button"); b.className = "go" + (q ? " q" : ""); b.textContent = t; b.onclick = () => f(b); a.append(b); };
    if(prompt && os === "android" && AND || prompt && !AND && !IOS) add(AND ? "Install Flockr" : "Install on this computer", async () => { const q = prompt; prompt = null; q.prompt(); const r = await q.userChoice.catch(() => ({})); if(r.outcome === "accepted") hide(); close(); });
    if(INAPP && FK_TOKEN) add("Copy my link", async b => { try{ await navigator.clipboard.writeText(location.origin + "/flockr?me=" + FK_TOKEN); b.textContent = "Copied. Now paste it in " + (IOS ? "Safari" : "Chrome"); }catch(e){ b.textContent = "Couldn't copy. Open eugeneobo.com/flockr in " + (IOS ? "Safari" : "Chrome"); } });
    add("Watch again", () => go(0), true);
    box.hidden = false; go(0);
  }
  function go(i){
    clearTimeout(timer); at = Math.max(0, Math.min(list.length - 1, i)); const s = list[at];
    box.querySelectorAll(".segs i").forEach((e, k) => { e.className = ""; void e.offsetWidth; e.className = k < at ? "was" : k === at ? "now" : ""; });
    box.querySelector(".view div").innerHTML = s.d(); box.querySelector("h3").textContent = s.t; box.querySelector("p").textContent = s.s;
    if(!s.end) timer = setTimeout(() => go(at + 1), SEC);
  }
  window.openInstall = open;
  /* tells us who has it on their phone. An app opened from the home screen reports itself every time. */
  const OS = IOS ? "iphone" : AND ? "android" : "computer", tell = d => { if(FK_TOKEN) setTimeout(() => fkRpc("fk_phone", { p_do:d, p_os:OS }).catch(() => {}), 1500); };
  const done = () => INSTALLED || !!(S._row && S._row.installed_at), today = () => new Date().toDateString();
  window.fkPhone = { need:() => (IOS || AND) && !done(), installed:INSTALLED, open,
    /* once a day, after the dashboard has settled and the tour is over, until it's on their phone */
    nag(){ card(); if(!this.need()) return; let t = 0; const w = setInterval(() => { if(++t > 90) return clearInterval(w); if(document.querySelector(".wt-tip") || !document.getElementById("s-dash").classList.contains("active") || document.getElementById("fk-sheet")?.innerHTML || !box.hidden || document.hidden) return;
      clearInterval(w); try{ if(localStorage.getItem("flk_nag") === today()) return; localStorage.setItem("flk_nag", today()); }catch(e){} tell("ask"); open(true); }, 1500); } };
  if(INSTALLED) tell("open");

  /* ── where it shows ── */
  function hide(){ try{ localStorage.setItem(KEY, String(Date.now())); }catch(e){} card(); }
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); prompt = e; });
  window.addEventListener("appinstalled", () => { hide(); if(S._row) S._row.installed_at = new Date().toISOString(); fkRpc("fk_phone", { p_do:"open", p_os:OS }).catch(() => {}); });
  /* two steps on the dashboard, there until both are done: Flockr on their phone, and notifications on */
  const plan = document.getElementById("goal-c") || document.getElementById("plan-area"), box2 = document.createElement("section"); box2.id = "fi-card"; box2.hidden = true; if(plan) plan.before(box2);
  const canPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  async function pushOn(){ if(!canPush() || Notification.permission !== "granted") return false; try{ const g = await navigator.serviceWorker.getRegistration("/sw.js"); return !!(g && await g.pushManager.getSubscription()); }catch(e){ return false; } }
  window.fkPushOn = pushOn;
  async function card(){
    const inst = !fkPhone.need(), on = await pushOn(); if((inst && on) || (!canPush() && !IOS && !AND)){ box2.hidden = true; return; }
    const open1 = IOS && !INSTALLED, no = canPush() && Notification.permission === "denied";
    const s2 = on ? "They're on" : open1 ? (inst ? "Open Flockr from your home screen, then tap this" : "Do step 1 first, then open Flockr from your home screen") : no ? "They're blocked. Open your phone's settings, find Flockr or your browser, and allow notifications" : canPush() ? "So you hear from your coach and the community" : "Open Flockr in " + (AND ? "Chrome" : "Safari") + " to turn them on";
    const li = (n, ok, now, t, d, arrow) => `<button type="button" class="o ${ok ? "ok" : now ? "now" : ""}" data-n="${n}" ${ok ? "disabled" : ""}><i>${ok ? "✓" : n}</i><span><b>${t}</b><small>${d}</small></span>${ok || !arrow ? "" : '<span class="ar" aria-hidden="true">›</span>'}</button>`, phone = IOS || AND;
    box2.innerHTML = `<h4>${phone ? "Get Flockr ready" : "One thing before you start"}</h4>${phone ? li(1, inst, !inst, "Put Flockr on your phone", inst ? "Done" : "Watch how. It takes 20 seconds", 1) : ""}${li(phone ? 2 : 1, on, phone ? inst : true, "Turn on notifications", s2, !open1 && !no)}`;
    box2.hidden = false; const b = box2.querySelectorAll(".o"); if(phone) b[0].onclick = () => open();
    b[b.length - 1].onclick = async () => { if(open1) return inst ? showToast("Open Flockr from your home screen first.", "info", 4000) : open(); if(!canPush() || Notification.permission === "denied") return showToast(s2 + ".", "info", 6000); const ok = await _subscribePush(); if(ok){ showToast("Notifications are on.", "success"); if(typeof _renderNotifToggle === "function") _renderNotifToggle(); } card(); };
  }
  /* straight to turning notifications on, from a tap link */
  window.fkNotify = async () => {
    if(IOS && !INSTALLED) return fkPhone.need() ? open(true) : showToast("Open Flockr from your home screen, then tap this again.", "info", 5000);
    if(!canPush()) return showToast("Open Flockr in " + (AND ? "Chrome" : "your browser") + " to turn on notifications.", "info", 5000);
    if(Notification.permission === "denied") return showToast("They're blocked. Open your phone's settings, find Flockr or your browser, and allow notifications.", "info", 7000);
    if(Notification.permission === "granted" && await pushOn()) return showToast("Your notifications are already on.", "success");
    const ok = await _subscribePush(); showToast(ok ? "Notifications are on." : "They're still off. Tap it again and choose Allow.", ok ? "success" : "info", 4000); if(ok && typeof _renderNotifToggle === "function") _renderNotifToggle(); card();
  };
  document.addEventListener("visibilitychange", () => { if(!document.hidden && document.getElementById("s-dash")?.classList.contains("active")) card(); });
  if(INSTALLED) return;
  const row = document.createElement("div"); row.className = "toggle-row"; row.style.cssText = "margin-top:10px;cursor:pointer"; row.setAttribute("role", "button"); row.tabIndex = 0;
  row.innerHTML = '<div><p style="font-size:14px;font-weight:600">Put Flockr on your phone</p><p style="font-size:11px;color:var(--muted)">Watch how, it takes 20 seconds</p></div><span style="color:var(--muted);font-size:18px">›</span>';
  row.onclick = () => open(); row.onkeydown = e => { if(e.key === "Enter") open(); };
  document.getElementById("notif-toggle-row")?.before(row);
  const w = document.querySelector("#s-wait .bg");
  if(w){ const b = document.createElement("button"); b.className = "bp"; b.style.cssText = "width:100%;padding:14px;font-size:15px;margin-bottom:14px"; b.textContent = "Put Flockr on your phone"; b.onclick = () => open(); w.before(b); }
})();
