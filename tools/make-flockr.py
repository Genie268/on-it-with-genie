"""Builds Flockr (flockr.html + /flk) from the On It With Genie app. Flockr-only behaviour lives in flk/js/flockr.js (not generated)."""
import re,io
JS="config theme lil human auth onboarding goals witnesses miss completion miss-preview dashboard uploads admin ui".split()
def brand(s):
    for a,b in [("#c49a1c","#E2492A"),("#C49A1C","#E2492A"),("#e8b830","#F26A4A"),("#a8831a","#B93A1F"),("#d9503a","#E0A030"),("#e2b53a","#FF7A5A")]: s=s.replace(a,b)
    for a,b in [("196, *154, *28","226,73,42"),("217, *80, *58","224,160,48"),("226, *181, *58","255,122,90")]: s=re.sub(r"rgba\("+a,"rgba("+b,s)
    s=s.replace("On It With Genie","Flockr").replace("On It with Genie","Flockr").replace("ON IT WITH GENIE","FLOCKR")
    s=re.sub(r"(['\"`])oiwg",r"\1flk",s)
    return s
def sub(s,a,b,n=None):
    assert a in s,("missing",a[:80]); return s.replace(a,b) if n is None else s.replace(a,b,n)
for f in JS:
    s=brand(open(f"js/{f}.js").read())
    s=s.replace("||15","||28").replace("/^\\/admin\\/?$/","/^\\/flockr\\/admin\\/?$/").replace('schema:"public",table:"','schema:"public",table:"fk_')
    for fn in ["admin-api","send-push","witness-invite","witness-view"]: s=s.replace(f"functions/v1/{fn}",f"functions/v1/fk-{fn}")
    if f=="config":
        s=sub(s,'90:15000000};','90:15000000, 28:1500000};'); s=re.sub(r"SELECTABLE_DURATIONS = \[[^\]]*\]","SELECTABLE_DURATIONS = [28]",s)
        s=sub(s,'const TIERS = {','const TIERS = {\n  28: {name:"Flockr", price:"₦15,000", perks:["1 goal","Show proof every day and get a reply","Your progress on your dashboard","Everybody starts and finishes together"],color:"#E2492A",goals:1},')
        s=sub(s,'ctx.fillText("G",16,18)','ctx.fillText("F",16,18)')
        s=re.sub(r'const GENIE_PHONE = "[^"]*"','const GENIE_PHONE = ""',s)
    if f=="theme": s=s.replace("id=eq.live","id=eq.flockr").replace('id: "live"','id: "flockr"')
    if f=="witnesses": s=sub(s,"/?witness=","/flockr?witness=")
    if f=="miss":
        s=sub(s,'coach:coaches(','coach:fk_coaches(')
        # no number saved for the coach: leave the call button out, messages still work
        s=sub(s,'<a id="miss-call-link"','${phone?"":"<style>#miss-call-link,#miss-lock-chip,#miss-lock-or{display:none!important}</style>"}<a id="miss-call-link"')
        s=sub(s,'<div style="display:inline-flex;align-items:center;gap:11px;margin:16px auto 0;text-align:left">','<div id="miss-lock-chip" style="display:inline-flex;align-items:center;gap:11px;margin:16px auto 0;text-align:left">')
        s=sub(s,'<div style="display:flex;align-items:center;gap:12px;margin:26px 0 18px">','<div id="miss-lock-or" style="display:flex;align-items:center;gap:12px;margin:26px 0 18px">')
        s=s.replace("Send a message instead","Send a message")
    if f=="admin":
        s=sub(s,'["overview","bookings","messages"','["overview","messages"')
        s=re.sub(r'\n\s*<button onclick="deleteAllFreeAccounts\(\)".*?</button>','',s,flags=re.S)
        s=sub(s,"c.innerHTML=`\n    <div class=\"admin-section\">\n      <div class=\"admin-section-hd\" onclick=\"toggleAdminSection('set-contact')\">","c.innerHTML=fkAccessCard()+`\n    <div class=\"admin-section\">\n      <div class=\"admin-section-hd\" onclick=\"toggleAdminSection('set-contact')\">")
        s=s.replace("Manage discount and free-access codes for challengers.","One code lets one person in free. Give it to them, they type it on the sign-up page.")
        i=s.index("async function createAccessCode(){"); j=s.index("\n}\n",i)+3
        s=s[:i]+'''async function createAccessCode(){
  const code=prompt("Type the code (one person can use it, e.g. ADA28):"); if(!code||!code.trim()) return;
  try{ await adminFetch("create_code",{code}); showToast("Code created","success"); renderAdminSettings(); }catch(e){ showToast(e.message||"Couldn't create it","error"); }
}
'''+s[j:]
    if f=="ui":
        s=sub(s,"} else if(loadState()){\n    _smartResume();\n  }","} else {\n    fkBoot();\n  }")
        s=s.replace(r"/^\/witness\/",r"/^\/flockr\/witness\/")
    open(f"flk/js/{f}.js","w").write("/* made by tools/make-flockr.py from js/%s.js */\n"%f+s)
