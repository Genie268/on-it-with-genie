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
    for a,b in [("admin-api","fk-admin-api"),("witness-invite","fk-tasks?do=invite"),("witness-view","fk-tasks?do=view")]: s=s.replace("functions/v1/"+a,"functions/v1/"+b)
    if f=="config":
        s=sub(s,'90:15000000};','90:15000000, 28:1500000};'); s=re.sub(r"SELECTABLE_DURATIONS = \[[^\]]*\]","SELECTABLE_DURATIONS = [28]",s)
        s=sub(s,'const TIERS = {','const TIERS = {\n  28: {name:"Flockr", price:"₦15,000", perks:["1 goal","Show proof every day and get a reply","Your progress on your dashboard","Everybody starts and finishes together"],color:"#E2492A",goals:1},')
        s=sub(s,'ctx.fillText("G",16,18)','ctx.fillText("F",16,18)')
        s=re.sub(r'const GENIE_PHONE = "[^"]*"','const GENIE_PHONE = ""',s)
    if f=="theme": s=s.replace("id=eq.live","id=eq.flockr").replace('id: "live"','id: "flockr"')
    if f=="witnesses": s=sub(s,"/?witness=","/flockr?witness=")
    if f=="witnesses":
        for x,y in [('No likes. No comments. They hear from us only when you <b style="color:#E2492A">miss</b>. Silence means you showed up.',"They only hear from us if you miss 3 days in a row and we can't reach you. The rest of the time they get nothing."),("They only hear from us when you miss a day.","After that, they only hear from us if you miss 3 days in a row and we can't reach you."),
          ("Say yes and you'll get a note","Say yes and we'll write to you"),("only when ${who} misses a day","only if ${who} misses 3 days in a row and we can't reach them"),("No likes, no comments — you just quietly witness. Silence means they showed up.","The rest of the time you'll hear nothing, and that means they're showing up."),("We'll email you only when they miss a day.","We'll only write if they miss 3 days in a row and we can't reach them.")]: s=sub(s,x,y)
    if f=="miss":
        s=sub(s,'coach:coaches(','coach:fk_coaches(')
        # no number saved for the coach: leave the call button out, messages still work
        s=sub(s,'<a id="miss-call-link"','${phone?"":"<style>#miss-call-link,#miss-lock-chip,#miss-lock-or{display:none!important}</style>"}<a id="miss-call-link"')
        s=sub(s,'<div style="display:inline-flex;align-items:center;gap:11px;margin:16px auto 0;text-align:left">','<div id="miss-lock-chip" style="display:inline-flex;align-items:center;gap:11px;margin:16px auto 0;text-align:left">')
        s=sub(s,'<div style="display:flex;align-items:center;gap:12px;margin:26px 0 18px">','<div id="miss-lock-or" style="display:flex;align-items:center;gap:12px;margin:26px 0 18px">')
        s=s.replace("Send a message instead","Send a message")
    if f=="admin":
        s=re.sub(r"\n\s*<button[^\n]*Lil Draft</button>","",s); s=re.sub(r"<div style=\"display:flex;align-items:center;gap:8px\">\s*\$\{statusDot\(groqColor\)\}.*?</div>","",s,flags=re.S)
        s=sub(s,'["overview","bookings","messages"','["overview","messages"')
        s=re.sub(r'\n\s*<button onclick="deleteAllFreeAccounts\(\)".*?</button>','',s,flags=re.S)
        s=sub(s,"c.innerHTML=`\n    <div class=\"admin-section\">\n      <div class=\"admin-section-hd\" onclick=\"toggleAdminSection('set-contact')\">","c.innerHTML=fkAccessCard()+`\n    <div class=\"admin-section\">\n      <div class=\"admin-section-hd\" onclick=\"toggleAdminSection('set-contact')\">")
        s=s.replace("Manage discount and free-access codes for challengers.","100 lets them in free. Anything lower takes that much off the price. They type the code on the payment page.")
        s=sub(s,'<button class="bs" style="padding:8px 16px;font-size:12px;margin-bottom:12px" onclick="createAccessCode()">+ Create Code</button>','<div style="display:grid;grid-template-columns:2fr 1fr 1fr;gap:8px;margin-bottom:10px;font-size:12px;color:#aaa"><label>Code<input id="nc-code" maxlength="40" autocapitalize="characters" autocomplete="off" placeholder="ADA50" style="margin-top:4px;font-size:16px;text-transform:uppercase"></label><label>% off<input id="nc-pct" type="number" inputmode="numeric" min="1" max="100" value="100" style="margin-top:4px;font-size:16px"></label><label>People<input id="nc-uses" type="number" inputmode="numeric" min="1" max="1000" value="1" style="margin-top:4px;font-size:16px"></label></div><button class="bs" style="padding:11px 18px;font-size:14px;margin-bottom:14px" onclick="createAccessCode()">Create code</button>')
        s=s.replace("ACCESS CODES${codes","DISCOUNT CODES${codes")
        i=s.index("async function createAccessCode(){"); j=s.index("\n}\n",i)+3
        s=s[:i]+'''async function createAccessCode(){
  const code=prompt("Type the code (one person can use it, e.g. ADA28):"); if(!code||!code.trim()) return;
  try{ await adminFetch("create_code",{code}); showToast("Code created","success"); renderAdminSettings(); }catch(e){ showToast(e.message||"Couldn't create it","error"); }
}
'''+s[j:]
        s=s.replace("to permanently delete this account and all their data:","to remove this person from Flockr:").replace("Delete ${name} and ALL their uploads, messages, and data? This cannot be undone.","Remove ${name}? They won't be able to sign in any more.").replace("has been permanently deleted","has been removed")
    if f=="ui":
        s=sub(s,"Gold means today","Today is outlined in red")
        s=sub(s,"} else if(loadState()){\n    _smartResume();\n  }","} else {\n    fkBoot();\n  }")
        s=s.replace(r"/^\/witness\/",r"/^\/flockr\/witness\/")
    open(f"flk/js/{f}.js","w").write("/* made by tools/make-flockr.py from js/%s.js */\n"%f+s)
