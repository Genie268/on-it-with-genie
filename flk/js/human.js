/* made by tools/make-flockr.py from js/human.js */
/* Human check before a checkout starts (Cloudflare Turnstile), asked for by Paystack after card testing.
   Turned on by putting the Turnstile site key in TURNSTILE_SITE_KEY below. While it's empty,
   humanToken() returns "" and checkouts work exactly as before.
   Most people never see anything; Cloudflare only shows a small box when it's unsure. */
const TURNSTILE_SITE_KEY = "0x4AAAAAAG6ekl03KDj41qL-";

window.humanToken = (function(){
  let loading = null, wid = null, box = null, cur = null;
  function load(){
    if(loading) return loading;
    loading = new Promise((res, rej)=>{
      window.__tsReady = ()=>res();
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=__tsReady&render=explicit";
      s.async = true;
      s.onerror = ()=>{ loading = null; rej(new Error("ts_load")); };
      document.head.appendChild(s);
    });
    return loading;
  }
  function settle(fn, v){ const c = cur; cur = null; if(c){ clearTimeout(c.timer); fn === "res" ? c.res(v) : c.rej(v); } }
  return async function humanToken(){
    if(!TURNSTILE_SITE_KEY) return "";
    try{ return await run(); }catch(e){ console.warn("human check unavailable", e); return ""; }
  };
  async function run(){
    await load();
    if(!box){
      box = document.createElement("div");
      box.id = "ts-box";
      box.style.cssText = "position:fixed;left:50%;bottom:120px;transform:translateX(-50%);z-index:99999";
      document.body.appendChild(box);
    }
    return new Promise((res, rej)=>{
      if(cur) settle("rej", new Error("ts_replaced"));
      cur = { res, rej, timer: setTimeout(()=>settle("rej", new Error("ts_timeout")), 90000) };
      if(wid === null){
        wid = window.turnstile.render(box, {
          sitekey: TURNSTILE_SITE_KEY, appearance: "interaction-only", execution: "execute",
          callback: t => settle("res", t),
          "error-callback": () => settle("rej", new Error("ts_error")),
          "expired-callback": () => {}
        });
      } else {
        window.turnstile.reset(wid);
      }
      window.turnstile.execute(wid);
    });
  }
})();

/* the words people see when a checkout is refused by the gate */
/* TikTok, Instagram and Facebook open links in their own built-in browser, which can cut off
   the payment window. We only mention it to people actually inside one of those apps. */
window.inAppName = function(){
  const ua = navigator.userAgent || "";
  if(/musical_ly|TikTok|Bytedance|BytedanceWebview|trill/i.test(ua)) return "TikTok";
  if(/Instagram/i.test(ua)) return "Instagram";
  if(/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return "Facebook";
  return "";
};
window.copyPageLink = function(btn){
  const url = location.href.split("#")[0] + (location.hash || "");
  const done = () => { if(btn){ const t = btn.textContent; btn.textContent = "Link copied"; setTimeout(()=>{ btn.textContent = t; }, 2500); } };
  const fallback = () => { const i = document.createElement("input"); i.value = url; document.body.appendChild(i); i.select(); try{ document.execCommand("copy"); }catch(_){} i.remove(); done(); };
  try{ navigator.clipboard.writeText(url).then(done, fallback); }catch(_){ fallback(); }
};
/* one quiet line under a pay button, only inside an in-app browser */
window.inAppHint = function(){
  const app = window.inAppName(); if(!app) return "";
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent || "");
  return `<p class="inapp-hint">Paying inside ${app} can cut off. If it does, tap <b>${ios ? "•••" : "⋮"}</b> and choose <b>Open in browser</b>, or <button type="button" class="ev-link" onclick="copyPageLink(this)">copy this link</button> into ${ios ? "Safari" : "Chrome"}.</p>`;
};
window.gateMessage = function(err){
  const app = window.inAppName();
  if(err === "too_many") return "Too many payment tries in a short time. Wait 30 minutes and try again, or message me on WhatsApp.";
  if(err === "human_check") return app ? `This page couldn't load properly inside ${app}. Tap the menu at the top and choose "Open in browser", then try again.` : "We couldn't confirm you're not a bot. Refresh the page and try again.";
  return "";
};

/* Opens Paystack for an order our server already has. The server creates the payment (pay-start) and
   sends back a one-time code, so the Paystack key is never on the page. order is {reference} or {challenge:true,...}.
   Throws an Error with .code when the payment can't be opened. */
window.openPay = async function(order, { onSuccess, onCancel, onError }){
  const fail = c => Object.assign(new Error(c), { code: c });
  if(typeof PaystackPop === "undefined") throw fail("load");
  let r;
  try{ r = await fetch("https://vbafqulhbskaswkyjjdn.supabase.co/functions/v1/pay-start", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(order) }).then(x=>x.json()); }
  catch(_){ throw fail("network"); }
  if(!r || !r.ok || !r.access_code) throw fail((r && r.error) || "pay_unavailable");
  new PaystackPop().resumeTransaction(r.access_code, { onSuccess: t => onSuccess(Object.assign({}, t, { reference: (t && t.reference) || r.reference })), onCancel, onError });
};
