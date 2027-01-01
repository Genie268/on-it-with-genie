"""Takes the same pictures of Flockr's main screens every time, with made-up data. SITE=folder of the site, OUT=where to save."""
import json,re,os
from playwright.sync_api import sync_playwright
import os,sys
R=os.environ.get('SITE') or os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
SBJS=open('/tmp/t/node_modules/@supabase/supabase-js/dist/umd/supabase.js').read()
calls=[]
def ch(i,**k):
    d=dict(id=f"00000000-0000-0000-0000-00000000000{i}",created_at="2026-12-28T10:00:00Z",name=f"Member {i}",email=f"m{i}@x.com",phone="+2348000000000",goal_raw="Post 28 videos",goal_summary="Post 28 videos",proof_description="Photos",proof_methods=["photo"],proof_type="output",threat="x",duration=28,start_date="2026-12-25T05:00:00Z",payment_status="free",status="active",amount_paid=0,current_day=1,witnesses_enabled=True,round_status="active",timezone="Africa/Lagos",last_seen="2026-12-30T08:00:00Z"); d.update(k); return d
C=[ch(1),ch(2,goal_raw=None,goal_summary=None,proof_description=None,threat=None,last_seen=None,start_date="2027-01-01T05:00:00Z"),ch(3)]
APP={"open":False,"signups":True,"starts_on":"2027-01-01","price":15000}
def h(route):
    u=route.request.url; b=route.request.post_data or ""
    def j(o,s=200): route.fulfill(status=s,headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"},content_type="application/json",body=json.dumps(o))
    if route.request.method=="OPTIONS": return j({})
    if "supabase-js" in u: return route.fulfill(content_type="text/javascript",body=SBJS)
    if u.startswith("http://x.test"):
        p=u.split("x.test")[1].split("?")[0]; f=R+p
        if not os.path.isfile(f): f=R+("/flockr.html" if p.startswith("/flockr") else "/index.html" if p=="/" else "/app.html")
        return route.fulfill(path=f)
    if "admin-login" in u: return j({"ok":True,"token":"a.b"})
    if "fk-admin-api" in u:
        a=json.loads(b); calls.append(a["action"])
        up=[dict(id="u1",challenger_id=C[0]["id"],day_number=1,note="did it",created_at="2026-12-25T10:00:00Z",reviewed=False,goal_id=None)]
        return j({"load_data":dict(ok=True,challengers=C,uploads=up,energy_logs=[],daily_plans=[],push_subs=[],goals=[],reminder_logs=[]),"load_messages":dict(ok=True,messages=[],unread=[]),"session":dict(ok=True,session="11111111-1111-1111-1111-111111111111"),"load_codes":dict(ok=True,codes=[dict(id="ADA28",code="ADA28",discount_percent=100,max_uses=1,times_used=0,active=True,grant_status="free")]),"load_analytics":dict(ok=True,events=[]),"health_check":dict(ok=True,counts={},storageFiles=0),"load_notif_data":dict(ok=True,challengers=C,push_subs=[],reminder_logs=[])}.get(a["action"],{"ok":True}))
    if "rpc/fk_app" in u: return j(APP)
    if "rpc/fk_open" in u: return j({"ok":True,"locked":True,"name":"Ada Obi","goal":"Post 28 videos"})
    if "rpc/" in u: calls.append(u.split("rpc/")[1]+" "+b[:160]); return j({"ok":True})
    if "flockr-join" in u: calls.append("JOIN "+b); return j({"ok":True,"url":"https://www.eugeneobo.com/flockr?me=22222222-2222-2222-2222-222222222222"})
    if "groq" in u: return j({"text":"","choices":[{"message":{"content":"output"}}]})
    if "/rest/" in u: return j([])
    route.abort()
from PIL import Image
import datetime
now=datetime.datetime.utcnow(); iso=lambda h:(now-datetime.timedelta(hours=h)).strftime("%Y-%m-%dT%H:%M:%SZ")
W=lambda i,n,host=False,ph=None:dict(id=f"00000000-0000-0000-0000-0000000000{i}",name=n,host=host,photo=ph)
P=lambda i,w,**k:dict(dict(id=f"p{i}",kind="post",day=None,title=None,body="",image=None,voice=None,video=None,pinned=False,at=iso(i),who=w,goal=None,cheers=0,cheered=False,replies=0,mine=False),**k)
posts=[P(1,W(11,"Ada O."),kind="proof",day=3,goal="Get my first 5 orders",body="Messaged 5 people. Two replied, one wants to see samples tomorrow.",cheers=6,cheered=True,replies=2),P(2,W(12,"Genie",True,"/img/genie-about-bw.jpg"),body="Day 3 is where it stops feeling new. Do the small version and come back here.",cheers=21),P(5,W(13,"Tunde A."),kind="proof",day=3,goal="Finish my portfolio site",body="Home page done.",image="/img/forward-teaching.jpg",cheers=3)]
state={"row":None}
def row(**k): 
    r=ch(1,name="Eugene Obo",start_date=(now-datetime.timedelta(days=2)).strftime("%Y-%m-%dT05:00:00Z"),signature="E",goal_raw="Get my first 5 orders",goal_summary="Get my first 5 orders",measure="5 orders from people I don't know",daily="Message 5 people about my products",why="I'm tired of starting things I never finish",threat="I come home tired",if_then="do the smallest version before I eat",person_name="My sister, Tolu",shares=True); r.update(k); return r
WAIT=[False]; COMM=[True]
G=W(12,"Genie",True,"/img/genie-about-bw.jpg"); A=W(11,"Ada O.",False,"/img/forward-teaching.jpg"); T_=W(13,"Tunde A."); ME=W(1,"Eugene O."); ME["id"]="00000000-0000-0000-0000-000000000001"
def Q(i,w,**k): return P(i,w,**dict(dict(topic=None,ask=None,edited=False,my=None,rx=[],poll=None,last=[]),**k))
FP=[Q(1,G,body="Day 3 is where it stops feeling new. Do the small version and come back here.",pinned=True,cheers=21,rx=["fire","love","clap"],replies=5,last=[dict(n="Ada O.",b="Needed this. I almost skipped today"),dict(n="Tunde A.",b="On it")]),
 Q(2,A,body="Got my first order today!",topic="win",cheers=6,my="fire",cheered=True,rx=["fire","love"]),
 Q(3,T_,body="Which day is hardest for you?",poll=dict(my=None,o=[dict(t="Monday",n=4),dict(t="Friday",n=7),dict(t="Sunday, honestly",n=2)]),replies=1,last=[dict(n="Ada O.",b="Friday. My whole street is outside")]),
 Q(4,A,kind="proof",day=3,goal="Get my first 5 orders",body="Messaged 5 people. Two replied, one wants to see samples tomorrow.",image="/img/forward-teaching.jpg",cheers=3,rx=["clap"]),
 Q(5,T_,ask="What nearly stopped you today?",body="No light since morning. I went to my neighbour's place and did it there, because I'd already told everybody here I would.",voice="/x.mp3",topic="help")]
RP=[dict(id="r1",body="Well done. Send them the price list tonight.",at=iso(.4),who=T_,mine=False,to=None,likes=2,liked=True),dict(id="r2",body="Already sent it. Thank you!",at=iso(.3),who=A,mine=False,to="Tunde A.",likes=0,liked=False),dict(id="r3",body="This is how it's done.",at=iso(.2),who=G,mine=False,to=None,likes=4,liked=False)]
UN=[3]
def g(i): return next((p for p in FP if p["id"]==i),FP[-1])
def cheer(b):
    p=g(b["p_post"]); k=b.get("p_kind","love"); off=p["my"]==k; p["cheers"]+= -1 if off else 0 if p["my"] else 1; p["my"]=None if off else k; p["cheered"]=not off; return dict(ok=True,post=p,cheers=p["cheers"],cheered=not off)
def vote(b): p=g(b["p_post"]); p["poll"]["o"][b["p_opt"]]["n"]+=1; p["poll"]["my"]=b["p_opt"]; return dict(ok=True,post=p)
def post(b): calls.append("POST "+json.dumps(b)); FP.insert(0,Q(0,ME,body=b["p_body"],topic=b["p_topic"],ask=b["p_ask"],poll=dict(my=None,o=[dict(t=t,n=0) for t in b["p_poll"]]) if b["p_poll"] else None,mine=True)); FP[0]["id"]=f"n{len(FP)}"; return dict(ok=True,post=FP[0])
def reply(b): calls.append("REPLY "+json.dumps(b)); RP.append(dict(id=f"r{len(RP)+1}",body=b["p_body"],at=iso(0),who=ME,mine=True,to="Ada O." if b.get("p_to") else None,likes=0,liked=False)); return dict(ok=True)
def like(b): r=next(x for x in RP if x["id"]==b["p_reply"]); r["liked"]=not r["liked"]; r["likes"]+=1 if r["liked"] else -1; return dict(ok=True,likes=r["likes"],liked=r["liked"])
def seen(b): calls.append("SEEN "+b["p_tab"]); UN[0]=0; return 0
PPL=[dict(w=ME,up=False,here=True),dict(w=A,up=True,here=True),dict(w=G,up=True,here=True),dict(w=T_,up=True,here=False)]+[dict(w=W(20+i,n+" K."),up=i%2==0,here=False) for i,n in enumerate(["Bisi","Chidera","Musa","Oluwaseun"])]
SOC=dict(fk_feed=lambda b:dict(ok=True,theme=dict(title="Restart",line="One goal. 28 days. Everybody moving together.",image=None),today=61,total=94,faces=[],people=PPL,ask=None,posts=[p for p in FP if not b.get("p_topic") or p["topic"]==b["p_topic"]]),
 fk_thread=lambda b:dict(ok=True,post=g(b["p_post"]),replies=RP),fk_cheer=cheer,fk_vote=vote,fk_post=post,fk_reply=reply,fk_like=like,fk_seen=seen,fk_pulse=lambda b:dict(ok=True,unseen=UN[0],here=3,fresh=2),fk_edit=lambda b:dict(ok=True,post=g(b["p_post"])),fk_pin=lambda b:dict(ok=True,pinned=True),
 fk_reacts=lambda b:[dict(k="fire",w=A),dict(k="love",w=T_)],fk_questions=lambda b:dict(on=True,list=["What are you finishing by the 28th?","What nearly stopped you today?"]),fk_questions_save=lambda b:(calls.append("QS "+json.dumps(b)),dict(ok=True))[1],
 fk_updates=lambda b:dict(ok=True,now=iso(0),seen=iso(0),nseen=iso(3),posts=[],mine=[dict(kind="reply",at=iso(.5),post="p1",day=None,who=W(14,"Victor O."),txt="Hi Genie!",rx=None),dict(kind="msg",at=iso(.7),post=None,day=None,who=W(14,"Victor O."),txt="Hello Genie!",rx=None),dict(kind="cheer",at=iso(.8),post="p1",day=None,who=A,txt="Day 3 is where it stops",rx="fire"),dict(kind="cheer",at=iso(5),post="p1",day=None,who=T_,txt="Day 3 is where it stops",rx="love"),dict(kind="like",at=iso(6),post="p4",day=3,who=A,txt="Send them the price list",rx=None),dict(kind="check",at=iso(20),post=None,day=2,who=None,txt="Good. Do five tomorrow.",rx=None)]))
def h2(route):
    u=route.request.url; j=lambda o:route.fulfill(headers={"access-control-allow-origin":"*"},content_type="application/json",body=json.dumps(o))
    if route.request.method!="OPTIONS":
        m=re.search(r"rpc/(\w+)",u)
        if m:
            f=m[1]
            if f in ("fk_wait","fk_review","fk_restart","fk_contact"): calls.append(f+" "+(route.request.post_data or "")); return j(dict(ok=True,month="2027-02-01"))
            if f in SOC: return j(SOC[f](json.loads(route.request.post_data or "{}")))
            if f=="fk_app": return j(dict(community=COMM[0],open=False,signups=False,starts_on="2027-01-01",price=15000,waitlist=WAIT[0],next_on="2027-02-01"))
            calls.append(f+" "+(route.request.post_data or "")[:1500])
            R=dict(fk_open=dict(ok=True,locked=False,row=state["row"]),fk_setup=dict(ok=True,invite="abc"),fk_unseen=3,fk_theme=dict(title="Restart",line="One goal. 28 days. Everybody moving together.",image=None),
              fk_feed=dict(ok=True,theme=dict(title="Restart",line="One goal. 28 days. Everybody moving together.",image=None),today=61,total=94,faces=[W(11,"Ada O."),W(12,"Genie",True,"/img/genie-about-bw.jpg"),W(13,"Tunde")],posts=posts),
              fk_thread=dict(ok=True,post=posts[0],replies=[dict(id="r1",body="Well done. Send them the price list tonight.",at=iso(.4),who=W(13,"Tunde A."),mine=False)]),
              fk_member=dict(ok=True,who=W(11,"Ada O."),goal="Get my first 5 orders",day=3,days=[1,3]),fk_cheer=dict(ok=True,cheers=7,cheered=True),fk_share=dict(ok=True),fk_post=dict(ok=True),
              fk_updates=dict(ok=True,seen=iso(3),posts=[dict(P(1,None),kind="genie",title="Watch: planning your first 28 days",body="The full session. Watch it before you set your goal.",video="GvZwetAvS3E",pinned=True,cheers=12)],mine=[dict(kind="cheer",at=iso(1),post="p1",day=3,who=W(11,"Ada O."),txt=""),dict(kind="check",at=iso(2),post=None,day=2,who=None,txt="Good. Same time tomorrow."),dict(kind="reply",at=iso(9),post="p1",day=1,who=W(13,"Tunde A."),txt="This is solid")]))
            if f in R: return j(R[f])
        if "/rest/v1/fk_posts" in u: return j([dict(id="g1",title="Watch: planning your first 28 days",pinned=True,created_at=iso(3),body="x",kind="genie",member=dict(name="Ada Obi"),day=2)])
        if "/rest/v1/fk_waitlist" in u: return j([dict(id="w1",name="Ngozi Eze",phone="08055555555",email="n@x.com")])
        if "/rest/v1/fk_challengers" in u and "submitted_at" in u: return j([dict(id="a1",name="Ada Obi",email="ada@x.com",phone="08031234567",photo_url=None,signature="Ada",review="waiting",review_note=None,reviewed_at=None,submitted_at=iso(1),goal_raw="Get my first 50 orders",daily="Message 5 people about my cakes",avoiding="Talking to customers",threat="I forget",if_then="Set an alarm called cakes",person_name="Pastor John Eze",owner=False,form=dict(year="A cake shop in Garki",when="Evening",sure=8,reason="People depend on me",cost="My sister may leave school",tried="Yes, once",personPhone="08090000000",personEmail="john@x.com")),dict(id="a2",name="Tunde A",email="t@x.com",phone="0803",review=None,owner=False,form=None,photo_url=None)])
        if "/rest/v1/fk_goals" in u: return j([dict(id="g",challenger_id=state["row"]["id"] if state["row"] else "x",slot=1,goal_raw="Get my first 5 orders",goal_summary="Get my first 5 orders",proof_type="output",proof_scope="same",active=True,status="active",duration=28,start_date=row()["start_date"])])
        if "/rest/v1/fk_reports" in u: return j([])
    return h(route)
AI=dict(goal=dict(ask="Eugene, you've been avoiding talking to customers face to face. Picture 28 January and you've stopped avoiding it. What did you get done?",eg="Get my first 5 orders",options=[]),
 sharp=dict(ask="Growing your business can mean many things. Which one do you want by 28 January?",options=["Get my first 5 paying customers","Sell to 10 people I've never met","Make ₦100,000 in sales from new customers"]),
 daily=dict(ask="Your first 5 customers won't come from one big push. What will you do every day to get them?",options=["Talk to 2 strangers about what I sell","Message 5 people who might need it","Post 1 photo of my product with the price","Follow up with 3 people who asked before"]),
 smaller=dict(ask="You said 5 out of 10, so let's make it easier. Which one would you still do on your worst day?",options=["Talk to 1 stranger about what I sell","Send 1 voice note to a possible customer","Greet 2 shop owners near me"]),
 cost=dict(ask="Eugene, you said people depend on you. If 28 January comes and there are still no customers, what does that cost you, and them?",options=[]),
 plan=dict(ask="It's evening, you're tired, and you haven't talked to anyone yet. What will you do?",options=["Talk to just 1 person before I go home","Do it at lunch, before I get tired","Send a voice note instead"]),
 summary=dict(say="You're getting your first 5 paying customers, because people depend on you. Every evening you'll talk to 1 stranger about what you sell. When you're tired, you'll do it before you go home.",options=[]))
AION=[True]; AI["avoid"]=dict(ask="What part of it have you been putting off?",options=[])
AUTO=[True]
PR={}
def h3(route):
    import re as _r
    if 'rpc/fk_wall' in route.request.url and route.request.method!='OPTIONS': return route.fulfill(headers={'access-control-allow-origin':'*'},content_type='application/json',body=json.dumps(dict(ok=True,post=dict(id='w1',kind='wall',who=W(13,'Tunde A.')),replies=[dict(id='r1',body='I bought one from you in December. It lasts all day.',at=iso(2),who=W(14,'Victor O.'),to=None,likes=2,liked=False,mine=False)])))
    if 'rpc/fk_goal_done' in route.request.url and route.request.method!='OPTIONS': calls.append('DONE '+route.request.post_data); return route.fulfill(headers={'access-control-allow-origin':'*'},content_type='application/json',body=json.dumps(dict(ok=True,row=dict(goal_raw='Sell 100 bottles',done_goals=[dict(goal='Sell at least 70 bottles',day=1,words='All gone')]))))
    if 'flockr-check' in route.request.url and route.request.method=='POST': return route.fulfill(headers={'access-control-allow-origin':'*'},content_type='application/json',body='{"ok":true}')
    if 'rpc/fk_ring' in route.request.url and route.request.method!='OPTIONS': return route.fulfill(headers={'access-control-allow-origin':'*'},content_type='application/json',body=json.dumps(dict(ok=True,n=18,faces=[dict(id='z%d'%k,name=n,photo='/img/genie-about-bw.jpg' if k%4==0 else None) for k,n in enumerate('Genie Victor Larry Tessy Agbaji Eduora Divine Loveth Rayel Toba Jessica Medal Micheal'.split())])))
    if '/rest/v1/' in route.request.url and 'goals' in route.request.url and route.request.method=='PATCH': calls.append('PATCH '+(route.request.post_data or '')); return route.fulfill(headers={'access-control-allow-origin':'*'},status=204,body='')
    if '/storage/v1/' in route.request.url:
        return route.fulfill(headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'},content_type='application/json',body='{}') if route.request.method in('POST','OPTIONS') else route.fulfill(content_type='image/png',body=open('/tmp/t/cov.png','rb').read())
    if 'rpc/fk_poke' in route.request.url and route.request.method!='OPTIONS': calls.append('POKE '+route.request.post_data); return route.fulfill(headers={'access-control-allow-origin':'*'},content_type='application/json',body='{"ok":true}')
    if 'rpc/fk_feed' in route.request.url and route.request.method!='OPTIONS':
        b=json.loads(route.request.post_data or '{}'); r=SOC['fk_feed'](b); r['people']=[dict(w=W(30+i,n),up=i%3==0,here=i%4==0) for i,n in enumerate(['Ada O.','Victor O.','Ms_Larry','Tessy O.','Mercy A.','Agbaji C.','Eduora L.','Divine','Loveth','Rayel','Toba O.','Jessica U.','Medal'])]; r['posts']=r['posts'] if not b.get('p_member') else r['posts'][:1]; return route.fulfill(headers={'access-control-allow-origin':'*'},content_type='application/json',body=json.dumps(r))
    if _r.search(r'/rest/v1/(fk_)?uploads',route.request.url) and route.request.method=='GET': return route.fulfill(headers={'access-control-allow-origin':'*'},content_type='application/json',body=json.dumps(state.get('up') or []))
    _m=_r.search(r'rpc/(fk_prog_me|fk_amount|fk_step|fk_steps|fk_member)$',route.request.url)
    if _m and route.request.method!='OPTIONS':
        b=json.loads(route.request.post_data or '{}'); calls.append(_m.group(1)+' '+json.dumps(b)); p=PR['p']
        if _m.group(1)=='fk_amount': p['total']+=b['p_n']-(p.get('today') or 0); p['today']=b['p_n']; p['days']=sorted(set(p['days']+[b['p_day']]))
        if _m.group(1)=='fk_step': p['steps'][b['p_i']]['d']=p['day'] if b['p_on'] else None
        if _m.group(1)=='fk_steps': p['steps']=[dict(t=t,d=None) for t in b['p_steps']]
        o=p if _m.group(1)!='fk_member' else dict(ok=True,why='I want to build something of my own before I turn 30.',done=[],cover=dict(url='https://vbafqulhbskaswkyjjdn.supabase.co/storage/v1/object/public/uploads/x.jpg',mode='photo:50:50'),up=PR.get('up',False),who=W(13,'Tunde A.'),goal=PR['goal'],daily=PR['daily'],day=p['day'],days=p['days'],phone=None,p=p)
        return route.fulfill(headers={'access-control-allow-origin':'*'},content_type='application/json',body=json.dumps(o))
    if "rpc/fk_app" in route.request.url and route.request.method!="OPTIONS": return route.fulfill(headers={"access-control-allow-origin":"*"},content_type="application/json",body=json.dumps(dict(open=True,signups=False,community=False,auto=AUTO[0],starts_on="2027-01-01",price=15000,waitlist=True,next_on="2027-02-01")))
    u=route.request.url
    if "flockr-form" in u:
        import time; time.sleep(.3); H={"access-control-allow-origin":"*","access-control-allow-headers":"*"}
        if route.request.method=="OPTIONS": return route.fulfill(headers=H,status=200)
        if not AION[0]: return route.fulfill(status=503,headers=H,body="{}")
        return route.fulfill(headers=H,content_type="application/json",body=json.dumps(AI[json.loads(route.request.post_data)["step"]]))
    if "flockr-check" in u:
        import time; time.sleep(.3); H={"access-control-allow-origin":"*","access-control-allow-headers":"*"}
        if route.request.method=="OPTIONS": return route.fulfill(headers=H,status=200)
        if not AION[0]: return route.fulfill(status=503,headers=H,body="{}")
        q=json.loads(route.request.post_data); t=q.get("talk") or []; calls.append("CHECK "+json.dumps(q)); k=q["kind"]
        if k=="goal": o=dict(ok=True) if q["goal"].startswith("Read 6") else [dict(ok=False,ask="Which exam is it, and how many topics will you finish?",goal="I will read for exam"),dict(ok=False,ask="How many topics of biochemistry will you finish?",goal="I will read for my biochemistry exam"),dict(ok=True,goal="I will read 6 biochemistry topics for my exam")][min(len(t),2)]
        elif k=="daily": o=[dict(ok=False,ask="What will you do each day for the 6 topics?",daily="Every day, I will stay focused"),dict(ok=True,daily="Every day, I will read one page and write a note")][min(len(t),1)]
        else: o=[dict(ok=True,goal="I will read 6 biochemistry topics for my exam",daily="Every day, I will read one page")][0] if len(t)>1 or not FIXQ[0] else dict(ok=False,ask="How many topics will you finish?",goal="I will read for my biochemistry exam",daily="Read at night")
        return route.fulfill(headers=H,content_type="application/json",body=json.dumps(o))
    return h2(route)
FIXQ=[True]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    def ctx(w=390,hh=780): 
        c=b.new_context(viewport={"width":w,"height":hh},service_workers="block",has_touch=True,is_mobile=True,user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1"); c.route("**/*",h3); return c
    er=[]; U="http://x.test/flockr?me=22222222-2222-2222-2222-222222222222"; ims=[]
    def shot(pg,n): pg.screenshot(path="/tmp/t/x.png"); ims.append(Image.open("/tmp/t/x.png").convert("RGB").copy())
    def sheetp(o): 
        g=Image.new("RGB",(400*((len(ims)+1)//2 if len(ims)>5 else len(ims)),790*(2 if len(ims)>5 else 1))); n=(len(ims)+1)//2 if len(ims)>5 else len(ims)
        for i,m in enumerate(ims): g.paste(m,(400*(i%n),790*(i//n)))
        g.save(o); ims.clear()




    I="00000000-0000-0000-0000-000000000001"; UA=dict(ios="Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1",android="Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36",pc="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36")
    SH="""(()=>{let sub=SUB;const reg={pushManager:{getSubscription:async()=>sub,subscribe:async()=>(sub={endpoint:'https://p/x',toJSON:()=>({keys:{}})})}};const sw={register:async()=>reg,getRegistration:async()=>reg,ready:Promise.resolve(reg),addEventListener(){}};Object.defineProperty(navigator,'serviceWorker',{value:sw,configurable:true});let pm='PERM';window.Notification=class{static get permission(){return pm}static async requestPermission(){return window.__tap?(pm='granted'):pm}};if(NOPUSH){delete window.PushManager}else window.PushManager=function(){};if(STD)Object.defineProperty(navigator,'standalone',{value:true})})()"""




    Image.open('/mnt/user-data/uploads/16503a16-image.png').convert('RGB').crop((489,200,1049,370)).resize((1600,486)).save('/tmp/t/cov.png')
    PR.update(p=dict(k="count",n=70,u="bottles",v="sold",i="bottle",c="plum",total=9,today=None,day=3,days=[1,2]),goal="Sell at least 70 bottles of my perfume",daily="Talk to someone"); state["up"]=[]
    state["row"]=row(review="approved",id=I,name="Ada Obi",payment_status="free",access_code=None,owner=False,tester=False,installed_at="2027-01-01T00:00:00Z",goal_raw="Sell at least 70 bottles",goal_summary="x",daily="Talk to one person about it",why="x",why_line="I know I can do better than this.",why_on=None,done_goals=[],goal_request=None,start_date=now.strftime("%Y-%m-%dT05:00:00Z"))
    def run(vw,light=False):
        c=b.new_context(viewport={"width":vw,"height":844},service_workers="block",has_touch=True,is_mobile=True,user_agent=UA["android"]); c.route("**/*",h3)
        c.add_init_script(SH.replace("SUB","{endpoint:'https://p/x',toJSON:()=>({keys:{}})}",1).replace("PERM","granted").replace("NOPUSH","false").replace("STD","false")); c.add_init_script("for(const k of ['flk_in_','flk_photo_','flk_day1_'])localStorage.setItem(k+'"+I+"','1');localStorage.setItem('flk_push_check_done','1');localStorage.setItem('flk_theme_mode','dark')")
        pg=c.new_page(); pg.on("pageerror",lambda e:er.append(str(e))); pg.goto(U); pg.wait_for_timeout(3800); pg.evaluate("[...document.querySelectorAll('.wt-tip button')].find(b=>b.innerText=='Skip')?.click()"); return c,pg


    OUT=os.environ.get("OUT","/tmp/screens"); os.makedirs(OUT,exist_ok=True)
    def sh(pg,n): pg.wait_for_timeout(900); pg.evaluate("document.querySelectorAll('canvas').forEach(c=>c.remove())"); pg.screenshot(path=f"{OUT}/{n}.png",animations="disabled")
    GOALS=dict(videos=(dict(k="wall",n=28,u="videos",v="posted",i="video",c="coral",total=3,today=None,wall=[dict(d=1,n=1,l="https://youtu.be/GvZwetAvS3E",img=None),dict(d=2,n=1,l=None,img="https://vbafqulhbskaswkyjjdn.supabase.co/storage/v1/object/public/uploads/x.jpg"),dict(d=3,n=1,l=None,img=None)],day=4,days=[1,2,3]),"Post 28 YouTube videos"),
      number=(dict(k="count",n=70,u="bottles",v="sold",i="bottle",c="plum",total=9,today=None,day=4,days=[1,2,3]),"Sell at least 70 bottles of my perfume"),
      parts=(dict(k="steps",i="chart",c="green",total=0,steps=[dict(t="Collect the sales",d=1),dict(t="Build it",d=None)],day=4,days=[1,2,3]),"Build an Excel model"))
    import datetime as D
    for g,(p,goal) in GOALS.items():
        PR.update(p=p,goal=goal,daily="One small step"); state["row"].update(goal_raw=goal,goal_summary=goal,start_date=(now-D.timedelta(days=3)).strftime("%Y-%m-%dT05:00:00Z")); state["up"]=[dict(id=f"u{x}",challenger_id=I,day_number=x,note="Done",file_url=None,created_at=(now-D.timedelta(days=4-x)).strftime("%Y-%m-%dT12:00:00Z")) for x in (1,2,3)]
        for vw in ((390,1100) if g=="videos" else (390,)):
            c,pg=run(vw); k=f"{g}-{'phone' if vw<500 else 'desk'}"; pg.evaluate("FK.community=true"); pg.evaluate("document.querySelectorAll('#s-dash,#s-dash .sb').forEach(x=>x.scrollTo(0,0))"); sh(pg,k+"-1-dashboard")
            pg.evaluate("openMod()"); sh(pg,k+"-2-upload"); pg.evaluate("closeMod();person('00000000-0000-0000-0000-000000000013')"); sh(pg,k+"-3-member"); pg.evaluate("shut()")
            if g=="videos":
                pg.evaluate("fkTab('comm')"); sh(pg,k+"-4-community"); pg.evaluate("fkTab('me')"); sh(pg,k+"-5-profile"); pg.evaluate("openProfile()"); sh(pg,k+"-6-settings")
            c.close()
    print("errors:",[e for e in er if "WebSocket" not in e])