open("flk/styles.css","w").write(brand(open("css/styles.css").read())+"""
/* Flockr only */
#d-grid{grid-template-columns:repeat(7,minmax(0,1fr))!important}
.wt-tip{left:0!important;right:0!important;margin:0 auto!important;transform:none!important}
""")

h=brand(open("app.html").read())
LOGO='<img src="/flockr.svg" alt="" width="30" height="30" style="border-radius:8px;display:block">'
h=re.sub(r'<div class="lmk">G</div><span class="lmt">ON IT <b>WITH GENIE</b></span>',LOGO+'<span class="lmt">FLOCKR</span>',h)
h=re.sub(r'<div class="lmk">G</div><span class="lmt">.*?</span></div>',LOGO+'<span class="lmt">FLOCKR</span></div>',h)
h=re.sub(r'<link rel="icon"[^>]*>','<link rel="icon" type="image/svg+xml" href="/flockr.svg">',h,count=1)
h=sub(h,'href="/icon-192.png"','href="/flockr-touch.png"')
h=sub(h,'<link rel="manifest" href="/manifest.json">','<link rel="manifest" id="fk-mani" href="/manifest-flockr.json">\n<meta name="description" content="Pick one goal, show proof every day for 28 days, and finish it with other people.">\n<meta property="og:title" content="Flockr"><meta property="og:description" content="One goal. 28 days. Everybody moving together."><meta property="og:image" content="https://www.eugeneobo.com/flockr-512.png">\n<meta name="referrer" content="same-origin">')
h=re.sub(r'href="css/styles\.css[^"]*"','href="/flk/styles.css?v=75"><link rel="stylesheet" href="/flk/flockr.css?v=75"',h)
h=h.replace("/^\\/admin\\/?$/","/^\\/flockr\\/admin\\/?$/").replace("/^\\/witness\\/","/^\\/flockr\\/witness\\/")
# photo step: only the member's own picture
h=sub(h,"So Genie knows who he's working with. This shows on your dashboard and helps the challenge feel personal.","So everybody in Flockr knows who you are.")
h=sub(h,'<span class="lbl lbl-a" style="display:block;margin-bottom:6px">ONE LAST THING</span>','')
# dashboard top corner: only the member, and it opens their Profile tab
h=sub(h,'<img class="circle-img circle-genie genie-photo-img" style="width:36px;height:36px;left:20px;z-index:1" src="" alt="Genie">','')
h=sub(h,'<div class="circles-wrap" style="height:40px;width:72px;','<div class="circles-wrap" style="height:40px;width:40px;')
h=sub(h,'<p style="font-size:10px;color:var(--muted)">with Genie</p>','')
h=sub(h,'cursor:pointer;position:relative" onclick="openProfile()">','cursor:pointer;position:relative" onclick="fkTab(\'me\')">')
# splash
i=h.index('<div id="oi-splash"'); j=h.index("<script>",i)
h=h[:i]+'<div id="oi-splash" aria-hidden="true"><div class="oi-sp-in"><img src="/flockr.svg" width="84" height="84" alt="" style="border-radius:22px"><div class="oi-sp-word">FLOCKR</div></div></div>\n'+h[j:]
# someone who is signed in keeps the logo until their own page is ready, so the public page never flashes past
h=sub(h,"setTimeout(done, quick ? 350 : 1450);","""var mine=/[?&]me=/.test(location.search); try{ mine=mine||!!localStorage.getItem("flk_token"); }catch(e){}
  var t0=Date.now(), least=quick?350:1000;
  window.fkReady=function(){ setTimeout(done, Math.max(0, least-(Date.now()-t0))); };
  setTimeout(done, mine ? 12000 : quick ? 350 : 1450);""")