open("flk/styles.css","w").write(brand(open("css/styles.css").read()))

h=brand(open("app.html").read())
LOGO='<img src="/flockr.svg" alt="" width="30" height="30" style="border-radius:8px;display:block">'
h=re.sub(r'<div class="lmk">G</div><span class="lmt">ON IT <b>WITH GENIE</b></span>',LOGO+'<span class="lmt">FLOCKR</span>',h)
h=re.sub(r'<div class="lmk">G</div><span class="lmt">.*?</span></div>',LOGO+'<span class="lmt">FLOCKR</span></div>',h)
h=re.sub(r'<link rel="icon"[^>]*>','<link rel="icon" type="image/svg+xml" href="/flockr.svg">',h,count=1)
h=sub(h,'href="/icon-192.png"','href="/flockr-touch.png"')
h=sub(h,'<link rel="manifest" href="/manifest.json">','<link rel="manifest" id="fk-mani" href="/manifest-flockr.json">\n<meta name="description" content="Pick one goal, show proof every day for 28 days, and finish it with other people.">\n<meta property="og:title" content="Flockr"><meta property="og:description" content="One goal. 28 days. Everybody moving together."><meta property="og:image" content="https://www.eugeneobo.com/flockr-512.png">\n<meta name="referrer" content="same-origin">')
h=re.sub(r'href="css/styles\.css[^"]*"','href="/flk/styles.css?v=1"',h)
h=h.replace("/^\\/admin\\/?$/","/^\\/flockr\\/admin\\/?$/").replace("/^\\/witness\\/","/^\\/flockr\\/witness\\/")
# splash
i=h.index('<div id="oi-splash"'); j=h.index("<script>",i)
h=h[:i]+'<div id="oi-splash" aria-hidden="true"><div class="oi-sp-in"><img src="/flockr.svg" width="84" height="84" alt="" style="border-radius:22px"><div class="oi-sp-word">FLOCKR</div></div></div>\n'+h[j:]
# landing
i=h.index("<!-- LANDING -->"); j=h.index("<!-- ONBOARDING -->")
h=h[:i]+open("tools/flockr-landing.html").read()+"\n"+h[j:]
# pay screen words
h=sub(h,"Daily check-ins: every upload reviewed by Genie","Show proof every day and get a reply"); h=sub(h,">Strategy sessions with Genie<",">Everybody starts and finishes together<")
h=h.replace("15 days · 1 goal","28 days · 1 goal").replace("The Challenge</p>","Flockr</p>").replace("Start My 15 Days","Start my 28 days")
h=sub(h,"Commitment requires investment","Join Flockr"); h=re.sub(r"This isn't a subscription you forget about\..*?</p>","One payment covers your 28 days.</p>",h)
h=h.replace("Need help? Reach Genie at <a href=\"mailto:oboeugene@gmail.com\"","Need help? Email <a href=\"mailto:genie@eugeneobo.com\"").replace(">oboeugene@gmail.com</a>",">genie@eugeneobo.com</a>")
h=sub(h,"For call scheduling and reminders","You'll use this with your email to sign in")
# sign in = email + phone
i=h.index('<p class="muted mb16" style="font-size:13px;line-height:1.6">Enter your email or the name'); j=h.index('<button id="signin-btn"',i)
h=h[:i]+'''<p class="muted mb16" style="font-size:13px;line-height:1.6">Use the email and phone number you signed up or bought your ticket with.</p>
    <input id="signin-email" type="email" inputmode="email" autocomplete="email" placeholder="Email" class="mb12" style="font-size:16px">
    <input id="signin-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="Phone number" class="mb12" style="font-size:16px" onkeydown="if(event.key==='Enter')attemptSignIn()">
    '''+h[j:]
h=h.replace("Find My Challenge →","Sign in")
h=re.sub(r'\n\s*<button id="tab-bookings".*?</button>','',h)
i=h.index("<!-- WITNESS VIEW"); 
h=h[:i]+open("tools/flockr-wait.html").read()+"\n"+h[i:]
# scripts
h=re.sub(r'<script src="js/(intake|flockr-admin|bookings-admin)\.js[^>]*></script>\n','',h)
h=re.sub(r'<script src="js/([\w-]+)\.js[^"]*"></script>',r'<script src="/flk/js/\1.js?v=1"></script>',h)
h=sub(h,'<script src="/flk/js/ui.js?v=1"></script>','<script src="/flk/js/ui.js?v=1"></script>\n<script src="/flk/js/flockr.js?v=1"></script>')
i=h.index("<script>\n/* Intake note"); h=h[:i]+"</body>\n</html>\n"
open("flockr.html","w").write(h)

