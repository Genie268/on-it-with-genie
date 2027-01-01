/* Flockr's goal form. It listens: each question is written from what the person already said (flockr-form, on the server),
   with good plain questions ready for when that is slow or busy. People write the thinking answers themselves; only simple facts are taps.
   It moves in five parts, each with its own look: the year, these 28 days, every day, the honest part, your people. Then they sign, and Genie's team reads it.
   By the end they have: one exact goal, one daily action they're sure about, why it matters, a plan for what stops them, and someone watching. */
const FkForm = (function(){
  const KEY = "flk_form3";
  let A = {}, cur = "o1", edit = false, isNew = false, warned = "", fixed = "", run = 0;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const first = () => (A.name || "").trim().split(" ")[0];
  const lastDay = () => { const e = new Date(FK.starts_on + "T12:00:00"); e.setDate(e.getDate() + 27); return e.toLocaleDateString("en-GB", { day:"numeric", month:"long" }).replace(" ", "\u00a0"); };
  const year = () => FK.starts_on.slice(0, 4);
  const month = () => new Date(FK.starts_on + "T12:00:00").toLocaleDateString("en-GB", { month:"long" });
  const low = s => String(s || "").replace(/^[A-Z](?=[a-z ])/, c => c.toLowerCase()).replace(/\.$/, "");
  const lowI = s => /^I\b/.test(s || "") ? String(s).replace(/\.$/, "") : low(s);
  const svg = (d, s = 26) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = { biz:'<path d="M4 9.500l1.500-5h13l1.500 5M4 9.500a2.700 2.700 0 0 0 5.300 0 2.700 2.700 0 0 0 5.400 0 2.700 2.700 0 0 0 5.300 0M5.500 12.500V20h13v-7.500M10 20v-4.500h4V20"/>', work:'<rect x="3.500" y="7.500" width="17" height="12" rx="2.200"/><path d="M9 7.500V5h6v2.500M3.500 12.500h17"/>', school:'<path d="M12 5L2.500 9.500 12 14l9.500-4.500zM6.500 11.500V16c1.500 1.500 3.500 2.300 5.500 2.300s4-.8 5.500-2.300v-4.500"/>', health:'<path d="M12 20C6.500 16 4 12.800 4 9.400 4 6.700 6 5 8.200 5c1.700 0 3 .9 3.800 2.400C12.800 5.900 14.100 5 15.800 5 18 5 20 6.700 20 9.400c0 3.400-2.500 6.600-8 10.600z"/><path d="M4.500 12H9l1.500-2.500L13 14l1.300-2h5"/>', money:'<rect x="3" y="6.500" width="18" height="11.500" rx="2"/><circle cx="12" cy="12.200" r="2.600"/><path d="M6 9.500h.1M18 15h.1"/>', faith:'<path d="M12 6.500C10 5 7 4.500 3.500 5v13c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500v13"/>', make:'<path d="M14.500 5.500l4 4L8 20l-4.500.5L4 16zM12.500 7.500l4 4"/>', skill:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.500.9 1.100.9 1.900h5.200c0-.8.3-1.400.9-1.900A6 6 0 0 0 12 3z"/>', home:'<path d="M4 11l8-6.500 8 6.500M6 9.500V20h12V9.500M10 20v-5h4v5"/>', other:'<circle cx="6" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="18" cy="12" r="1.200"/>',
    dawn:'<path d="M3 18h18M6.500 18a5.500 5.500 0 0 1 11 0M12 5v3.500M5 9.500l2 2M19 9.500l-2 2"/>', sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600L18 18M18 6l-1.400 1.400M7.400 16.600L6 18"/>', eve:'<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4.500v5M9.500 7.500L12 10l2.500-2.500"/>', moon:'<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',
    tired:'<rect x="3.500" y="8" width="15" height="9" rx="2"/><path d="M21 11v3M6.500 11v3"/>', phone:'<rect x="7" y="3" width="10" height="18" rx="2.200"/><path d="M11 18h2"/>', forget:'<circle cx="12" cy="12" r="8.500"/><path d="M9.700 9.500a2.400 2.400 0 1 1 3.300 2.200c-.7.400-1 .9-1 1.800M12 16.500h.1"/>', people:'<circle cx="9" cy="8.500" r="3.200"/><path d="M3 19c.5-3.800 2.800-5.600 6-5.600s5.500 1.800 6 5.600M15.500 5.600a3.200 3.200 0 0 1 0 5.800M17.500 14c2 .7 3.200 2.300 3.500 5"/>', perfect:'<path d="M12 4l2.300 5 5.200.6-3.900 3.600 1.100 5.300L12 15.800l-4.700 2.700 1.100-5.300-3.900-3.600 5.200-.6z"/>', light:'<path d="M13 3L5.500 13.500H11L10 21l8-11h-5.500z"/>', busy:'<rect x="4" y="5.500" width="16" height="14.500" rx="2.200"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4M8.500 13.500h.1M12 13.500h.1M15.500 13.500h.1M8.500 16.700h.1M12 16.700h.1"/>',
    loop:'<path d="M19.500 8.500A8 8 0 0 0 5 8M4.500 15.500A8 8 0 0 0 19 16M19.500 4v4.500H15M4.500 20v-4.500H9"/>', hand:'<path d="M12 20s-7.500-4.500-7.500-10a3.900 3.900 0 0 1 7.500-1.500A3.900 3.900 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z"/>', clock:'<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.200l3.300 2"/>', up:'<path d="M4 17l5.500-6 4 3.500L20 7M15.500 7H20v4.500"/>', eye:'<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>', lock:'<rect x="5" y="10.500" width="14" height="10" rx="2.200"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>', flag:'<path d="M6 21V4M6 5c4-2.500 7 2 12 0v8.500c-5 2-8-2.500-12 0"/>', check:'<path d="M5 12.500l4.500 4.500L19 7"/>', copy:'<rect x="8.500" y="8.500" width="11" height="11.500" rx="2.200"/><path d="M15.500 8.500V6.200A2.200 2.200 0 0 0 13.300 4H6.700a2.200 2.200 0 0 0-2.200 2.200v7.100a2.200 2.200 0 0 0 2.200 2.200h1.800"/>', pic:'<path d="M12 4v11M7.500 10.500L12 15l4.500-4.500M5 19.500h14"/>', reply:'<rect x="3.500" y="6" width="17" height="12.500" rx="2.200"/><path d="M4.500 8l7.500 5.500L19.500 8"/>', pen:'<path d="M14.500 5.500l4 4L8 20l-4.500.5L4 16z"/>' };
  const AREA = [["business", "My business", "biz"], ["work", "My job", "work"], ["studies", "School", "school"], ["health", "My health", "health"], ["money", "Money", "money"], ["faith", "My faith", "faith"], ["creative work", "Creative work", "make"], ["skill", "A skill", "skill"], ["home and relationships", "My home", "home"], ["life", "Something else", "other"]];
  const OFF = { business:["Selling to people I don't know", "Posting about what I sell", "Sorting out my records"], work:["Applying for better jobs", "Asking for what I deserve", "Finishing work I started"], studies:["Studying before the exam rush", "My project", "Asking for help"], health:["Exercising", "Sleeping on time", "Seeing a doctor"], money:["Saving", "Tracking what I spend", "Starting another income"], faith:["Praying daily", "Reading scripture", "Serving"], "creative work":["Posting my work", "Finishing one piece", "Starting at all"], skill:["Practising daily", "Finishing the course I paid for", "Building something with it"], "home and relationships":["A hard conversation", "Being present", "Putting my house in order"], life:[] };
  const WHEN = [["Early morning", "dawn", "Every morning"], ["Afternoon", "sun", "Every afternoon"], ["Evening", "eve", "Every evening"], ["Late at night", "moon", "Every night"]];
  const WHY = [["I keep starting and stopping", "loop"], ["People depend on me", "people"], ["I need the money", "money"], ["I made myself a promise", "hand"], ["Time is running out", "clock"], ["I know I can do better than this", "up"], ["Something else", "other"]];
  const STOP = [["I get tired", "tired", ["Do the first 5 minutes before I sit down", "Do the smallest version and stop there", "Do it earlier, before the day drains me"]], ["My phone", "phone", ["Put my phone in another room until it's done", "Do it before I open any app", "Set a 20 minute timer and turn the phone over"]], ["I forget", "forget", ["Tie it to something I already do daily", "Set an alarm with the task as its name", "Leave a note where I sleep"]], ["Life gets busy", "busy", ["Do it before anybody needs me", "Do the 5 minute version", "Tell my person today will be tight"]], ["What people will say", "people", ["Do it anyway and show only my coach", "Remember who I'm doing this for, then start", "Start with one person I trust"]], ["Waiting till it's perfect", "perfect", ["Finish a rough one and send it", "Give myself 20 minutes, then submit", "Do it badly first, fix it tomorrow"]], ["No light or data", "light", ["Do the part I can do offline", "Charge up and download what I need the night before", "Write it on paper and snap it"]], ["Something else", "other", []]];
  const TRIED = [["No, this is my first time", "flag"], ["Yes, once", "check"], ["Yes, more than once", "loop"]];
  const base = () => ["o1"].concat(isNew ? ["name"] : [], ["area", "year", "o2", "avoiding", "goal", ...(A.size === "good" ? [] : ["sharp"]), "o3", "daily", "when", "sure"], A.sure && A.sure < 8 ? ["smaller"] : [], ["o4", "reason", "stop", "o5", "person"], isNew ? ["card", "keep", "you"] : ["you", "card"]);
  const PART = { o1:1, name:1, area:1, year:1, o2:2, avoiding:2, goal:2, sharp:2, o3:3, daily:3, when:3, sure:3, smaller:3, o4:4, reason:4, cost:4, tried:4, stop:4, plan:4, o5:5, person:5, you:5, card:6, keep:3 };
  const LABEL = () => ["", "The year", month(), "Every day", "The honest part", "Your people", "Your word"];
  const STATES = "Abia,Abuja (FCT),Adamawa,Akwa Ibom,Anambra,Bauchi,Bayelsa,Benue,Borno,Cross River,Delta,Ebonyi,Edo,Ekiti,Enugu,Gombe,Imo,Jigawa,Kaduna,Kano,Katsina,Kebbi,Kogi,Kwara,Lagos,Nasarawa,Niger,Ogun,Ondo,Osun,Oyo,Plateau,Rivers,Sokoto,Taraba,Yobe,Zamfara,Outside Nigeria".split(",");
  const TITLES = ["Mr", "Mrs", "Miss", "Dr", "Pastor", "Rev", "Imam", "Alhaji", "Hajia", "Chief", "Engr", "Barr", "Prof", "Coach", "Uncle", "Aunty", "Daddy", "Mummy"];
  const BIG = { business:"A shop that pays all my bills", work:"A better job in a new company", studies:"Graduate with a 2:1", health:"Fit enough to run 5km", money:"Six months of expenses saved", faith:"Finish the whole Bible", "creative work":"My first book, published", skill:"Earn my living from design", "home and relationships":"Peace in my house", life:"The thing I keep talking about" };
  const bird = (x, y, s, f) => `<g transform="translate(${x} ${y}) rotate(-14) scale(${s})" fill="${f}"><path d="M-118,44 C-70,34 -52,-4 -4,-14 C26,-20 44,-34 70,-34 C88,-34 98,-24 122,-18 C98,-10 92,2 78,20 C54,52 6,62 -34,50 C-62,46 -88,58 -126,72 C-112,60 -108,52 -118,44Z"/><path d="M44,-24 C30,-74 -18,-112 -86,-122 C-72,-72 -50,-30 -12,2 C10,4 36,-4 44,-24Z"/></g>`;
  const man = (x, y, s, f) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${f}"><circle cy="-34" r="24"/><path d="M-46 58c0-36 18-56 46-56s46 20 46 56z"/></g>`;
  /* what opens each part: a picture, one line, one short line */
  const OPEN = {
    o1:() => ({ art:`<path d="M78 196a82 82 0 0 1 164 0z" fill="#FFFDF8"/><path d="M0 196h320" stroke="#121110" stroke-width="6" stroke-linecap="round"/><g stroke="#FFFDF8" stroke-width="7" stroke-linecap="round"><path d="M46 158l-24-9M274 158l24-9M72 116l-18-18"/></g>${bird(186, 78, .66, "#121110")}${bird(96, 60, .3, "#121110")}`, h:`${first() ? first() + ", what" : "What"} do you want from ${year()}?`, p:`A few honest questions. Take your time. By the end, you'll know what to do in ${month()}.`, x:"AI helps with the questions and checks your goal. Genie and his team can see your form." }),
    o2:on2 => ({ art:Array.from({ length:12 }, (_, i) => { const x = 22 + i % 4 * 71, y = 12 + Math.floor(i / 4) * 68, on = i === new Date((on2 || FK.starts_on) + "T12:00:00").getMonth(); return `<rect x="${x}" y="${y}" width="60" height="57" rx="13" fill="${on ? "#E2492A" : "#E6DDCF"}"/><text x="${x + 30}" y="${y + 35}" text-anchor="middle" font-size="17" font-weight="800" fill="${on ? "#121110" : "#9A8F80"}">${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i]}</text>`; }).join(""), h:"One goal. 28\u00a0days.", n:1, l:[["Pick one goal", `for ${month()}. Just one, so it gets all your attention.`], ["Do a small part every day", "and show us you did it."], [`Finish by ${lastDay()},`, `then rest, and pick a new goal${FK.next_on ? " for " + fkMonth(FK.next_on) : ""}.`]] }),
    o3:() => ({ art:`<path d="M18 200h66v-34h66v-34h66V98h66V64h20" fill="none" stroke="#3a3a3a" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 200h66v-34" fill="none" stroke="#E2492A" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/><circle cx="110" cy="142" r="17" fill="#E2492A"/>${bird(258, 32, .26, "#FFFDF8")}`, h:"Now make it small.", p:"Something you can do on your worst day." }),
    o4:() => ({ art:`<rect x="104" y="10" width="112" height="200" rx="56" fill="#5A2018"/><rect x="116" y="22" width="88" height="176" rx="44" fill="#F3D9CF"/>${man(160, 128, .72, "#3A1410")}<path d="M134 44c-8 9-12 20-12 32" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/>`, h:"Now be honest.", p:"Only Genie and his team read this part." }),
    o5:() => { const r = S._row || {}, card = (x, y, rot, id, bg, inner, t, dark) => `<g transform="translate(${x} ${y}) rotate(${rot})"><clipPath id="cd${id}"><rect x="-49" y="-68" width="98" height="136" rx="20"/></clipPath><rect x="-54" y="-73" width="108" height="146" rx="24" fill="#F7F1E6"/><g clip-path="url(#cd${id})"><rect x="-49" y="-68" width="98" height="136" fill="${bg}"/>${inner}</g></g>`;
      return ({ art:`${card(72, 92, -9, 1, "#121110", `<image href="${esc((typeof FK !== "undefined" && FK.host_photo) || "/img/genie-about-bw.jpg")}" x="-72" y="-68" width="144" height="150" preserveAspectRatio="xMidYMin slice"/>`)}${card(248, 92, 9, 2, "#F0B9A8", man(0, 34, 1.05, "#8E2B14"))}${card(160, 84, 0, 3, "#E2492A", r.photo_url ? `<image href="${esc(r.photo_url)}" x="-49" y="-68" width="98" height="136" preserveAspectRatio="xMidYMid slice"/>` : man(0, 34, 1.05, "#121110"))}<g font-size="14.500" font-weight="800" text-anchor="middle" fill="#17120F"><text x="60" y="190">Your coach</text><text x="160" y="182">You</text><text x="262" y="190">Someone</text><text x="262" y="207">you respect</text></g>${[0, 1, 2, 3, 4, 5].map(i => `<circle cx="${95 + i * 26}" cy="236" r="15" fill="${["#121110", "#E2492A", "#D9B99B", "#121110", "#E2492A", "#D9B99B"][i]}" stroke="#F7F1E6" stroke-width="3"/><g transform="translate(${95 + i * 26} 239) scale(.21)" fill="${["#FFFDF8", "#121110", "#5A2018", "#FFFDF8", "#121110", "#5A2018"][i]}"><circle cy="-34" r="24"/><path d="M-46 40c0-36 18-42 46-42s46 6 46 42z"/></g>`).join("")}`, h:"Three sides keep you going.", l:[["Your coach", "sees your proof and replies."], ["The community", "sees you show up, and cheers."], ["Someone you respect", "only hears from us if you go quiet and we can't reach you."]] }); } };
  const q = s => `<q>${esc(s)}</q>`;
  /* our own words, used when the listener doesn't answer in time */
  const PLAIN = {
    goal:() => ({ ask:`${first()}, that's for December. What piece of it will be done by ${lastDay()}?`, eg:"Get my first 5 orders", echo:A.year }),
    avoid:() => ({ ask:"What part of that have you been putting off?", options:OFF[A.area] || [], echo:A.year }),
    honest:() => ({ why:`Why does it have to be now${first() ? ", " + first() : ""}?`, tried:"Have you tried this before?", last:"What made you stop?", next:"What is most likely to stop you?" }),
    sharp:() => ({ size:"", ask:`Read it again. Could someone else check on ${lastDay()} if you did it?`, options:[], hint:"It should have a number, and need the whole 28 days. If you could finish it this weekend, make it bigger." }),
    daily:() => ({ ask:"What one small thing, done every day, would get you there?", options:[], echo:A.goal }),
    smaller:() => ({ ask:`You're ${A.sure} out of 10 sure. What smaller version would you do even on a bad day?`, options:[], echo:A.daily }),
    cost:() => ({ ask:`${first()}, if ${lastDay()} comes and this still isn't done, what will it cost you?`, echo:A.goal }),
    plan:() => ({ ask:"When that happens, what will you do?", options:(STOP.find(x => x[0] === A.stop) || [])[2] || [], echo:A.stop }),
    summary:() => ({ say:"" }) };

  /* checked on the phone too, so it never depends on the network */
  const CARE = /\b(suicid\w*|kill(ing)? my ?self|end(ing)? (my life|it all)|tak(e|ing) my (own )?life|(don'?t|dont|do not|no longer) want to (live|be alive|be here|wake up)|want to die(?! empty)|wan(na|t) die|better off dead|not (be )?alive any ?more|hurt(ing)? my ?self|harm(ing)? my ?self|cut(ting)? my ?self|self[- ]?harm|(he|she|they|husband|wife|father|mother|uncle|boyfriend|girlfriend|partner) (beats?|hits?|abuses?|rapes?|raped|is beating|is hitting) me|being (abused|beaten|raped)|starv(e|ing) my ?self|mak(e|ing) my ?self (vomit|throw up)|purg(e|ing)|bing(e|ing) (and|eat))\b/i;
  const keep = () => { try{ localStorage.setItem(KEY, JSON.stringify({ A, cur, t:FK_TOKEN })); }catch(e){} };
  const begun = () => { try{ const d = JSON.parse(localStorage.getItem(KEY) || "null"); return !!(d && d.t === FK_TOKEN); }catch(e){ return false; } };
  const forget = () => { try{ localStorage.removeItem(KEY); localStorage.removeItem("flk_form"); }catch(e){} };
  const USES = { avoid:["area", "year"], goal:["area", "year", "avoiding"], sharp:["area", "year", "avoiding", "said"], daily:["area", "avoiding", "goal"], smaller:["goal", "daily", "sure"], cost:["avoiding", "goal", "reason"], plan:["goal", "daily", "when", "stop"], summary:["year", "goal", "daily", "when", "reason", "cost", "stop", "plan"] };
  const wait = {};
  async function listen(k){
    const a = { name:first() }; USES[k].forEach(x => { if(A[x]) a[x === "said" ? "goal" : x] = A[x]; });
    const sig = JSON.stringify(a), had = (A.ai || {})[k]; if(had && had.sig === sig) return had.r;
    if(wait[k + sig]) return wait[k + sig];
    return wait[k + sig] = (async () => {
      const c = new AbortController(), t = setTimeout(() => c.abort(), k === "sharp" ? 11500 : 8500);
      try{ const r = await fetch(SUPABASE_URL + "/functions/v1/flockr-form", { method:"POST", signal:c.signal, headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ step:k, a, end:lastDay().replace("\u00a0", " ") }) }), d = await r.json();
        if(r.ok && (d.care || d.ask || d.say || d.why)){ ["ask", "say", "why", "tried", "last", "next"].forEach(x => { if(d[x]) d[x] = d[x].replace(/\bmy\b/g, "your").replace(/\bMy\b/g, "Your"); }); A.ai = { ...A.ai, [k]:{ sig, r:d } }; keep(); return d; } }catch(e){} finally{ clearTimeout(t); delete wait[k + sig]; }
      return null;
    })();
  }

  /* the listener's words if they come in time, ours if they don't */
  async function soon(k){ const t = setTimeout(() => thinking(), 150), r = await Promise.race([k === "honest" ? truth() : listen(k), new Promise(z => setTimeout(z, 4000))]); clearTimeout(t); return r ? { options:[], ...r } : { options:[], ...PLAIN[k]() }; }
  /* the four honest questions come with the daily actions, so they cost nothing extra */
  const truth = async () => { const h = (A.ai || {}).daily; return h && h.r && h.r.why && h.r.tried && h.r.last && h.r.next ? h.r : null; };
  const thinking = () => frame(`<div class="lis"><i></i><i></i><i></i><p>${cur === "goal" || cur === "sharp" || cur === "avoiding" ? "Reading what you wrote" : "Thinking about what you said"}</p></div>`);
  const nextMonth = () => { const d = new Date(FK.starts_on + "T12:00:00"); d.setMonth(d.getMonth() + 1); return d.toLocaleDateString("en-GB", { month:"long" }); };
  function start(row){
    isNew = !row; const f = (row && row.form) || {};
    A = row ? { name:row.name || "", ...f, avoiding:row.avoiding || "", goal:row.goal_raw || "", said:f.said || row.goal_raw || "", daily:row.daily || "", stop:row.threat || "", plan:row.if_then || "", person:row.person_name || "", sig:row.signature || "", city:row.city || "", state:row.state || "", gender:row.gender || "", birthday:row.birthday || "" } : {};
    warned = ""; fixed = ""; edit = false; cur = row && row.signature ? "card" : base()[0];
    try{ const d = JSON.parse(localStorage.getItem(KEY) || "null"); if(d && (d.t === FK_TOKEN || (!d.t && row)) && !(row && row.signature)){ for(const k in d.A) if(d.A[k] !== "" && d.A[k] != null) A[k] = d.A[k]; if(base().includes(d.cur)) cur = d.cur; } }catch(e){}
    document.querySelectorAll(".screen").forEach(x => x.classList.remove("active")); if(typeof fkNav === "function") fkNav(null);
    el("s-form").classList.add("active"); step(); draw();
  }

  /* the same question in other words, for anyone who didn't get it the first time */
  const ALT = {
    area:() => [`Which part of your life needs the most work in ${year()}?`, "If you could fix one part of your life first, which one?"],
    when:() => ["What time of day are you most likely to get it done?", "When is it quiet enough for you to do this?"],
    sure:() => ["If you had to bet on yourself doing this for 28 days, how sure are you?", "Even on bad days, how likely are you to still do it?"],
    year:() => ["If " + year() + " goes well, what will you have by the end of it?", "This time next year, what would make you proud?"],
    avoiding:() => ["What do you know you should be doing, but keep leaving?", "Which part do you always find a reason not to do?"],
    goal:() => [`If you could finish only one thing by ${lastDay()}, what would help you most?`, `On ${lastDay()}, what do you want to say you've done?`],
    sharp:() => { const z = ((A.ai || {}).sharp || { r:{} }).r.size; return z === "easy" ? ["What would be big enough to need all 28 days?", "If you finished this one early, what would you still have left to do?"] : z === "big" ? [`Which part of it can you finish by ${lastDay()}?`, "What would you do first, before the rest?"] : ["What exactly will you finish, and how many?", "How would a friend be able to check that you did it?"]; },
    daily:() => ["What can you do a little of, today, tomorrow and every day after?", "If you had only 20 minutes a day for this, what would you do with them?"],
    smaller:() => ["On a day you're tired and busy, how much of it can you still do?", "What's the smallest bit that still counts?"],
    reason:() => ["What will get better in your life if you finish this?", "What made you decide to finally do it?"],
    stop:() => ["What usually gets in your way?", "When you stopped before, what was the reason?"],
    person:() => ["Whose respect do you not want to lose?", "Who would you be shy to tell that you gave up?"] };
  function another(b){
    const h = b.querySelector("h1"); if(!h || !ALT[cur] || b.querySelector(".lis")) return; const all = [h.textContent, ...ALT[cur]()]; let n = 0;
    h.insertAdjacentHTML("afterend", `<button type="button" class="alt5">${svg(I.loop, 17)}Ask me another way</button>`); h.setAttribute("aria-live", "polite");
    b.querySelector(".alt5").onclick = () => { n = (n + 1) % all.length; h.textContent = all[n]; h.classList.toggle("lg", all[n].length > 68); };
  }
  const tiles = (list, val) => `<div class="tl" role="group">${list.map(([v, i, t]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${val === v}"><i>${svg(I[i], 21)}</i><span>${esc(t || v)}</span></button>`).join("")}</div>`;
  const box = (v, ph, rows = 3) => `<textarea id="ff" rows="${rows}" maxlength="500" placeholder="${esc(ph || "")}" aria-label="Your answer">${esc(v)}</textarea>`;
  const echo = v => v ? `<div class="echo">${esc(v)}</div>` : "";
  function frame(body, label, o = {}){
    const b = el("s-form"), all = base(), i = Math.max(0, all.indexOf(cur)), pt = PART[cur], mine = all.filter(x => PART[x] === pt), lb = LABEL(); b.dataset.part = pt; delete b.dataset.open;
    const canBack = i > 0 && !edit && cur !== "card" && cur !== "keep" && !/class="lis"/.test(body);
    b.innerHTML = `<header>${canBack && !label ? `<button class="bk up" type="button" aria-label="Back">${svg('<path d="M15 5l-7 7 7 7"/>', 24)}</button>` : ""}<img src="/flockr.svg" alt="Flockr" width="34" height="34"><div class="pt5" role="progressbar" aria-label="${lb[pt]}" aria-valuenow="${i + 1}" aria-valuemin="1" aria-valuemax="${all.length}"><div>${lb.slice(1).map((_, n) => `<i><u style="width:${n + 1 < pt ? 100 : n + 1 > pt ? 0 : Math.round((mine.indexOf(cur) + 1) / mine.length * 100)}%"></u></i>`).join("")}</div><small>${lb[pt]}</small></div></header><main>${body}<p class="nudge" id="fn" role="status"></p></main><footer>${canBack && label ? '<button class="bk" type="button">Back</button>' : ""}${label ? `<button class="nx" type="button">${label}</button>` : ""}</footer>`;
    b.querySelector("main").scrollTop = 0; const h = b.querySelector("h1"); if(h && h.textContent.length > 68) h.classList.add("lg"); if(!o.plain) another(b); b.querySelector("footer").hidden = !b.querySelector("footer button");
    b.querySelector(".bk")?.addEventListener("click", () => { const a = base(); go(a[a.indexOf(cur) - 1]); });
    if(label) b.querySelector(".nx").onclick = o.next || (() => done());
    const f = el("ff"); if(f){ f.addEventListener("input", () => { el("fn").textContent = ""; warned = ""; const n = b.querySelector(".nx"); if(n && n.textContent === "Keep it as it is") n.textContent = label; }); if(o.focus !== false && !matchMedia("(pointer:coarse)").matches) f.focus(); }
    return b;
  }
  const say = t => { el("fn").textContent = t; el("fn").scrollIntoView({ block:"center", behavior:"smooth" }); };
  /* only which page they reached, never what they wrote, so we can see where people stop */
  const step = () => { try{ trackEvent("form_step", { step:cur, who:(FK._mine || {}).id || null }); }catch(e){} };
  const go = k => { cur = k; warned = ""; keep(); step(); draw(); };
  function done(k){ const was = cur; if(edit && !(was === "said")){ const need = { avoiding:0, goal:"sharp" }[was]; if(was === "sure" && A.sure < 8) return go("smaller"); if(need) return go(need); if(was === "sharp" && A.redo){ A.redo = false; return go("daily"); } edit = false; return go("card"); } const a = base(); go(a[a.indexOf(was) + 1]); }
  /* a tap answers the question and moves on; "Something else" opens a box */
  function taps(b, k, own){ b.querySelectorAll(".tl button").forEach(x => x.onclick = () => { const v = x.dataset.v; b.querySelectorAll(".tl button").forEach(y => y.setAttribute("aria-pressed", y === x));
    if(own && v === "Something else"){ el("own").hidden = false; const n = b.querySelector("footer"); n.hidden = false; if(!n.querySelector(".nx")){ n.insertAdjacentHTML("beforeend", '<button class="nx" type="button">Next</button>'); n.querySelector(".nx").onclick = () => { const t = el("ff").value.trim(); if(!t) return say("Write it in a few words."); if(CARE.test(t)) return care(k); if(k === "stop" && t !== A.stop) A.plan = ""; A[k] = t; done(); }; } el("ff").focus(); return; }
    if(k === "stop" && v !== A.stop) A.plan = ""; A[k] = v; keep(); setTimeout(() => done(), 220); }); }

  function opener(k){
    const o = OPEN[k](), b = frame(`<svg class="oart ${k}" viewBox="0 0 320 ${k === "o5" ? 256 : 220}" aria-hidden="true">${o.art}</svg><h1>${esc(o.h)}</h1>${o.p ? `<p class="hint">${esc(o.p)}</p>` : ""}${o.l ? `<ul class="tri ${o.n ? "num" : ""}">${o.l.map(x => `<li><span><b>${esc(x[0])}</b> ${esc(x[1])}</span></li>`).join("")}</ul>` : ""}${o.x ? `<p class="aix">${esc(o.x)}</p>` : ""}`, k === "o1" ? "Let's go" : "Continue"); b.dataset.open = "1"; b.querySelector("h1").classList.remove("lg");
  }
  async function draw(){
    const me = ++run, k = cur, n = first();
    if(OPEN[k]) return opener(k);
    if(k === "name"){ const b = frame(`<h1>First, what's your name?</h1><input id="ff" autocomplete="name" maxlength="80" placeholder="First and last name" value="${esc(A.name)}">`, "Next", { next:() => { const v = el("ff").value.trim(); if(v.length < 2) return say("Type your name first."); A.name = v; done(); } }); el("ff").onkeydown = e => { if(e.key === "Enter") b.querySelector(".nx").click(); }; return; }
    if(k === "area"){ return taps(frame(`<h1>${esc(n)}, what should change most by December ${year()}?</h1>${tiles(AREA.map(a => [a[0], a[2], a[1]]), A.area)}`), "area"); }
    if(k === "year"){ frame(`<h1>What do you want by December ${year()}?</h1><p class="hint">The big one.</p>${box(A.year, "Write it the way you see it")}`, edit ? "Save" : "Next", { next:() => { const v = el("ff").value.trim(); if(!v) return say("Write the big one, even if it scares you."); A.year = v; if(CARE.test(v)) return care("year"); done(); } }); return; }
    if(k === "avoiding"){
      const h = await soon("avoid"); if(me !== run) return; if(h.care) return care("year");
      const jan = h.ask.replace(/putting off\s*\?\s*$/i, `putting off, that you want to face in ${month()}?`);
      frame(`<h1>${esc(jan)}</h1><p class="hint">The thing you keep moving to next week. Only Genie and his team read this.</p>${echo(h.echo)}${box(A.avoiding, "Be honest with yourself here")}`, edit ? "Save" : "Next", { next:() => { const v = el("ff").value.trim(); if(!v) return say("Take your time. A few honest words is enough."); A.avoiding = v; if(CARE.test(v)) return care(); done(); } }); return; }
    if(k === "when") return taps(frame(`<h1>When in the day will you do it?</h1>${echo(A.daily)}${tiles(WHEN, A.when)}`), "when");
    if(k === "sure"){
      const word = v => v < 4 ? "Not sure at all" : v < 6 ? "Maybe" : v < 8 ? "I think so" : v < 10 ? "Very sure" : "Nothing will stop me", v = A.sure || 5;
      const b = frame(`<h1>How sure are you that you'll do this all 28 days?</h1>${echo(`${A.daily}${A.when ? ", " + (WHEN.find(w => w[0] === A.when) || [])[2]?.toLowerCase() : ""}`)}<div class="sure"><output id="so">${v}</output><b id="sw">${word(v)}</b><input id="sr" type="range" min="1" max="10" value="${v}" aria-label="How sure, from 1 to 10"><div><span>1</span><span>10</span></div></div><p class="hint">Be honest. If it's low, we'll make it easier.</p>`, edit ? "Save" : "Next", { next:() => { A.sure = +el("sr").value; done(); } });
      const s = el("sr"), p = () => { el("so").textContent = s.value; el("sw").textContent = word(+s.value); s.style.setProperty("--p", (s.value - 1) / 9 * 100 + "%"); }; s.oninput = p; p(); return; }
    if(k === "tried"){ const h = await soon("honest"); if(me !== run) return; return taps(frame(`<h1>${esc(h.tried)}</h1>${echo(A.goal)}${tiles(TRIED, A.tried)}`), "tried"); }
    if(k === "reason"){ frame(`<h1>${esc(n)}, why do you want to do this now, and not later?</h1><p class="hint">Nobody can answer this one for you.</p>${echo(A.goal)}${box(A.reason, "Say it the way you'd say it to a friend")}`, edit ? "Save" : "Next", { next:() => { const v = el("ff").value.trim(); if(!v) return say("Take your time. A few honest words is enough."); if(CARE.test(v)) return care("reason"); A.reason = trim1("reason", v); done(); } }); return; }
    if(k === "stop"){ const h = await soon("honest"); if(me !== run) return; const list = STOP, v = A[k] && !list.some(x => x[0] === A[k]) ? "Something else" : A[k];
      return taps(frame(`<h1>${esc(h.next)}</h1><p class="hint">Pick the biggest one.</p>${tiles(list.map(x => [x[0], x[1]]), v)}<div id="own" hidden>${box(v === "Something else" ? A[k] : "", "Say it in a few words", 2)}</div>`, "", { focus:false }), k, true); }
    if(k === "person"){ frame(`<h1>Who would you hate to disappoint?</h1><p class="hint">Someone you look up to, who can reach you when we can't.</p><details class="how5"><summary>What will they get from us?</summary><ol><li><b>Once you're accepted</b> One message, asking if they're happy to do this for you. Tell them before we do.</li><li><b>While you're showing up</b> Nothing at all.</li><li><b>If you miss 3 days in a row</b> We message you first. If you still don't answer, we ask them to check on you.</li></ol><p>They can see which days you showed up. They never see what you wrote here.</p></details>
        <label class="fl">Their name<span class="tn"><select id="ft" aria-label="Title"><option value="">Title</option>${TITLES.map(t => `<option${A.title === t ? " selected" : ""}>${t}</option>`).join("")}</select><input id="fp" maxlength="60" placeholder="e.g. Tolu Adeyemi" aria-label="Their name" value="${esc(A.pname)}"></span></label>
        <label class="fl">Their WhatsApp number<input id="fph" type="tel" inputmode="tel" maxlength="20" placeholder="0801 234 5678" value="${esc(A.personPhone)}"></label>
        <label class="fl">Their email<input id="fem" type="email" inputmode="email" autocapitalize="off" autocomplete="off" maxlength="120" placeholder="name@gmail.com" value="${esc(A.personEmail)}"></label>`, edit ? "Save" : "Next", { next:() => {
        const p = el("fp").value.trim(), h = el("fph").value.trim(), d = h.replace(/\D/g, ""), m = el("fem").value.trim().toLowerCase(), t = el("ft").value, me = S._row || {};
        A.title = t; A.pname = p; A.personPhone = h; A.personEmail = m; keep();
        if(!t) return say("Choose their title. What do you call them?"); if(p.length < 2) return say("Write their name."); if(!/\s/.test(p) && warned !== p){ warned = p; return say("Add their full name if you can, so we know who we're writing to."); }
        if(d.length < 9 || d.length > 15) return say("Check their WhatsApp number."); if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m)) return say("Check their email address.");
        if(m === String(me.email || "").toLowerCase() || (me.phone && d.slice(-9) === String(me.phone).replace(/\D/g, "").slice(-9))) return say("Use someone else's number and email, not yours.");
        A.person = `${t} ${p}`; done(); } }); return; }
    if(k === "you"){ const [bm, bd] = String(A.birthday || "-").split("-"), opt = (l, v) => l.map(([x, t]) => `<option value="${x}"${v === x ? " selected" : ""}>${t}</option>`).join("");
      frame(`<h1>Last one. About you.</h1><p class="hint">Only your coach sees this.</p>
        <label class="fl">Where do you live?<span class="tn two"><input id="yc" maxlength="80" autocomplete="address-level2" placeholder="Area or city" value="${esc(A.city)}"><select id="ys" aria-label="State"><option value="">State</option>${opt(STATES.map(s => [s, s]), A.state)}</select></span></label>
        <div class="fl">You are<div class="gn" role="group">${["Male", "Female"].map(g => `<button type="button" data-g="${g}" aria-pressed="${A.gender === g}">${g}</button>`).join("")}</div></div>
        <div class="fl">Your birthday<span class="tn two"><select id="yd" aria-label="Day"><option value="">Day</option>${opt(Array.from({ length:31 }, (_, i) => [String(i + 1).padStart(2, "0"), i + 1]), bd)}</select><select id="ym" aria-label="Month"><option value="">Month</option>${opt(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((m, i) => [String(i + 1).padStart(2, "0"), m]), bm)}</select></span><small class="fs2">No year needed. We just don't want to miss it.</small></div>`, isNew ? "Continue" : edit ? "Save" : "Next", { focus:false, next:() => {
        A.city = el("yc").value.trim(); A.state = el("ys").value; const d = el("yd").value, m = el("ym").value; A.birthday = d && m ? `${m}-${d}` : ""; keep();
        if(A.city.length < 2) return say("Write your area or city."); if(!A.state) return say("Choose your state."); if(!A.gender) return say("Choose male or female."); if(!A.birthday || +d > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]) return say("Check your birthday.");
        if(isNew) return toPay(); done(); } });
      el("s-form").querySelector("main").oninput = () => { el("fn").textContent = ""; }; el("s-form").querySelectorAll("[data-g]").forEach(b => b.onclick = () => { A.gender = b.dataset.g; el("s-form").querySelectorAll("[data-g]").forEach(x => x.setAttribute("aria-pressed", x === b)); }); return; }
    if(k === "keep") return keepPage();
    if(k === "card") return card(me);
    /* their goal, until it's clear */
    if(k === "sharp") return clear("goal", A.goal || A.said, []);
    /* the steps that listen first */
    const t = setTimeout(() => { if(me === run) thinking(); }, 120);
    const heard = await listen(k); clearTimeout(t); if(me !== run) return;
    if(heard && heard.care) return care();
    const r = heard ? { options:[], ...heard } : PLAIN[k](), key = { goal:"said", sharp:"goal", smaller:"daily" }[k] || k;
    if(k === "goal" || k === "cost" || k === "plan"){
      const tip = ((STOP.find(x => x[0] === A.stop) || [])[2] || [])[0] || "Do the smallest version first";
      frame(`<h1>${esc(r.ask)}</h1>${echo(r.echo)}${k === "goal" ? `<p class="hint">Only one. The rest can wait for ${nextMonth()}.</p>` : ""}${box(A[key], k === "goal" ? "In your own words" : k === "plan" ? "e.g. " + tip : "Say it the way you'd say it to a friend")}`, edit && k !== "goal" ? "Save" : "Next", { next:() => { const v = el("ff").value.trim(); if(!v) return say("Write something first. A few words is fine."); if(PHONE.test(v)) return say("Take the phone number out. Members can see your goal.");
        if(k === "goal" && warned !== v && v.split(/\n|;| and also | plus /i).filter(x => x.trim().length > 6).length > 1){ warned = v; say("That sounds like two goals. Which one would change more for you? Keep that one."); el("s-form").querySelector(".nx").textContent = "Keep it as it is"; return; }
        if(k === "goal" && v !== A.said){ A.goal = ""; A.size = ""; A.redo = edit; } A[key] = v; if(CARE.test(v)) return care(k); done(); } }); return; }
    pick(k, key, r);
  }
  /* the promise page already says "I will" and "Because", so drop those from the front of what they typed */
  const trim1 = (key, v) => { const t = key === "reason" ? v.replace(/^(it'?s )?because( of)?[\s,:]+/i, m => /of[\s,:]+$/i.test(m) ? "Of " : "") : v.replace(/^((every ?day|daily|by \d+(st|th)? \w+)[\s,:]+)?(i[' ’]?ll|i will|i want to|i wanna|i would like to|i['’]?m going to|i am going to|to)\s+(be able to\s+)?/i, ""); return t.length > 2 ? t[0].toUpperCase() + t.slice(1) : v; };
  const PHONE = /(\+?234|\b0)[\s-]?[789][\s-]?[01](?:[\s-]?\d){7,8}/;
  /* what they wrote, read by flockr-check. Null means it couldn't answer: they move on, and the form is read again after they send it */
  async function read(kind, goal, daily, talk){
    const c = new AbortController(), t = setTimeout(() => c.abort(), 10000);
    try{ const r = await fetch(SUPABASE_URL + "/functions/v1/flockr-check", { method:"POST", signal:c.signal, headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ kind, goal, daily, year:A.year, end:lastDay().replace("\u00a0", " "), talk }) }), d = await r.json(); return r.ok && (d.care || d.ok === true || d.ask) ? d : null; }catch(e){ return null; }finally{ clearTimeout(t); }
  }
  /* One short question at a time until it's clear. Their answers go into their own sentence, and they say yes to it.
     After 4 questions we stop asking, keep what they have and let the coach decide. */
  async function clear(kind, v, talk){
    const me = run, G = kind === "goal", end = (t, ok) => { A[kind + "Ok"] = ok; if(G) A.size = ok === false ? "loose" : "good"; A[kind] = trim1(kind, t); if(!G){ keep(); return done(); }
      A.said = A.goal; keep(); if(edit){ if(A.redo){ A.redo = false; return go("daily"); } edit = false; return go("card"); } go("o3"); };
    thinking(); const d = await read(kind, G ? v : A.goal, G ? "" : v, talk); if(me !== run) return;
    if(!d) return end(v, null); if(d.care) return care(G ? "goal" : kind);
    const now = trim1(kind, d[kind] || v);
    if(d.ok) return talk.length ? agree(kind, now, () => end(now, true)) : end(v, true);
    if(talk.length >= 4) return end(now, false);
    question(d.ask, now, a => clear(kind, v, [...talk, { q:d.ask, a }]), talk.length ? "" : G ? "Your goal so far" : "Your daily action so far");
  }
  function question(ask, so, next, label){
    const b = frame(`<h1>${esc(ask)}</h1>${cur === "card" ? '<p class="hint">Answer this, then send your form again.</p>' : ""}${so ? `<div class="echo">${label ? `<small>${label}</small>` : ""}${esc(so)}</div>` : ""}${box("", "A few words is enough", 2)}`, "Next", { plain:1, next:() => { const a = el("ff").value.trim(); if(!a) return say("A few words is enough."); if(CARE.test(a)) return care(cur === "sharp" ? "goal" : cur); if(PHONE.test(a)) return say("Take the phone number out. Members can see this."); next(a); } });
    if(cur === "card") b.dataset.part = 2;
  }
  function agree(kind, t, yes){
    const b = frame(`<h1 class="sm5">${kind === "goal" ? `So by ${lastDay()}, you will:` : "So every day, you will:"}</h1><p class="agr">${esc(low(t))}</p><button type="button" class="ch1" id="cx">Change the words</button>`, "Yes, that's it", { plain:1, next:yes });
    b.querySelector("#cx").onclick = () => frame(`<h1>Write it your way.</h1>${box(t, "", 3)}`, "Next", { plain:1, next:() => { const v = el("ff").value.trim(); if(!v) return say("A few words is enough."); if(CARE.test(v)) return care(kind === "goal" ? "goal" : kind); if(PHONE.test(v)) return say("Take the phone number out. Members can see this."); clear(kind, v, []); } });
  }
  /* they write it themselves. If they're stuck, examples to read (never to tap), so the words stay theirs */
  const stuck = l => l && l.length ? `<details class="stk5"><summary>I'm stuck</summary><p>Here's how somebody else might put it:</p><ul>${l.slice(0, 3).map(x => `<li>${esc(x)}</li>`).join("")}</ul><p>Now write yours.</p></details>` : "";
  function pick(k, key, r){
    const mine = k === "smaller" ? A.daily : "", same = v => v.toLowerCase().replace(/[.\s]+$/, "") === String(mine || "").toLowerCase().replace(/[.\s]+$/, "");
    const ask = k === "smaller" ? `You're ${A.sure} out of 10 sure, so let's make it easier. What would you still do on your worst day?` : r.ask;
    const tip = k === "daily" ? "One small thing you can show us each day." : "Make it smaller. You can always do more.";
    const b = frame(`<h1>${esc(ask)}</h1><p class="hint">${tip}</p>${k === "daily" ? echo(A.goal) : ""}${box(k === "smaller" ? A.daily : A[key] || mine, k === "daily" ? "Every day, I will..." : "In your own words")}${stuck(r.options)}`, edit ? "Save" : "Next", { next:() => {
      const v = el("ff").value.trim(), hold = t => { warned = v; say(t); b.querySelector(".nx").textContent = "Keep it as it is"; }; if(!v) return say("Take your time. A few words is enough."); if(CARE.test(v)) return care(k);
      if(PHONE.test(v)) return say("Take the phone number out. Members can see this.");
      if(k === "smaller" && same(v) && warned !== v) return hold("That's the same one. Can you make it a bit smaller?");
      A.daily = v; clear("daily", v, []); } });
  }
  function care(k){
    cur = k || "avoiding"; ["year", "avoiding", "said", "goal", "cost"].forEach(x => { if(CARE.test(A[x] || "")) A[x] = ""; }); edit = false; keep(); frame(`<h1>${esc(first())}, what you wrote matters more than any goal.</h1><p class="hint">Please talk to someone you trust today, and don't carry it alone. If you feel you could hurt yourself, or someone is hurting you, call 112 or go to the nearest hospital now. Genie would want to hear from you too.</p>`, "Go back", { next:() => draw() }); }

  /* the Goal Card, also used on the profile page */
  function goalCard(d, ed){
    const r = (k, i, t, v) => v ? `<${ed ? `button type="button" data-ed="${k}"` : "div"} class="r"><i>${svg(I[i], 24)}</i><span><small>${t}</small>${esc(v)}</span></${ed ? "button" : "div"}>` : "";
    return `<section class="gcard"><div class="gt"><img src="/flockr.svg" alt="" width="26" height="26"><span>My one thing by ${lastDay()}</span></div><${ed ? 'button type="button" data-ed="goal"' : "div"} class="big">${esc(d.goal)}</${ed ? "button" : "div"}>${r("year", "up", `For my ${year()}`, d.year)}${r("daily", "check", (WHEN.find(w => w[0] === d.when) || [])[2] || "Every day", d.daily)}${r("reason", "flag", "Why now", d.reason)}${r("cost", "clock", "What it costs me if I don't", d.cost)}${r("stop", "light", d.stop ? `When this shows up: ${esc(lowI(d.stop))}` : "When it gets hard", d.plan)}${r("person", "eye", "Watching me", d.person ? `${d.person}, my coach and the community` : "")}</section>`; }
  const fromRow = x => ({ goal:x.goal_raw, daily:x.daily, stop:x.threat, plan:x.if_then, person:x.person_name, ...(x.form ? { year:x.form.year, when:x.form.when, reason:x.form.reason, cost:x.form.cost } : { reason:x.why }) });
  /* the pledge: what they're promising, in one breath. Tap any line to change it. */
  const every = d => (WHEN.find(w => w[0] === d.when) || [])[2] || "Every day";
  const sentBack = () => !isNew && S._row && S._row.review === "changes" && S._row.review_note;
  /* a form that came back opens on the question itself. Answer it, and their plan is updated for them */
  function fix(){
    const note = S._row.review_note, pers = /respect/i.test(note), go2 = (g, d, talk) => async a => {
      const me = run; talk = [...talk, { q:note2, a }]; thinking(); const d2 = await read("plan", A.goal, A.daily, talk); if(me !== run) return;
      if(d2 && d2.care) return care("goal"); if(!d2) { fixed = "self"; return card(); }
      const g2 = trim1("goal", d2.goal || g), y = trim1("daily", d2.daily || d);
      if(d2.ok || talk.length >= 4){ A.goal = g2; A.daily = y; A.size = d2.ok ? "good" : "loose"; A.goalOk = A.dailyOk = !!d2.ok; fixed = "done"; keep(); if(pers){ edit = true; return go("person"); } return card(); }
      note2 = d2.ask; question(note2, g2, go2(g2, y, talk), "Your goal so far"); }; let note2 = note;
    question(note, `${A.goal}\nEvery day: ${A.daily}`, go2(A.goal, A.daily, []), "What you sent");
    el("s-form").querySelector("main").insertAdjacentHTML("beforeend", '<button type="button" class="ch1" id="fx-s">I\'ll change my form myself</button>'); el("fx-s").onclick = () => { fixed = "self"; draw(); };
  }
  function card(){
    if(sentBack() && !fixed) return fix();
    const ln = (k, t, v, c) => `<button type="button" data-ed="${k}" class="${c || ""}"><small>${t}</small><span>${esc(v)}</span><i>${svg(I.pen, 17)}</i></button>`, g = low(A.goal);
    const b = frame(`<h1 class="vh">Your promise</h1>${sentBack() && fixed !== "done" ? `<div class="fixn"><b>What to change</b><p>${esc(S._row.review_note)}</p><small>Tap the line you want to change, then send it again.</small></div>` : ""}<div class="pledge">${ln("goal", `By ${lastDay()}, I will`, g, "g" + (g.length > 70 ? " xs" : g.length > 42 ? " s" : ""))}${ln("daily", `${every(A)}, I will`, low(A.daily))}${ln("reason", "Because", lowI(A.reason))}${ln("person", "Watching me", A.person)}</div><label class="sg"><span>Sign your name</span><input id="fs" autocomplete="off" maxlength="80" aria-label="Sign your name" placeholder="Your full name" value="${esc(A.sig)}"></label><p class="seen">Members see your name, photo, goal, daily proof and a short line on why you’re doing it. The rest stays with your coach.</p>`, isNew ? "Sign my plan" : "Sign and send", { next:() => {
      A.sig = el("fs").value.trim(); const miss = ["area", "year", "avoiding", "goal", "daily", "when", "reason", "stop", "person"].find(x => !A[x]) || (A.personEmail && A.personPhone && A.title ? "" : "person") || (isNew || (A.city && A.state && A.gender && A.birthday) ? "" : "you"); if(miss){ edit = true; go(miss); return say("This one is still empty."); }
      if(!A.sig) return say("Sign your name first."); if(sentBack() && warned !== "same" && A.goal === S._row.goal_raw && A.daily === S._row.daily && A.person === S._row.person_name){ warned = "same"; return say("You haven't changed anything yet. Read the note at the top again."); } sign(); } });
    b.querySelectorAll("[data-ed]").forEach(x => x.onclick = () => { A.sig = el("fs").value.trim(); edit = true; go(x.dataset.ed); });
  }
  /* their plan, to keep: as words or as a picture */
  const planText = d => [`My one thing for ${month()}`, "", `By ${lastDay().replace("\u00a0", " ")}, I will ${low(d.goal)}.`, d.daily && `${every(d)}, I will ${low(d.daily)}.`, d.reason && `Because ${lowI(d.reason)}.`, d.person && `Watching me: ${d.person}.`, "", "eugeneobo.com/flockr"].filter(x => x != null && x !== false && x !== undefined).join("\n");
  async function picture(d){
    const W = 1080, H = 1350, c = document.createElement("canvas"), x = c.getContext("2d"), F = '"DM Sans",system-ui,sans-serif'; c.width = W; c.height = H;
    try{ await Promise.all([document.fonts.load("900 90px " + F), document.fonts.load("600 40px " + F)]); }catch(e){}
    x.fillStyle = "#E2492A"; x.fillRect(0, 0, W, H); x.textBaseline = "alphabetic";
    const wrap = (t, f) => { x.font = f; const o = []; let l = ""; for(const w of String(t).split(/\s+/)){ const n = l ? l + " " + w : w; if(x.measureText(n).width > W - 180 && l){ o.push(l); l = w; } else l = n; } return o.concat(l); };
    const rows = [[`${every(d)}, I will`, low(d.daily)], ["Because", lowI(d.reason)], ["Watching me", d.person]].filter(r => r[1]);
    let z = 98, L; do{ z -= 6; L = wrap(low(d.goal), `900 ${z}px ${F}`); } while(L.length * z * 1.08 > 400 && z > 50);
    const logo = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = "/flockr-192.png"; }); if(logo){ x.save(); x.beginPath(); x.roundRect ? x.roundRect(90, 84, 92, 92, 24) : x.rect(90, 84, 92, 92); x.clip(); x.drawImage(logo, 90, 84, 92, 92); x.restore(); } x.fillStyle = "#121110"; try{ await document.fonts.load("900 46px Archivo"); }catch(e){} x.font = '900 46px Archivo,' + F; try{ x.letterSpacing = "4px"; }catch(e){} x.fillText("FLOCKR", 206, 147); try{ x.letterSpacing = "0px"; }catch(e){}
    let y = 300; x.fillStyle = "#3A1008"; x.font = `600 38px ${F}`; x.fillText(`By ${lastDay()}, I will`, 90, y); y += 24; x.fillStyle = "#121110"; x.font = `900 ${z}px ${F}`; L.forEach(l => { y += z * 1.08; x.fillText(l, 90, y); }); y += 70;
    rows.forEach(([k, v]) => { const V = wrap(v, `700 44px ${F}`).slice(0, 2); if(y + 60 + V.length * 54 > H - 110) return; x.fillStyle = "#C23A1D"; x.fillRect(90, y, W - 180, 4); y += 58; x.fillStyle = "#3A1008"; x.font = `600 32px ${F}`; x.fillText(k, 90, y); x.fillStyle = "#121110"; x.font = `700 44px ${F}`; V.forEach(l => { y += 54; x.fillText(l, 90, y); }); y += 38; });
    x.fillStyle = "#3A1008"; x.font = `600 32px ${F}`; x.fillText("eugeneobo.com/flockr", 90, H - 66);
    return new Promise(r => c.toBlob(r, "image/png"));
  }
  async function sign(){
    const b = el("s-form").querySelector(".nx"); b.disabled = true; b.textContent = "Saving...";
    if(isNew) return go("keep");
    const r = await save(); if(!r || !r.ok){ b.disabled = false; b.textContent = "Sign it"; if(r && r.error === "you"){ edit = true; go("you"); return say("Fill these in first."); } if(r && (r.error === "self" || r.error === "person")){ edit = true; go("person"); return say(r.error === "self" ? "Use someone else's number and email, not yours." : "Check their name, number and email."); } return say("That didn't save. Check your data and try again."); }
    forget(); fkEnter();
  }
  /* somebody new: the plan is theirs to keep whether they join or not. Joining (and paying, or a code) comes after. */
  function keepPage(){
    cur = "keep"; keep(); document.querySelectorAll(".screen").forEach(x => x.classList.remove("active")); const b = el("s-form"); b.classList.add("active"); b.dataset.part = 3; b.dataset.open = "1";
    b.innerHTML = `${fkHead}<main><div class="sent kp"><h1>It's yours.</h1><p class="hint">Keep your plan, even if you do it alone.</p>${planCard(A)}${keepBtns}<button type="button" class="ch1" id="sk-e">Change my answers</button></div></main><footer class="col"><button type="button" class="nx" id="kj">Join the ${month()} community, ${fkNaira(FK.price)}</button><button type="button" class="bk" id="kc">I have a code from Forward</button></footer>`;
    keepWire(b, () => A); el("sk-e").onclick = () => go("card"); const j = c => { S._code = c; A.city && A.state && A.gender && A.birthday ? toPay() : go("you"); }; el("kj").onclick = () => j(false); el("kc").onclick = () => j(true);
  }
  function toPay(){ S.ans = payload(); S.user = { name:A.name, answers:{ goal:A.goal }, duration:28, energyLog:{}, genieMessages:[] }; S.uploads = Array(28).fill(null); S.day = 1; saveState(); goTo("pay"); }
  /* the plan as a card: the same promise they signed. Used here and on the profile. */
  const planCard = (d, o = {}) => { const g = low(d.goal), n = g.length; return `<section class="pcard"><div class="pct"><img src="/flockr.svg" alt="" width="24" height="24"><b class="oi-brand">FLOCKR</b>${o.tag ? `<span>${esc(o.tag)}</span>` : ""}</div><small>By ${lastDay()}, I will</small><h2 class="${n > 90 ? "xs" : n > 46 ? "s" : ""}">${esc(g)}</h2>${o.days || ""}<p><small>${every(d)}, I will</small>${esc(low(d.daily))}</p>${o.short ? "" : `${d.reason ? `<p><small>Because</small>${esc(lowI(d.reason))}</p>` : ""}${d.person ? `<p><small>Someone I respect</small>${esc(d.person)}</p>` : ""}`}</section>`; };
  const keepBtns = `<div class="keep"><button type="button" id="sk-c">${svg(I.copy, 22)}<span>Copy</span></button><button type="button" id="sk-p">${svg(I.pic, 22)}<span>Save picture</span></button></div>`;
  function keepWire(b, get, draw2){
    b.querySelector("#sk-c").onclick = async e => { const t = planText(get()), n = e.currentTarget.querySelector("span"), was = n.textContent; let ok = true; try{ await navigator.clipboard.writeText(t); }catch(x){ const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.append(a); a.select(); try{ ok = document.execCommand("copy"); }catch(y){ ok = false; } a.remove(); } n.textContent = ok ? "Copied" : "Couldn't copy"; setTimeout(() => n.textContent = was, 2200); };
    b.querySelector("#sk-p").onclick = async e => { const q = e.currentTarget; q.disabled = true; try{ await give(await (draw2 || picture)(get()), "my-flockr-plan.png"); }catch(x){ showToast("That didn't save. Try again.", "error"); } q.disabled = false; };
  }
  /* phones get the share sheet, so it can go straight to WhatsApp; computers get a download */
  async function give(p, name){ const f = new File([p], name, { type:"image/png" }); if(matchMedia("(pointer:coarse)").matches && navigator.canShare && navigator.canShare({ files:[f] })){ try{ await navigator.share({ files:[f] }); }catch(x){ if(x.name !== "AbortError") throw x; } } else { const a = document.createElement("a"); a.href = URL.createObjectURL(p); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } }
  const payload = () => ({ city:A.city, state:A.state, gender:A.gender, birthday:A.birthday, name:A.name, goal:A.goal, daily:A.daily, why:[A.reason, A.cost].filter(Boolean).join(". "), avoiding:A.avoiding, threat:A.stop, ifThen:A.plan, person:A.person, personPhone:String(A.personPhone || "").replace(/\D/g, "").replace(/^0/, "234"), personEmail:A.personEmail, sig:A.sig, tz:Intl.DateTimeFormat().resolvedOptions().timeZone, form:{ year:A.year, title:A.title, pname:A.pname, personPhone:A.personPhone, personEmail:A.personEmail, area:A.area, said:A.said, size:A.size, when:A.when, sure:A.sure, dailyOk:A.dailyOk, reason:A.reason, cost:A.cost, tried:A.tried, summary:A.summary } });
  const save = () => fkRpc("fk_setup", { p_token:FK_TOKEN, p:payload() }).catch(() => null);
  return { keepPage, planCard, keepBtns, keepWire, give, every, low, lastDay, start, begun, planText, picture, ico:(k, z) => svg(I[k], z), save, forget, month, art:(k, d) => OPEN[k](d).art, say, goalCard, fromRow, data:() => A };
})();