# landing
i=h.index("<!-- LANDING -->"); j=h.index("<!-- ONBOARDING -->")
h=h[:i]+open("tools/flockr-landing.html").read()+"\n"+h[j:]
# pay screen words
h=sub(h,"Daily check-ins: every upload reviewed by Genie","Show proof every day and get a reply"); h=sub(h,">Strategy sessions with Genie<",">Everybody starts and finishes together<")
h=h.replace("15 days · 1 goal","28 days · 1 goal").replace("The Challenge</p>","Flockr</p>").replace("Start My 15 Days","Start my 28 days")
h=sub(h,"Commitment requires investment","Join Flockr"); h=re.sub(r"This isn't a subscription you forget about\..*?</p>","One payment covers your 28 days.</p>",h)
h=h.replace("Need help? Reach Genie at <a href=\"mailto:oboeugene@gmail.com\"","Need help? Email <a href=\"mailto:genie@eugeneobo.com\"").replace(">oboeugene@gmail.com</a>",">genie@eugeneobo.com</a>")
h=sub(h,"For call scheduling and reminders","You'll use this with your email to sign in")
# joining page: ours, written by hand
i=h.index('<div id="s-pay" class="screen">'); j=h.index('<!-- ',i); h=h[:i]+open("tools/flockr-pay.html").read()+h[j:]
# sign in = email + phone
i=h.index('<p class="muted mb16" style="font-size:13px;line-height:1.6">Enter your email or the name'); j=h.index('<button id="signin-btn"',i)
h=h[:i]+'''<p class="muted mb16" style="font-size:13px;line-height:1.6">Use the email and phone number you signed up or bought your ticket with.</p>
    <input id="signin-email" type="email" inputmode="email" autocomplete="email" placeholder="Email" class="mb12" style="font-size:16px">
    <input id="signin-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="Phone number" class="mb12" style="font-size:16px" onkeydown="if(event.key==='Enter')attemptSignIn()">
    '''+h[j:]
h=h.replace("Find My Challenge →","Sign in")
h=sub(h,'<button id="tab-messages"','<button id="tab-approvals" class="admin-tab" onclick="adminTab(\'approvals\')">Approvals</button>\n    <button id="tab-community" class="admin-tab" onclick="adminTab(\'community\')">Community</button>\n    <button id="tab-messages"')
h=re.sub(r'\n\s*<button id="tab-bookings".*?</button>','',h)
i=h.index("<!-- WITNESS VIEW"); 
h=h[:i]+open("tools/flockr-wait.html").read()+"\n"+h[i:]
# scripts
h=re.sub(r'<script src="js/(intake|flockr-admin|bookings-admin)\.js[^>]*></script>\n','',h)
h=re.sub(r'<script src="js/([\w-]+)\.js[^"]*"></script>',r'<script src="/flk/js/\1.js?v=75"></script>',h)
h=sub(h,'<script src="/flk/js/ui.js?v=75"></script>','<script src="/flk/js/ui.js?v=75"></script>\n<script src="/flk/js/flockr.js?v=75"></script>\n<script src="/flk/js/form.js?v=75"></script>\n<script src="/flk/js/community.js?v=75"></script>\n<script src="/flk/js/season.js?v=75"></script>\n<script src="/flk/js/track.js?v=75"></script>\n<script src="/flk/js/proof.js?v=75"></script>\n<script src="/flk/js/settings.js?v=75"></script>\n<script src="/flk/js/flock.js?v=75"></script>\n<script src="/flk/js/chat.js?v=75"></script>\n<script src="/flk/js/community-admin.js?v=75"></script>\n<script src="/flk/js/approvals-admin.js?v=75"></script>')
# Flockr has its own "put it on your phone" film instead of the home screen box
i=h.index("<!-- Add-to-home-screen prompt"); h=h[:i]+'<script src="/flk/js/install.js?v=75"></script>\n</body>\n</html>\n'
h=sub(h,"css2?family=DM+Serif+Display&","css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=DM+Serif+Display&")
open("flockr.html","w").write(h)

# Server side: supabase/functions/fk-admin-api and fk-tasks, written by hand.