# server side copies
MAP=['coaches','challengers','goals','uploads','chat_messages','genie_messages','witnesses','daily_plans','push_subscriptions','gap_notes','energy_logs','recovery_entries','call_bookings','reminder_logs','reviews','analytics_events']
import os
for fn in ["admin-api","send-push","send-reminders","notify-witnesses","witness-invite","witness-view","admin-msg-push"]:
    s=brand(open(f"supabase/functions/{fn}/index.ts").read())
    for t in MAP: s=re.sub(r'(?<!storage)(\.from\(")%s"'%t,r'\1fk_%s"'%t,s)
    s=re.sub(r'storage\.from\("fk_uploads"','storage.from("uploads"',s)
    s=re.sub(r'const tables = \[([^\]]*)\]',lambda m:'const tables = ['+re.sub(r'"(\w+)"',r'"fk_\1"',m.group(1))+']',s)
    s=re.sub(r'functions/v1/(send-push|send-reminders)',r'functions/v1/fk-\1',s)
    s=s.replace("https://oiwg.vercel.app","https://www.eugeneobo.com/flockr").replace("${SITE_URL}/?witness=","https://www.eugeneobo.com/flockr?witness=").replace("`/?witness=","`/flockr?witness=")
    s=s.replace('url: "/admin"','url: "/flockr/admin"').replace('url: "/"','url: "/flockr"').replace('url = "/"','url = "/flockr"')
    s=re.sub(r'tag: "flk[\w-]*"','tag: "flockr"',s)
    s=s.replace(">G</div>",">F</div>")
    if fn in("send-reminders","notify-witnesses"):
        guard='''  { // nothing goes out until Flockr is open and the month has started
    const { data: a } = await sb.from("public_settings").select("value").eq("key", "flockr_app").maybeSingle();
    const v = (a?.value ?? {}) as { open?: boolean; starts_on?: string };
    if (!v.open || (v.starts_on && Date.now() < Date.parse(v.starts_on + "T00:00:00+01:00"))) return new Response(JSON.stringify({ ok: true, waiting: true }), { headers: { "Content-Type": "application/json" } });
  }
'''
        k=re.search(r'Deno\.serve\(async \([^)]*\) => \{\n',s); s=s[:k.end()]+guard+s[k.end():]
        s=re.sub(r'(\.eq\("status", "active"\))',r'\1.eq("removed", false)',s)
    if fn=="admin-api":
        s=s.replace("flk-admin-session","oiwg-admin-session")  # same PIN session as the main admin
        for a in ["loadCodes","createCode","toggleCode","deleteCode","deleteFree"]:
            i=s.index(f"async function {a}("); j=s.index("\n}\n",i)+3; s=s[:i]+s[j:]
        s=s.replace("  delete_free: deleteFree,\n","").replace("  toggle_code: toggleCode,\n","")
        s=s.replace("/* ── Router","""async function loadCodes() {
  const { data } = await sb.from("flockr_codes").select("code,used_by,created_at").order("created_at", { ascending: false });
  return { ok: true, codes: (data ?? []).map((c: P) => ({ id: c.code, code: c.code, discount_percent: 100, max_uses: 1, times_used: c.used_by ? 1 : 0, active: true, grant_status: "free" })) };
}
async function createCode(p: P) {
  const code = String(p.code ?? "").trim().toUpperCase().replace(/\\s+/g, "").slice(0, 40);
  if (code.length < 4) return { ok: false, error: "Use at least 4 letters or numbers" };
  const { data: g } = await sb.from("flockr_groups").select("id").neq("code", "PRACTICE").order("starts_on", { ascending: false }).limit(1).single();
  const { error } = await sb.from("flockr_codes").insert({ code, group_id: g!.id });
  return error ? { ok: false, error: "That code already exists" } : { ok: true };
}
async function deleteCode(p: P) {
  await sb.from("flockr_codes").delete().eq("code", String(p.id ?? "")).is("used_by", null);
  return { ok: true };
}
/* lets the admin page read Flockr's private tables for a day */
async function session() {
  await sb.from("fk_admin_sessions").delete().lt("expires_at", new Date().toISOString());
  const { data } = await sb.from("fk_admin_sessions").insert({}).select("token").single();
  return { ok: true, session: data?.token };
}
async function setAccess(p: P) {
  const { data } = await sb.from("public_settings").select("value").eq("key", "flockr_app").single();
  const v = { ...(data?.value as P) };
  if (typeof p.open === "boolean") v.open = p.open;
  if (typeof p.signups === "boolean") v.signups = p.signups;
  const { error } = await sb.from("public_settings").update({ value: v, updated_at: new Date().toISOString() }).eq("key", "flockr_app");
  return error ? { ok: false, error: error.message } : { ok: true, access: v };
}

/* ── Router""",1)
        s=s.replace("  load_data: loadData,","  load_data: loadData,\n  session,\n  set_access: setAccess,")
        s=s.replace('from("fk_challengers").select("*").order','from("fk_challengers").select("*").eq("removed", false).order')
    os.makedirs(f"supabase/functions/fk-{fn}",exist_ok=True)
    open(f"supabase/functions/fk-{fn}/index.ts","w").write(f"/* Flockr copy of {fn}, made by tools/make-flockr.py */\n"+s)
