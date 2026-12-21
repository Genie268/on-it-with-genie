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
window.gateMessage = function(err){
  if(err === "too_many") return "Too many payment tries in a short time. Wait 30 minutes and try again, or message me on WhatsApp.";
  if(err === "human_check") return "We couldn't confirm you're not a bot. Refresh the page and try again.";
  return "";
};
