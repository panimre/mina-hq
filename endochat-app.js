(function(){
const LOGO=window.__ENDO_LOGO||"endochat-logo.png";
const STATUSES=["Idea","Research","Outline","Script Ready","Scheduled to Record","Recorded","Editing","Review","Scheduled","Published"];
const ST_COLORS=["#D9CBBB","#F6D9C6","#F3C7AD","#F0B494","#EDA07C","#E98A63","#E4744C","#D9603A","#C4452B","#8E3420"];
const STEPS=[["research","Research"],["outline","Outline"],["script","Script"],["record","Record"],["edit","Edit"],["review","Review"],["schedule","Schedule"],["publish","Publish"]];
const STEP_STATUS=["Research","Outline","Script Ready","Recorded","Review","Review","Scheduled","Published"];
const STATUS_STEPS={"Idea":0,"Research":1,"Outline":2,"Script Ready":3,"Scheduled to Record":3,"Recorded":4,"Editing":4,"Review":5,"Scheduled":7,"Published":8};
const STEP_HINT={research:"Sources gathered & checked",outline:"Segments & talking points set",script:"Script written",record:"Recorded (auto-checked when a session is completed)",edit:"Audio edited",review:"You've listened back & approved",schedule:"Uploaded & scheduled on your host",publish:"Confirmed live on your host"};
const FILE_CATS=[["script","Scripts","📝"],["audio","Audio","🎧"],["artwork","Artwork","🎨"],["transcript","Transcripts","📄"],["research","Research","🔬"],["promo","Promo assets","📣"]];
const CUES=[["PAUSE","cue"],["LAUGH","cue"],["MUSIC","cue"],["BREATHE","cue"],["SFX","cue"],["SLOW DOWN","pace"],["PICK UP PACE","pace"],["EMPHASIS","pace"]];
const NAV=[
 ["dashboard","Dashboard","🏠",0],["seasons","Seasons","🗺️",0],["episodes","Episodes","🎙️",0],
 ["script","Script Studio","✍️",0],["recording","Recording Calendar","📅",0],["guests","Guests","🤝",0],
 ["marketing","Marketing","📣",0],
 ["brand","Brand Assets","🎨",0],["launch","Launch Planner","🚀",0],["settings","Settings","⚙️",0]];
const SOON={};

let db=null, assetsApi=null, downloadsApi=null, loadNote="";
const COLLS=["seasons","episodes","tasks","scripts","sessions","files","guests"];
COLLS.push("posts","campaigns","graphics","clips","subscribers","newsletters");
let ready={settings:false,templates:false,marketing:false}; COLLS.forEach(c=>ready[c]=false);
let S={settings:null,templates:null,marketing:null}; COLLS.forEach(c=>S[c]=[]);
let epFilter="1A", epSearch="", epView="list", wsTab="overview", scriptFilter="1A", scriptTab="scripts", recTab="sessions";
let pendingRender=false, editorFor=null; const tplTimers={};
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toD=s=>{if(!s)return null;const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d);};
const today=()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate());};
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const daysTo=s=>{const d=toD(s);return d?Math.round((d-today())/864e5):null;};
const fmt=(s,o)=>{const d=toD(s);return d?d.toLocaleDateString("en-US",o||{weekday:"short",month:"short",day:"numeric"}):"Not set";};
const stIdx=s=>Math.max(0,STATUSES.indexOf(s));
const epById=id=>S.episodes.find(e=>e.id===id);
const scriptOf=id=>S.scripts.find(s=>s.id===id);
const sessOf=id=>S.sessions.find(s=>!s.completed&&(s.episodeIds||[]).includes(id));
const clDone=e=>STEPS.filter(([k])=>e.checklist&&e.checklist[k]).length;
const mmss=min=>{const t=Math.round(min*60);return Math.floor(t/60)+":"+String(t%60).padStart(2,"0");};
const blobUrl=id=>(id&&window.__blob)?window.__blob(id):"";
const blobUrlAsync=id=>(id&&window.__blobAsync)?window.__blobAsync(id):Promise.resolve("");
function toast(t){const o=$(".toast");if(o)o.remove();const e=document.createElement("div");e.className="toast";e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2400);}
try{if(localStorage.getItem("endochat-theme")==="dark")document.documentElement.classList.add("dark");}catch(e){}

/* ---------- writes (one at a time per doc) ---------- */
const queues={};
function write(path,data,mode){
  if(!db){toast("Can't save right now");return Promise.resolve(false);}
  const run=()=>{const r=db.doc(path);return (mode==="set"?r.set(data):mode==="delete"?r.delete():r.update(data)).then(()=>true).catch(e=>{
    if(e&&e.code==="unavailable") return new Promise(res=>setTimeout(res,600+Math.random()*600)).then(()=>(mode==="set"?r.set(data):mode==="delete"?r.delete():r.update(data))).then(()=>true).catch(()=>{toast("Couldn't save. Check your connection.");return false;});
    toast(e&&e.code==="quota_exceeded"?"Storage is full":"Couldn't save. Try again.");return false;});};
  queues[path]=(queues[path]||Promise.resolve()).then(run,run);
  return queues[path];
}
function patchLocal(coll,id,data){const x=S[coll].find(d=>d.id===id);if(x)Object.assign(x,data);}
function epUpdate(id,data){patchLocal("episodes",id,data);return write("episodes/"+id,data);}

/* ---------- checklist & status ---------- */
function deriveStatus(e,cl){
  let k=-1; STEPS.forEach(([s],i)=>{if(cl[s])k=i;});
  if(k<0) return "Idea";
  let st=STEP_STATUS[k];
  if(k===2&&sessOf(e.id)) st="Scheduled to Record";
  if(st==="Recorded"&&e.status==="Editing") st="Editing";
  return st;
}
function checklistFor(status){const n=STATUS_STEPS[status]||0;const cl={};STEPS.forEach(([k],i)=>cl[k]=i<n);return cl;}
function toggleStep(id,step){
  const e=epById(id);if(!e)return;
  const cl=Object.assign({},e.checklist||{});cl[step]=!cl[step];
  const st=deriveStatus(e,cl);
  if(step==="publish"&&cl.publish) advanceGuests(id,"Published");
  epUpdate(id,{checklist:cl,status:st}).then(ok=>{if(ok)toast(`${STEPS.find(s=>s[0]===step)[1]} ${cl[step]?"done":"unchecked"} · status: ${st}`);});
  render(true);
}
function setStatus(id,st){if(st==="Published")advanceGuests(id,"Published");epUpdate(id,{status:st,checklist:checklistFor(st)});render(true);}

/* ---------- routing ---------- */
function route(){
  const h=location.hash.slice(1);
  if(/^(ep|write)-/.test(h)){const id=h.replace(/^(ep|write)-/,"");if(!ready.episodes||epById(id))return h;}
  if(/^guest-/.test(h)){if(!ready.guests||guestById(h.slice(6)))return h;}
  if(/^camp-/.test(h)){if(!ready.campaigns||campById(h.slice(5)))return h;}
  if(/^gfx-/.test(h)){if(!ready.graphics||S.graphics.some(g=>g.id===h.slice(4)))return h;}
  return NAV.some(n=>n[0]===h)?h:"dashboard";
}
function navKey(r){return r.startsWith("ep-")?"episodes":r.startsWith("write-")?"script":r.startsWith("guest-")?"guests":/^(camp|gfx)-/.test(r)?"marketing":r;}
window.addEventListener("hashchange",()=>{if(aiCtl)aiCtl.abort();flushAll();closeSheet();closeTp();editorFor=null;window.scrollTo(0,0);render(true);});
window.addEventListener("pagehide",flushAll);
document.addEventListener("visibilitychange",()=>{if(document.hidden)flushAll();});

/* ---------- shell ---------- */
function isEditing(){const a=document.activeElement;return a&&$("#root")&&$("#root").contains(a)&&(a.matches("input,textarea,select")||a.isContentEditable);}
document.addEventListener("focusout",()=>setTimeout(()=>{if(pendingRender&&!isEditing()){pendingRender=false;render();}},200));
function render(force){
  const r=route();
  if(r.startsWith("write-")&&editorFor===r.slice(6)&&$("#editor")){updateEditorSide();return;}
  if(!force&&isEditing()){pendingRender=true;return;}
  const nk=navKey(r);
  const side=NAV.map(([k,l,ic,ph])=>`<a href="#${k}" class="${nk===k?"on":""}"><span class="ic">${ic}</span>${l}${ph?`<span class="soon">P${ph}</span>`:""}</a>`).join("");
  const tagline=(S.settings&&S.settings.tagline)||"Let's Get Endo It";
  const bottom=[["dashboard","Home","🏠"],["episodes","Episodes","🎙️"],["script","Scripts","✍️"],["recording","Record","📅"]];
  const inBottom=bottom.some(b=>b[0]===nk);
  let body;
  const allReady=Object.values(ready).every(Boolean);
  if(!db&&loadNote) body=`<div class="card soon-card"><div class="big">🔒</div><h2 class="ph">Can't reach your studio data</h2><p class="empty">${esc(loadNote)}</p></div>`;
  else if(!allReady) body=`<div class="card soon-card"><div class="big">🎧</div><p class="empty">${loadNote?esc(loadNote):"Loading your studio…"}</p></div>`;
  else if(r.startsWith("ep-")) body=vWorkspace(r.slice(3));
  else if(r.startsWith("write-")) body=vEditor(r.slice(6));
  else if(r.startsWith("guest-")) body=vGuest(r.slice(6));
  else if(r.startsWith("camp-")) body=vCampaign(r.slice(5));
  else if(r.startsWith("gfx-")) body=vGraphic(r.slice(4));
  else body=({dashboard:vDashboard,seasons:vSeasons,episodes:vEpisodes,brand:vBrand,launch:vLaunch,settings:vSettings,script:vScriptStudio,recording:vRecording,guests:vGuests,marketing:vMarketing}[r]||vSoon)(r);
  const y=window.scrollY;
  const EMBED=document.documentElement.classList.contains("hq-embed");
  const topnav=EMBED?`<nav class="ec-topnav" aria-label="EndoChat sections">${NAV.map(([k,l,ic])=>`<a href="#${k}" class="${nk===k?"on":""}"><span class="ic">${ic}</span>${l}</a>`).join("")}</nav>`:"";
  $("#root").innerHTML=`<div class="app">
   <aside class="side"><a class="hq-back" href="index.html">← Back to Mina HQ</a><div class="logo"><img src="${LOGO}" alt="EndoChat logo"><div><b>EndoChat</b><span>Studio</span></div></div>${side}</aside>
   <main>${topnav}<div class="wrap"><a class="hq-back-m" href="index.html">← Mina HQ</a><div class="mtop"><img src="${LOGO}" alt="EndoChat logo"><div><b>EndoChat</b><span>Studio · ${esc(tagline)}</span></div></div>${body}</div></main>
   <nav class="bottom">${bottom.map(([k,l,ic])=>`<a href="#${k}" class="${nk===k?"on":""}"><span class="ic">${ic}</span>${l}</a>`).join("")}<button data-act="menu" class="${inBottom?"":"on"}"><span class="ic">☰</span>More</button></nav>
  </div>`;
  if(!force) window.scrollTo(0,y);
  if(r.startsWith("write-")&&allReady&&epById(r.slice(6))) mountEditor(r.slice(6));
  if(r==="episodes"&&epView==="board") bindBoard();
  if(r==="guests"&&gView==="board") bindGBoard();
  if(r==="marketing"&&allReady&&(mTab==="calendar"||mTab==="home")) bindCal();
  if(r.startsWith("gfx-")&&allReady) redrawGfx(r.slice(4));
}
function head(t,p,right){return `<div class="phead" style="display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:200px"><h1>${t}</h1>${p?`<p>${p}</p>`:""}</div>${right||""}</div>`;}

/* ---------- derived ---------- */
const sortEps=list=>[...list].sort((a,b)=>(a.season||"").localeCompare(b.season||"")||(+a.num-+b.num));
function seasonByCode(c){return S.seasons.find(s=>s.code===c);}
function currentSeason(){const t=iso(today());return [...S.seasons].sort((a,b)=>a.order-b.order).find(s=>s.start<=t&&t<=s.end)||null;}
function nextSeason(){const t=iso(today());return [...S.seasons].sort((a,b)=>a.order-b.order).find(s=>s.start>t)||null;}
function nextSession(){const t=iso(today());return S.sessions.filter(s=>!s.completed&&s.date&&s.date>=t).sort((a,b)=>a.date.localeCompare(b.date))[0];}
const epLabel=e=>`${e.season} · Ep ${e.num}`;

/* ---------- Phase 1 views (kept) ---------- */
function vDashboard(){
  const st=S.settings||{};
  const dl=daysTo(st.launchDate);
  const total=S.tasks.length, done=S.tasks.filter(x=>x.done).length, pct=total?Math.round(done/total*100):0;
  const cur=currentSeason(), nxt=nextSeason();
  const t=iso(today());
  const upcoming=sortEps(S.episodes).filter(e=>e.release&&e.release>=t&&e.status!=="Published").sort((a,b)=>a.release.localeCompare(b.release))[0];
  const ns=nextSession();
  const recDates=S.episodes.map(e=>e.recordDate).filter(d=>d&&d>=t).sort();
  const nextRec=ns?ns.date:recDates[0];
  const forEdit=S.episodes.filter(e=>e.status==="Recorded"||e.status==="Editing").length;
  const toPub=S.episodes.filter(e=>e.status==="Review"||e.status==="Scheduled").length;
  const deadlines=S.tasks.filter(x=>!x.done).sort((a,b)=>(a.due||"9").localeCompare(b.due||"9")).slice(0,5);
  const y1=S.episodes.filter(e=>(e.season||"").startsWith("1"));
  const counts=STATUSES.map(s=>y1.filter(e=>e.status===s).length);
  const steps=y1.reduce((a,e)=>a+clDone(e),0), stepPct=y1.length?Math.round(steps/(y1.length*8)*100):0;
  const hero=`<div class="card stat hero"><div class="lbl">${dl>0?"Countdown to launch":"Launch"}</div>
    <div class="num">${dl==null?"—":dl>0?`${dl}<small>day${dl===1?"":"s"}</small>`:dl===0?"Today!":"Live"}</div>
    <div class="tag">${esc(st.tagline||"")}</div>
    <div class="sub" style="color:#fff;opacity:.92;margin-top:4px">Episode 1 drops ${fmt(st.launchDate,{weekday:"long",month:"long",day:"numeric",year:"numeric"})} · launch plan ${pct}% done</div>
    <div class="bar"><i style="width:${pct}%"></i></div></div>`;
  const stat=(l,n,s,href)=>`<a class="card stat" href="${href}" style="text-decoration:none;color:inherit"><div class="lbl">${l}</div><div class="num${/^[0-9—]+$/.test(String(n))?"":" txtnum"}">${n}</div><div class="sub">${s}</div></a>`;
  return head(`Hey Mina`,`Here's where EndoChat stands today.`)+
  `<div class="grid">${hero}
   ${stat("Current season",cur?esc(cur.code):"Pre-launch",cur?esc(cur.name):nxt?`Next up: ${esc(nxt.code)} · ${esc(nxt.name)}`:"",`#seasons`)}
   ${stat("Next recording",nextRec?fmt(nextRec,{month:"short",day:"numeric"}):"—",ns?`${esc(ns.title||"Session")} · ${(ns.episodeIds||[]).length} episode${(ns.episodeIds||[]).length===1?"":"s"}`:nextRec?"From your episode plan":"No recording session yet","#recording")}
   ${stat("Ready to edit",forEdit,"Recorded or in editing","#episodes")}
   ${stat("Ready to publish",toPub,"In review or scheduled","#episodes")}
  </div>
  <div class="two-col">
   <div class="card"><h3>⏰ Upcoming deadlines<a class="more" href="#launch">Launch plan →</a></h3><div class="list">${deadlines.length?deadlines.map(x=>{const d=toD(x.due),n=daysTo(x.due);return `<div class="row"><div class="when">${d?d.getDate():"–"}<small>${d?d.toLocaleDateString("en-US",{month:"short"}):""}</small></div><div class="txt"><div class="t">${esc(x.title)}</div><div class="m">${n!=null&&n<0?`<span class="late">${-n}d late</span> · `:""}${esc(x.phase)} · ${esc(x.owner||"Mina")}</div></div><button class="chk" data-tick="${x.id}" aria-label="Mark done"></button></div>`;}).join(""):`<div class="empty">Nothing due. 🎉</div>`}</div></div>
   <div class="card"><h3>🎧 Upcoming episode</h3>${upcoming?`<a class="row" href="#ep-${upcoming.id}" style="display:flex;gap:12px;text-decoration:none;color:inherit"><div class="epn">${esc(upcoming.season)}</div><div class="txt"><div class="t">Ep ${esc(upcoming.num)}: ${esc(upcoming.title)}</div><div class="m">Releases ${fmt(upcoming.release)} · ${clDone(upcoming)}/8 steps</div><div style="margin-top:6px"><span class="pill st${stIdx(upcoming.status)}">${esc(upcoming.status)}</span></div></div></a>`:`<div class="empty">No release dates set.</div>`}
     <h3 style="margin-top:18px">📊 Year 1 production<a class="more" href="#episodes">All →</a></h3>
     <div class="stack">${counts.map((c,i)=>c?`<i style="width:${c/y1.length*100}%;background:${ST_COLORS[i]}" title="${STATUSES[i]}: ${c}"></i>`:"").join("")}</div>
     <div class="legend">${counts.map((c,i)=>c?`<span style="--c:${ST_COLORS[i]}">${STATUSES[i]} ${c}</span>`:"").join("")}</div>
     <div class="m" style="font-size:12.5px;color:var(--muted);margin-top:8px">Checklist progress: ${steps} of ${y1.length*8} steps done (${stepPct}%)</div>
   </div>
  </div>
  <div class="grid" style="margin-top:14px">
   ${stat("Guest confirmations",S.guests.filter(g=>g.stage==="Confirmed"||g.stage==="Scheduled").length,`${S.guests.filter(g=>g.stage==="Outreach Sent"||g.stage==="Interested").length} awaiting reply · ${S.guests.length} total`,"#guests")}
   ${stat("Marketing tasks",S.posts.filter(p=>p.approval==="Awaiting approval").length+S.episodes.reduce((a,e)=>a+(e.promo||[]).filter(it=>(it.done||0)<it.qty).length,0),`${S.posts.filter(p=>p.approval==="Awaiting approval").length} awaiting approval · ${S.posts.filter(p=>p.date&&p.date>=iso(today())&&p.publishing==="Scheduled (internal)").length} scheduled`,"#marketing")}
   ${stat("Year 1 episodes",y1.length,`${y1.filter(e=>e.status==="Published").length} published`,"#episodes")}
   ${stat("Seasons planned",S.seasons.length,"3 years · 108 episodes","#seasons")}
  </div>`;
}
function vSeasons(){
  const goals=(S.settings&&S.settings.yearGoals)||{};
  return head("Seasons","Your three-year roadmap: 9 seasons, 12 episodes each.")+[1,2,3].map(y=>{
    const ss=S.seasons.filter(s=>s.year===y).sort((a,b)=>a.order-b.order);
    const g=goals[y]||{};
    return `<div class="year"><h2>Year ${y}: ${esc(g.name||"")}</h2><div class="goal">${esc(g.goal||"")}</div><div class="sgrid">${ss.map(s=>{
      const eps=S.episodes.filter(e=>e.season===s.code);
      const pub=eps.filter(e=>e.status==="Published").length;
      const started=eps.filter(e=>stIdx(e.status)>0).length;
      return `<div class="card season" data-season="${esc(s.code)}"><div class="code">SEASON ${esc(s.code)} · ${esc(s.window)}</div><div class="nm">${esc(s.name)}</div><div class="fx">${esc(s.focus)}</div>
        <div class="prog"><i style="width:${pub/12*100}%"></i></div>
        <div class="m" style="font-size:12.5px;color:var(--muted)">${eps.length?`${pub}/12 published · ${started} in production`:"Episodes not planned yet"}</div></div>`;}).join("")}</div></div>`;
  }).join("");
}
function vEpisodes(){
  const codes=[...S.seasons].sort((a,b)=>a.order-b.order).map(s=>s.code);
  let eps=sortEps(S.episodes);
  if(epFilter!=="all") eps=eps.filter(e=>e.season===epFilter);
  const q=epSearch.trim().toLowerCase();
  if(q) eps=eps.filter(e=>(e.title+" "+(e.description||"")+" "+(e.theme||"")).toLowerCase().includes(q));
  let html=head("Episodes",`${S.episodes.length} planned · tap one to open its workspace`,`<div class="toggle"><button data-epview="list" class="${epView==="list"?"on":""}">List</button><button data-epview="board" class="${epView==="board"?"on":""}">Board</button></div>`)+
   `<div class="toolbar"><input class="search" id="epq" placeholder="Search titles & topics…" value="${esc(epSearch)}"></div>
   <div class="toolbar"><button class="chip ${epFilter==="all"?"on":""}" data-f="all">All</button>${codes.map(c=>`<button class="chip ${epFilter===c?"on":""}" data-f="${c}">${c}</button>`).join("")}</div>`;
  if(!eps.length){const s=seasonByCode(epFilter);return html+`<div class="card"><div class="empty">${q?"No episodes match that search.":s?`Season ${esc(s.code)} (${esc(s.name)}) doesn't have episode titles yet.`:"No episodes."}</div></div>`;}
  if(epView==="board"){
    return html+`<div class="m" style="font-size:12.5px;color:var(--muted);margin:0 2px 8px">Drag a card to change its status (computer), or tap it to open the episode.</div><div class="board">${STATUSES.map(st=>{const list=eps.filter(e=>e.status===st);return `<div class="col" data-col="${esc(st)}"><h4>${esc(st)}<span>${list.length}</span></h4>${list.map(e=>`<div class="bcard" draggable="true" data-card="${e.id}"><small>${esc(epLabel(e))}</small><b>${esc(e.title)}</b><div class="mini-prog"><i style="width:${clDone(e)/8*100}%"></i></div></div>`).join("")}</div>`;}).join("")}</div>`;
  }
  let lastKey="";
  eps.forEach(e=>{
    const key=e.season+"|"+(e.theme||"");
    if(key!==lastKey){ if(lastKey) html+=`</div></div>`; const s=seasonByCode(e.season); html+=`<div class="theme-lbl">${esc(e.season)}${s?" · "+esc(s.name):""}${e.theme?" — "+esc(e.theme):""}</div><div class="card"><div class="list">`; lastKey=key; }
    const n=clDone(e);
    html+=`<a class="row click" href="#ep-${e.id}" style="text-decoration:none;color:inherit"><div class="epn">${esc(e.num)}</div><div class="txt"><div class="t">${esc(e.title)}</div><div class="m">${e.release?"Releases "+fmt(e.release):"Release date not set"} · ${n}/8 steps</div><div class="mini-prog"><i style="width:${n/8*100}%"></i></div></div><span class="pill st${stIdx(e.status)}">${esc(e.status)}</span></a>`;
  });
  return html+`</div></div>`;
}
function bindBoard(){
  document.querySelectorAll(".bcard").forEach(c=>{
    c.addEventListener("dragstart",ev=>{ev.dataTransfer.setData("text/plain",c.dataset.card);c.classList.add("dragging");});
    c.addEventListener("dragend",()=>c.classList.remove("dragging"));
  });
  document.querySelectorAll(".col").forEach(col=>{
    col.addEventListener("dragover",ev=>{ev.preventDefault();col.classList.add("over");});
    col.addEventListener("dragleave",()=>col.classList.remove("over"));
    col.addEventListener("drop",ev=>{ev.preventDefault();col.classList.remove("over");const id=ev.dataTransfer.getData("text/plain");const e=epById(id);if(e&&e.status!==col.dataset.col){setStatus(id,col.dataset.col);toast(`Moved to ${col.dataset.col}`);}});
  });
}
function vBrand(){
  const st=S.settings||{};
  const opts=st.taglineOptions||[], pal=st.palette||[], segs=st.segments||[], fmtSegs=st.episodeFormat||[];
  return head("Brand Assets","Your logo, tagline, colors and show format.")+
  `<div class="note">Items marked <span class="pill prop">Proposed</span> are suggestions that still need your approval. Tap <b>Approve</b> to lock one in.</div>
  <div class="two-col" style="margin-top:0">
   <div class="card"><h3>Logo <span class="pill ok">Approved</span></h3><div style="display:flex;gap:16px;align-items:center"><img src="${LOGO}" alt="EndoChat logo" style="width:120px;height:120px;border-radius:50%;box-shadow:0 0 0 3px var(--blush)"><div class="m" style="color:var(--muted);font-size:13.5px">Your primary brand asset. It won't be redesigned or replaced without your OK.</div></div></div>
   <div class="card"><h3>Official tagline</h3>${opts.map(o=>`<div class="opt ${o===st.tagline?"on":""}" data-tag="${esc(o)}"><span class="dot"></span><span>${esc(o)}</span></div>`).join("")}
    <button class="add" data-act="add-tag">＋ Add a tagline option</button></div>
  </div>
  <div class="card" style="margin-top:14px"><h3>Color palette ${st.paletteApproved?`<span class="pill ok">Approved</span>`:`<span class="pill prop">Proposed</span><button class="btn sm primary" style="margin-left:auto" data-approve="paletteApproved">Approve</button>`}</h3>
   <div class="m" style="color:var(--muted);font-size:13px;margin-bottom:10px">Pulled from your logo, as you chose. These replace the pink palette in your plan doc.</div>
   <div class="sw">${pal.map(c=>`<div><i style="background:${esc(c.hex)}"></i><p><b>${esc(c.name)}</b>${esc(c.hex)} · ${esc(c.use)}</p></div>`).join("")}</div></div>
  <div class="two-col">
   <div class="card"><h3>Typography ${st.fontsApproved?`<span class="pill ok">Approved</span>`:`<span class="pill prop">Proposed</span><button class="btn sm primary" style="margin-left:auto" data-approve="fontsApproved">Approve</button>`}</h3>
    <div style="font-family:Poppins;font-weight:700;font-size:22px">Poppins Bold · Headings</div>
    <div style="font-size:16px;margin:4px 0">DM Sans · Body text that's easy to read on any screen.</div>
    <div class="accent" style="font-size:20px;color:var(--coral)">Playfair Display Italic · accents</div></div>
   <div class="card"><h3>Standard episode format</h3>${fmtSegs.map(f=>`<div class="fmt-row"><span>${esc(f.name)}</span><b>${esc(f.time)}</b></div>`).join("")}<div class="m" style="color:var(--muted);font-size:12.5px;margin-top:6px">Customize per episode in its Outline tab.</div></div>
  </div>
  <div class="card" style="margin-top:14px"><h3>Segment library</h3>${segs.map(s=>`<div class="row" style="display:flex;gap:10px;padding:9px 0;border-top:1px solid var(--line)"><div class="txt"><div class="t">${esc(s.name)}</div><div class="m">${esc(s.desc)}</div></div>${s.official?`<span class="pill ok">Official</span>`:`<span class="pill st0">Idea</span>`}</div>`).join("")}</div>`;
}
function vLaunch(){
  const st=S.settings||{};
  const phases=st.launchPhases||[];
  const total=S.tasks.length, done=S.tasks.filter(x=>x.done).length, pct=total?Math.round(done/total*100):0;
  const dl=daysTo(st.launchDate);
  return head("Launch Planner",`${fmt(st.launchDate,{weekday:"long",month:"long",day:"numeric",year:"numeric"})} · ${dl>0?dl+" days to go":"launched"} · ${pct}% done`,`<button class="btn sm" data-act="date">Change date</button>`)+
  phases.map(p=>{
    const list=S.tasks.filter(x=>x.phase===p).sort((a,b)=>(a.due||"9").localeCompare(b.due||"9")||(a.order||0)-(b.order||0));
    if(!list.length) return "";
    const d=list.filter(x=>x.done).length, due=list[0].due;
    return `<div class="card phase"><div class="hd"><b>${esc(p)}</b><span class="d">${due?"by "+fmt(due,{month:"short",day:"numeric"}):""}</span><span class="p">${d}/${list.length} · ${Math.round(d/list.length*100)}%</span></div>
     <div class="prog" style="margin-bottom:6px"><i style="width:${d/list.length*100}%"></i></div><div class="list">${list.map(x=>{const n=daysTo(x.due);return `<div class="row ${x.done?"done":""}"><button class="chk ${x.done?"on":""}" data-tick="${x.id}" aria-label="Toggle done"></button><div class="txt click" data-task="${x.id}" style="cursor:pointer"><div class="t">${esc(x.title)}</div><div class="m">${esc(x.owner||"Mina")} · ${!x.done&&n!=null&&n<0?`<span class="late">${-n}d late</span>`:"Due "+fmt(x.due,{month:"short",day:"numeric"})}</div></div></div>`;}).join("")}</div></div>`;
  }).join("")+`<button class="add" data-act="add-task">＋ Add a task</button>`;
}
function vSettings(){
  const st=S.settings||{};
  const dark=document.documentElement.classList.contains("dark");
  return head("Settings","How your studio behaves.")+
  `<div class="card"><h3>Display mode</h3><div class="toggle"><button data-theme="light" class="${dark?"":"on"}">☀️ Light</button><button data-theme="dark" class="${dark?"on":""}">🌙 Dark</button></div></div>
  <div class="card" style="margin-top:14px"><h3>Schedule</h3>
   <div class="fmt-row"><span>Launch date</span><b>${fmt(st.launchDate,{month:"short",day:"numeric",year:"numeric"})} <button class="btn sm" data-act="date">Edit</button></b></div>
   <div class="fmt-row"><span>Release day</span><b>${esc(st.releaseDay||"Sunday")}</b></div>
   <div class="fmt-row"><span>Seasons</span><b>Jan–Mar · May–Jul · Sep–Nov</b></div>
   <div class="fmt-row"><span>Breaks</span><b>April · August · December</b></div>
   <div class="fmt-row"><span>Bonus episodes (optional)</span><b>${esc(st.bonusTarget||2)} per year</b></div></div>
  <div class="card" style="margin-top:14px"><h3>Privacy</h3><div class="m" style="color:var(--muted);font-size:14px">This studio is private to your Mina HQ login. Nobody else can open it. Scripts, guest contacts, files and health details are locked to your account.</div></div>
  <div class="card" style="margin-top:14px"><h3>Backup</h3><div class="m" style="color:var(--muted);font-size:14px;margin-bottom:10px">Copies all studio data (seasons, episodes, scripts, sessions, tasks, file list, settings) as text you can paste somewhere safe. Restore replaces matching items with the ones in a backup.</div><div class="toolbar" style="margin:0"><button class="btn primary" data-act="backup">Copy backup</button><button class="btn" data-act="hq-restore">Restore from backup…</button></div></div>`;
}
function vSoon(r){
  const [title,ph,items]=SOON[r];
  return head(title,"")+`<div class="card soon-card"><div class="big">${NAV.find(n=>n[0]===r)[2]}</div><h2 class="ph" style="margin:6px 0">Coming in Phase ${ph}</h2><p class="empty">Here's what this section will do:</p><ul>${items.map(i=>`<li>${esc(i)}</li>`).join("")}</ul></div>`;
}

/* ---------- Phase 3: Guests ---------- */
const G_STAGES=["Potential Guest","Outreach Sent","Interested","Confirmed","Scheduled","Recorded","Published"];
const G_COLORS=["#D9CBBB","#F6D9C6","#F3C7AD","#EDA07C","#E4744C","#C4452B","#8E3420"];
const G_CATS={"Medical Experts":["Endometriosis specialist","Gynecologist","Pelvic floor physical therapist","Pain management professional","Reproductive endocrinologist","Endometriosis researcher"],
 "Mental Health Professionals":["Licensed therapist","Psychologist","Chronic illness counselor","Sex therapist"],
 "Wellness Professionals":["Registered dietitian","Fitness professional","Physical therapist","Sleep specialist"],
 "Community Guests":["Person living with endometriosis","Black women's health advocate","Partner or caregiver","Chronic illness content creator","Nonprofit representative","Women's health entrepreneur"]};
const CONSENT=["Not sent","Sent","Signed","Declined"];
const QUESTIONNAIRE=`Hi [Guest name]!

Thank you so much for agreeing to be on EndoChat. I'm so excited to have you. To help me prep, could you send back the answers below?

1. How should I say your name? Any pronouns you'd like me to use?
2. Your title / how you'd like to be introduced (1–2 sentences):
3. A short bio (3–5 sentences) I can use in show notes:
4. A headshot (square photo works best):
5. Social media handles and website you'd like shared:
6. Top 2–3 things you'd love listeners to walk away with:
7. Any topics you'd prefer NOT to discuss?
8. Is there anything personal (health history, experiences) you're comfortable sharing, and anything you'd like kept off the record?
9. Your availability for recording (dates/times, time zone):
10. Recording setup: will you join remotely? Do you have headphones and a mic?

Quick note: EndoChat episodes are shared publicly. Before we publish, I'll ask you to sign a short guest release. You can ask me to remove or edit anything you shared before the episode goes live.

Thank you!
Mina
EndoChat · Let's Get Endo It`;
let gFilterCat="all", gFilterStage="all", gSearch="", gView="list";
const guestById=id=>S.guests.find(g=>g.id===id);
const guestsFor=epId=>S.guests.filter(g=>g.episodeId===epId);
const gIdx=s=>Math.max(0,G_STAGES.indexOf(s));
const initials=n=>(n||"?").trim().split(/\s+/).map(w=>w[0]).slice(0,2).join("").toUpperCase();
const avatar=(g,size)=>g.headshot?`<img src="${esc(blobUrl(g.headshot))}" data-blob="${esc(g.headshot)}" alt="" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;flex:none;background:var(--blush)" onerror="this.removeAttribute('src')">`:`<div style="width:${size}px;height:${size}px;border-radius:50%;background:var(--blush);color:var(--coral-deep);display:grid;place-items:center;font-family:Poppins;font-weight:700;font-size:${Math.round(size*0.36)}px;flex:none">${esc(initials(g.name))}</div>`;
const gPill=s=>`<span class="pill" style="background:${G_COLORS[gIdx(s)]};color:${gIdx(s)>=3?"#fff":"var(--coral-deep)"}">${esc(s)}</span>`;
function gUpdate(id,data){patchLocal("guests",id,data);return write("guests/"+id,data);}
function setGuestStage(id,stage){gUpdate(id,{stage});render(true);toast(`Stage: ${stage}`);}
function advanceGuests(epId,stage,date){
  guestsFor(epId).forEach(g=>{if(gIdx(g.stage)<G_STAGES.indexOf(stage)){const d={stage};if(date&&stage==="Recorded")d.recordingDate=date;gUpdate(g.id,d);}});
}

function vGuests(){
  let gs=[...S.guests].sort((a,b)=>(a.name||"").localeCompare(b.name||""));
  const counts=G_STAGES.map(s=>S.guests.filter(g=>g.stage===s).length);
  if(gFilterCat!=="all") gs=gs.filter(g=>g.category===gFilterCat);
  if(gFilterStage!=="all") gs=gs.filter(g=>g.stage===gFilterStage);
  const q=gSearch.trim().toLowerCase();
  if(q) gs=gs.filter(g=>[g.name,g.title,g.org,g.expertise,g.subtype].join(" ").toLowerCase().includes(q));
  let html=head("Guests",`${S.guests.length} guest${S.guests.length===1?"":"s"} · ${counts[3]+counts[4]} confirmed or scheduled`,`<div style="display:flex;gap:8px;flex-wrap:wrap"><div class="toggle"><button data-gview="list" class="${gView==="list"?"on":""}">Directory</button><button data-gview="board" class="${gView==="board"?"on":""}">Pipeline</button></div><button class="btn primary sm" data-act="guest-new">＋ New guest</button></div>`);
  html+=`<div class="stack" style="height:10px">${counts.map((c,i)=>c?`<i style="width:${c/Math.max(1,S.guests.length)*100}%;background:${G_COLORS[i]}" title="${G_STAGES[i]}: ${c}"></i>`:"").join("")}</div>
   <div class="legend" style="margin-bottom:14px">${G_STAGES.map((s,i)=>`<span style="--c:${G_COLORS[i]}">${s} ${counts[i]}</span>`).join("")}</div>
   <div class="toolbar"><input class="search" id="gq" placeholder="Search name, title, organization, expertise…" value="${esc(gSearch)}"><select class="search" id="gstage" style="flex:none;min-width:150px"><option value="all">All stages</option>${G_STAGES.map(s=>`<option${s===gFilterStage?" selected":""}>${s}</option>`).join("")}</select></div>
   <div class="toolbar"><button class="chip ${gFilterCat==="all"?"on":""}" data-gcat="all">All</button>${Object.keys(G_CATS).map(c=>`<button class="chip ${gFilterCat===c?"on":""}" data-gcat="${esc(c)}">${esc(c.replace(" Professionals","").replace(" Guests",""))}</button>`).join("")}</div>`;
  if(!S.guests.length) return html+`<div class="card soon-card"><div class="big">🤝</div><h2 class="ph" style="margin:6px 0">No guests yet</h2><p class="empty">Add the people you'd love to interview: specialists, therapists, advocates, fellow endo warriors.</p><button class="btn primary" data-act="guest-new">＋ Add your first guest</button></div>`;
  if(gView==="board") return html+`<div class="m" style="font-size:12.5px;color:var(--muted);margin:0 2px 8px">Drag a card to move it (computer), or open a guest and tap a stage.</div><div class="board">${G_STAGES.map(st=>{const list=gs.filter(g=>g.stage===st);return `<div class="col" data-gcol="${esc(st)}"><h4>${esc(st)}<span>${list.length}</span></h4>${list.map(g=>{const e=epById(g.episodeId);return `<div class="bcard" draggable="true" data-gcard="${g.id}"><div style="display:flex;gap:8px;align-items:center">${avatar(g,28)}<b style="margin:0">${esc(g.name)}</b></div><small style="display:block;margin-top:4px">${esc(g.subtype||g.category||"")}</small>${e?`<small style="display:block">${esc(epLabel(e))}</small>`:""}</div>`;}).join("")}</div>`;}).join("")}</div>`;
  if(!gs.length) return html+`<div class="card"><div class="empty">No guests match those filters.</div></div>`;
  return html+`<div class="card"><div class="list">${gs.map(g=>{const e=epById(g.episodeId);return `<a class="row click" href="#guest-${g.id}" style="text-decoration:none;color:inherit;align-items:center">${avatar(g,40)}<div class="txt"><div class="t">${esc(g.name)}</div><div class="m">${esc([g.title,g.org].filter(Boolean).join(" · ")||g.subtype||g.category||"")}${e?` · ${esc(epLabel(e))}`:""}${g.recordingDate?` · records ${fmt(g.recordingDate,{month:"short",day:"numeric"})}`:""}</div></div>${gPill(g.stage||"Potential Guest")}</a>`;}).join("")}</div></div>`;
}
function bindGBoard(){
  document.querySelectorAll("[data-gcard]").forEach(c=>{c.addEventListener("dragstart",ev=>{ev.dataTransfer.setData("text/plain",c.dataset.gcard);c.classList.add("dragging");});c.addEventListener("dragend",()=>c.classList.remove("dragging"));});
  document.querySelectorAll("[data-gcol]").forEach(col=>{
    col.addEventListener("dragover",ev=>{ev.preventDefault();col.classList.add("over");});
    col.addEventListener("dragleave",()=>col.classList.remove("over"));
    col.addEventListener("drop",ev=>{ev.preventDefault();col.classList.remove("over");const id=ev.dataTransfer.getData("text/plain");const g=guestById(id);if(g&&g.stage!==col.dataset.gcol)setGuestStage(id,col.dataset.gcol);});
  });
}
const gfld=(label,field,val,opts={})=>fld(label,field,val,opts).replace('data-field="','data-gfield="');
function vGuest(id){
  const g=guestById(id); if(!g) return `<div class="card"><div class="empty">Guest not found.</div></div>`;
  const e=epById(g.episodeId);
  const eps=sortEps(S.episodes);
  const subs=G_CATS[g.category]||[];
  const prep=(S.templates&&S.templates.guestPrep)||{};
  return `<a class="back" href="#guests">← Guests</a>
  <div class="ws-head" style="align-items:center">${avatar(g,72)}<div style="flex:1;min-width:200px"><h1>${esc(g.name)}</h1><div class="meta">${esc([g.title,g.org].filter(Boolean).join(" · ")||g.category||"")}</div><div style="margin-top:8px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">${gPill(g.stage||"Potential Guest")}${e?`<a class="pill" href="#ep-${e.id}" style="text-decoration:none">${esc(epLabel(e))}: ${esc(e.title.slice(0,40))}${e.title.length>40?"…":""}</a>`:""}<span class="savechip" id="wsSave"></span></div></div></div>
  <div class="card"><h3>Pipeline stage</h3><div class="toolbar" style="margin:0">${G_STAGES.map((s,i)=>`<button class="chip ${s===g.stage?"on":""}" data-gstage="${esc(s)}">${i<gIdx(g.stage)?"✓ ":""}${esc(s)}</button>`).join("")}</div>
   <div class="m" style="font-size:12.5px;color:var(--muted);margin-top:8px">Moves to Recorded when its episode's recording session is completed, and to Published when the episode's Publish step is checked.</div></div>
  <div class="card" style="margin-top:14px"><h3>Profile</h3>
   <div style="display:flex;gap:14px;align-items:center;margin-bottom:14px">${avatar(g,64)}<div>${assetsApi?`<label class="btn sm" style="cursor:pointer;display:inline-block">${g.headshot?"Change":"Upload"} headshot<input type="file" id="headIn" accept="image/*" hidden></label>`:`<span class="m" style="font-size:13px;color:var(--muted)">Headshot uploads aren't available right now.</span>`}${g.headshot?` <button class="btn sm danger" data-act="head-del">Remove</button>`:""}</div></div>
   ${gfld("Name","name",g.name)}
   <div class="g2">${gfld("Professional title","title",g.title||"",{ph:"e.g. Pelvic floor PT, DPT"})}${gfld("Organization","org",g.org||"")}</div>
   <div class="g2">${gfld("Category","category",g.category||"Community Guests",{type:"select",options:Object.keys(G_CATS)})}${gfld("Type","subtype",g.subtype||subs[0]||"",{type:"select",options:subs})}</div>
   ${gfld("Expertise","expertise",g.expertise||"",{ph:"What they know best"})}
   ${gfld("Biography","bio",g.bio||"",{type:"textarea",ph:"3–5 sentences for show notes"})}</div>
  <div class="card" style="margin-top:14px"><h3>Contact <span class="pill st0" style="margin-left:auto">Private</span></h3>
   <div class="g2">${gfld("Email","email",g.email||"",{type:"email"})}${gfld("Phone","phone",g.phone||"",{type:"tel"})}</div>
   ${gfld("Social media profiles","socials",g.socials||"",{type:"textarea",ph:"One per line: @handle or link"})}</div>
  <div class="card" style="margin-top:14px"><h3>Episode & scheduling</h3>
   <div class="fld"><label>Proposed episode</label><select data-gfield="episodeId"><option value="">Not assigned yet</option>${eps.map(x=>`<option value="${x.id}"${x.id===g.episodeId?" selected":""}>${esc(epLabel(x))}: ${esc(x.title)}</option>`).join("")}</select><div class="hint">${e?`Season ${esc(e.season)} · ${esc((seasonByCode(e.season)||{}).name||"")}`:"Assigning links this guest to the episode's workspace and recording session."}</div></div>
   <div class="g2">${gfld("Recording date","recordingDate",g.recordingDate||"",{type:"date"})}${gfld("Consent / release","consent",g.consent||"Not sent",{type:"select",options:CONSENT,hint:"Don't publish until this says Signed."})}</div></div>
  <div class="card" style="margin-top:14px"><h3>Interview prep</h3>
   ${gfld("Interview questions","questions",g.questions||"",{type:"textarea",tall:true,ph:"One question per line"})}
   <div class="m" style="font-size:12.5px;color:var(--muted);margin-bottom:8px">Add a starter question set:</div>
   <div class="toolbar">${Object.keys(prep).map(k=>`<button class="chip" data-gprep="${esc(k)}">＋ ${esc(k)}</button>`).join("")||`<span class="empty">No question sets saved.</span>`}</div>
   ${gfld("Follow-up notes","followUp",g.followUp||"",{type:"textarea",ph:"Thank-you sent? Links to share? Next steps?"})}</div>
  <div class="card" style="margin-top:14px"><h3>Guest questionnaire</h3><div class="m" style="font-size:13.5px;color:var(--muted);margin-bottom:10px">Copy this and send it from your own email or DMs. Nothing is sent from the Studio.</div>
   <div class="toolbar"><button class="btn primary sm" data-act="q-copy">Copy questionnaire</button>${g.consent==="Not sent"||!g.consent?`<button class="btn sm" data-act="q-sent">Mark release as sent</button>`:""}</div></div>
  <button class="btn danger" style="margin-top:16px" data-act="guest-del">Delete guest</button>`;
}
let gPending={}, gTimer=null, gId=null;
function queueGuest(id,field,val){
  if(gId&&gId!==id) flushGuest();
  gId=id; gPending[field]=val; patchLocal("guests",id,{[field]:val});
  const sv=$("#wsSave"); if(sv){sv.textContent="Saving…";sv.classList.remove("warn");}
  clearTimeout(gTimer); gTimer=setTimeout(flushGuest,900);
}
function flushGuest(){
  clearTimeout(gTimer);
  if(!gId||!Object.keys(gPending).length) return;
  const id=gId, data=gPending; gPending={};
  gUpdate(id,data).then(ok=>{const sv=$("#wsSave");if(sv){sv.textContent=ok?"Saved":"Not saved";sv.classList.toggle("warn",!ok);}});
}
function guestNewSheet(epId){
  openSheet(`<h3>New guest</h3><form><label>Name</label><input id="f_name" required placeholder="Full name">
   <label>Category</label><select id="f_cat">${Object.keys(G_CATS).map(c=>`<option>${esc(c)}</option>`).join("")}</select>
   <label>Proposed episode</label><select id="f_ep"><option value="">Not assigned yet</option>${sortEps(S.episodes).map(x=>`<option value="${x.id}"${x.id===epId?" selected":""}>${esc(epLabel(x))}: ${esc(x.title)}</option>`).join("")}</select>
   <div class="acts"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Create</button></div></form>`,
  s=>s.querySelector("form").addEventListener("submit",async ev=>{
    ev.preventDefault();const name=s.querySelector("#f_name").value.trim();if(!name)return;
    const cat=s.querySelector("#f_cat").value, id="g"+Date.now().toString(36);
    const doc={name,category:cat,subtype:G_CATS[cat][0],stage:"Potential Guest",episodeId:s.querySelector("#f_ep").value,consent:"Not sent",createdAt:new Date().toISOString()};
    S.guests.push(Object.assign({id},doc));
    if(await write("guests/"+id,doc,"set")){closeSheet();location.hash="guest-"+id;}
  }));
}
async function uploadHeadshot(id,file){
  if(!assetsApi||!file) return;
  if(!/^image\//.test(file.type)){toast("Pick an image file");return;}
  toast("Uploading headshot…");
  try{const r=await assetsApi.upload(file);const g=guestById(id);const old=g&&g.headshot;await gUpdate(id,{headshot:r.id});if(old){try{await assetsApi.delete(old);}catch(e){}}toast("Headshot saved");render(true);}
  catch(e){toast(e&&e.code==="too_large"?"That image is over 20 MB":"Couldn't upload the headshot");}
}

/* ---------- Phase 4: Marketing & Launch Center ---------- */
const PLATFORMS=[["instagram","Instagram","IG"],["tiktok","TikTok","TT"],["facebook","Facebook","FB"],["shorts","YouTube Shorts","YS"],["youtube","YouTube","YT"],["podcast","Podcast platforms","🎧"],["email","Email newsletter","✉️"]];
const PCATS=["New episode announcement","Educational takeaway","Episode highlight","Video clip","Audience question / poll","I'm Gonna Say It clip","Behind the scenes","Personal reflection","Upcoming episode teaser","Guest spotlight","Myth vs. fact","Awareness","Campaign","Other"];
const APPROVAL=["Draft","Awaiting approval","Approved"];
const PUBSTAT=["Unscheduled","Scheduled (internal)","Posted (you confirmed)"];
const CAMP_TYPES=["Podcast launch","New season premiere","Endometriosis Awareness Month","Guest interview","Special episode","Community engagement","Podcast anniversary"];
const CAMP_TASKS={"Podcast launch":["Pick launch hashtags","Create trailer post","Schedule countdown posts","Email launch announcement","Share in endo communities"],"New season premiere":["Season trailer or teaser","Season premiere graphic","Announce season theme","Email subscribers"],"Endometriosis Awareness Month":["Plan weekly awareness facts","Wear-yellow / awareness post","Share a listener story (with consent)","Partner with an advocate or org"],"Guest interview":["Meet the Guest graphic","Send guest the share kit","Clip guest's best moment","Tag guest in posts"],"Special episode":["Teaser post","Announcement graphic","Newsletter mention"],"Community engagement":["Weekly question post","Reply to comments","Feature listener questions"],"Podcast anniversary":["Milestone graphic","Thank-you post","Best-of episode roundup"]};
const AI_TYPES=[["ig","Instagram caption","instagram"],["tiktok","TikTok video script","tiktok"],["fb","Facebook post","facebook"],["ytdesc","YouTube description","youtube"],["shorts","YouTube Shorts caption","shorts"],["announce","Podcast episode announcement","podcast"],["newsletter","Email newsletter","email"],["hooks","Promotional hooks (5)","instagram"],["hashtags","Hashtag suggestions","instagram"],["cta","Calls to action (5)","instagram"],["question","Audience question / poll","instagram"],["carousel","Educational carousel (slide text)","instagram"]];
const TONES=["Funny and sassy","Educational","Emotional and validating","Bold and direct","Conversational","Inspirational without toxic positivity"];
const NL_TYPES=["Welcome to EndoChat","New Episode Alert","Monthly EndoChat Roundup","Guest Announcement","Season Premiere","Season Finale","Special Community Update"];
const SEGMENTS=["Launch list","Endo community","Partners & family","Healthcare professionals","Advocates & orgs"];
const DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const PROMO_DEFAULT=[["announce","Episode announcement",1],["clip","Short video clips",2],["carousel","Educational carousel",1],["quote","Quote graphic",1],["igsi","\"I'm Gonna Say It\" clip",1],["question","Audience engagement question",1],["newsletter","Newsletter announcement",1]];
const GFX_TPL=[
 ["newep","New Episode Available","🎧"],["coming","Coming Sunday","📅"],["guest","Meet the Guest","🤝"],["fact","Endo Fact of the Week","💡"],["myth","Myth vs. Fact","🙅🏾‍♀️"],["igsi","\"I'm Gonna Say It\"","🎤"],
 ["quote","Podcast Quote","❝"],["premiere","Season Premiere","🎬"],["finale","Season Finale","🏁"],["mic","Behind the Mic","🎙️"],["question","Listener Question","❓"],["milestone","Podcast Milestone","🏆"]];
const GFX_FORMATS=[["square","Square 1:1",1080,1080],["portrait","Portrait 4:5",1080,1350],["story","Vertical 9:16",1080,1920]];
const PALETTE=[["#FAF3E0","Cream"],["#FFFBF3","Light"],["#E4603C","Coral"],["#C4452B","Deep coral"],["#F0A884","Peach"],["#F7DCC8","Blush"],["#2E2A24","Charcoal"],["#FFFFFF","White"]];
let mTab="home", calView="month", calCursor=null, aiPrefill=null, aiCtl=null, nlTab="letters", sampleApi=null;
const platName=k=>(PLATFORMS.find(p=>p[0]===k)||[k,k,"?"])[1];
const platIc=k=>(PLATFORMS.find(p=>p[0]===k)||[k,k,"?"])[2];
const MKCOLLS=["posts","campaigns","graphics","clips","subscribers","newsletters"];
const mk=()=>(S.marketing||{});
const campById=id=>S.campaigns.find(c=>c.id===id);
const nid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const apCls=a=>a==="Approved"?"sp-ok":a==="Awaiting approval"?"sp-await":"sp-draft";
const pbCls=p=>p==="Posted (you confirmed)"?"sp-pub":p==="Scheduled (internal)"?"sp-int":"sp-draft";
function weekStart(d){const x=new Date(d);x.setDate(x.getDate()-x.getDay());return x;}
function addDays(d,n){const x=new Date(d);x.setDate(x.getDate()+n);return x;}
function postEpTitleChanged(p){const e=epById(p.episodeId);return !!(e&&p.episodeTitleAtWrite&&p.episodeTitleAtWrite!==e.title&&(p.caption||"").includes(p.episodeTitleAtWrite));}
function liveCaption(p){const e=epById(p.episodeId);let c=p.caption||"";if(e){c=c.replace(/\{title\}/g,e.title).replace(/\{release\}/g,e.release?fmt(e.release,{weekday:"long",month:"long",day:"numeric"}):"[release date]").replace(/\{season\}/g,e.season).replace(/\{episode\}/g,"Episode "+e.num);}return c;}
async function mkSave(coll,id,data,isNew){if(isNew){S[coll].push(Object.assign({id},data));}else patchLocal(coll,id,data);return write(coll+"/"+id,data,isNew?"set":"update");}

/* ---- Marketing shell ---- */
function vMarketing(){
  const tabs=[["home","Command Center"],["calendar","Calendar"],["campaigns","Campaigns"],["ai","AI Studio"],["graphics","Graphics"],["clips","Clips"],["newsletter","Newsletter"],["analytics","Analytics"]];
  const body=({home:mkHome,calendar:mkCalendar,campaigns:mkCampaigns,ai:mkAI,graphics:mkGraphics,clips:mkClips,newsletter:mkNewsletter,analytics:mkAnalytics}[mTab]||mkHome)();
  return `<div class="tabs2">${tabs.map(([k,l])=>`<button data-mtab="${k}" class="${mTab===k?"on":""}">${l}</button>`).join("")}</div>${body}`;
}
function postRow(p){
  const e=epById(p.episodeId);
  return `<div class="row click" data-post="${p.id}" style="align-items:center"><div class="plat-ic">${platIc(p.platform)}</div><div class="txt"><div class="t">${esc(p.title||"Untitled post")}</div><div class="m">${p.date?fmt(p.date)+(p.time?" · "+esc(p.time):""):"No date"} · ${esc(platName(p.platform))}${e?" · "+esc(epLabel(e)):""}</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px"><span class="statepill ${apCls(p.approval)}">${esc(p.approval||"Draft")}</span><span class="statepill ${pbCls(p.publishing)}">${esc(p.publishing||"Unscheduled")}</span>${postEpTitleChanged(p)?`<span class="statepill sp-await">Episode renamed</span>`:""}</div></div></div>`;
}
function mkHome(){
  const t=iso(today()), st=S.settings||{}, dl=daysTo(st.launchDate);
  const activeCamp=S.campaigns.filter(c=>c.status!=="Complete").sort((a,b)=>(a.startDate||"9").localeCompare(b.startDate||"9")).find(c=>!c.endDate||c.endDate>=t);
  const nextEp=sortEps(S.episodes).filter(e=>e.release&&e.release>=t).sort((a,b)=>a.release.localeCompare(b.release))[0];
  const upcoming=S.posts.filter(p=>p.date&&p.date>=t&&p.publishing!=="Posted (you confirmed)").sort((a,b)=>(a.date+(a.time||"")).localeCompare(b.date+(b.time||""))).slice(0,5);
  const awaiting=S.posts.filter(p=>p.approval==="Awaiting approval");
  const nlAwait=S.newsletters.filter(n=>n.approval==="Awaiting approval");
  const tasks=[];
  S.episodes.forEach(e=>(e.promo||[]).forEach(it=>{if((it.done||0)<it.qty)tasks.push({t:`${it.label} (${it.done||0}/${it.qty})`,m:epLabel(e),href:"#ep-"+e.id});}));
  S.campaigns.forEach(c=>(c.tasks||[]).forEach(x=>{if(!x.done)tasks.push({t:x.t,m:c.name,href:"#camp-"+c.id});}));
  const posted=S.posts.filter(p=>p.publishing==="Posted (you confirmed)");
  const doneCampTasks=S.campaigns.reduce((a,c)=>a+(c.tasks||[]).filter(x=>x.done).length,0);
  const ws=weekStart(today()), we=addDays(ws,6), wsI=iso(ws), weI=iso(we);
  const wk=S.posts.filter(p=>p.date>=wsI&&p.date<=weI);
  const wkPosted=wk.filter(p=>p.publishing==="Posted (you confirmed)").length;
  const met=S.posts.filter(p=>p.metrics);
  const sum=k=>met.reduce((a,p)=>a+(+((p.metrics||{})[k])||0),0);
  const stat=(l,n,s)=>`<div class="card stat"><div class="lbl">${l}</div><div class="num${/^[0-9—]+$/.test(String(n))?"":" txtnum"}">${n}</div><div class="sub">${s}</div></div>`;
  return head("Marketing Command Center","Plan, create, schedule and track everything EndoChat.")+
  `<div class="qa"><button data-mk="camp-new"><span>🚀</span>New campaign</button><button data-mk="post-new"><span>✍️</span>Draft a post</button><button data-mk="asset-up"><span>⬆️</span>Upload asset</button><button data-mk="post-sched"><span>📅</span>Schedule content</button></div>
  <div class="grid">
   ${stat("Launch countdown",dl>0?dl:dl===0?"Today!":"Live",dl>0?`days to ${fmt(st.launchDate,{month:"short",day:"numeric"})}`:"")}
   ${stat("Next release",nextEp?fmt(nextEp.release,{month:"short",day:"numeric"}):"—",nextEp?esc(epLabel(nextEp)):"No release dates")}
   ${stat("Awaiting approval",awaiting.length+nlAwait.length,`${awaiting.length} post${awaiting.length===1?"":"s"} · ${nlAwait.length} newsletter${nlAwait.length===1?"":"s"}`)}
   ${stat("This week",`${wkPosted}/${wk.length}`,`posts confirmed posted · ${fmt(wsI,{month:"short",day:"numeric"})}–${fmt(weI,{month:"short",day:"numeric"})}`)}
  </div>
  <div class="two-col">
   <div class="card"><h3>📣 Current campaign${activeCamp?`<a class="more" href="#camp-${activeCamp.id}">Open →</a>`:""}</h3>${activeCamp?(()=>{const p=campProgress(activeCamp);return `<div class="t" style="font-family:Poppins;font-weight:600">${esc(activeCamp.name)}</div><div class="m" style="font-size:13px;color:var(--muted)">${esc(activeCamp.type)} · ${activeCamp.startDate?fmt(activeCamp.startDate,{month:"short",day:"numeric"}):"?"} – ${activeCamp.endDate?fmt(activeCamp.endDate,{month:"short",day:"numeric"}):"?"}</div><div class="prog" style="margin:10px 0 4px"><i style="width:${p.pct}%"></i></div><div class="m" style="font-size:12.5px;color:var(--muted)">${p.pct}% · ${p.done}/${p.total} tasks & posts done</div>`;})():`<div class="empty">No active campaign. <a href="#" data-mk="camp-new">Start one</a>.</div>`}</div>
   <div class="card"><h3>✅ Awaiting your approval</h3><div class="list">${awaiting.slice(0,4).map(postRow).join("")||`<div class="empty">Nothing waiting.</div>`}${nlAwait.map(n=>`<div class="row click" data-nl="${n.id}"><div class="plat-ic">✉️</div><div class="txt"><div class="t">${esc(n.subject||n.type)}</div><div class="m">Newsletter · ${esc(n.type)}</div></div></div>`).join("")}</div></div>
  </div>
  <div class="two-col">
   <div class="card"><h3>🗓️ Upcoming posts<a class="more" href="#" data-mtab="calendar">Calendar →</a></h3><div class="list">${upcoming.map(postRow).join("")||`<div class="empty">No posts scheduled.</div>`}</div></div>
   <div class="card"><h3>🧩 Content to create<span class="more" style="color:var(--muted)">${tasks.length}</span></h3><div class="list">${tasks.slice(0,6).map(x=>`<a class="row click" href="${x.href}" style="text-decoration:none;color:inherit"><div class="txt"><div class="t" style="font-weight:500">${esc(x.t)}</div><div class="m">${esc(x.m)}</div></div></a>`).join("")||`<div class="empty">No open content tasks. Generate a promo checklist from a recorded episode's Promo tab.</div>`}</div></div>
  </div>
  <div class="two-col">
   <div class="card"><h3>📈 Social performance <span class="manual-tag">Manual entries</span></h3>${met.length?`<div class="kpi" style="grid-template-columns:repeat(3,1fr)">${[["Reach","reach"],["Engagements","eng"],["Link clicks","clicks"]].map(([l,k])=>`<div class="stat"><div class="lbl">${l}</div><div class="num">${k==="eng"?sum("likes")+sum("comments")+sum("shares")+sum("saves"):sum(k)}</div></div>`).join("")}</div><div class="m" style="font-size:12px;color:var(--muted);margin-top:6px">From ${met.length} post${met.length===1?"":"s"} where you entered numbers. No platform is connected.</div>`:`<div class="empty">No numbers yet. After a post goes live, open it and enter its reach and engagement. Nothing here is estimated or made up.</div>`}</div>
   <div class="card"><h3>🏁 Completed</h3><div class="kpi" style="grid-template-columns:repeat(3,1fr)"><div class="stat"><div class="lbl">Posts posted</div><div class="num">${posted.length}</div></div><div class="stat"><div class="lbl">Campaign tasks</div><div class="num">${doneCampTasks}</div></div><div class="stat"><div class="lbl">Newsletters sent</div><div class="num">${S.newsletters.filter(n=>n.sentAt).length}</div></div></div></div>
  </div>
  <div class="card" style="margin-top:14px"><h3>📅 Next 7 days</h3>${mkWeekStrip(today())}</div>`;
}
function mkWeekStrip(start){
  const days=[...Array(7)].map((_,i)=>addDays(start,i));
  return `<div class="week">${days.map(d=>dayCell(d,false,true)).join("")}</div>`;
}
function dayEvents(di){
  const ev=[];
  S.episodes.forEach(e=>{if(e.release===di)ev.push(`<div class="pchip ev">🚀 ${esc(epLabel(e))}</div>`);});
  S.sessions.forEach(s=>{if(s.date===di)ev.push(`<div class="pchip ev">🎙️ ${esc(s.title||"Recording")}</div>`);});
  return ev.join("");
}
function dayCell(d,out,showName){
  const di=iso(d), ps=S.posts.filter(p=>p.date===di).sort((a,b)=>(a.time||"").localeCompare(b.time||""));
  return `<div class="day${out?" out":""}${di===iso(today())?" today":""}" data-day="${di}"><div class="dn"><span>${showName?DOW[d.getDay()]+" ":""}${d.getDate()}</span><button class="add-day" data-mk="post-on" data-date="${di}" aria-label="Add post">＋</button></div>${dayEvents(di)}${ps.map(p=>`<div class="pchip${p.publishing==="Posted (you confirmed)"?" pub":p.approval==="Approved"?" ap":""}" draggable="true" data-post="${p.id}" title="${esc(platName(p.platform))}: ${esc(p.title)}">${platIc(p.platform)} ${esc(p.title||"Post")}</div>`).join("")}</div>`;
}

/* ---- Calendar ---- */
function mkCalendar(){
  if(!calCursor) calCursor=today();
  const c=calCursor;
  let label, grid;
  if(calView==="month"){
    label=c.toLocaleDateString("en-US",{month:"long",year:"numeric"});
    const first=new Date(c.getFullYear(),c.getMonth(),1), start=weekStart(first);
    const cells=[...Array(42)].map((_,i)=>addDays(start,i));
    grid=`<div class="month">${DOW.map(d=>`<div class="dow">${d}</div>`).join("")}${cells.map(d=>dayCell(d,d.getMonth()!==c.getMonth(),false)).join("")}</div>`;
  } else if(calView==="week"){
    const ws=weekStart(c);label="Week of "+ws.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
    grid=mkWeekStrip(ws);
  } else {
    label="All posts";
    const ps=[...S.posts].sort((a,b)=>((a.date||"9999")+(a.time||"")).localeCompare((b.date||"9999")+(b.time||"")));
    grid=ps.length?`<div class="card"><div class="list">${ps.map(postRow).join("")}</div></div>`:`<div class="card"><div class="empty">No posts yet.</div></div>`;
  }
  return head("Social Media Calendar","Drag posts between days to reschedule (computer). Tap a post to edit.",`<div class="toggle"><button data-calv="month" class="${calView==="month"?"on":""}">Month</button><button data-calv="week" class="${calView==="week"?"on":""}">Week</button><button data-calv="list" class="${calView==="list"?"on":""}">List</button></div>`)+
  `<div class="cal-head">${calView!=="list"?`<button class="iconbtn" data-calnav="-1" aria-label="Previous">‹</button><b>${label}</b><button class="iconbtn" data-calnav="1" aria-label="Next">›</button><button class="btn sm" data-calnav="0">Today</button>`:`<b>${label}</b>`}<span style="flex:1"></span><button class="btn sm" data-mk="weekly">Weekly template</button><button class="btn primary sm" data-mk="post-new">＋ Post</button></div>
  ${grid}
  <div class="legend" style="margin-top:10px"><span style="--c:var(--peach)">Draft / awaiting approval</span><span style="--c:var(--ok)">Approved</span><span style="--c:var(--coral)">Release / recording</span></div>
  <div class="m" style="font-size:12.5px;color:var(--muted);margin-top:6px">"Scheduled (internal)" means it's on your Studio calendar only. The Studio doesn't post anywhere. Mark a post "Posted (you confirmed)" after you publish it yourself.</div>`;
}
function bindCal(){
  document.querySelectorAll(".pchip[data-post]").forEach(c=>{c.addEventListener("dragstart",ev=>{ev.dataTransfer.setData("text/plain",c.dataset.post);});});
  document.querySelectorAll(".day[data-day]").forEach(d=>{
    d.addEventListener("dragover",ev=>{ev.preventDefault();d.classList.add("over");});
    d.addEventListener("dragleave",()=>d.classList.remove("over"));
    d.addEventListener("drop",ev=>{ev.preventDefault();d.classList.remove("over");const id=ev.dataTransfer.getData("text/plain");const p=S.posts.find(x=>x.id===id);if(!p||p.date===d.dataset.day)return;const data={date:d.dataset.day};if(p.publishing==="Unscheduled"||!p.publishing)data.publishing="Scheduled (internal)";mkSave("posts",id,data);toast("Moved to "+fmt(d.dataset.day));render(true);});
  });
}
function postSheet(id,pre){
  const p=id?S.posts.find(x=>x.id===id):Object.assign({platform:"instagram",title:"",caption:"",episodeId:"",campaignId:"",date:"",time:"",category:"New episode announcement",approval:"Draft",publishing:"Unscheduled",media:""},pre||{});
  if(!p) return;
  const e=epById(p.episodeId);
  const media=mediaOptions();
  openSheet(`<h3>${id?"Edit post":"New post"}</h3>${id&&postEpTitleChanged(p)?`<div class="warnchip">⚠️ Episode renamed since this was written. <button class="btn sm" id="fixTitle" type="button">Swap in new title</button></div>`:""}<form>
   <div class="twoi"><div><label>Platform</label><select id="f_platform">${PLATFORMS.map(([k,l])=>`<option value="${k}"${k===p.platform?" selected":""}>${l}</option>`).join("")}</select></div><div><label>Category</label><select id="f_category">${PCATS.map(c=>`<option${c===p.category?" selected":""}>${c}</option>`).join("")}</select></div></div>
   <label>Post title</label><input id="f_title" value="${esc(p.title)}" placeholder="Internal name, e.g. Ep 1 launch announcement">
   <label>Caption <span id="capCount" style="text-transform:none;letter-spacing:0"></span></label><textarea id="f_caption" style="min-height:160px">${esc(p.caption)}</textarea>
   <button type="button" class="btn sm" id="copyCap" style="margin-top:6px">Copy caption (ready to post)</button><div class="m" style="font-size:12px;color:var(--muted);margin-top:4px">Tip: write {title}, {release}, {season} or {episode} and they'll always match the linked episode.</div>
   <div class="twoi"><div><label>Related episode</label><select id="f_episodeId"><option value="">None</option>${sortEps(S.episodes).map(x=>`<option value="${x.id}"${x.id===p.episodeId?" selected":""}>${esc(epLabel(x))}: ${esc(x.title.slice(0,40))}</option>`).join("")}</select></div><div><label>Campaign</label><select id="f_campaignId"><option value="">None</option>${S.campaigns.map(c=>`<option value="${c.id}"${c.id===p.campaignId?" selected":""}>${esc(c.name)}</option>`).join("")}</select></div></div>
   <div class="twoi"><div><label>Date</label><input id="f_date" type="date" value="${esc(p.date)}"></div><div><label>Time</label><input id="f_time" type="time" value="${esc(p.time)}"></div></div>
   <label>Media attachment</label><select id="f_media"><option value="">None</option>${media.map(m=>`<option value="${esc(m.v)}"${m.v===p.media?" selected":""}>${esc(m.l)}</option>`).join("")}</select>
   <div class="twoi"><div><label>Approval</label><select id="f_approval">${APPROVAL.map(a=>`<option${a===p.approval?" selected":""}>${a}</option>`).join("")}</select></div><div><label>Publishing</label><select id="f_publishing">${PUBSTAT.map(a=>`<option${a===p.publishing?" selected":""}>${a}</option>`).join("")}</select></div></div>
   <div id="metricsBox" style="${p.publishing==="Posted (you confirmed)"?"":"display:none"}"><label>Performance <span class="manual-tag" style="text-transform:none">Manual</span></label><div class="twoi">${[["reach","Reach"],["likes","Likes"],["comments","Comments"],["shares","Shares"],["saves","Saves"],["clicks","Link clicks"]].map(([k,l])=>`<div><input id="m_${k}" type="number" min="0" placeholder="${l}" value="${esc((p.metrics||{})[k]??"")}"></div>`).join("")}</div></div>
   <div class="acts">${id?`<button type="button" class="btn danger" data-del>Delete</button>`:""}<button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Save</button></div></form>`,
  s=>{
    const cap=s.querySelector("#f_caption"), cc=s.querySelector("#capCount");
    const upd=()=>{cc.textContent=`(${cap.value.length} chars)`;};cap.addEventListener("input",upd);upd();
    s.querySelector("#f_publishing").addEventListener("change",ev=>{s.querySelector("#metricsBox").style.display=ev.target.value==="Posted (you confirmed)"?"":"none";});
    s.querySelector("#copyCap").onclick=async()=>{const t=liveCaption({caption:cap.value,episodeId:s.querySelector("#f_episodeId").value});try{await navigator.clipboard.writeText(t);toast("Caption copied");}catch(_){toast("Copy was blocked");}};
    const fx=s.querySelector("#fixTitle");if(fx)fx.onclick=()=>{const ep=epById(p.episodeId);cap.value=cap.value.split(p.episodeTitleAtWrite).join(ep.title);p.episodeTitleAtWrite=ep.title;fx.parentNode.remove();upd();};
    const del=s.querySelector("[data-del]");
    if(del) del.addEventListener("click",async()=>{if(!del.dataset.armed){del.dataset.armed="1";del.textContent="Tap again";return;}S.posts=S.posts.filter(x=>x.id!==id);await write("posts/"+id,null,"delete");closeSheet();toast("Post deleted");render(true);});
    s.querySelector("form").addEventListener("submit",async ev=>{
      ev.preventDefault();
      const v=k=>s.querySelector("#f_"+k).value;
      const data={platform:v("platform"),category:v("category"),title:v("title").trim()||"Untitled post",caption:v("caption"),episodeId:v("episodeId"),campaignId:v("campaignId"),date:v("date"),time:v("time"),media:v("media"),approval:v("approval"),publishing:v("publishing")};
      if(data.date&&data.publishing==="Unscheduled") data.publishing="Scheduled (internal)";
      if(!data.date&&data.publishing==="Scheduled (internal)") data.publishing="Unscheduled";
      const ep=epById(data.episodeId); data.episodeTitleAtWrite=(id&&data.episodeId===p.episodeId&&p.episodeTitleAtWrite)?p.episodeTitleAtWrite:(ep?ep.title:"");
      if(data.publishing==="Posted (you confirmed)"){const m={};["reach","likes","comments","shares","saves","clicks"].forEach(k=>{const x=s.querySelector("#m_"+k).value;if(x!=="")m[k]=+x;});if(Object.keys(m).length){m.enteredAt=new Date().toISOString();data.metrics=m;}if(!p.postedAt)data.postedAt=new Date().toISOString();}
      const pid=id||nid("p"); if(!id){data.source=p.source||"manual";data.createdAt=new Date().toISOString();}
      if(await mkSave("posts",pid,data,!id)){closeSheet();toast("Post saved");render(true);}
    });
  });
}
function mediaOptions(){
  const out=[];
  S.files.filter(f=>f.category==="promo"||f.category==="artwork").forEach(f=>out.push({v:"file:"+f.id,l:"📎 "+f.name}));
  S.clips.forEach(c=>out.push({v:"clip:"+c.id,l:"🎬 Clip: "+(c.title||"Untitled")}));
  S.graphics.forEach(g=>out.push({v:"gfx:"+g.id,l:"🎨 Graphic: "+(g.name||g.template)}));
  return out;
}
function weeklySheet(){
  const ws=(mk().weeklySchedule||[]).slice();
  openSheet(`<h3>Weekly posting template</h3><div class="sub">Your default rhythm, starting with Sunday release day. Edit any row, then save, or apply it to a week.</div>
   <div id="wkRows">${DOW.map((d,i)=>{const r=ws[i]||{};return `<div class="wk-row"><div class="d">${d}</div><div class="f"><select data-wk="${i}" data-k="category">${PCATS.map(c=>`<option${c===r.category?" selected":""}>${c}</option>`).join("")}</select><select data-wk="${i}" data-k="platform">${PLATFORMS.map(([k,l])=>`<option value="${k}"${k===r.platform?" selected":""}>${l}</option>`).join("")}</select><input data-wk="${i}" data-k="idea" value="${esc(r.idea||"")}" placeholder="Idea / note"></div></div>`;}).join("")}</div>
   <label>Apply to the week starting (Sunday)</label><input type="date" id="wkStart" value="${iso(weekStart(addDays(today(),7)))}">
   <label>For episode</label><select id="wkEp"><option value="">No specific episode</option>${sortEps(S.episodes).map(x=>`<option value="${x.id}">${esc(epLabel(x))}: ${esc(x.title.slice(0,45))}</option>`).join("")}</select>
   <div class="acts"><button type="button" class="btn" data-cancel>Close</button><button type="button" class="btn" id="wkSave">Save template</button><button type="button" class="btn primary" id="wkApply">Create 7 drafts</button></div>`,
  s=>{
    const read=()=>DOW.map((_,i)=>({category:s.querySelector(`[data-wk="${i}"][data-k="category"]`).value,platform:s.querySelector(`[data-wk="${i}"][data-k="platform"]`).value,idea:s.querySelector(`[data-wk="${i}"][data-k="idea"]`).value.trim()}));
    s.querySelector("#wkSave").onclick=async()=>{const w=read();S.marketing=Object.assign({},mk(),{weeklySchedule:w});if(await write("settings/marketing",{weeklySchedule:w},"update"))toast("Weekly template saved");};
    s.querySelector("#wkApply").onclick=async()=>{
      const w=read(), start=toD(s.querySelector("#wkStart").value), epId=s.querySelector("#wkEp").value;if(!start){toast("Pick a start date");return;}
      const ep=epById(epId);const b=s.querySelector("#wkApply");b.disabled=true;b.textContent="Creating…";
      for(let i=0;i<7;i++){const d=addDays(start,i);const r=w[d.getDay()];const id=nid("p");
        await mkSave("posts",id,{platform:r.platform,category:r.category,title:`${r.category}${ep?" · "+epLabel(ep):""}`,caption:r.idea?`[Draft] ${r.idea}`:"",episodeId:epId,episodeTitleAtWrite:ep?ep.title:"",campaignId:"",date:iso(d),time:"",media:"",approval:"Draft",publishing:"Scheduled (internal)",source:"weekly",createdAt:new Date().toISOString()},true);}
      closeSheet();toast("7 draft posts added to your calendar");mTab="calendar";calView="week";calCursor=start;render(true);
    };
  });
}

/* ---- Campaigns ---- */
function campProgress(c){
  const ps=S.posts.filter(p=>p.campaignId===c.id);
  const tasks=c.tasks||[];
  const total=tasks.length+ps.length, done=tasks.filter(x=>x.done).length+ps.filter(p=>p.publishing==="Posted (you confirmed)").length;
  return {total,done,pct:total?Math.round(done/total*100):0,posts:ps};
}
function mkCampaigns(){
  const cs=[...S.campaigns].sort((a,b)=>(a.startDate||"9").localeCompare(b.startDate||"9"));
  return head("Campaigns",`${cs.length} campaign${cs.length===1?"":"s"}`,`<button class="btn primary sm" data-mk="camp-new">＋ New campaign</button>`)+
   (cs.length?`<div class="sgrid">${cs.map(c=>{const p=campProgress(c);return `<a class="card season" href="#camp-${c.id}" style="text-decoration:none;color:inherit"><div class="code">${esc(c.type)} · ${esc(c.status||"Planning")}</div><div class="nm">${esc(c.name)}</div><div class="fx">${c.startDate?fmt(c.startDate,{month:"short",day:"numeric"}):"No start"} – ${c.endDate?fmt(c.endDate,{month:"short",day:"numeric",year:"numeric"}):"no end"}${c.goal?" · "+esc(c.goal.slice(0,60)):""}</div><div class="prog"><i style="width:${p.pct}%"></i></div><div class="m" style="font-size:12.5px;color:var(--muted)">${p.pct}% · ${p.posts.length} post${p.posts.length===1?"":"s"} · ${(c.tasks||[]).length} tasks</div></a>`;}).join("")}</div>`:`<div class="card soon-card"><div class="big">🚀</div><p class="empty">No campaigns yet.</p><button class="btn primary" data-mk="camp-new">Create your launch campaign</button></div>`);
}
function campNewSheet(epId){
  openSheet(`<h3>New campaign</h3><form><label>Name</label><input id="f_name" required placeholder="e.g. EndoChat Launch">
   <label>Type</label><select id="f_type">${CAMP_TYPES.map(t=>`<option>${t}</option>`).join("")}</select>
   <div class="twoi"><div><label>Start</label><input id="f_start" type="date"></div><div><label>End</label><input id="f_end" type="date"></div></div>
   <label>Goal</label><input id="f_goal" placeholder="e.g. 100 followers and 50 newsletter signups by launch week">
   <div class="m" style="font-size:12.5px;color:var(--muted);margin-top:8px">Starter tasks for the type are added automatically. You can edit them later.</div>
   <div class="acts"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Create</button></div></form>`,
  s=>s.querySelector("form").addEventListener("submit",async ev=>{
    ev.preventDefault();const name=s.querySelector("#f_name").value.trim();if(!name)return;const type=s.querySelector("#f_type").value;const id=nid("c");
    const data={name,type,status:"Planning",startDate:s.querySelector("#f_start").value,endDate:s.querySelector("#f_end").value,goal:s.querySelector("#f_goal").value.trim(),episodeIds:epId?[epId]:[],tasks:(CAMP_TASKS[type]||[]).map(t=>({t,done:false})),results:"",metrics:{},createdAt:new Date().toISOString()};
    if(await mkSave("campaigns",id,data,true)){closeSheet();location.hash="camp-"+id;}
  }));
}
function vCampaign(id){
  const c=campById(id); if(!c) return `<div class="card"><div class="empty">Campaign not found.</div></div>`;
  const p=campProgress(c);
  const cfld=(l,f,v,o)=>fld(l,f,v,o).replace('data-field="','data-cfield="');
  const assets=[...S.graphics.filter(g=>g.campaignId===id).map(g=>({l:"🎨 "+(g.name||g.template),href:"#gfx-"+g.id})),...S.clips.filter(x=>x.campaignId===id).map(x=>({l:"🎬 "+(x.title||"Clip"),clip:x.id})),...S.files.filter(f=>f.campaignId===id).map(f=>({l:"📎 "+f.name,href:f.kind==="link"?f.url:(blobUrl(f.assetId)||"#")}))];
  const m=c.metrics||{};
  return `<a class="back" href="#" data-mtab="campaigns">← Campaigns</a>
  <div class="ws-head"><div style="flex:1;min-width:220px"><div class="pill" style="margin-bottom:6px">${esc(c.type)}</div><h1>${esc(c.name)}</h1><div class="meta">${c.startDate?fmt(c.startDate):"No start"} – ${c.endDate?fmt(c.endDate):"no end"}</div><span class="savechip" id="wsSave"></span></div>
  <div class="ring" style="background:conic-gradient(var(--coral) ${p.pct*3.6}deg,var(--blush-soft) 0)"><div style="width:44px;height:44px;border-radius:50%;background:var(--bg);display:grid;place-items:center">${p.pct}%</div></div></div>
  <div class="card">${cfld("Name","name",c.name)}<div class="g2 g3">${cfld("Type","type",c.type,{type:"select",options:CAMP_TYPES})}${cfld("Start","startDate",c.startDate||"",{type:"date"})}${cfld("End","endDate",c.endDate||"",{type:"date"})}</div>
   <div class="g2">${cfld("Status","status",c.status||"Planning",{type:"select",options:["Planning","Active","Complete"]})}${cfld("Goal","goal",c.goal||"")}</div></div>
  <div class="card" style="margin-top:14px"><h3>🎙️ Related episodes</h3><div class="toolbar">${sortEps(S.episodes).filter(e=>(c.episodeIds||[]).includes(e.id)).map(e=>`<span class="chip on" style="cursor:default">${esc(epLabel(e))} <button data-campep-del="${e.id}" style="border:0;background:none;color:#fff;cursor:pointer;font-weight:800">✕</button></span>`).join("")||`<span class="empty">None yet.</span>`}</div>
   <select class="search" data-campep style="width:100%;margin-top:6px"><option value="">＋ Add an episode…</option>${sortEps(S.episodes).filter(e=>!(c.episodeIds||[]).includes(e.id)).map(e=>`<option value="${e.id}">${esc(epLabel(e))}: ${esc(e.title.slice(0,50))}</option>`).join("")}</select></div>
  <div class="card cl" style="margin-top:14px"><h3>☑️ Tasks<span class="more" style="color:var(--muted)">${(c.tasks||[]).filter(x=>x.done).length}/${(c.tasks||[]).length}</span></h3><div class="list">${(c.tasks||[]).map((x,i)=>`<div class="row ${x.done?"done":""}"><button class="chk ${x.done?"on":""}" data-ctask="${i}" aria-label="Toggle"></button><div class="txt"><div class="t">${esc(x.t)}</div></div><button class="iconbtn" data-ctask-del="${i}" aria-label="Remove">✕</button></div>`).join("")||`<div class="empty">No tasks.</div>`}</div>
   <div class="toolbar" style="margin-top:8px"><input class="search" id="ctaskNew" placeholder="Add a task"><button class="btn sm primary" data-mk="ctask-add">Add</button></div></div>
  <div class="card" style="margin-top:14px"><h3>📣 Posts<button class="btn sm primary" style="margin-left:auto" data-mk="post-camp">＋ Post</button></h3><div class="list">${p.posts.map(postRow).join("")||`<div class="empty">No posts in this campaign yet.</div>`}</div></div>
  <div class="card" style="margin-top:14px"><h3>🎨 Assets</h3><div class="list">${assets.map(a=>a.clip?`<div class="row click" data-clip="${a.clip}"><div class="txt"><div class="t" style="font-weight:500">${esc(a.l)}</div></div></div>`:`<a class="row click" href="${esc(a.href)}" ${a.href.startsWith("#")?"":'target="_blank" rel="noopener"'} style="text-decoration:none;color:inherit"><div class="txt"><div class="t" style="font-weight:500">${esc(a.l)}</div></div></a>`).join("")||`<div class="empty">Graphics, clips and uploads tagged with this campaign show up here.</div>`}</div></div>
  <div class="card" style="margin-top:14px"><h3>📊 Results <span class="manual-tag">Manual</span></h3>
   <div class="g2 g3">${[["reach","Total reach"],["clicks","Link clicks"],["newSubs","New subscribers"]].map(([k,l])=>`<div class="fld"><label>${l}</label><input type="number" min="0" data-cmetric="${k}" value="${esc(m[k]??"")}"></div>`).join("")}</div>
   ${cfld("What worked, what didn't","results",c.results||"",{type:"textarea"})}</div>
  <button class="btn danger" style="margin-top:16px" data-mk="camp-del">Delete campaign</button>`;
}
let cPending={}, cTimer=null, cId=null;
function queueCamp(id,field,val){if(cId&&cId!==id)flushCamp();cId=id;cPending[field]=val;patchLocal("campaigns",id,{[field]:val});const sv=$("#wsSave");if(sv)sv.textContent="Saving…";clearTimeout(cTimer);cTimer=setTimeout(flushCamp,900);}
function flushCamp(){clearTimeout(cTimer);if(!cId||!Object.keys(cPending).length)return;const id=cId,data=cPending;cPending={};write("campaigns/"+id,data).then(ok=>{const sv=$("#wsSave");if(sv)sv.textContent=ok?"Saved":"Not saved";});}
function campUpdate(id,data){patchLocal("campaigns",id,data);write("campaigns/"+id,data);render(true);}

/* ---- AI Studio ---- */
function epContext(e){
  if(!e) return "";
  const sc=scriptOf(e.id), div=document.createElement("div");div.innerHTML=sanitize(sc&&sc.html||"");div.querySelectorAll(".cue").forEach(x=>x.remove());
  const script=(div.textContent||"").replace(/\s+/g," ").trim().slice(0,6000);
  const gs=guestsFor(e.id).map(g=>`${g.name}${g.title?", "+g.title:""}`).join("; ");
  return [`Episode: Season ${e.season}, Episode ${e.num}: "${e.title}"`,e.release?`Release date: ${fmt(e.release,{weekday:"long",month:"long",day:"numeric",year:"numeric"})}`:"",e.description?`Description: ${e.description}`:"",e.objectives?`Objectives: ${e.objectives}`:"",e.talkingPoints?`Talking points: ${e.talkingPoints.slice(0,1500)}`:"",gs?`Guests: ${gs}`:"",script?`Script excerpt: ${script}`:"",e.transcript?`Transcript excerpt: ${e.transcript.slice(0,4000)}`:""].filter(Boolean).join("\n");
}
const VOICE=`You write promotional copy for EndoChat, a podcast about endometriosis hosted by Mina, a Black woman living with Stage 4 endometriosis. Tagline: "Let's Get Endo It." New episodes drop on Sundays.
Brand voice: funny and sassy, warm, honest, occasionally sarcastic, empowering without toxic positivity, educational without sounding clinical, bold and relatable. It should sound like an intelligent, funny friend. Use natural humor and playful sarcasm, with moderate, natural African American Vernacular English where it fits. Never exaggerate cultural expressions, never stereotype Black women, never force slang.
Rules: Use only facts in the episode details given. Do not invent statistics, research findings, quotes, guest details, or personal medical history. Never present diets, supplements or treatments as cures. If the topic is medical, keep claims general and suggest talking with a healthcare provider. Use inclusive language while keeping the focus on women's health and Black women's experiences. Where a link would go, write [link]. Output only the requested copy, ready to edit, with no preamble.`;
const AI_FORMAT={ig:"An Instagram caption: hook line first, 80-150 words, short paragraphs, a call to action, then 8-12 relevant hashtags on the last line.",tiktok:"A TikTok video script for 30-45 seconds: HOOK (first 2 seconds), then beats with on-screen text in [brackets], then a call to action. Then a short caption with 3-5 hashtags.",fb:"A Facebook post, 100-180 words, conversational, ends with a question to spark comments, plus a call to listen.",ytdesc:"A YouTube episode description: 2-sentence summary, 'In this episode' bullet list (4-6 bullets based only on the given details), a placeholder timestamps section with [00:00] markers, a medical disclaimer line, and links placeholders.",shorts:"A YouTube Shorts title (under 60 characters) and caption (under 150 characters) with 3 hashtags.",announce:"A podcast episode announcement for podcast platforms and link-in-bio: a title line, a 2-3 sentence teaser, and a 'Listen now' line.",newsletter:"An email newsletter: Subject line, Preview text, then the body with a greeting, a short personal-voice intro, what the episode covers, a 'Listen now' button label, and a warm sign-off from Mina. Keep it under 250 words.",hooks:"Five different scroll-stopping hooks (one line each), numbered.",hashtags:"Hashtag suggestions grouped as: Core brand (3), Endo community (8), Topic-specific (6), Reach (4). Only real-looking, relevant tags; no spaces inside tags.",cta:"Five different calls to action (one line each), numbered: listen, follow, share, comment, newsletter signup.",question:"Three audience engagement options: one open question, one this-or-that poll (with two answer options), one 'finish the sentence' prompt.",carousel:"An educational carousel of 6-8 slides. Format each as 'Slide N: [headline] — [1-2 short lines]'. Slide 1 is the hook, the last slide is a call to listen. Then a short caption."};
function mkAI(){
  const pre=aiPrefill||{};
  const eps=sortEps(S.episodes);
  const epId=pre.episodeId||(eps[0]&&eps[0].id)||"";
  const type=pre.type||"ig";
  return head("AI Social Media Content Studio","Drafts copy from your episode details, script and transcript. You edit and approve everything.")+
  (sampleApi?"":`<div class="setup" style="margin-bottom:14px"><b>AI writing isn't set up yet.</b><div class="m" style="font-size:13.5px;color:var(--muted);margin-top:4px">It runs on Claude through the private "claude" function in your Mina HQ Supabase project. Follow the Phase 4 setup steps to turn it on. Until then, you can still write posts by hand.</div></div>`)+
  `<div class="two-col" style="margin-top:0"><div class="card">
    <div class="fld"><label>Episode</label><select id="ai_ep">${eps.map(e=>`<option value="${e.id}"${e.id===epId?" selected":""}>${esc(epLabel(e))}: ${esc(e.title.slice(0,50))}</option>`).join("")}</select><div class="hint">Uses the title, description, objectives, talking points, guests, script and transcript you've saved.</div></div>
    <div class="fld"><label>Create</label><select id="ai_type">${AI_TYPES.map(([k,l])=>`<option value="${k}"${k===type?" selected":""}>${l}</option>`).join("")}</select></div>
    <div class="fld"><label>Tone</label><select id="ai_tone">${TONES.map(t=>`<option${t===(pre.tone||"Funny and sassy")?" selected":""}>${t}</option>`).join("")}</select></div>
    <div class="fld"><label>Extra direction (optional)</label><textarea id="ai_note" style="min-height:70px" placeholder="e.g. mention the trailer, keep it under 100 words, speak to partners">${esc(pre.note||"")}</textarea></div>
    <div class="toolbar"><button class="btn primary" data-mk="ai-go" ${sampleApi?"":"disabled"}>✨ Generate</button><button class="btn" data-mk="ai-stop" id="aiStop" style="display:none">Stop</button></div>
   </div>
   <div class="card"><h3>Draft <span class="savechip" id="aiState" style="margin-left:auto"></span></h3>
    <textarea class="ai-out" id="ai_out" placeholder="Your draft appears here. Edit anything before saving.">${esc(pre.text||"")}</textarea>
    <div class="toolbar" style="margin-top:10px"><button class="btn primary sm" data-mk="ai-post">Save as post (awaiting approval)</button><button class="btn sm" data-mk="ai-nl">Save as newsletter draft</button><button class="btn sm" data-mk="ai-copy">Copy</button></div>
    <div class="m" style="font-size:12px;color:var(--muted);margin-top:8px">AI drafts are never published. Saved drafts go to "Awaiting approval" until you approve them.</div></div></div>`;
}
async function aiGenerate(){
  if(!sampleApi) return;
  const ep=epById($("#ai_ep").value), type=$("#ai_type").value, tone=$("#ai_tone").value, note=$("#ai_note").value.trim();
  const tl=(AI_TYPES.find(x=>x[0]===type)||[])[1];
  aiPrefill={episodeId:ep&&ep.id,type,tone,note,text:""};
  const prompt=`${VOICE}\n\nTone for this piece: ${tone}.\nWrite: ${tl}.\nFormat: ${AI_FORMAT[type]}\n${note?`Extra direction from Mina: ${note}\n`:""}\n--- Episode details ---\n${epContext(ep)}`;
  const out=$("#ai_out"), st=$("#aiState"), stop=$("#aiStop");
  out.value="";st.textContent="Thinking…";stop.style.display="";
  aiCtl=new AbortController();
  try{
    const r=await sampleApi(prompt,{signal:aiCtl.signal,cache:false,onText:({text})=>{if($("#ai_out"))$("#ai_out").value=text;aiPrefill.text=text;}});
    if($("#ai_out")){$("#ai_out").value=r.text;aiPrefill.text=r.text;}
    if($("#aiState")) $("#aiState").textContent=(r.truncated?"Cut short: try asking for less":"Draft ready: edit, then save")+(r.provider==="ChatGPT"?" · written by ChatGPT (backup)":"");
  }catch(e){
    const msg={cancelled:"Stopped",not_granted:"The AI function isn't set up yet",sampling_disabled:"The AI function isn't set up yet",rate_limited:"Too many requests: try again in a bit",refused:"Claude declined this request. Try rewording.",session_expired:"Sign in to Mina HQ again"}[e&&e.code]||"Something went wrong. Try again.";
    if($("#ai_out")&&e&&e.text&&e.code!=="refused") $("#ai_out").value=e.text;
    if($("#aiState")) $("#aiState").textContent=msg;
  }finally{if($("#aiStop"))$("#aiStop").style.display="none";aiCtl=null;}
}

/* ---- Graphics ---- */
const GFX_DEFAULTS=(t,e,g)=>{
  const ep=e?`Season ${e.season} · Episode ${e.num}`:"";
  const sn=e?(seasonByCode(e.season)||{}):{};
  return ({
  newep:{kicker:"NEW EPISODE",headline:e?e.title:"Episode title",sub:ep,footer:"Listen now · link in bio",bg:"#E4603C",accent:"#FAF3E0",text:"#FFFFFF"},
  coming:{kicker:"COMING SUNDAY",headline:e?e.title:"Episode title",sub:e&&e.release?fmt(e.release,{weekday:"long",month:"long",day:"numeric"}):ep,footer:"Set a reminder 🔔",bg:"#FAF3E0",accent:"#E4603C",text:"#2E2A24"},
  guest:{kicker:"MEET THE GUEST",headline:g?g.name:"Guest name",sub:g?(g.title||g.subtype||""):"Title",body:e?`On ${epLabel(e)}: ${e.title}`:"",footer:"New episode Sunday",bg:"#2E2A24",accent:"#F0A884",text:"#FAF3E0"},
  fact:{kicker:"ENDO FACT OF THE WEEK",headline:"[Your fact here]",body:"Source: [add your source]",footer:"Save this for later",bg:"#F7DCC8",accent:"#C4452B",text:"#2E2A24"},
  myth:{kicker:"MYTH VS. FACT",myth:"[The myth]",fact:"[The fact + source]",footer:"Let's get endo it",bg:"#FAF3E0",accent:"#E4603C",text:"#2E2A24"},
  igsi:{kicker:"I'M GONNA SAY IT",headline:"[Your hot take]",footer:e?epLabel(e):"EndoChat",bg:"#C4452B",accent:"#FAF3E0",text:"#FFFFFF"},
  quote:{kicker:"",headline:"[Quote from the episode]",sub:"— Mina, EndoChat",footer:e?epLabel(e):"",bg:"#FAF3E0",accent:"#E4603C",text:"#2E2A24"},
  premiere:{kicker:`SEASON ${e?e.season:"1A"} PREMIERE`,headline:sn.name||"Season name",sub:sn.window||"",footer:"Episodes every Sunday",bg:"#E4603C",accent:"#2E2A24",text:"#FFFFFF"},
  finale:{kicker:`SEASON ${e?e.season:"1A"} FINALE`,headline:e?e.title:"Finale episode",sub:"Thank you for rocking with us",footer:"Listen now · link in bio",bg:"#2E2A24",accent:"#E4603C",text:"#FAF3E0"},
  mic:{kicker:"BEHIND THE MIC",headline:"[What's happening behind the scenes]",footer:"EndoChat",bg:"#F7DCC8",accent:"#E4603C",text:"#2E2A24"},
  question:{kicker:"YOU ASKED",headline:"[Listener question]",sub:"Answered on EndoChat",footer:"Send yours · link in bio",bg:"#FAF3E0",accent:"#C4452B",text:"#2E2A24"},
  milestone:{kicker:"THANK YOU",bigNumber:"[#]",headline:"[downloads / episodes / listeners]",footer:"We out here 🎉",bg:"#E4603C",accent:"#FAF3E0",text:"#FFFFFF"}})[t];
};
const GFX_FIELDS={newep:["kicker","headline","sub","footer"],coming:["kicker","headline","sub","footer"],guest:["kicker","headline","sub","body","footer","image"],fact:["kicker","headline","body","footer"],myth:["kicker","myth","fact","footer"],igsi:["kicker","headline","footer"],quote:["headline","sub","footer"],premiere:["kicker","headline","sub","footer"],finale:["kicker","headline","sub","footer"],mic:["kicker","headline","footer","image"],question:["kicker","headline","sub","footer"],milestone:["kicker","bigNumber","headline","footer"]};
const FIELD_LABEL={kicker:"Small label",headline:"Headline",sub:"Subheading",body:"Body text",footer:"Footer",myth:"Myth",fact:"Fact",bigNumber:"Big number",image:"Photo"};
function mkGraphics(){
  const gs=[...S.graphics].sort((a,b)=>(b.updatedAt||"").localeCompare(a.updatedAt||""));
  return head("Branded Graphic Studio","Templates in your colors with your real logo. Export PNG, JPG or PDF.")+
  `<h3 class="ph" style="font-size:15px;margin:0 0 10px">Start from a template</h3><div class="tpl-grid">${GFX_TPL.map(([k,l,ic])=>`<button class="tpl-tile" data-gfx-new="${k}"><span>${ic}</span><b>${esc(l)}</b></button>`).join("")}</div>
  <h3 class="ph" style="font-size:15px;margin:22px 0 10px">Your designs</h3>${gs.length?`<div class="card"><div class="list">${gs.map(g=>{const e=epById(g.episodeId);return `<a class="row click" href="#gfx-${g.id}" style="text-decoration:none;color:inherit;align-items:center"><div class="plat-ic">${(GFX_TPL.find(x=>x[0]===g.template)||[])[2]||"🎨"}</div><div class="txt"><div class="t">${esc(g.name||"Untitled")}</div><div class="m">${esc((GFX_TPL.find(x=>x[0]===g.template)||[])[1]||"")} · ${esc((GFX_FORMATS.find(f=>f[0]===g.format)||[])[1]||"")}${e?" · "+esc(epLabel(e)):""}</div></div></a>`;}).join("")}</div></div>`:`<div class="card"><div class="empty">No designs yet. Pick a template above.</div></div>`}`;
}
async function gfxNew(tpl,epId){
  const e=epById(epId||(aiPrefill&&aiPrefill.episodeId)||"")||sortEps(S.episodes)[0];
  const g=e?guestsFor(e.id)[0]:null;
  const d=GFX_DEFAULTS(tpl,e,g);
  const id=nid("x");
  const data={template:tpl,format:"square",layout:"bold",name:`${(GFX_TPL.find(x=>x[0]===tpl)||[])[1]}${e?" · "+epLabel(e):""}`,episodeId:e?e.id:"",campaignId:"",fields:{kicker:d.kicker||"",headline:d.headline||"",sub:d.sub||"",body:d.body||"",footer:d.footer||"",myth:d.myth||"",fact:d.fact||"",bigNumber:d.bigNumber||""},colors:{bg:d.bg,accent:d.accent,text:d.text},image:g&&g.headshot?g.headshot:"",updatedAt:new Date().toISOString()};
  if(await mkSave("graphics",id,data,true)) location.hash="gfx-"+id;
}
function vGraphic(id){
  const g=S.graphics.find(x=>x.id===id); if(!g) return `<div class="card"><div class="empty">Design not found.</div></div>`;
  const fields=GFX_FIELDS[g.template]||[];
  const sw=(k)=>`<div class="fld"><label>${k==="bg"?"Background":k==="accent"?"Accent":"Text"}</label><div class="swatches">${PALETTE.map(([c,n])=>`<button class="swatch${(g.colors||{})[k]===c?" on":""}" style="background:${c}" data-gcolor="${k}|${c}" title="${n}" aria-label="${n}"></button>`).join("")}<input type="color" data-gcolor-custom="${k}" value="${esc((g.colors||{})[k]||"#000000")}" style="width:34px;height:30px;border:0;background:none;padding:0"></div></div>`;
  return `<a class="back" href="#" data-mtab="graphics">← Graphics</a>
  <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px"><h1 style="font-size:20px;margin:0;flex:1">${esc(g.name)}</h1><span class="savechip" id="gfxSave">Saved</span></div>
  <div class="gfx-layout"><div class="gfx-canvas-wrap"><canvas id="gfxCanvas"></canvas></div>
  <div><div class="card">
   <div class="fld"><label>Design name</label><input data-gx="name" value="${esc(g.name)}"></div>
   <div class="g2"><div class="fld"><label>Format</label><select data-gx="format">${GFX_FORMATS.map(([k,l])=>`<option value="${k}"${k===g.format?" selected":""}>${l}</option>`).join("")}</select></div><div class="fld"><label>Layout</label><select data-gx="layout">${[["bold","Bold"],["minimal","Minimal"],["framed","Framed"]].map(([k,l])=>`<option value="${k}"${k===g.layout?" selected":""}>${l}</option>`).join("")}</select></div></div>
   ${fields.filter(f=>f!=="image").map(f=>`<div class="fld"><label>${FIELD_LABEL[f]}</label>${f==="headline"||f==="body"||f==="myth"||f==="fact"?`<textarea data-gf="${f}" style="min-height:70px">${esc((g.fields||{})[f]||"")}</textarea>`:`<input data-gf="${f}" value="${esc((g.fields||{})[f]||"")}">`}</div>`).join("")}
   ${fields.includes("image")?`<div class="fld"><label>Photo</label>${assetsApi?`<label class="btn sm" style="cursor:pointer;display:inline-block">${g.image?"Change":"Upload"} photo<input type="file" id="gfxImg" accept="image/*" hidden></label>`:`<span class="hint">Photo uploads aren't available right now.</span>`}${g.image?` <button class="btn sm danger" data-mk="gfx-img-del">Remove</button>`:""}</div>`:""}
  </div>
  <div class="card" style="margin-top:14px"><h3>Colors</h3>${sw("bg")}${sw("accent")}${sw("text")}</div>
  <div class="card" style="margin-top:14px"><h3>Links</h3>
   <div class="fld"><label>Episode</label><select data-gx="episodeId"><option value="">None</option>${sortEps(S.episodes).map(x=>`<option value="${x.id}"${x.id===g.episodeId?" selected":""}>${esc(epLabel(x))}: ${esc(x.title.slice(0,40))}</option>`).join("")}</select></div>
   <div class="fld"><label>Campaign</label><select data-gx="campaignId"><option value="">None</option>${S.campaigns.map(c=>`<option value="${c.id}"${c.id===g.campaignId?" selected":""}>${esc(c.name)}</option>`).join("")}</select></div></div>
  <div class="card" style="margin-top:14px"><h3>Export</h3><div class="toolbar"><button class="btn primary sm" data-gexp="png">PNG</button><button class="btn sm" data-gexp="jpg">JPG</button><button class="btn sm" data-gexp="pdf">PDF</button><button class="btn sm" data-mk="gfx-tofiles">Save to episode files</button></div><div class="hint">PNG, JPG and PDF download to your device. "Save to episode files" stores the PNG with the episode so you can attach it to posts.</div></div>
  <button class="btn danger" style="margin-top:16px" data-mk="gfx-del">Delete design</button></div></div>`;
}
const imgCache={};
function loadImg(src){if(!src)return Promise.resolve(null);if(imgCache[src])return imgCache[src];imgCache[src]=new Promise(res=>{const i=new Image();if(/^https?:/i.test(src))i.crossOrigin="anonymous";i.onload=()=>res(i);i.onerror=()=>res(null);i.src=src;});return imgCache[src];}
function wrapLines(ctx,text,maxW){const out=[];String(text||"").split("\n").forEach(par=>{const words=par.split(/\s+/).filter(Boolean);let line="";words.forEach(w=>{const t=line?line+" "+w:w;if(ctx.measureText(t).width>maxW&&line){out.push(line);line=w;}else line=t;});out.push(line);});return out;}
function fitText(ctx,text,maxW,maxH,start,min,weight,family,lh){let size=start;while(size>min){ctx.font=`${weight} ${size}px ${family}`;const lines=wrapLines(ctx,text,maxW);if(lines.length*size*lh<=maxH)return{size,lines};size-=4;}ctx.font=`${weight} ${min}px ${family}`;return{size:min,lines:wrapLines(ctx,text,maxW)};}
async function drawGraphic(g,canvas){
  const fm=GFX_FORMATS.find(f=>f[0]===g.format)||GFX_FORMATS[0], W=fm[2], H=fm[3];
  canvas.width=W;canvas.height=H;
  try{await Promise.all([document.fonts.load("700 60px Poppins"),document.fonts.load("500 40px 'DM Sans'"),document.fonts.load("italic 500 40px 'Playfair Display'")]);}catch(e){}
  const ctx=canvas.getContext("2d"), f=g.fields||{}, c=g.colors||{}, L=g.layout||"bold";
  const P=W*0.08, HF="Poppins, sans-serif", BF="'DM Sans', sans-serif";
  ctx.fillStyle=c.bg||"#FAF3E0";ctx.fillRect(0,0,W,H);
  ctx.globalAlpha=L==="minimal"?0.10:0.18;ctx.strokeStyle=c.accent;ctx.lineWidth=W*0.012;
  ctx.beginPath();ctx.arc(W*0.92,H*0.08,W*0.32,0,Math.PI*2);ctx.stroke();
  if(L!=="minimal"){ctx.beginPath();ctx.arc(W*0.05,H*0.98,W*0.22,0,Math.PI*2);ctx.stroke();}
  ctx.globalAlpha=1;
  if(L==="framed"){ctx.strokeStyle=c.accent;ctx.lineWidth=W*0.014;ctx.strokeRect(W*0.035,W*0.035,W-W*0.07,H-W*0.07);}
  const logo=await loadImg(LOGO), ls=W*0.17;
  if(logo){ctx.save();ctx.beginPath();ctx.arc(P+ls/2,P+ls/2,ls/2,0,Math.PI*2);ctx.closePath();ctx.clip();ctx.drawImage(logo,P,P,ls,ls);ctx.restore();}
  ctx.fillStyle=c.text;ctx.font=`700 ${W*0.034}px ${HF}`;ctx.textBaseline="middle";ctx.fillText("ENDOCHAT",P+ls+W*0.03,P+ls*0.42);
  ctx.font=`500 ${W*0.024}px ${BF}`;ctx.globalAlpha=.85;ctx.fillText((S.settings&&S.settings.tagline)||"Let's Get Endo It",P+ls+W*0.03,P+ls*0.72);ctx.globalAlpha=1;
  ctx.textBaseline="alphabetic";
  let y=P+ls+H*0.07; const maxW=W-P*2, bottom=H-P-W*0.09;
  const t=g.template;
  let img=null; if(g.image&&(GFX_FIELDS[t]||[]).includes("image")) img=await loadImg(await blobUrlAsync(g.image));
  if(f.kicker&&t!=="quote"){ctx.font=`700 ${W*0.032}px ${BF}`;const kw=ctx.measureText(f.kicker).width+W*0.05;ctx.fillStyle=c.accent;const kh=W*0.062;roundRect(ctx,P,y,kw,kh,kh/2);ctx.fill();ctx.fillStyle=c.bg;ctx.textBaseline="middle";ctx.fillText(f.kicker,P+W*0.025,y+kh/2+2);ctx.textBaseline="alphabetic";y+=kh+H*0.04;}
  if(img){const isz=Math.min(W*0.42,(bottom-y)*0.45);ctx.save();ctx.beginPath();ctx.arc(P+isz/2,y+isz/2,isz/2,0,Math.PI*2);ctx.clip();const r=Math.max(isz/img.width,isz/img.height);ctx.drawImage(img,P+isz/2-img.width*r/2,y+isz/2-img.height*r/2,img.width*r,img.height*r);ctx.restore();ctx.strokeStyle=c.accent;ctx.lineWidth=W*0.01;ctx.beginPath();ctx.arc(P+isz/2,y+isz/2,isz/2,0,Math.PI*2);ctx.stroke();y+=isz+H*0.04;}
  if(t==="myth"){
    const bh=(bottom-y-H*0.03)/2;
    [["MYTH",f.myth,c.text,0.08],["FACT",f.fact,c.accent,0.14]].forEach(([lab,txt,col,al],i)=>{const by=y+i*(bh+H*0.03);ctx.fillStyle=col;ctx.globalAlpha=al;roundRect(ctx,P,by,maxW,bh,W*0.03);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle=col;ctx.font=`700 ${W*0.04}px ${HF}`;ctx.fillText(lab+(i?" ✓":" ✗"),P+W*0.04,by+W*0.075);const ft=fitText(ctx,txt,maxW-W*0.08,bh-W*0.13,W*0.06,W*0.03,"600",BF,1.3);ctx.fillStyle=c.text;ft.lines.forEach((l,j)=>ctx.fillText(l,P+W*0.04,by+W*0.075+W*0.05+ft.size*1.05+j*ft.size*1.3));});
  } else {
    if(t==="milestone"&&f.bigNumber){ctx.fillStyle=c.accent;ctx.font=`700 ${W*0.26}px ${HF}`;ctx.fillText(f.bigNumber,P-W*0.01,y+W*0.21);y+=W*0.27;}
    if(t==="quote"){ctx.fillStyle=c.accent;ctx.font=`italic 500 ${W*0.3}px 'Playfair Display', serif`;ctx.fillText("“",P-W*0.02,y+W*0.18);y+=W*0.14;}
    const reserve=(f.sub?W*0.09:0)+(f.body?W*0.16:0);
    const hf=t==="quote"?"italic 500":"700", fam=t==="quote"?"'Playfair Display', serif":HF;
    const ft=fitText(ctx,f.headline,maxW,Math.max(W*0.12,bottom-y-reserve),t==="igsi"||t==="quote"?W*0.1:W*0.095,W*0.045,hf,fam,1.12);
    ctx.fillStyle=c.text;ft.lines.forEach((l,j)=>ctx.fillText(l,P,y+ft.size+j*ft.size*1.12));y+=ft.size+(ft.lines.length-1)*ft.size*1.12+H*0.03;
    if(f.sub){ctx.fillStyle=t==="quote"?c.accent:c.text;ctx.globalAlpha=t==="quote"?1:.9;ctx.font=`600 ${W*0.04}px ${BF}`;wrapLines(ctx,f.sub,maxW).slice(0,2).forEach((l,j)=>ctx.fillText(l,P,y+W*0.04+j*W*0.05));ctx.globalAlpha=1;y+=W*0.1;}
    if(f.body){ctx.fillStyle=c.text;ctx.globalAlpha=.85;ctx.font=`500 ${W*0.034}px ${BF}`;wrapLines(ctx,f.body,maxW).slice(0,4).forEach((l,j)=>ctx.fillText(l,P,y+W*0.034+j*W*0.046));ctx.globalAlpha=1;}
  }
  ctx.fillStyle=c.accent;ctx.fillRect(P,H-P-W*0.075,W*0.08,W*0.008);
  if(f.footer){ctx.fillStyle=c.text;ctx.font=`700 ${W*0.032}px ${BF}`;ctx.fillText(f.footer,P,H-P-W*0.02);}
  ctx.font=`600 ${W*0.026}px ${BF}`;ctx.globalAlpha=.75;ctx.textAlign="right";ctx.fillText("New episodes Sundays",W-P,H-P-W*0.02);ctx.textAlign="left";ctx.globalAlpha=1;
}
function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
let gfxTimer=null, gfxDrawing=0;
function redrawGfx(id){const g=S.graphics.find(x=>x.id===id),cv=$("#gfxCanvas");if(g&&cv){const n=++gfxDrawing;const tmp=document.createElement("canvas");drawGraphic(g,tmp).then(()=>{if(n!==gfxDrawing||!$("#gfxCanvas"))return;cv.width=tmp.width;cv.height=tmp.height;cv.getContext("2d").drawImage(tmp,0,0);});}}
function queueGfx(id,data){
  const g=S.graphics.find(x=>x.id===id);if(!g)return;Object.assign(g,data,{updatedAt:new Date().toISOString()});
  redrawGfx(id);const sv=$("#gfxSave");if(sv)sv.textContent="Saving…";
  clearTimeout(gfxTimer);gfxTimer=setTimeout(()=>{const{id:_,...rest}=g;write("graphics/"+id,rest,"set").then(ok=>{const s2=$("#gfxSave");if(s2)s2.textContent=ok?"Saved":"Not saved";});},900);
}
async function gfxBlob(g,type){const cv=document.createElement("canvas");await drawGraphic(g,cv);return new Promise(res=>cv.toBlob(b=>res({blob:b,cv}),type==="jpg"?"image/jpeg":"image/png",0.92));}
async function gfxExport(id,kind){
  const g=S.graphics.find(x=>x.id===id);if(!g)return;
  if(!downloadsApi){toast("Downloads aren't available right now.");return;}
  const base=(g.name||"EndoChat-graphic").replace(/[^A-Za-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60);
  try{
    let data,ext=kind;
    if(kind==="pdf"){const lib=await loadJsPdf();const {cv}=await gfxBlob(g,"png");const doc=new lib.jsPDF({unit:"px",format:[cv.width,cv.height],orientation:cv.width>cv.height?"l":"p",hotfixes:["px_scaling"]});doc.addImage(cv.toDataURL("image/jpeg",0.92),"JPEG",0,0,cv.width,cv.height);data=doc.output("blob");}
    else data=(await gfxBlob(g,kind)).blob;
    const r=await downloadsApi.save({filename:`${base}.${ext}`,data});toast(r&&r.status==="delivered"?"Sent":"Saved");
  }catch(e){toast(e&&e.code==="declined"?"Download cancelled":"Export didn't work here");}
}

/* ---- Clips ---- */
const CLIP_EDIT=["Not started","Editing","Ready"];
const CLIP_PUB=["Not posted","Scheduled (internal)","Posted (you confirmed)"];
function mkClips(){
  const cs=[...S.clips].sort((a,b)=>(a.episodeId||"").localeCompare(b.episodeId||"")||(a.start||"").localeCompare(b.start||""));
  return head("Clip & Reel Planner","Plan short-form clips by timestamp, then upload the finished video.",`<button class="btn primary sm" data-mk="clip-new">＋ New clip</button>`)+
  `<div class="note">The Studio doesn't cut or edit video. Mark start and end times here, edit the clip in CapCut or Descript, then upload the finished file (MP4/WebM up to 20 MB) or paste a link.</div>`+
  (cs.length?`<div class="card"><div class="list">${cs.map(c=>{const e=epById(c.episodeId);return `<div class="row click" data-clip="${c.id}" style="align-items:center"><div class="plat-ic">🎬</div><div class="txt"><div class="t">${esc(c.title||"Untitled clip")}</div><div class="m">${e?esc(epLabel(e))+" · ":""}${esc(c.start||"?")}–${esc(c.end||"?")} · ${esc(platName(c.platform))}${c.videoAsset||c.videoLink?" · 📎 video":""}</div><div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap"><span class="statepill ${c.editing==="Ready"?"sp-ok":c.editing==="Editing"?"sp-await":"sp-draft"}">${esc(c.editing||"Not started")}</span><span class="statepill ${pbCls(c.publishing==="Not posted"?"Unscheduled":c.publishing)}">${esc(c.publishing||"Not posted")}</span></div></div></div>`;}).join("")}</div></div>`:`<div class="card"><div class="empty">No clips planned yet.</div></div>`);
}
function clipSheet(id,pre){
  const c=id?S.clips.find(x=>x.id===id):Object.assign({episodeId:"",title:"",start:"",end:"",quote:"",hook:"",caption:"",platform:"instagram",editing:"Not started",publishing:"Not posted",videoAsset:"",videoLink:"",campaignId:""},pre||{});
  if(!c) return;
  openSheet(`<h3>${id?"Edit clip":"New clip"}</h3><form>
   <label>Related episode</label><select id="f_episodeId"><option value="">None</option>${sortEps(S.episodes).map(x=>`<option value="${x.id}"${x.id===c.episodeId?" selected":""}>${esc(epLabel(x))}: ${esc(x.title.slice(0,45))}</option>`).join("")}</select>
   <label>Clip title</label><input id="f_title" value="${esc(c.title)}" placeholder="e.g. 'Severe pain is NOT normal'">
   <div class="twoi"><div><label>Start</label><input id="f_start" value="${esc(c.start)}" placeholder="12:34"></div><div><label>End</label><input id="f_end" value="${esc(c.end)}" placeholder="13:20"></div></div>
   <label>Key quote</label><textarea id="f_quote" style="min-height:60px">${esc(c.quote)}</textarea>
   <label>Suggested hook</label><input id="f_hook" value="${esc(c.hook)}">
   <label>Caption</label><textarea id="f_caption" style="min-height:80px">${esc(c.caption)}</textarea>
   <div class="twoi"><div><label>Target platform</label><select id="f_platform">${PLATFORMS.filter(p=>!["email","podcast"].includes(p[0])).map(([k,l])=>`<option value="${k}"${k===c.platform?" selected":""}>${l}</option>`).join("")}</select></div><div><label>Campaign</label><select id="f_campaignId"><option value="">None</option>${S.campaigns.map(x=>`<option value="${x.id}"${x.id===c.campaignId?" selected":""}>${esc(x.name)}</option>`).join("")}</select></div></div>
   <div class="twoi"><div><label>Editing</label><select id="f_editing">${CLIP_EDIT.map(x=>`<option${x===c.editing?" selected":""}>${x}</option>`).join("")}</select></div><div><label>Publishing</label><select id="f_publishing">${CLIP_PUB.map(x=>`<option${x===c.publishing?" selected":""}>${x}</option>`).join("")}</select></div></div>
   <label>Video file</label>${c.videoAsset?`<div class="m" style="font-size:13px"><a href="#" data-openblob="${esc(c.videoAsset)}">📎 ${esc(c.videoName||"Uploaded video")}</a></div>`:""}
   ${assetsApi?`<input type="file" id="f_video" accept="video/mp4,video/webm">`:`<div class="hint">Uploads aren't available right now. You can paste a link instead.</div>`}
   <input id="f_videoLink" type="url" value="${esc(c.videoLink)}" placeholder="…or paste a link (Drive, Dropbox)" style="margin-top:6px">
   <div class="acts">${id?`<button type="button" class="btn danger" data-del>Delete</button>`:""}<button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Save</button></div></form>`,
  s=>{
    const del=s.querySelector("[data-del]");
    if(del) del.addEventListener("click",async()=>{if(!del.dataset.armed){del.dataset.armed="1";del.textContent="Tap again";return;}if(c.videoAsset&&assetsApi){try{await assetsApi.delete(c.videoAsset);}catch(e){}}S.clips=S.clips.filter(x=>x.id!==id);await write("clips/"+id,null,"delete");closeSheet();toast("Clip deleted");render(true);});
    s.querySelector("form").addEventListener("submit",async ev=>{
      ev.preventDefault();const v=k=>s.querySelector("#f_"+k).value;
      const data={episodeId:v("episodeId"),title:v("title").trim()||"Untitled clip",start:v("start").trim(),end:v("end").trim(),quote:v("quote"),hook:v("hook"),caption:v("caption"),platform:v("platform"),campaignId:v("campaignId"),editing:v("editing"),publishing:v("publishing"),videoLink:v("videoLink").trim()};
      const fileIn=s.querySelector("#f_video");
      if(fileIn&&fileIn.files[0]){const f=fileIn.files[0];const b=s.querySelector(".btn.primary");b.textContent="Uploading…";b.disabled=true;try{const r=await assetsApi.upload(f,{type:/webm$/i.test(f.name)?"video/webm":"video/mp4"});if(c.videoAsset){try{await assetsApi.delete(c.videoAsset);}catch(e){}}data.videoAsset=r.id;data.videoName=f.name;}catch(e){toast(e&&e.code==="too_large"?"Video is over 20 MB: paste a link instead":"Couldn't upload the video");b.textContent="Save";b.disabled=false;return;}}
      const cid=id||nid("k");
      if(await mkSave("clips",cid,data,!id)){closeSheet();toast("Clip saved");render(true);}
    });
  });
}

/* ---- Newsletter ---- */
const NL_BODY={"Welcome to EndoChat":"<p>Hey hey, and welcome to EndoChat! 💛</p><p>[Why you started EndoChat, in your words.]</p><p>Here's what to expect: new episodes every Sunday, real talk about endo, and a community that gets it.</p><p><b>Start here:</b> [link to Episode 1]</p><p>Let's get endo it,<br>Mina</p>","New Episode Alert":"<p>Hey friend,</p><p>A new episode just dropped: <b>{title}</b>.</p><p>[2–3 sentences on what it covers and why it matters.]</p><p><b>Listen now:</b> [link]</p><p>Talk soon,<br>Mina</p>","Monthly EndoChat Roundup":"<p>Hey friend, here's your monthly EndoChat roundup.</p><h3>This month's episodes</h3><p>[Episode list + one line each]</p><h3>Community corner</h3><p>[Listener question or shoutout, with consent]</p><h3>Coming up</h3><p>[Next month's theme]</p><p>Mina</p>","Guest Announcement":"<p>Y'all, I'm so excited about this one.</p><p>[Guest name] joins me on <b>{title}</b>.</p><p>[Who they are and what we get into.]</p><p>Drops {release}.</p><p>Mina</p>","Season Premiere":"<p>Season [X] is HERE.</p><p>[Season theme and what's coming.]</p><p>First episode: <b>{title}</b>, out {release}.</p><p>Mina</p>","Season Finale":"<p>We made it to the finale!</p><p><b>{title}</b> wraps up the season. [What it means to you.]</p><p>Thank you for listening, sharing, and showing up.</p><p>Mina</p>","Special Community Update":"<p>Hey friend,</p><p>[Your update.]</p><p>Mina</p>"};
function mkNewsletter(){
  const tabs=`<div class="tabs2"><button data-nltab="letters" class="${nlTab==="letters"?"on":""}">Newsletters</button><button data-nltab="subs" class="${nlTab==="subs"?"on":""}">Subscribers</button><button data-nltab="setup" class="${nlTab==="setup"?"on":""}">Signup & sending</button></div>`;
  const svc=mk().emailService;
  let body="";
  if(nlTab==="letters"){
    const ls=[...S.newsletters].sort((a,b)=>(b.date||b.createdAt||"").localeCompare(a.date||a.createdAt||""));
    const sent=ls.filter(n=>n.sentAt);
    body=`<div class="toolbar">${NL_TYPES.map(t=>`<button class="chip" data-nl-new="${esc(t)}">＋ ${esc(t)}</button>`).join("")}</div>
     <div class="card"><h3>Drafts & scheduled</h3><div class="list">${ls.filter(n=>!n.sentAt).map(n=>nlRow(n)).join("")||`<div class="empty">No drafts. Start one from a template above.</div>`}</div></div>
     <div class="card" style="margin-top:14px"><h3>Send history</h3><div class="list">${sent.map(n=>nlRow(n)).join("")||`<div class="empty">Nothing sent yet.</div>`}</div></div>`;
  }
  if(nlTab==="subs"){
    const subs=[...S.subscribers].sort((a,b)=>(b.addedAt||"").localeCompare(a.addedAt||""));
    const active=subs.filter(x=>x.status!=="unsubscribed");
    body=`<div class="kpi"><div class="card stat"><div class="lbl">Subscribed</div><div class="num">${active.length}</div></div>${SEGMENTS.slice(0,3).map(sg=>`<div class="card stat"><div class="lbl">${esc(sg)}</div><div class="num">${active.filter(x=>(x.segments||[]).includes(sg)).length}</div></div>`).join("")}</div>
     <div class="toolbar" style="margin-top:14px"><button class="btn primary sm" data-mk="sub-new">＋ Add subscriber</button><button class="btn sm" data-mk="sub-import">Paste a list</button><button class="btn sm" data-mk="sub-copy">Copy emails</button></div>
     <div class="card"><div class="list">${subs.map(x=>`<div class="row" style="align-items:center"><div class="txt"><div class="t" style="${x.status==="unsubscribed"?"text-decoration:line-through;color:var(--muted)":""}">${esc(x.email)}</div><div class="m">${esc(x.name||"")}${x.name?" · ":""}${(x.segments||[]).map(esc).join(", ")||"No segment"} · consent ${x.consent&&x.consent.date?fmt(x.consent.date.slice(0,10),{month:"short",day:"numeric",year:"numeric"}):"?"} (${esc(x.consent&&x.consent.source||"")})</div></div>${x.status==="unsubscribed"?`<span class="statepill sp-draft">Unsubscribed</span>`:`<button class="btn sm" data-unsub="${x.id}">Unsubscribe</button>`}<button class="iconbtn" data-sub-del="${x.id}" aria-label="Delete">🗑</button></div>`).join("")||`<div class="empty">No subscribers yet. Only add people who said yes to EndoChat emails.</div>`}</div></div>`;
  }
  if(nlTab==="setup"){
    body=`<div class="setup"><h3 style="margin-top:0">✉️ Email sending: ${svc?`<span class="pill ok">${esc(svc)}</span>`:`<span class="pill st0">Not connected</span>`}</h3>
     <div class="m" style="font-size:14px;color:var(--muted)">The Studio can't send email yet. Sending turns on only after a real email service is connected, so nothing is faked. Until then:</div>
     <ol style="font-size:14px;margin:8px 0 0;padding-left:20px"><li>Write and approve newsletters here.</li><li>Tap <b>Copy text</b> or <b>Copy HTML</b> and paste into your email tool (Mailchimp, Kit/ConvertKit, Flodesk, MailerLite).</li><li>After you send it there, tap <b>Log as sent</b> so it shows in your send history.</li></ol>
     <div class="m" style="font-size:13px;color:var(--muted);margin-top:10px">Want sending built in? Tell me which service you use, and we can look at connecting it in a later phase.</div></div>
     <div class="card" style="margin-top:14px"><h3>Adding subscribers</h3><div class="m" style="font-size:13.5px;color:var(--muted)">There's no public signup form, since the Studio is private. Add people under Subscribers (consent required), or use your email tool's own signup form and paste the list in. Every email you copy out includes an unsubscribe line.</div></div>`;
  }
  return head("Email & Newsletter Center","Write, approve and track newsletters.")+tabs+body;
}
function nlRow(n){return `<div class="row click" data-nl="${n.id}"><div class="plat-ic">✉️</div><div class="txt"><div class="t">${esc(n.subject||"(no subject)")}</div><div class="m">${esc(n.type)} · ${n.sentAt?"Sent "+fmt(n.sentAt.slice(0,10)):n.date?"Planned "+fmt(n.date):"No date"} · ${esc(n.segment||"All subscribers")}${n.metrics&&(n.metrics.opens!=null)?` · ${n.metrics.opens} opens`:""}</div></div><span class="statepill ${n.sentAt?"sp-pub":apCls(n.approval)}">${n.sentAt?"Sent (logged)":esc(n.approval||"Draft")}</span></div>`;}
function nlFill(html,ep){if(!ep)return html;return html.replace(/\{title\}/g,esc(ep.title)).replace(/\{release\}/g,ep.release?fmt(ep.release,{weekday:"long",month:"long",day:"numeric"}):"[release date]");}
async function nlNew(type,epId,text){
  const ep=epById(epId)||sortEps(S.episodes).find(e=>e.release&&e.release>=iso(today()));
  const id=nid("n");
  let body=nlFill(NL_BODY[type]||"<p></p>",ep), subject=type==="New Episode Alert"&&ep?`New episode: ${ep.title}`:type;
  if(text){const m=text.match(/^\s*\**subject( line)?\**:\s*(.+)$/im);if(m)subject=m[2].replace(/\*+/g,"").trim();body=text.replace(/^\s*\**(subject( line)?|preview( text)?)\**:.*$/gim,"").trim().split(/\n{2,}/).map(p=>`<p>${esc(p).replace(/\n/g,"<br>")}</p>`).join("");}
  const data={type,subject,preheader:"",body,segment:"",episodeId:ep?ep.id:"",date:"",approval:text?"Awaiting approval":"Draft",createdAt:new Date().toISOString()};
  if(await mkSave("newsletters",id,data,true)){nlSheet(id);}
}
function nlSheet(id){
  const n=S.newsletters.find(x=>x.id===id);if(!n)return;
  const segCount=sg=>S.subscribers.filter(x=>x.status!=="unsubscribed"&&(!sg||(x.segments||[]).includes(sg))).length;
  openSheet(`<h3>${esc(n.type)}</h3><form>
   <label>Subject</label><input id="f_subject" value="${esc(n.subject)}">
   <label>Preview text</label><input id="f_preheader" value="${esc(n.preheader||"")}" placeholder="Shows next to the subject in inboxes">
   <label>Body</label><div class="ed-bar" style="margin-bottom:6px"><div class="grp"><button type="button" class="tb" data-nlcmd="bold"><b>B</b></button><button type="button" class="tb" data-nlcmd="italic"><i>I</i></button><button type="button" class="tb" data-nlblock="h3">Heading</button><button type="button" class="tb" data-nlblock="p">Text</button><button type="button" class="tb" data-nlcmd="insertUnorderedList">• List</button></div></div>
   <div class="mini-ed" id="nlBody" contenteditable="true" style="min-height:200px">${sanitize(n.body||"")}</div>
   <div class="twoi"><div><label>Audience</label><select id="f_segment"><option value="">All subscribers (${segCount("")})</option>${SEGMENTS.map(sg=>`<option${sg===n.segment?" selected":""} value="${esc(sg)}">${esc(sg)} (${segCount(sg)})</option>`).join("")}</select></div><div><label>Planned date</label><input id="f_date" type="date" value="${esc(n.date||"")}"></div></div>
   <div class="twoi"><div><label>Related episode</label><select id="f_episodeId"><option value="">None</option>${sortEps(S.episodes).map(x=>`<option value="${x.id}"${x.id===n.episodeId?" selected":""}>${esc(epLabel(x))}</option>`).join("")}</select></div><div><label>Approval</label><select id="f_approval">${APPROVAL.map(a=>`<option${a===n.approval?" selected":""}>${a}</option>`).join("")}</select></div></div>
   ${n.sentAt?`<label>Engagement <span class="manual-tag" style="text-transform:none">Manual, from your email tool</span></label><div class="twoi"><input id="m_opens" type="number" min="0" placeholder="Opens" value="${esc((n.metrics||{}).opens??"")}"><input id="m_clicks" type="number" min="0" placeholder="Clicks" value="${esc((n.metrics||{}).clicks??"")}"></div>`:""}
   <div class="toolbar" style="margin-top:12px"><button type="button" class="btn sm" id="nlCopyT">Copy text</button><button type="button" class="btn sm" id="nlCopyH">Copy HTML</button><button type="button" class="btn sm" id="nlSend" disabled title="Connect an email service first">Send (not connected)</button>${n.sentAt?"":`<button type="button" class="btn sm" id="nlLog">Log as sent</button>`}</div>
   <div class="acts"><button type="button" class="btn danger" data-del>Delete</button><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Save</button></div></form>`,
  s=>{
    const ed=s.querySelector("#nlBody");
    s.querySelectorAll("[data-nlcmd]").forEach(b=>{b.onmousedown=e=>e.preventDefault();b.onclick=()=>document.execCommand(b.dataset.nlcmd);});
    s.querySelectorAll("[data-nlblock]").forEach(b=>{b.onmousedown=e=>e.preventDefault();b.onclick=()=>document.execCommand("formatBlock",false,b.dataset.nlblock);});
    const html=()=>`<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#2E2A24;line-height:1.6">${ed.innerHTML}<hr style="border:0;border-top:1px solid #EBDCCB;margin:24px 0"><p style="font-size:12px;color:#7C6C60">You're getting this because you signed up for EndoChat emails. EndoChat shares information and community, not medical advice. <a href="[unsubscribe link]">Unsubscribe</a></p></div>`;
    const copy=async(t,l)=>{try{await navigator.clipboard.writeText(t);toast(l+" copied");}catch(e){toast("Copy was blocked");}};
    s.querySelector("#nlCopyT").onclick=()=>copy(`Subject: ${s.querySelector("#f_subject").value}\n\n${ed.innerText}\n\n---\nYou're getting this because you signed up for EndoChat emails. Unsubscribe: [unsubscribe link]`,"Text");
    s.querySelector("#nlCopyH").onclick=()=>copy(html(),"HTML");
    const lg=s.querySelector("#nlLog");if(lg)lg.onclick=async()=>{if(!lg.dataset.armed){lg.dataset.armed="1";lg.textContent="Tap again: only if you sent it from your email tool";return;}await mkSave("newsletters",id,{sentAt:new Date().toISOString(),approval:"Approved"});closeSheet();toast("Logged in send history");render(true);};
    const del=s.querySelector("[data-del]");del.onclick=async()=>{if(!del.dataset.armed){del.dataset.armed="1";del.textContent="Tap again";return;}S.newsletters=S.newsletters.filter(x=>x.id!==id);await write("newsletters/"+id,null,"delete");closeSheet();render(true);};
    s.querySelector("form").addEventListener("submit",async ev=>{ev.preventDefault();const v=k=>s.querySelector("#f_"+k).value;
      const data={subject:v("subject"),preheader:v("preheader"),body:ed.innerHTML,segment:v("segment"),date:v("date"),episodeId:v("episodeId"),approval:v("approval")};
      if(n.sentAt){const m={};["opens","clicks"].forEach(k=>{const x=s.querySelector("#m_"+k).value;if(x!=="")m[k]=+x;});data.metrics=m;}
      if(await mkSave("newsletters",id,data)){closeSheet();toast("Newsletter saved");render(true);}});
  });
}
function subSheet(){
  openSheet(`<h3>Add subscriber</h3><form><label>Email</label><input id="f_email" type="email" required><label>First name</label><input id="f_name">
   <label>Segments</label><div>${SEGMENTS.map(sg=>`<label class="pick" style="text-transform:none;letter-spacing:0;font-size:14px;color:var(--ink);margin:0"><input type="checkbox" value="${esc(sg)}"> ${esc(sg)}</label>`).join("")}</div>
   <label>How did they sign up?</label><input id="f_source" placeholder="e.g. in person, Instagram DM, event">
   <label class="pick" style="text-transform:none;letter-spacing:0;font-size:14px;color:var(--ink);margin-top:10px"><input type="checkbox" id="f_consent"> They said yes to receiving EndoChat emails</label>
   <div class="acts"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Add</button></div></form>`,
  s=>s.querySelector("form").addEventListener("submit",async ev=>{ev.preventDefault();
    const email=s.querySelector("#f_email").value.trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){toast("Check the email address");return;}
    if(!s.querySelector("#f_consent").checked){toast("Consent is required to add someone");return;}
    if(S.subscribers.some(x=>x.email===email&&x.status!=="unsubscribed")){toast("Already subscribed");return;}
    const data={email,name:s.querySelector("#f_name").value.trim(),segments:[...s.querySelectorAll(".pick input[value]:checked")].map(x=>x.value),status:"subscribed",consent:{given:true,date:new Date().toISOString(),source:s.querySelector("#f_source").value.trim()||"Added manually"},addedAt:new Date().toISOString()};
    if(await mkSave("subscribers",nid("u"),data,true)){closeSheet();toast("Subscriber added");render(true);}
  }));
}
function subImportSheet(){
  openSheet(`<h3>Paste a list</h3><div class="sub">One email per line (or "email, name"). Only people who agreed to EndoChat emails.</div><form><textarea id="f_list" style="min-height:160px" placeholder="jane@example.com, Jane"></textarea>
   <label>Segment</label><select id="f_seg"><option value="">None</option>${SEGMENTS.map(sg=>`<option>${esc(sg)}</option>`).join("")}</select><label>Source</label><input id="f_source" placeholder="e.g. launch party sign-in sheet">
   <label class="pick" style="text-transform:none;letter-spacing:0;font-size:14px;color:var(--ink);margin-top:10px"><input type="checkbox" id="f_consent"> Everyone on this list agreed to receive EndoChat emails</label>
   <div class="acts"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Import</button></div></form>`,
  s=>s.querySelector("form").addEventListener("submit",async ev=>{ev.preventDefault();if(!s.querySelector("#f_consent").checked){toast("Confirm consent first");return;}
    const seg=s.querySelector("#f_seg").value, src=s.querySelector("#f_source").value.trim()||"Imported list";let n=0;
    for(const line of s.querySelector("#f_list").value.split("\n")){const [em,...rest]=line.split(",");const email=(em||"").trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||S.subscribers.some(x=>x.email===email))continue;
      await mkSave("subscribers",nid("u"),{email,name:rest.join(",").trim(),segments:seg?[seg]:[],status:"subscribed",consent:{given:true,date:new Date().toISOString(),source:src},addedAt:new Date().toISOString()},true);n++;}
    closeSheet();toast(`${n} subscriber${n===1?"":"s"} added`);render(true);}));
}

/* ---- Analytics ---- */
function mkAnalytics(){
  const posted=S.posts.filter(p=>p.publishing==="Posted (you confirmed)");
  const met=posted.filter(p=>p.metrics);
  const eng=p=>{const m=p.metrics||{};return (+m.likes||0)+(+m.comments||0)+(+m.shares||0)+(+m.saves||0);};
  const sum=k=>met.reduce((a,p)=>a+(+((p.metrics||{})[k])||0),0);
  const weeks=[...Array(8)].map((_,i)=>{const ws=addDays(weekStart(today()),-7*(7-i));const we=addDays(ws,6);const a=iso(ws),b=iso(we);return {l:ws.toLocaleDateString("en-US",{month:"numeric",day:"numeric"}),n:posted.filter(p=>p.date>=a&&p.date<=b).length,planned:S.posts.filter(p=>p.date>=a&&p.date<=b).length};});
  const maxW=Math.max(1,...weeks.map(w=>w.planned));
  const subs=S.subscribers.filter(x=>x.status!=="unsubscribed");
  const months=[...Array(6)].map((_,i)=>{const d=new Date(today().getFullYear(),today().getMonth()-5+i,1);const end=new Date(d.getFullYear(),d.getMonth()+1,1);return {l:d.toLocaleDateString("en-US",{month:"short"}),n:S.subscribers.filter(x=>x.addedAt&&new Date(x.addedAt)<end&&x.status!=="unsubscribed").length};});
  const maxM=Math.max(1,...months.map(m=>m.n));
  const top=[...met].sort((a,b)=>eng(b)-eng(a)).slice(0,5);
  const byEp={};met.forEach(p=>{if(p.episodeId){byEp[p.episodeId]=byEp[p.episodeId]||{clicks:0,reach:0};byEp[p.episodeId].clicks+=+(p.metrics.clicks||0);byEp[p.episodeId].reach+=+(p.metrics.reach||0);}});
  return head("Marketing Analytics","Real counts from the Studio, plus numbers you enter by hand. Nothing is estimated.")+
  `<div class="note">No social or podcast platform is connected, so reach, engagement and clicks come only from numbers you type into posted posts (marked <span class="manual-tag">Manual</span>). Subscriber counts and publishing consistency come from your own Studio records.</div>
  <div class="kpi">${[["Reach","reach",1],["Engagements","eng",1],["Link clicks","clicks",1]].map(([l,k])=>`<div class="card stat"><div class="lbl">${l} <span class="manual-tag">Manual</span></div><div class="num">${met.length?(k==="eng"?met.reduce((a,p)=>a+eng(p),0):sum(k)):"—"}</div></div>`).join("")}<div class="card stat"><div class="lbl">Subscribers</div><div class="num">${subs.length}</div><div class="sub">from your list</div></div></div>
  <div class="two-col"><div class="card"><h3>Publishing consistency</h3><div class="m" style="font-size:12.5px;color:var(--muted)">Posts you confirmed posted, per week (last 8 weeks), out of planned</div><div class="bars">${weeks.map(w=>`<div style="height:${w.planned?Math.max(4,w.planned/maxW*100):2}%;background:var(--blush)"><span>${w.n}/${w.planned}</span><div style="position:absolute;bottom:0;left:0;right:0;height:${w.planned?w.n/w.planned*100:0}%;background:var(--coral);border-radius:6px 6px 0 0"></div></div>`).join("")}</div><div class="bars-l">${weeks.map(w=>`<span>${w.l}</span>`).join("")}</div></div>
  <div class="card"><h3>Newsletter growth</h3><div class="m" style="font-size:12.5px;color:var(--muted)">Subscribed at the end of each month</div><div class="bars">${months.map(m=>`<div style="height:${Math.max(2,m.n/maxM*100)}%"><span>${m.n}</span></div>`).join("")}</div><div class="bars-l">${months.map(m=>`<span>${m.l}</span>`).join("")}</div></div></div>
  <div class="two-col"><div class="card"><h3>Top-performing content <span class="manual-tag">Manual</span></h3><div class="list">${top.map(p=>`<div class="row click" data-post="${p.id}"><div class="plat-ic">${platIc(p.platform)}</div><div class="txt"><div class="t">${esc(p.title)}</div><div class="m">${eng(p)} engagements · ${+(p.metrics.reach||0)} reach · ${+(p.metrics.clicks||0)} clicks</div></div></div>`).join("")||`<div class="empty">Enter numbers on posted posts to see your top content.</div>`}</div></div>
  <div class="card"><h3>Episode-related traffic <span class="manual-tag">Manual</span></h3><div class="list">${Object.entries(byEp).map(([id,v])=>{const e=epById(id);return e?`<div class="row"><div class="txt"><div class="t">${esc(epLabel(e))}: ${esc(e.title.slice(0,40))}</div><div class="m">${v.clicks} link clicks · ${v.reach} reach</div></div></div>`:"";}).join("")||`<div class="empty">Clicks from posts linked to episodes show here.</div>`}</div></div></div>
  <div class="card" style="margin-top:14px"><h3>Campaign results</h3><div class="list">${S.campaigns.map(c=>{const p=campProgress(c),m=c.metrics||{};return `<a class="row click" href="#camp-${c.id}" style="text-decoration:none;color:inherit"><div class="txt"><div class="t">${esc(c.name)}</div><div class="m">${p.pct}% complete · ${m.reach!=null?m.reach+" reach · ":""}${m.clicks!=null?m.clicks+" clicks · ":""}${m.newSubs!=null?m.newSubs+" new subs":""}${m.reach==null&&m.clicks==null&&m.newSubs==null?"No results entered":""}</div></div></a>`;}).join("")||`<div class="empty">No campaigns yet.</div>`}</div></div>`;
}

/* ---- Episode promo checklist ---- */
function vPromo(id){
  const e=epById(id), items=e.promo||[];
  const can=stIdx(e.status)>=5;
  const ps=S.posts.filter(p=>p.episodeId===id), gs=S.graphics.filter(g=>g.episodeId===id), cs=S.clips.filter(c=>c.episodeId===id), ns=S.newsletters.filter(n=>n.episodeId===id);
  const tot=items.reduce((a,x)=>a+x.qty,0), dn=items.reduce((a,x)=>a+Math.min(x.done||0,x.qty),0);
  return `<div class="card"><h3>📣 Promo checklist${items.length?`<span class="more" style="color:var(--muted)">${dn}/${tot}</span>`:""}</h3>
   ${items.length?`<div class="prog" style="margin-bottom:8px"><i style="width:${tot?dn/tot*100:0}%"></i></div>${items.map((it,i)=>`<div class="promo-item"><button class="chk ${(it.done||0)>=it.qty?"on":""}" data-promo-done="${i}" aria-label="Mark all done"></button><div class="txt"><div class="t" style="font-weight:600">${esc(it.label)}</div><div class="m">${it.done||0} of ${it.qty} done</div></div><div class="cnt"><button data-promo-inc="${i}|-1" aria-label="One less done">−</button><span>${it.done||0}</span><button data-promo-inc="${i}|1" aria-label="One more done">＋</button></div><button class="btn sm" data-promo-go="${esc(it.key)}">Create</button><select data-promo-qty="${i}" class="search" style="flex:none;width:64px;padding:6px" aria-label="Quantity">${[0,1,2,3,4,5].map(n=>`<option${n===it.qty?" selected":""}>${n}</option>`).join("")}</select></div>`).join("")}`
   :can?`<div class="m" style="font-size:13.5px;color:var(--muted);margin-bottom:10px">This episode is ${esc(e.status.toLowerCase())}. Generate its promo checklist: ${PROMO_DEFAULT.map(([,l,q])=>`${q} ${l.toLowerCase()}`).join(", ")}.</div><button class="btn primary" data-mk="promo-gen">Generate promo checklist</button>`
   :`<div class="empty">Available once this episode is Recorded (or further along). Status now: ${esc(e.status)}.</div>`}
   <div class="m" style="font-size:12px;color:var(--muted);margin-top:8px">Use the number on the right of each row to set how many you want.</div></div>
  <div class="card" style="margin-top:14px"><h3>Linked marketing</h3><div class="list">
   ${ps.map(postRow).join("")}
   ${gs.map(g=>`<a class="row click" href="#gfx-${g.id}" style="text-decoration:none;color:inherit"><div class="plat-ic">🎨</div><div class="txt"><div class="t">${esc(g.name)}</div><div class="m">Graphic</div></div></a>`).join("")}
   ${cs.map(c=>`<div class="row click" data-clip="${c.id}"><div class="plat-ic">🎬</div><div class="txt"><div class="t">${esc(c.title)}</div><div class="m">Clip · ${esc(c.editing)}</div></div></div>`).join("")}
   ${ns.map(n=>`<div class="row click" data-nl="${n.id}"><div class="plat-ic">✉️</div><div class="txt"><div class="t">${esc(n.subject)}</div><div class="m">Newsletter</div></div></div>`).join("")}
   ${ps.length+gs.length+cs.length+ns.length?"":`<div class="empty">Nothing linked yet.</div>`}</div>
   <div class="toolbar" style="margin-top:10px"><button class="btn sm" data-mk="post-ep">＋ Post</button><button class="btn sm" data-promo-go="announce">✨ AI copy</button><button class="btn sm" data-promo-go="quote">🎨 Graphic</button><button class="btn sm" data-promo-go="clip">🎬 Clip</button><button class="btn sm" data-promo-go="newsletter">✉️ Newsletter</button><button class="btn sm" data-mk="camp-ep">🚀 Campaign</button></div></div>`;
}
function promoGo(key,epId){
  if(key==="announce"){aiPrefill={episodeId:epId,type:"announce"};mTab="ai";location.hash="marketing";return;}
  if(key==="question"){aiPrefill={episodeId:epId,type:"question"};mTab="ai";location.hash="marketing";return;}
  if(key==="carousel"){aiPrefill={episodeId:epId,type:"carousel"};mTab="ai";location.hash="marketing";return;}
  if(key==="quote") return gfxNew("quote",epId);
  if(key==="clip") return clipSheet(null,{episodeId:epId});
  if(key==="igsi") return clipSheet(null,{episodeId:epId,title:"I'm Gonna Say It",hook:"Okay, I'm gonna say it…"});
  if(key==="newsletter") return nlNew("New Episode Alert",epId);
}

/* ---------- Episode workspace ---------- */
const fld=(label,field,val,opts={})=>{
  const t=opts.type||"text";
  let inp;
  if(t==="textarea") inp=`<textarea data-field="${field}" class="${opts.tall?"tall":""}" placeholder="${esc(opts.ph||"")}">${esc(val)}</textarea>`;
  else if(t==="select") inp=`<select data-field="${field}">${opts.options.map(o=>`<option${String(o)===String(val)?" selected":""}>${esc(o)}</option>`).join("")}</select>`;
  else inp=`<input data-field="${field}" type="${t}" value="${esc(val)}" placeholder="${esc(opts.ph||"")}">`;
  return `<div class="fld"><label>${esc(label)}</label>${inp}${opts.hint?`<div class="hint">${opts.hint}</div>`:""}</div>`;
};
function vWorkspace(id){
  const e=epById(id); if(!e) return `<div class="card"><div class="empty">Episode not found.</div></div>`;
  const n=clDone(e), pct=Math.round(n/8*100);
  const s=seasonByCode(e.season), sc=scriptOf(id), sess=sessOf(id);
  const tabs=[["overview","Overview"],["research","Research"],["outline","Outline"],["script","Script"],["production","Production"],["promo","Promo"],["files","Files"]];
  let body="";
  if(wsTab==="overview"){
    const types=(S.templates&&S.templates.episodeTypes)||[];
    body=`<div class="card">
      ${fld("Episode title","title",e.title)}
      <div class="g2 g3">${fld("Episode #","num",e.num,{type:"number"})}${fld("Season","season",e.season,{type:"select",options:[...S.seasons].sort((a,b)=>a.order-b.order).map(x=>x.code)})}${fld("Release date","release",e.release||"",{type:"date",hint:"Sundays are your release day."})}</div>
      ${fld("Description","description",e.description||"",{type:"textarea"})}
      ${fld("Episode objectives","objectives",e.objectives||"",{type:"textarea",ph:"What should listeners walk away knowing or feeling?"})}
      ${fld("Target audience","audience",e.audience||"",{ph:"e.g. newly diagnosed, partners, folks still waiting on answers"})}
    </div>
    <div class="card" style="margin-top:14px"><h3>🤝 Guests</h3>${(()=>{const gs=guestsFor(id);const free=S.guests.filter(g=>!g.episodeId);return `<div class="list">${gs.length?gs.map(g=>`<a class="row click" href="#guest-${g.id}" style="text-decoration:none;color:inherit;align-items:center">${avatar(g,36)}<div class="txt"><div class="t">${esc(g.name)}</div><div class="m">${esc([g.title,g.org].filter(Boolean).join(" · ")||g.subtype||"")} · release: ${esc(g.consent||"Not sent")}</div></div>${gPill(g.stage||"Potential Guest")}</a>`).join(""):`<div class="empty">Solo episode, or no guest linked yet.</div>`}</div>
      <div class="toolbar" style="margin-top:10px">${free.length?`<select class="search" data-linkguest style="flex:1;min-width:180px"><option value="">Link an existing guest…</option>${free.map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join("")}</select>`:""}<button class="btn sm" data-act="guest-new-ep">＋ New guest</button></div>`;})()}
      ${fld("Guest notes","guestInfo",e.guestInfo||"",{type:"textarea",ph:"Anything else about guests for this episode"})}</div>
    <div class="card" style="margin-top:14px"><h3>Episode template ${e.type?`<span class="pill">${esc((types.find(t=>t.key===e.type)||{}).name||e.type)}</span>`:""}</h3>
      <div class="m" style="font-size:13.5px;color:var(--muted);margin-bottom:10px">Apply a template to fill this episode's segment outline${sc&&sc.words?"":" and start its script"}.</div>
      <div class="toolbar">${types.map(t=>`<button class="chip ${e.type===t.key?"on":""}" data-apply-tpl="${t.key}">${esc(t.name)}</button>`).join("")}</div></div>`;
  }
  if(wsTab==="research"){
    const srcs=e.sources||[];
    body=`<div class="card">
      ${fld("Research notes","researchNotes",e.researchNotes||"",{type:"textarea",tall:true,ph:"Facts, stats, quotes, questions to answer…"})}
      <div class="g2">${fld("Evidence review","evidenceStatus",e.evidenceStatus||"Not reviewed",{type:"select",options:["Not reviewed","In review","Verified","Not a medical episode"]})}${fld("Last verified","lastVerified",e.lastVerified||"",{type:"date"})}</div>
      ${fld("Expert review","expertReview",e.expertReview||"Not needed",{type:"select",options:["Not needed","Requested","Completed"]})}
    </div>
    <div class="card" style="margin-top:14px"><h3>Source links</h3><div class="list">${srcs.length?srcs.map((x,i)=>`<div class="src-row"><span>🔗</span><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label||x.url)}</a><button class="iconbtn" data-src-del="${i}" aria-label="Remove">✕</button></div>`).join(""):`<div class="empty">No sources yet. Medical episodes should cite where the info comes from.</div>`}</div>
      <div class="g2" style="margin-top:10px"><div class="fld"><label>Label</label><input id="src_label" placeholder="e.g. ACOG fact sheet"></div><div class="fld"><label>Link</label><input id="src_url" type="url" placeholder="https://…"></div></div>
      <button class="btn primary sm" data-act="src-add">Add source</button></div>`;
  }
  if(wsTab==="outline"){
    const segs=e.outline||[];
    const tot=segs.reduce((a,x)=>a+(+x.minutes||0),0);
    body=`<div class="card">${fld("Talking points","talkingPoints",e.talkingPoints||"",{type:"textarea",tall:true,ph:"One point per line"})}</div>
    <div class="card" style="margin-top:14px"><h3>Segment outline<span class="more" style="color:var(--muted)">${tot} min total</span></h3>
     <div>${segs.length?segs.map((x,i)=>`<div class="seg-row"><input data-seg="${i}" data-k="name" value="${esc(x.name)}" placeholder="Segment"><input data-seg="${i}" data-k="minutes" type="number" min="0" value="${esc(x.minutes)}" aria-label="Minutes"><div class="ctl"><button class="iconbtn" data-seg-move="${i}|-1" aria-label="Move up">↑</button><button class="iconbtn" data-seg-move="${i}|1" aria-label="Move down">↓</button><button class="iconbtn" data-seg-del="${i}" aria-label="Remove">✕</button></div><textarea data-seg="${i}" data-k="notes" placeholder="Notes for this segment">${esc(x.notes||"")}</textarea></div>`).join(""):`<div class="empty">No segments yet. Start from your standard format or apply a template in Overview.</div>`}</div>
     <div class="toolbar" style="margin-top:10px"><button class="btn sm" data-act="seg-add">＋ Segment</button><button class="btn sm" data-act="seg-igsi">＋ I'm Gonna Say It</button>${segs.length?"":`<button class="btn sm primary" data-act="seg-std">Use standard format</button>`}</div></div>`;
  }
  if(wsTab==="script"){
    const w=sc?sc.words||0:0, wpm=(sc&&sc.wpm)||150;
    body=`<div class="card"><h3>✍️ Script</h3>
      <div class="grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:14px"><div class="stat"><div class="lbl">Words</div><div class="num">${w}</div></div><div class="stat"><div class="lbl">Est. time</div><div class="num">${mmss(w/wpm)}</div><div class="sub">at ${wpm} wpm</div></div><div class="stat"><div class="lbl">Last saved</div><div class="num txtnum">${sc&&sc.updatedAt?new Date(sc.updatedAt).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):"—"}</div></div></div>
      <div class="toolbar"><a class="btn primary" href="#write-${id}" style="text-decoration:none">${w?"Open script":"Start writing"}</a><button class="btn" data-act="tp" ${w?"":"disabled"}>Teleprompter</button><button class="btn" data-act="pdf" ${w?"":"disabled"}>Export PDF</button></div></div>`;
  }
  if(wsTab==="production"){
    body=`<div class="card cl"><h3>Production checklist<span class="more" style="color:var(--muted)">${n}/8 · ${pct}%</span></h3>
     <div class="m" style="font-size:12.5px;color:var(--muted);margin-bottom:6px">Checking steps updates the status everywhere. The status shows the latest step you've finished.</div>
     <div class="list">${STEPS.map(([k,l],i)=>{const on=e.checklist&&e.checklist[k];return `<div class="row ${on?"done":""}"><span class="num">${i+1}</span><button class="chk ${on?"on":""}" data-step="${k}" aria-label="Toggle ${l}"></button><div class="txt"><div class="t">${l}</div><div class="maps">${esc(STEP_HINT[k])}</div></div></div>`;}).join("")}</div></div>
    <div class="card" style="margin-top:14px">
     <div class="g2"><div class="fld"><label>Status</label><select data-status>${STATUSES.map(x=>`<option${x===e.status?" selected":""}>${x}</option>`).join("")}</select><div class="hint">Changing this also lines up the checklist.</div></div>${fld("Record date","recordDate",e.recordDate||"",{type:"date",hint:sess?`In <a href="#recording">${esc(sess.title||"a session")}</a>`:"Or add it to a recording session"})}</div>
     ${fld("Recording notes","recordingNotes",e.recordingNotes||"",{type:"textarea",ph:"Mic levels, retakes, timestamps to fix in the edit…"})}
     ${fld("Show notes","showNotes",e.showNotes||"",{type:"textarea",tall:true,ph:"Episode summary, links, resources, disclaimer"})}
     ${fld("Transcript","transcript",e.transcript||"",{type:"textarea",tall:true,ph:"Paste the transcript here (or upload it in Files)"})}
    </div>`;
  }
  if(wsTab==="files") body=vFiles(id);
  if(wsTab==="promo") body=vPromo(id);
  return `<a class="back" href="#episodes">← Episodes</a>
   <div class="ws-head"><div style="flex:1;min-width:220px"><div class="pill" style="margin-bottom:6px">${esc(epLabel(e))}${s?" · "+esc(s.name):""}</div><h1>${esc(e.title)}</h1><div class="meta">${e.release?"Releases "+fmt(e.release,{weekday:"long",month:"long",day:"numeric",year:"numeric"}):"Release date not set"}${e.theme?" · "+esc(e.theme):""}</div><div style="margin-top:8px;display:flex;gap:10px;align-items:center"><span class="pill st${stIdx(e.status)}">${esc(e.status)}</span><span class="savechip" id="wsSave"></span></div></div>
   <div class="ring" style="background:conic-gradient(var(--coral) ${pct*3.6}deg,var(--blush-soft) 0)"><div style="width:44px;height:44px;border-radius:50%;background:var(--bg);display:grid;place-items:center">${pct}%</div></div></div>
   <div class="tabs2">${tabs.map(([k,l])=>`<button data-wstab="${k}" class="${wsTab===k?"on":""}">${l}</button>`).join("")}</div>${body}`;
}

/* autosave for workspace fields */
let fieldPending={}, fieldTimer=null, fieldEp=null;
function queueField(id,field,val){
  if(fieldEp&&fieldEp!==id) flushFields();
  fieldEp=id; fieldPending[field]=val; patchLocal("episodes",id,{[field]:val});
  const sv=$("#wsSave"); if(sv){sv.textContent="Saving…";sv.classList.remove("warn");}
  clearTimeout(fieldTimer); fieldTimer=setTimeout(flushFields,900);
}
function flushFields(){
  clearTimeout(fieldTimer);
  if(!fieldEp||!Object.keys(fieldPending).length) return;
  const id=fieldEp, data=fieldPending; fieldPending={};
  if("num" in data) data.num=+data.num||0;
  epUpdate(id,data).then(ok=>{const sv=$("#wsSave");if(sv){sv.textContent=ok?"Saved":"Not saved";sv.classList.toggle("warn",!ok);}});
}
function flushAll(){flushFields();flushScript();flushGuest();flushCamp();}

function vFiles(id){
  const files=S.files.filter(f=>f.episodeId===id);
  return `<div class="card"><h3>Add files</h3>
    ${assetsApi?`<div class="dropzone" id="drop"><div style="font-size:22px">⬆️</div>Drop files here or <label style="color:var(--coral);font-weight:700;cursor:pointer">browse<input type="file" id="fileIn" multiple accept="image/*,.pdf,.txt,.md,.csv,.json,.mp4,.webm" hidden></label><div class="hint" style="margin-top:6px">Images, PDF, text (.txt/.md/.csv), MP4/WebM video · up to 20 MB each · stored privately in your Mina HQ account</div></div>
    <div class="fld" style="margin-top:12px"><label>Upload into</label><select id="fileCat">${FILE_CATS.map(([k,l])=>`<option value="${k}">${l}</option>`).join("")}</select></div>`:`<div class="note" style="margin:0">Uploads aren't available right now. You can still add links below.</div>`}
    <div class="note" style="margin:12px 0 0">🎧 <b>Audio files</b> (MP3, WAV, M4A) and Word docs can't be stored here. Add a link to them instead, from Google Drive, Riverside, Dropbox or OneDrive.</div>
    <div class="g2" style="margin-top:12px"><div class="fld"><label>Link name</label><input id="lnk_name" placeholder="e.g. Ep 1 raw audio"></div><div class="fld"><label>Link</label><input id="lnk_url" type="url" placeholder="https://…"></div></div>
    <div class="toolbar"><select id="lnk_cat" class="search" style="flex:none;min-width:150px">${FILE_CATS.map(([k,l])=>`<option value="${k}"${k==="audio"?" selected":""}>${l}</option>`).join("")}</select><button class="btn primary sm" data-act="link-add">Add link</button></div></div>
   ${FILE_CATS.map(([k,l,ic])=>{const fs=files.filter(f=>f.category===k);if(!fs.length)return "";return `<div class="card" style="margin-top:14px"><h3>${ic} ${l}<span class="more" style="color:var(--muted)">${fs.length}</span></h3>${fs.sort((a,b)=>(b.uploadedAt||"").localeCompare(a.uploadedAt||"")).map(f=>{const href=f.kind==="link"?f.url:(blobUrl(f.assetId)||"#");const isImg=f.kind!=="link"&&/^image\//.test(f.contentType||"");return `<div class="file-row"><div class="ficon">${isImg?`<img src="${esc(href)}" data-blob="${esc(f.assetId)}" alt="">`:f.kind==="link"?"🔗":ic}</div><div class="txt"><a href="${esc(href)}" ${f.kind==="link"?"":`data-openblob="${esc(f.assetId)}"`} target="_blank" rel="noopener" style="font-weight:600">${esc(f.name)}</a><div class="m">${f.kind==="link"?"Link":esc(f.contentType||"")+" · "+Math.max(1,Math.round((f.size||0)/1024))+" KB"} · ${f.uploadedAt?new Date(f.uploadedAt).toLocaleDateString("en-US",{month:"short",day:"numeric"}):""}</div></div><button class="iconbtn" data-file-del="${f.id}" aria-label="Delete">🗑</button></div>`;}).join("")}</div>`;}).join("")}
   ${files.length?"":`<div class="card" style="margin-top:14px"><div class="empty">No files for this episode yet.</div></div>`}`;
}
const TEXT_TYPES={txt:"text/plain",md:"text/markdown",csv:"text/csv",json:"application/json"};
async function uploadFiles(id,list){
  if(!assetsApi) return;
  const cat=($("#fileCat")||{}).value||"research";
  for(const f of list){
    const ext=(f.name.split(".").pop()||"").toLowerCase();
    const opt=TEXT_TYPES[ext]?{type:TEXT_TYPES[ext]}:(!f.type&&ext==="pdf"?{type:"application/pdf"}:undefined);
    if(/^audio\//.test(f.type)||["mp3","wav","m4a","aac"].includes(ext)){toast(`${f.name}: audio can't be uploaded. Add a link instead.`);continue;}
    toast(`Uploading ${f.name}…`);
    try{
      const r=await assetsApi.upload(f,opt);
      const fid="f"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
      const doc={episodeId:id,category:cat,kind:"upload",name:f.name,assetId:r.id,contentType:r.contentType,size:r.sizeBytes,uploadedAt:new Date().toISOString()};
      S.files.push(Object.assign({id:fid},doc));
      await write("files/"+fid,doc,"set");
      toast(`${f.name} uploaded`);
    }catch(e){
      const c=e&&e.code;
      toast(c==="too_large"?`${f.name} is over 20 MB`:c==="unsupported_type"?`${f.name}: that file type isn't supported`:c==="quota_or_state"?"Storage is full":`Couldn't upload ${f.name}`);
    }
  }
  render(true);
}

/* ---------- Script Studio ---------- */
function vScriptStudio(){
  const tabs=`<div class="tabs2"><button data-stab="scripts" class="${scriptTab==="scripts"?"on":""}">Scripts</button><button data-stab="templates" class="${scriptTab==="templates"?"on":""}">Templates</button></div>`;
  if(scriptTab==="templates") return head("Script Studio","Reusable pieces for every episode.")+tabs+vTemplates();
  const codes=[...S.seasons].sort((a,b)=>a.order-b.order).map(s=>s.code).filter(c=>S.episodes.some(e=>e.season===c));
  const eps=sortEps(S.episodes).filter(e=>scriptFilter==="all"||e.season===scriptFilter);
  const written=S.scripts.filter(s=>s.words>0).length;
  return head("Script Studio",`${written} script${written===1?"":"s"} started · tap an episode to write`)+tabs+
   `<div class="toolbar"><button class="chip ${scriptFilter==="all"?"on":""}" data-sf="all">All</button>${codes.map(c=>`<button class="chip ${scriptFilter===c?"on":""}" data-sf="${c}">${c}</button>`).join("")}</div>
   <div class="card"><div class="list">${eps.map(e=>{const sc=scriptOf(e.id);const w=sc?sc.words||0:0;return `<a class="row click" href="#write-${e.id}" style="text-decoration:none;color:inherit"><div class="epn">${esc(e.num)}</div><div class="txt"><div class="t">${esc(e.title)}</div><div class="m">${esc(e.season)} · ${w?`${w} words · ~${mmss(w/((sc&&sc.wpm)||150))} min · saved ${new Date(sc.updatedAt).toLocaleDateString("en-US",{month:"short",day:"numeric"})}`:"Not started"}</div></div>${e.checklist&&e.checklist.script?`<span class="pill ok">Script done</span>`:w?`<span class="pill st2">Drafting</span>`:""}</a>`;}).join("")}</div></div>`;
}
function vTemplates(){
  const T=S.templates||{};
  const blocks=[["intro","Intro template"],["outro","Outro template"],["igsi","\"I'm Gonna Say It\" segment"]];
  return `<div class="note">Edit these once and insert them into any script from the editor toolbar. Changes save when you tap Save.</div>`+
  blocks.map(([k,l])=>`<div class="card" style="margin-bottom:14px"><h3>${l}<button class="btn sm primary" style="margin-left:auto" data-tpl-save="${k}">Save</button></h3><div class="mini-ed" contenteditable="true" id="tpl_${k}">${sanitize(T[k]||"")}</div></div>`).join("")+
  `<h2 class="ph" style="font-size:17px;margin:22px 0 10px">Episode templates</h2><div class="sgrid">${(T.episodeTypes||[]).map(t=>`<div class="card tplcard"><div class="t">${esc(t.name)}</div><div class="m" style="font-size:13px;color:var(--muted);margin:4px 0 8px">${esc(t.desc)}</div>${t.segments.map(s=>`<div class="fmt-row" style="font-size:13px"><span>${esc(s.name)}</span><b>${s.minutes} min</b></div>`).join("")}<div class="m" style="font-size:12px;color:var(--muted);margin-top:6px">~${t.segments.reduce((a,s)=>a+s.minutes,0)} min · apply from an episode's Overview tab</div></div>`).join("")}</div>`;
}
function sanitize(html){
  const d=new DOMParser().parseFromString("<div>"+(html||"")+"</div>","text/html");
  d.querySelectorAll("script,style,iframe,object,embed,link,meta").forEach(n=>n.remove());
  d.querySelectorAll("*").forEach(n=>{[...n.attributes].forEach(a=>{if(/^on/i.test(a.name)||/javascript:/i.test(a.value))n.removeAttribute(a.name);});});
  return d.body.firstChild.innerHTML;
}
const cueHtml=(c,cls)=>`<span class="cue ${cls}" contenteditable="false" data-cue="${c}">[${c}]</span>`;

function vEditor(id){
  const e=epById(id); if(!e) return "";
  return `<a class="back" href="#ep-${id}">← ${esc(epLabel(e))} workspace</a>
  <div class="ed-top">
   <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px"><h1 style="font-size:19px;margin:0;flex:1;min-width:200px">${esc(e.title)}</h1><span class="savechip" id="edSave">Saved</span></div>
   <div class="ed-bar">
    <div class="grp"><button class="tb" data-cmd="bold" title="Bold"><b>B</b></button><button class="tb" data-cmd="italic" title="Italic"><i>I</i></button><button class="tb" data-cmd="underline" title="Underline"><u>U</u></button><button class="tb" data-cmd="hl" title="Highlight" style="background:var(--blush)">HL</button></div>
    <div class="grp"><button class="tb" data-block="h2" title="Section heading">Section</button><button class="tb" data-block="h3">Sub</button><button class="tb" data-block="p">Text</button><button class="tb" data-cmd="insertUnorderedList">• List</button></div>
    <div class="grp">${CUES.map(([c,cls])=>`<button class="tb cueb" data-cue="${c}" data-cls="${cls}">${c}</button>`).join("")}<button class="tb cueb" data-act="ts" title="Insert estimated timestamp">⏱ Time</button></div>
    <div class="grp"><button class="tb" data-ins="intro">+ Intro</button><button class="tb" data-ins="igsi">+ I'm Gonna Say It</button><button class="tb" data-ins="outro">+ Outro</button></div>
    <div class="grp"><button class="tb" data-act="tp">📺 Teleprompter</button><button class="tb" data-act="pdf">⬇ PDF</button><button class="tb" data-act="script-done">${e.checklist&&e.checklist.script?"✓ Script done":"Mark script done"}</button></div>
   </div>
   <div class="ed-stats"><span><b id="stWords">0</b> words</span><span>≈ <b id="stTime">0:00</b> speaking time</span><label>Pace <select id="wpm" style="border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:2px 4px">${[130,150,170].map(w=>`<option value="${w}">${w} wpm${w===130?" (slower)":w===170?" (faster)":""}</option>`).join("")}</select></label><button class="tb" data-act="ts-refresh" style="height:26px">Refresh timestamps</button></div>
  </div>
  <div class="ed-layout"><div class="editor" id="editor" contenteditable="true" spellcheck="true" data-ph="Start writing… Use Section for each segment so timing shows on the right."></div>
  <div class="card outline-side" style="align-self:start;position:sticky;top:150px"><h3>⏱ Timing by section</h3><div class="list" id="edOutline"></div><div class="m" style="font-size:12px;color:var(--muted);margin-top:8px">Estimated from word count. Cues don't count as words.</div></div></div>`;
}
let scriptTimer=null, scriptDirty=false;
function mountEditor(id){
  const ed=$("#editor"); if(!ed) return;
  editorFor=id;
  const sc=scriptOf(id);
  ed.innerHTML=sanitize(sc&&sc.html||"");
  $("#wpm").value=String((sc&&sc.wpm)||150);
  $("#edSave").textContent=sc&&sc.updatedAt?"Saved "+new Date(sc.updatedAt).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}):"Not saved yet";
  ed.addEventListener("input",()=>{markDirty();});
  ed.addEventListener("paste",ev=>{ev.preventDefault();const t=(ev.clipboardData||window.clipboardData).getData("text/plain");document.execCommand("insertText",false,t);});
  $("#wpm").addEventListener("change",()=>{markDirty();});
  updateEditorSide();
}
function markDirty(){scriptDirty=true;const s=$("#edSave");if(s){s.textContent="Saving…";s.classList.remove("warn");}updateEditorSide();clearTimeout(scriptTimer);scriptTimer=setTimeout(flushScript,1200);}
function textWords(node){
  const c=node.cloneNode(true);c.querySelectorAll(".cue").forEach(x=>x.remove());
  c.querySelectorAll("h1,h2,h3,h4,p,div,li,br,blockquote").forEach(x=>x.after(" "));
  const t=(c.textContent||"").trim();return t?t.split(/\s+/).length:0;
}
function wpmNow(){return +(($("#wpm")||{}).value||150);}
function updateEditorSide(){
  const ed=$("#editor"); if(!ed) return;
  const w=textWords(ed), wpm=wpmNow();
  $("#stWords").textContent=w; $("#stTime").textContent=mmss(w/wpm);
  const secs=[];let acc=0;
  [...ed.childNodes].forEach(n=>{
    if(n.nodeType===1&&/^H[23]$/.test(n.tagName)) secs.push({t:n.textContent.trim()||"Untitled",start:acc,h:n.tagName});
    acc+=n.nodeType===1?textWords(n):((n.textContent||"").trim()?n.textContent.trim().split(/\s+/).length:0);
  });
  const o=$("#edOutline");
  if(o) o.innerHTML=secs.length?secs.map(s=>`<div class="row"><div class="when">${mmss(s.start/wpm)}</div><div class="txt"><div class="t" style="font-weight:${s.h==="H2"?600:400};font-size:13.5px">${esc(s.t)}</div></div></div>`).join(""):`<div class="empty" style="font-size:13px">Add Section headings to see timing per segment.</div>`;
  const e=epById(editorFor); const b=document.querySelector('[data-act="script-done"]');
  if(e&&b) b.textContent=e.checklist&&e.checklist.script?"✓ Script done":"Mark script done";
}
function refreshTimestamps(){
  const ed=$("#editor");if(!ed)return;
  const wpm=wpmNow();let acc=0;
  const walk=n=>{
    if(n.nodeType===3){acc+=(n.textContent.trim()?n.textContent.trim().split(/\s+/).length:0);return;}
    if(n.nodeType!==1) return;
    if(n.classList.contains("ts")){n.textContent="⏱ "+mmss(acc/wpm);return;}
    if(n.classList.contains("cue")) return;
    n.childNodes.forEach(walk);
  };
  ed.childNodes.forEach(walk);
}
function flushScript(){
  clearTimeout(scriptTimer);
  if(!scriptDirty||!editorFor) return Promise.resolve(true);
  const ed=$("#editor"); if(!ed) return Promise.resolve(true);
  scriptDirty=false;
  const id=editorFor, html=ed.innerHTML, words=textWords(ed), wpm=wpmNow();
  const data={html,words,wpm,minutes:+(words/wpm).toFixed(2),updatedAt:new Date().toISOString()};
  const exists=!!scriptOf(id);
  if(exists) patchLocal("scripts",id,data); else S.scripts.push(Object.assign({id},data));
  return write("scripts/"+id,data,"set").then(ok=>{const s=$("#edSave");if(s){s.textContent=ok?"Saved "+new Date().toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}):"Not saved: retrying on next change";s.classList.toggle("warn",!ok);}if(!ok)scriptDirty=true;return ok;});
}
function insertHtml(html){
  const ed=$("#editor");
  const sel=window.getSelection();
  if(!sel.rangeCount||!ed.contains(sel.anchorNode)){ed.focus();const r=document.createRange();r.selectNodeContents(ed);r.collapse(false);sel.removeAllRanges();sel.addRange(r);}
  document.execCommand("insertHTML",false,html);
  markDirty();
}
function scriptHtmlFor(id){
  if(editorFor===id&&$("#editor")){refreshTimestamps();return $("#editor").innerHTML;}
  const sc=scriptOf(id);return sanitize(sc&&sc.html||"");
}

/* ---------- Teleprompter ---------- */
let tpState={raf:0,playing:false,pos:0,last:0};
function openTp(id){
  const html=scriptHtmlFor(id);
  if(!html.replace(/<[^>]*>/g,"").trim()){toast("Write some script first");return;}
  let pref={size:44,speed:4,mirror:false};try{Object.assign(pref,JSON.parse(localStorage.getItem("endochat-tp")||"{}"));}catch(e){}
  const tp=document.createElement("div");tp.className="tp"+(pref.mirror?" mirror":"");
  tp.innerHTML=`<div class="tp-text"><div class="tp-guide"></div><div class="tp-inner" style="font-size:${pref.size}px">${html}</div></div>
   <div class="tp-ctl"><button class="btn primary" id="tpPlay">▶ Play</button><button class="btn" id="tpBack">⟲ Restart</button>
   <label>Size <input type="range" id="tpSize" min="24" max="96" value="${pref.size}"></label>
   <label>Speed <input type="range" id="tpSpeed" min="1" max="12" value="${pref.speed}"></label>
   <label><input type="checkbox" id="tpMirror" ${pref.mirror?"checked":""}> Mirror</label><button class="btn" id="tpClose">✕ Close</button></div>`;
  document.body.appendChild(tp);
  const inner=tp.querySelector(".tp-inner"), box=tp.querySelector(".tp-text");
  tpState={raf:0,playing:false,pos:0,last:0};
  const savePref=()=>{try{localStorage.setItem("endochat-tp",JSON.stringify(pref));}catch(e){}};
  const apply=()=>{inner.style.transform=`translateY(${-tpState.pos}px)`+(pref.mirror?" scaleX(-1)":"");};
  const step=t=>{if(!tpState.playing)return;const dt=tpState.last?(t-tpState.last)/1000:0;tpState.last=t;tpState.pos=Math.min(tpState.pos+pref.speed*14*dt,Math.max(0,inner.scrollHeight-box.clientHeight*0.5));apply();tpState.raf=requestAnimationFrame(step);};
  const play=on=>{tpState.playing=on;tpState.last=0;tp.querySelector("#tpPlay").textContent=on?"❚❚ Pause":"▶ Play";if(on)tpState.raf=requestAnimationFrame(step);else cancelAnimationFrame(tpState.raf);};
  tp.querySelector("#tpPlay").onclick=()=>play(!tpState.playing);
  box.onclick=()=>play(!tpState.playing);
  tp.querySelector("#tpBack").onclick=()=>{tpState.pos=0;apply();};
  tp.querySelector("#tpSize").oninput=ev=>{pref.size=+ev.target.value;inner.style.fontSize=pref.size+"px";savePref();};
  tp.querySelector("#tpSpeed").oninput=ev=>{pref.speed=+ev.target.value;savePref();};
  tp.querySelector("#tpMirror").onchange=ev=>{pref.mirror=ev.target.checked;apply();savePref();};
  tp.querySelector("#tpClose").onclick=closeTp;
  box.addEventListener("wheel",ev=>{tpState.pos=Math.max(0,tpState.pos+ev.deltaY);apply();},{passive:true});
  let ty=null;box.addEventListener("touchstart",ev=>{ty=ev.touches[0].clientY;},{passive:true});box.addEventListener("touchmove",ev=>{if(ty==null)return;const y=ev.touches[0].clientY;tpState.pos=Math.max(0,tpState.pos+(ty-y));ty=y;apply();},{passive:true});
  try{const p=tp.requestFullscreen&&tp.requestFullscreen();if(p&&p.catch)p.catch(()=>{});}catch(e){}
}
function closeTp(){const tp=$(".tp");if(!tp)return;cancelAnimationFrame(tpState.raf);tpState.playing=false;try{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});}catch(e){}tp.remove();}

/* ---------- PDF export ---------- */
let jspdfP=null;
function loadJsPdf(){
  if(window.jspdf) return Promise.resolve(window.jspdf);
  if(!jspdfP) jspdfP=new Promise((res,rej)=>{const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";s.onload=()=>res(window.jspdf);s.onerror=()=>{jspdfP=null;rej(new Error("load"));};document.head.appendChild(s);});
  return jspdfP;
}
function pdfSheet(id){
  if(!downloadsApi){toast("PDF downloads aren't available right now.");return;}
  openSheet(`<h3>Export script as PDF</h3><div class="sub">Choose a layout.</div>
   <label class="opt on" data-pdfmode="clean" style="text-transform:none;letter-spacing:0;font-size:15px;color:var(--ink)"><span class="dot"></span><span><b>Clean script</b><br><span class="m" style="font-size:13px;color:var(--muted)">Standard margins, easy to read</span></span></label>
   <label class="opt" data-pdfmode="notes" style="text-transform:none;letter-spacing:0;font-size:15px;color:var(--ink)"><span class="dot"></span><span><b>Annotation-friendly</b><br><span class="m" style="font-size:13px;color:var(--muted)">Double spacing, line numbers, wide ruled notes column</span></span></label>
   <div class="acts"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary" id="pdfGo">Create PDF</button></div>`,
  s=>{let mode="clean";s.querySelectorAll("[data-pdfmode]").forEach(o=>o.addEventListener("click",()=>{mode=o.dataset.pdfmode;s.querySelectorAll("[data-pdfmode]").forEach(x=>x.classList.toggle("on",x===o));}));
    s.querySelector("#pdfGo").addEventListener("click",async()=>{const b=s.querySelector("#pdfGo");b.textContent="Creating…";b.disabled=true;try{await exportPdf(id,mode);closeSheet();}catch(e){b.textContent="Create PDF";b.disabled=false;}});});
}
const pdfSafe=t=>t.replace(/⏱️?\s*/g,"").replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,"-").replace(/…/g,"...").replace(/ /g," ").replace(/[^\x00-\xFF]/g,"");
function runsOf(node,st,out){
  if(node.nodeType===3){if(node.textContent)out.push(Object.assign({text:pdfSafe(node.textContent)},st));return;}
  if(node.nodeType!==1) return;
  if(node.classList&&node.classList.contains("cue")){out.push(Object.assign({},st,{text:node.classList.contains("ts")?"["+pdfSafe(node.textContent).trim()+"]":pdfSafe(node.textContent),cue:node.classList.contains("ts")?"ts":node.classList.contains("pace")?"pace":"cue"}));return;}
  if(node.tagName==="BR"){out.push({text:"\n"});return;}
  const t=node.tagName, ns=Object.assign({},st);
  if(t==="B"||t==="STRONG")ns.bold=true;
  if(t==="I"||t==="EM")ns.italic=true;
  if(t==="U")ns.underline=true;
  const fw=node.style&&node.style.fontWeight; if(fw==="bold"||+fw>=600) ns.bold=true;
  if(node.style&&node.style.fontStyle==="italic") ns.italic=true;
  const bg=node.style&&node.style.backgroundColor; if(bg&&bg!=="transparent") ns.hl=true;
  node.childNodes.forEach(c=>runsOf(c,ns,out));
}
function blocksOf(html){
  const box=document.createElement("div");box.innerHTML=html;
  const blocks=[];let loose=[];
  const flushLoose=()=>{if(loose.length){blocks.push({type:"p",runs:loose});loose=[];}};
  box.childNodes.forEach(n=>{
    if(n.nodeType===1&&/^(H2|H3|P|DIV|UL|OL|BLOCKQUOTE)$/.test(n.tagName)){
      flushLoose();
      if(n.tagName==="UL"||n.tagName==="OL"){[...n.children].forEach((li,i)=>{const r=[];runsOf(li,{},r);blocks.push({type:"li",n:n.tagName==="OL"?i+1:0,runs:r});});}
      else{const r=[];runsOf(n,n.tagName==="H2"||n.tagName==="H3"?{bold:true}:{},r);blocks.push({type:n.tagName==="H2"?"h2":n.tagName==="H3"?"h3":"p",runs:r});}
    } else runsOf(n,{},loose);
  });
  flushLoose();
  return blocks;
}
async function exportPdf(id,mode){
  let lib; try{lib=await loadJsPdf();}catch(e){toast("Couldn't load the PDF tool. Check your connection.");throw e;}
  const e=epById(id), html=scriptHtmlFor(id), notes=mode==="notes";
  const doc=new lib.jsPDF({unit:"pt",format:"letter"});
  const PW=612,PH=792,ML=notes?64:72,MR=notes?200:72,MT=72,MB=64,W=PW-ML-MR;
  const lhMul=notes?2.0:1.45;
  let y=MT, page=1, lineNo=0;
  const coral=[196,69,43], ink=[46,42,36], muted=[124,108,96];
  const decor=()=>{
    doc.setFont("helvetica","normal");doc.setFontSize(8.5);doc.setTextColor(...muted);
    doc.text(pdfSafe(`EndoChat - ${epLabel(e)} - ${e.title}`).slice(0,95),ML,40);
    doc.text(`Page ${page}`,PW-72,PH-34,{align:"right"});
    if(notes){doc.setDrawColor(235,220,203);doc.setLineWidth(.6);doc.line(PW-MR+18,MT-10,PW-MR+18,PH-MB);doc.setFontSize(8);doc.text("NOTES",PW-MR+28,MT-2);for(let ly=MT+22;ly<PH-MB;ly+=22)doc.line(PW-MR+28,ly,PW-40,ly);}
  };
  const newPage=()=>{doc.addPage();page++;y=MT;decor();};
  decor();
  doc.setFont("helvetica","bold");doc.setFontSize(20);doc.setTextColor(...coral);
  doc.splitTextToSize(pdfSafe(e.title),W).forEach(l=>{doc.text(l,ML,y);y+=24;});
  const sc=scriptOf(id), words=html?textWords(Object.assign(document.createElement("div"),{innerHTML:html})):0, wpm=(sc&&sc.wpm)||150;
  doc.setFont("helvetica","normal");doc.setFontSize(10);doc.setTextColor(...muted);
  doc.text(`Season ${e.season} · Episode ${e.num}${e.release?" · Releases "+fmt(e.release,{month:"long",day:"numeric",year:"numeric"}):""} · ${words} words · ~${mmss(words/wpm)} min`,ML,y);y+=26;
  const style=r=>r.bold&&r.italic?"bolditalic":r.bold?"bold":r.italic?"italic":"normal";
  blocksOf(html).forEach(b=>{
    const size=b.type==="h2"?15:b.type==="h3"?13:11.5;
    const lh=size*lhMul;
    if(b.type==="h2"||b.type==="h3") y+=size*0.6;
    const indent=b.type==="li"?16:0;
    const toks=[];
    b.runs.forEach(r=>{
      if(r.text==="\n"){toks.push({nl:true});return;}
      if(r.cue){toks.push(Object.assign({},r,{w:r.text}));return;}
      r.text.split(/(\s+)/).forEach(p=>{if(p)toks.push(Object.assign({},r,{w:p,space:/^\s+$/.test(p)}));});
    });
    if(!toks.length){y+=lh*0.5;return;}
    const lines=[];let cur=[],cw=0;
    toks.forEach(t=>{
      if(t.nl){lines.push(cur);cur=[];cw=0;return;}
      doc.setFont("helvetica",t.cue?"bold":style(t));doc.setFontSize(t.cue?size*0.8:size);
      const tw=doc.getTextWidth(t.space?" ":t.w)+(t.cue?8:0);
      if(t.space&&!cur.length) return;
      if(cw+tw>W-indent&&cur.length&&!t.space){lines.push(cur);cur=[];cw=0;}
      if(t.space&&cw+tw>W-indent) return;
      cur.push(Object.assign(t,{tw}));cw+=tw;
    });
    if(cur.length) lines.push(cur);
    lines.forEach((ln,li)=>{
      if(y+lh>PH-MB) newPage();
      lineNo++;
      if(notes){doc.setFont("helvetica","normal");doc.setFontSize(7.5);doc.setTextColor(170,155,140);doc.text(String(lineNo),ML-14,y,{align:"right"});}
      let x=ML+indent;
      if(b.type==="li"&&li===0){doc.setFont("helvetica","normal");doc.setFontSize(size);doc.setTextColor(...ink);if(b.n)doc.text(b.n+".",ML+2,y);else{doc.setFillColor(...ink);doc.circle(ML+5,y-size*0.32,1.8,"F");}}
      ln.forEach(t=>{
        const fs=t.cue?size*0.8:size;
        if(t.cue){
          const bg=t.cue==="ts"?[46,42,36]:t.cue==="pace"?[240,168,132]:[247,220,200];
          doc.setFillColor(...bg);doc.roundedRect(x,y-fs*0.85,t.tw-2,fs*1.15,2.5,2.5,"F");
          doc.setFont("helvetica","bold");doc.setFontSize(fs);doc.setTextColor(...(t.cue==="ts"?[255,255,255]:t.cue==="pace"?[120,40,20]:coral));
          doc.text(t.w,x+3,y-fs*0.05);
        } else {
          if(t.hl&&!t.space){doc.setFillColor(247,220,200);doc.rect(x,y-fs*0.82,t.tw,fs*1.1,"F");}
          doc.setFont("helvetica",style(t));doc.setFontSize(fs);
          doc.setTextColor(...(b.type==="h2"?coral:ink));
          if(!t.space)doc.text(t.w,x,y);
          if(t.underline&&!t.space){doc.setDrawColor(...ink);doc.setLineWidth(.5);doc.line(x,y+1.5,x+t.tw,y+1.5);}
        }
        x+=t.tw;
      });
      y+=lh;
    });
    y+=b.type==="li"?0:size*0.35;
  });
  const blob=doc.output("blob");
  const name=`EndoChat-${e.season}-Ep${String(e.num).padStart(2,"0")}-${e.title.replace(/[^A-Za-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,50)}${notes?"-annotated":""}.pdf`;
  try{const r=await downloadsApi.save({filename:name,data:blob});toast(r&&r.status==="delivered"?"PDF sent":"PDF saved");}
  catch(err){const c=err&&err.code;toast(c==="declined"?"Download cancelled":c==="rate_limited"?"A download prompt is already open":"PDF download isn't available here");}
}

/* ---------- Recording calendar & sessions ---------- */
function sessReady(s){
  const eps=(s.episodeIds||[]).map(epById).filter(Boolean);
  const checks=s.checks||{};
  const items=[];
  eps.forEach(e=>{items.push(!!(e.checklist&&e.checklist.script));items.push(!!(e.checklist&&e.checklist.research));});
  ["equipment","audio","backup"].forEach(k=>items.push(!!checks[k]));
  const done=items.filter(Boolean).length;
  return {eps,done,total:items.length,pct:items.length?Math.round(done/items.length*100):0};
}
function vRecording(){
  const t=iso(today());
  const up=S.sessions.filter(s=>!s.completed).sort((a,b)=>(a.date||"9").localeCompare(b.date||"9"));
  const past=S.sessions.filter(s=>s.completed).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  const tabs=`<div class="tabs2"><button data-rtab="sessions" class="${recTab==="sessions"?"on":""}">Recording sessions</button><button data-rtab="calendar" class="${recTab==="calendar"?"on":""}">Calendar</button></div>`;
  if(recTab==="calendar"){
    const ev=[];
    S.sessions.forEach(s=>{if(s.date)ev.push({d:s.date,t:`🎙️ ${s.title||"Recording session"}`,m:`${(s.episodeIds||[]).length} episode${(s.episodeIds||[]).length===1?"":"s"}${s.completed?" · recorded":""}`,href:"#recording"});});
    S.episodes.forEach(e=>{if(e.release)ev.push({d:e.release,t:`🚀 ${epLabel(e)}: ${e.title}`,m:`Release · ${e.status}`,href:"#ep-"+e.id});if(e.recordDate&&!sessOf(e.id)&&!S.sessions.some(s=>(s.episodeIds||[]).includes(e.id)))ev.push({d:e.recordDate,t:`🎙️ Record ${epLabel(e)}`,m:e.title,href:"#ep-"+e.id});});
    ev.sort((a,b)=>a.d.localeCompare(b.d));
    const upcoming=ev.filter(x=>x.d>=t);
    let html=head("Recording Calendar","Recording sessions and release dates in one place.")+tabs, lastM="";
    if(!upcoming.length) return html+`<div class="card"><div class="empty">Nothing on the calendar yet.</div></div>`;
    upcoming.forEach(x=>{const m=toD(x.d).toLocaleDateString("en-US",{month:"long",year:"numeric"});if(m!==lastM){if(lastM)html+=`</div></div>`;html+=`<div class="theme-lbl">${m}</div><div class="card agenda"><div class="list">`;lastM=m;}const d=toD(x.d);html+=`<a class="row click" href="${x.href}" style="text-decoration:none;color:inherit"><div class="when">${d.getDate()}<small>${d.toLocaleDateString("en-US",{weekday:"short"})}</small></div><div class="txt"><div class="t">${esc(x.t)}</div><div class="m">${esc(x.m)}</div></div></a>`;});
    return html+`</div></div>`;
  }
  const card=s=>{const r=sessReady(s);const chk=s.checks||{};
    return `<div class="card" style="margin-bottom:14px"><div class="sess-head"><b>${esc(s.title||"Recording session")}</b><span class="pill ${s.completed?"ok":""}">${s.completed?"Recorded":s.date?fmt(s.date):"No date"}</span><button class="btn sm" data-sess-edit="${s.id}" style="margin-left:auto">Edit</button></div>
     ${s.completed?"":`<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px"><div class="ready-bar"><i style="width:${r.pct}%"></i></div><span class="savechip">${r.pct}% ready</span></div>`}
     <div class="list">${r.eps.map(e=>`<a class="row click" href="#ep-${e.id}" style="text-decoration:none;color:inherit"><div class="epn">${esc(e.num)}</div><div class="txt"><div class="t">${esc(e.title)}</div><div class="m"><span class="tick ${e.checklist&&e.checklist.research?"y":""}">${e.checklist&&e.checklist.research?"✓":"○"} Research</span> &nbsp; <span class="tick ${e.checklist&&e.checklist.script?"y":""}">${e.checklist&&e.checklist.script?"✓":"○"} Script</span>${guestsFor(e.id).map(g=>` &nbsp; <span class="tick ${gIdx(g.stage)>=3?"y":""}">${gIdx(g.stage)>=3?"✓":"○"} ${esc((g.name.split(" ").find(w=>!/^(dr|mr|mrs|ms|mx)\.?$/i.test(w))||g.name))} ${gIdx(g.stage)>=3?"confirmed":"not confirmed"}</span>`).join("")} &nbsp; ${esc(e.season)}</div></div><span class="pill st${stIdx(e.status)}">${esc(e.status)}</span></a>`).join("")||`<div class="empty">No episodes in this session.</div>`}</div>
     ${s.completed?"":`<div class="list" style="margin-top:6px">${[["equipment","Equipment ready (mic, headphones, quiet room)"],["audio","Audio test done"],["backup","Files backed up after recording"]].map(([k,l])=>`<div class="row"><button class="chk ${chk[k]?"on":""}" data-sess-chk="${s.id}|${k}" aria-label="${l}"></button><div class="txt"><div class="t" style="font-weight:500">${l}</div></div></div>`).join("")}</div>
     <button class="btn primary" style="width:100%;margin-top:10px" data-sess-done="${s.id}">✓ Mark recording complete</button>`}
     ${s.notes?`<div class="m" style="font-size:13px;color:var(--muted);margin-top:8px">📝 ${esc(s.notes)}</div>`:""}</div>`;};
  return head("Recording Calendar","Batch-record up to 4 episodes per session (about 3 hours).",`<button class="btn primary sm" data-act="sess-new">＋ New session</button>`)+tabs+
   (up.length?up.map(card).join(""):`<div class="card"><div class="empty">No upcoming sessions. Tap <b>New session</b> to group episodes into a batch.</div></div>`)+
   (past.length?`<div class="theme-lbl" style="margin-top:20px">Completed</div>${past.map(card).join("")}`:"");
}
function sessSheet(sid){
  const s=sid?S.sessions.find(x=>x.id===sid):null;
  const sel=new Set(s?s.episodeIds||[]:[]);
  const n=S.sessions.length+1;
  const avail=sortEps(S.episodes).filter(e=>sel.has(e.id)||(!sessOf(e.id)&&stIdx(e.status)<5));
  openSheet(`<h3>${s?"Edit session":"New recording session"}</h3><form>
   <label>Session name</label><input id="f_title" value="${esc(s?s.title:"Batch "+n)}">
   <label>Recording date</label><input id="f_date" type="date" value="${esc(s?s.date:"")}">
   <label>Episodes <span id="selCount" style="text-transform:none;letter-spacing:0">(${sel.size}/4)</span></label>
   <div style="max-height:38vh;overflow:auto;border:1.5px solid var(--line);border-radius:12px;padding:0 8px">${avail.map(e=>`<label class="pick" style="text-transform:none;letter-spacing:0;font-size:14px;color:var(--ink);margin:0"><input type="checkbox" value="${e.id}" ${sel.has(e.id)?"checked":""}><span style="flex:1"><b>${esc(epLabel(e))}</b> ${esc(e.title)}</span><span class="pill st${stIdx(e.status)}">${esc(e.status)}</span></label>`).join("")}</div>
   <label>Notes</label><textarea id="f_notes" placeholder="Location, guests, gear…">${esc(s?s.notes||"":"")}</textarea>
   <div class="acts">${s?`<button type="button" class="btn danger" data-del>Delete</button>`:""}<button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Save</button></div></form>`,
  sh=>{
    const boxes=[...sh.querySelectorAll(".pick input")];
    const upd=()=>{const c=boxes.filter(b=>b.checked).length;sh.querySelector("#selCount").textContent=`(${c}/4)`;boxes.forEach(b=>{b.disabled=!b.checked&&c>=4;});};
    boxes.forEach(b=>b.addEventListener("change",upd));upd();
    const del=sh.querySelector("[data-del]");
    if(del) del.addEventListener("click",async()=>{if(!del.dataset.armed){del.dataset.armed="1";del.textContent="Tap again";return;}
      const ids=s.episodeIds||[];await write("sessions/"+sid,null,"delete");
      for(const id of ids){const e=epById(id);if(!e)continue;const d={};if(e.recordDate===s.date)d.recordDate="";if(e.status==="Scheduled to Record")d.status=deriveStatus(Object.assign({},e,{id:"__none"}),e.checklist||{});if(Object.keys(d).length)await epUpdate(id,d);}
      closeSheet();toast("Session deleted");});
    sh.querySelector("form").addEventListener("submit",async ev=>{
      ev.preventDefault();
      const ids=boxes.filter(b=>b.checked).map(b=>b.value);
      if(!ids.length){toast("Pick at least one episode");return;}
      const date=sh.querySelector("#f_date").value, title=sh.querySelector("#f_title").value.trim()||"Recording session";
      const id=sid||("s"+Date.now().toString(36));
      const data={title,date,episodeIds:ids,notes:sh.querySelector("#f_notes").value.trim(),checks:s?s.checks||{}:{},completed:s?!!s.completed:false};
      if(sid) patchLocal("sessions",sid,data); else S.sessions.push(Object.assign({id},data));
      const ok=await write("sessions/"+id,data,"set");
      if(!ok) return;
      const removed=s?(s.episodeIds||[]).filter(x=>!ids.includes(x)):[];
      for(const eid of removed){const e=epById(eid);if(!e)continue;const d={};if(e.recordDate===s.date)d.recordDate="";if(e.status==="Scheduled to Record")d.status=deriveStatus(Object.assign({},e,{id:"__none"}),e.checklist||{});if(Object.keys(d).length)await epUpdate(eid,d);}
      for(const eid of ids){const e=epById(eid);if(!e)continue;const d={recordDate:date};if(!data.completed){const st=deriveStatus(e,e.checklist||{});if(st!==e.status&&stIdx(e.status)<=4)d.status=st;}await epUpdate(eid,d);}
      closeSheet();toast("Session saved");render(true);
    });
  });
}
async function completeSession(sid){
  const s=S.sessions.find(x=>x.id===sid);if(!s)return;
  patchLocal("sessions",sid,{completed:true});
  await write("sessions/"+sid,{completed:true,completedAt:new Date().toISOString()});
  for(const eid of s.episodeIds||[]){const e=epById(eid);if(!e)continue;const cl=Object.assign({},e.checklist||{},{record:true});await epUpdate(eid,{checklist:cl,status:deriveStatus(e,cl),recordDate:s.date||e.recordDate||iso(today())});advanceGuests(eid,"Recorded",s.date||iso(today()));}
  toast(`Recorded! ${(s.episodeIds||[]).length} episode${(s.episodeIds||[]).length===1?"":"s"} moved to Recorded`);render(true);
}

/* ---------- templates ---------- */
function applyTemplate(id,key){
  const T=S.templates||{}, t=(T.episodeTypes||[]).find(x=>x.key===key), e=epById(id);if(!t||!e)return;
  const sc=scriptOf(id), hasScript=sc&&sc.words>0;
  const run=async(replaceScript)=>{
    await epUpdate(id,{type:key,outline:t.segments.map(s=>({name:s.name,minutes:s.minutes,notes:s.notes||""}))});
    if(replaceScript){
      const html=t.segments.map(s=>{
        if(/^intro/i.test(s.name)&&T.intro) return T.intro;
        if(/^outro/i.test(s.name)&&T.outro) return T.outro;
        if(/gonna say it/i.test(s.name)&&T.igsi) return T.igsi;
        return `<h2>${esc(s.name)}</h2><p>${esc(s.prompt||s.notes||"")}</p>`;
      }).join("");
      const div=document.createElement("div");div.innerHTML=html;const words=textWords(div);
      const data={html,words,wpm:(sc&&sc.wpm)||150,minutes:+(words/150).toFixed(2),updatedAt:new Date().toISOString()};
      if(sc)patchLocal("scripts",id,data);else S.scripts.push(Object.assign({id},data));
      await write("scripts/"+id,data,"set");
    }
    closeSheet();toast(`${t.name} template applied`);render(true);
  };
  if(!hasScript) return run(true);
  openSheet(`<h3>Apply ${esc(t.name)}?</h3><div class="sub">This sets the segment outline. Your script already has ${sc.words} words. Keep it, or replace it with the template's starter script?</div><div class="acts"><button class="btn" data-cancel>Cancel</button><button class="btn" id="tplKeep">Keep my script</button><button class="btn primary" id="tplRep">Replace script</button></div>`,
   s=>{s.querySelector("#tplKeep").onclick=()=>run(false);s.querySelector("#tplRep").onclick=()=>run(true);});
}

/* ---------- sheets ---------- */
function openSheet(html,bind){
  closeSheet();
  const s=document.createElement("div");s.className="scrim";
  s.innerHTML=`<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(s);
  s.addEventListener("click",e=>{if(e.target===s||e.target.closest("[data-cancel]"))closeSheet();});
  if(bind)bind(s);
}
function closeSheet(){const s=$(".scrim");if(s)s.remove();}
async function save(path,data,isNew){return write(path,data,isNew?"set":"update");}
function taskSheet(id){
  const st=S.settings||{};
  const x=id?S.tasks.find(t=>t.id===id):{title:"",phase:(st.launchPhases||[])[0]||"",due:"",owner:"Mina",done:false,notes:""};
  if(!x) return;
  openSheet(`<h3>${id?"Edit task":"New task"}</h3><form>
   <label>Task</label><input id="f_title" value="${esc(x.title)}" required>
   <div class="twoi"><div><label>Phase</label><select id="f_phase">${(st.launchPhases||[]).map(p=>`<option${p===x.phase?" selected":""}>${esc(p)}</option>`).join("")}</select></div><div><label>Due</label><input id="f_due" type="date" value="${esc(x.due||"")}"></div></div>
   <label>Owner</label><input id="f_owner" value="${esc(x.owner||"Mina")}">
   <label>Notes</label><textarea id="f_notes">${esc(x.notes||"")}</textarea>
   <div class="acts">${id?`<button type="button" class="btn danger" data-del>Delete</button>`:""}<button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Save</button></div></form>`,
   s=>{
     const del=s.querySelector("[data-del]");
     if(del) del.addEventListener("click",async()=>{if(!del.dataset.armed){del.dataset.armed="1";del.textContent="Tap again";return;}if(await write("tasks/"+id,null,"delete")){closeSheet();toast("Task deleted");}});
     s.querySelector("form").addEventListener("submit",async ev=>{
       ev.preventDefault();
       const v=k=>s.querySelector("#f_"+k).value.trim();
       if(!v("title")) return;
       const data={title:v("title"),phase:v("phase"),due:v("due"),owner:v("owner")||"Mina",notes:v("notes")};
       const ok=await save("tasks/"+(id||("t"+Date.now().toString(36))),id?data:Object.assign({done:false,order:999},data),!id);
       if(ok){closeSheet();toast("Task saved");}
     });
   });
}
function dateSheet(){
  const st=S.settings||{};
  openSheet(`<h3>Launch date</h3><div class="sub">Episode 1 releases on this day, then one episode every Sunday. Pick a Sunday.</div><form><input id="f_d" type="date" value="${esc(st.launchDate||"")}"><div class="acts"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Save</button></div></form>`,
   s=>s.querySelector("form").addEventListener("submit",async ev=>{ev.preventDefault();const d=s.querySelector("#f_d").value;if(!d)return;if(await save("settings/brand",{launchDate:d})){closeSheet();toast("Launch date updated");}}));
}
function tagSheet(){
  openSheet(`<h3>New tagline option</h3><form><input id="f_t" placeholder="Type a tagline"><div class="acts"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Add</button></div></form>`,
   s=>s.querySelector("form").addEventListener("submit",async ev=>{ev.preventDefault();const t=s.querySelector("#f_t").value.trim();if(!t)return;const opts=[...(S.settings.taglineOptions||[])];if(!opts.includes(t))opts.push(t);if(await save("settings/brand",{taglineOptions:opts})){closeSheet();toast("Tagline added");}}));
}
function menuSheet(){
  const nk=navKey(route());
  openSheet(`<h3>All sections</h3><div class="menu"><a href="index.html"><span>🏡</span>Back to Mina HQ</a>${NAV.map(([k,l,ic,ph])=>`<a href="#${k}" style="${nk===k?"color:var(--coral)":""}"><span>${ic}</span>${l}${ph?`<span class="soon">Phase ${ph}</span>`:""}</a>`).join("")}</div>`);
}
/* Mina HQ: restore from an EndoChat Studio backup (the old Studio's "Copy backup" text) */
function restoreSheet(){
  openSheet(`<h3>Restore from backup</h3><div class="sub">In your old EndoChat Studio on claude.ai, open Settings and tap <b>Copy backup</b>. Paste it below (or pick a saved .json file). Items with the same ID are replaced; nothing else is deleted.</div>
   <form><textarea id="f_json" style="min-height:200px;font-family:monospace;font-size:12px" placeholder='{"exported": "...", "settings": {...}, "episodes": [...]}'></textarea>
   <label>Or choose a file</label><input type="file" id="f_jfile" accept=".json,application/json,text/plain">
   <div class="acts"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Restore</button></div></form>`,
  s=>{
    s.querySelector("#f_jfile").addEventListener("change",async ev=>{const f=ev.target.files[0];if(f)s.querySelector("#f_json").value=await f.text();});
    s.querySelector("form").addEventListener("submit",async ev=>{
      ev.preventDefault();let data;
      try{data=JSON.parse(s.querySelector("#f_json").value);}catch(_){toast("That doesn't look like a backup. Paste the whole thing.");return;}
      const b=s.querySelector(".btn.primary");b.disabled=true;b.textContent="Restoring…";
      let n=0;
      for(const [k,doc] of [["brand",data.settings],["templates",data.templates],["marketing",data.marketing]]){if(doc&&typeof doc==="object"){const {id:_,...rest}=doc;if(await write("settings/"+k,rest,"set"))n++;}}
      for(const c of COLLS){const list=Array.isArray(data[c])?data[c]:[];for(const doc of list){if(!doc||!doc.id)continue;const {id,...rest}=doc;if(await write(c+"/"+id,rest,"set"))n++;}}
      closeSheet();toast(`Restored ${n} item${n===1?"":"s"}`);
      if(window.__endoRefresh) window.__endoRefresh();
    });
  });
}
function curGuestId(){const r=route();return r.startsWith("guest-")?r.slice(6):null;}
function curEpId(){const r=route();return r.startsWith("ep-")?r.slice(3):r.startsWith("write-")?r.slice(6):null;}

/* Mina HQ: open private files with a short-lived signed link */
document.addEventListener("click",e=>{
  const a=e.target.closest("[data-openblob]");if(!a)return;
  e.preventDefault();e.stopPropagation();
  const w=window.open("about:blank","_blank");
  blobUrlAsync(a.dataset.openblob).then(u=>{if(u&&w)w.location.href=u;else{if(w)w.close();toast("Couldn't open that file");}});
},true);

/* ---------- events ---------- */
document.addEventListener("mousedown",e=>{if(e.target.closest(".ed-bar .tb"))e.preventDefault();});
document.addEventListener("click",async e=>{
  const el=e.target.closest("[data-tick],[data-task],[data-season],[data-f],[data-tag],[data-act],[data-theme],[data-approve],[data-epview],[data-wstab],[data-step],[data-apply-tpl],[data-src-del],[data-seg-move],[data-seg-del],[data-file-del],[data-stab],[data-sf],[data-tpl-save],[data-cmd],[data-block],[data-cue],[data-ins],[data-rtab],[data-sess-edit],[data-sess-chk],[data-sess-done],[data-card],[data-gview],[data-gcat],[data-gstage],[data-gprep],[data-gcard]");
  if(!el) return;
  if(el.closest(".sheet")&&!el.matches("[data-act]")) return;
  const d=el.dataset, id=curEpId();
  if(d.tick){const x=S.tasks.find(t=>t.id===d.tick);if(x){patchLocal("tasks",x.id,{done:!x.done});save("tasks/"+x.id,{done:x.done});render(true);}return;}
  if(d.task) return taskSheet(d.task);
  if(d.season){epFilter=d.season;epSearch="";location.hash="episodes";return;}
  if(d.f){epFilter=d.f;render(true);return;}
  if(d.epview){epView=d.epview;render(true);return;}
  if(d.wstab){flushFields();wsTab=d.wstab;render(true);return;}
  if(d.stab){scriptTab=d.stab;render(true);return;}
  if(d.sf){scriptFilter=d.sf;render(true);return;}
  if(d.rtab){recTab=d.rtab;render(true);return;}
  if(d.step&&id) return toggleStep(id,d.step);
  if(d.applyTpl&&id) return applyTemplate(id,d.applyTpl);
  if(d.tag){if(d.tag!==S.settings.tagline&&await save("settings/brand",{tagline:d.tag}))toast("Official tagline updated");return;}
  if(d.approve){if(await save("settings/brand",{[d.approve]:true}))toast("Approved");return;}
  if(d.theme){document.documentElement.classList.toggle("dark",d.theme==="dark");try{localStorage.setItem("endochat-theme",d.theme);}catch(_){}render(true);return;}
  if(d.srcDel!=null&&id){const e2=epById(id);const srcs=[...(e2.sources||[])];srcs.splice(+d.srcDel,1);epUpdate(id,{sources:srcs});render(true);return;}
  if(d.segMove&&id){const [i,dir]=d.segMove.split("|").map(Number);const segs=[...(epById(id).outline||[])];const j=i+dir;if(j<0||j>=segs.length)return;[segs[i],segs[j]]=[segs[j],segs[i]];epUpdate(id,{outline:segs});render(true);return;}
  if(d.segDel!=null&&id){const segs=[...(epById(id).outline||[])];segs.splice(+d.segDel,1);epUpdate(id,{outline:segs});render(true);return;}
  if(d.fileDel){
    if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Sure?";el.style.width="auto";el.style.padding="0 8px";setTimeout(()=>{if(el.isConnected){delete el.dataset.armed;el.textContent="🗑";}},3000);return;}
    const f=S.files.find(x=>x.id===d.fileDel);if(!f)return;
    if(f.kind!=="link"&&assetsApi){try{await assetsApi.delete(f.assetId);}catch(err){if(err&&err.code==="not_uploader"){toast("You can't delete this file");return;}}}
    S.files=S.files.filter(x=>x.id!==f.id);await write("files/"+f.id,null,"delete");toast("File removed");render(true);return;}
  if(d.tplSave){const ed=$("#tpl_"+d.tplSave);if(!ed)return;const T=S.templates||{};T[d.tplSave]=ed.innerHTML;if(await write("settings/templates",{[d.tplSave]:ed.innerHTML}))toast("Template saved");return;}
  if(d.cmd){if(d.cmd==="hl"){document.execCommand("styleWithCSS",false,true);document.execCommand("hiliteColor",false,"#F7DCC8");}else document.execCommand(d.cmd);markDirty();return;}
  if(d.block){document.execCommand("formatBlock",false,d.block);markDirty();return;}
  if(d.cue&&el.classList.contains("tb")){insertHtml(cueHtml(d.cue,d.cls)+"&nbsp;");return;}
  if(d.ins){const T=S.templates||{};if(!T[d.ins]){toast("Template not set up yet");return;}insertHtml(sanitize(T[d.ins]));return;}
  if(d.card){location.hash="ep-"+d.card;return;}
  if(d.gcard){location.hash="guest-"+d.gcard;return;}
  if(d.gview){gView=d.gview;render(true);return;}
  if(d.gcat){gFilterCat=d.gcat;render(true);return;}
  if(d.gstage){const gid=curGuestId();if(gid){flushGuest();setGuestStage(gid,d.gstage);}return;}
  if(d.gprep){const gid=curGuestId();const g=guestById(gid);const qs=((S.templates&&S.templates.guestPrep)||{})[d.gprep]||[];if(!g)return;const cur=(g.questions||"").trim();const add=qs.filter(q=>!cur.includes(q)).join("\n");if(!add){toast("Those questions are already added");return;}flushGuest();gUpdate(gid,{questions:(cur?cur+"\n":"")+add});render(true);toast("Questions added");return;}
  if(d.sessEdit) return sessSheet(d.sessEdit);
  if(d.sessChk){const [sid,k]=d.sessChk.split("|");const s=S.sessions.find(x=>x.id===sid);if(!s)return;const checks=Object.assign({},s.checks||{});checks[k]=!checks[k];patchLocal("sessions",sid,{checks});write("sessions/"+sid,{checks});render(true);return;}
  if(d.sessDone){
    if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Tap again to confirm: this marks every episode as Recorded";return;}
    return completeSession(d.sessDone);}
  switch(d.act){
    case "menu": return menuSheet();
    case "date": return dateSheet();
    case "add-task": return taskSheet(null);
    case "add-tag": return tagSheet();
    case "backup":{const txt=JSON.stringify({exported:new Date().toISOString(),...S},null,2);try{await navigator.clipboard.writeText(txt);toast("Backup copied");}catch(_){toast("Copy was blocked by the browser");}return;}
    case "hq-restore": return restoreSheet();
    case "src-add":{const u=($("#src_url").value||"").trim();if(!/^https?:\/\//i.test(u)){toast("Add a link starting with https://");return;}const srcs=[...(epById(id).sources||[]),{label:$("#src_label").value.trim(),url:u}];epUpdate(id,{sources:srcs});render(true);return;}
    case "seg-add":{const segs=[...(epById(id).outline||[]),{name:"New segment",minutes:5,notes:""}];epUpdate(id,{outline:segs});render(true);return;}
    case "seg-igsi":{const segs=[...(epById(id).outline||[]),{name:"I'm Gonna Say It",minutes:2,notes:"Sassy, direct, respectful. Call out one myth or dismissive attitude."}];epUpdate(id,{outline:segs});render(true);return;}
    case "seg-std":{const f=(S.settings&&S.settings.episodeFormat)||[];const mins={"Introduction":2,"Main Conversation":25,"Reflection / Key Takeaways":4,"Community Call to Action & Outro":2};epUpdate(id,{outline:f.map(x=>({name:x.name,minutes:mins[x.name]||5,notes:""}))});render(true);return;}
    case "link-add":{const u=($("#lnk_url").value||"").trim();if(!/^https?:\/\//i.test(u)){toast("Add a link starting with https://");return;}const fid="f"+Date.now().toString(36);const doc={episodeId:id,category:$("#lnk_cat").value,kind:"link",name:$("#lnk_name").value.trim()||u,url:u,uploadedAt:new Date().toISOString()};S.files.push(Object.assign({id:fid},doc));await write("files/"+fid,doc,"set");toast("Link added");render(true);return;}
    case "tp": return openTp(id);
    case "pdf": if(editorFor) await flushScript(); return pdfSheet(id);
    case "ts": {const ed=$("#editor");const sel=window.getSelection();let w=0;if(sel.rangeCount&&ed.contains(sel.anchorNode)){const r=document.createRange();r.selectNodeContents(ed);r.setEnd(sel.anchorNode,sel.anchorOffset);const frag=document.createElement("div");frag.appendChild(r.cloneContents());w=textWords(frag);}insertHtml(`<span class="cue ts" contenteditable="false" data-cue="TS">⏱ ${mmss(w/wpmNow())}</span>&nbsp;`);return;}
    case "ts-refresh": refreshTimestamps(); markDirty(); toast("Timestamps updated"); return;
    case "script-done": {await flushScript(); toggleStep(editorFor,"script"); setTimeout(updateEditorSide,50); return;}
    case "sess-new": return sessSheet(null);
    case "guest-new": return guestNewSheet(null);
    case "guest-new-ep": return guestNewSheet(id);
    case "guest-del":{if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Tap again to delete this guest for good";return;}const gid=curGuestId();const g=guestById(gid);if(!g)return;if(g.headshot&&assetsApi){try{await assetsApi.delete(g.headshot);}catch(e){}}S.guests=S.guests.filter(x=>x.id!==gid);await write("guests/"+gid,null,"delete");toast("Guest deleted");location.hash="guests";return;}
    case "head-del":{const gid=curGuestId();const g=guestById(gid);if(!g||!g.headshot)return;if(assetsApi){try{await assetsApi.delete(g.headshot);}catch(e){}}await gUpdate(gid,{headshot:""});render(true);return;}
    case "q-copy":{const g=guestById(curGuestId());const txt=QUESTIONNAIRE.replace("[Guest name]",(g&&g.name||"").split(" ")[0]||"there");try{await navigator.clipboard.writeText(txt);toast("Questionnaire copied");}catch(_){openSheet(`<h3>Guest questionnaire</h3><div class="sub">Copying was blocked. Select the text below and copy it.</div><textarea style="width:100%;min-height:50vh;border:1.5px solid var(--line);border-radius:12px;padding:10px;background:var(--bg);color:var(--ink)">${esc(txt)}</textarea><div class="acts"><button class="btn" data-cancel>Close</button></div>`);}return;}
    case "q-sent":{const gid=curGuestId();await gUpdate(gid,{consent:"Sent"});render(true);toast("Release marked as sent");return;}
  }
});
document.addEventListener("input",e=>{
  const t=e.target;
  if(t.id==="epq"){epSearch=t.value;const pos=t.selectionStart;render(true);const i=$("#epq");if(i){i.focus();i.setSelectionRange(pos,pos);}return;}
  if(t.classList&&t.classList.contains("mini-ed")){const k=t.id.replace("tpl_","");clearTimeout(tplTimers[k]);tplTimers[k]=setTimeout(()=>{if(S.templates)S.templates[k]=t.innerHTML;write("settings/templates",{[k]:t.innerHTML});},1200);return;}
  if(t.id==="gq"){gSearch=t.value;const pos=t.selectionStart;render(true);const i=$("#gq");if(i){i.focus();i.setSelectionRange(pos,pos);}return;}
  if(t.dataset.gfield){const gid=curGuestId();if(gid)queueGuest(gid,t.dataset.gfield,t.value);return;}
  const id=curEpId(); if(!id) return;
  if(t.dataset.field) queueField(id,t.dataset.field,t.value);
  if(t.dataset.seg!=null){const segs=(epById(id).outline||[]).map(x=>Object.assign({},x));const s=segs[+t.dataset.seg];if(!s)return;s[t.dataset.k]=t.dataset.k==="minutes"?(+t.value||0):t.value;patchLocal("episodes",id,{outline:segs});queueField(id,"outline",segs);}
});
document.addEventListener("change",e=>{
  const t=e.target, id=curEpId();
  if(t.matches("[data-status]")&&id){setStatus(id,t.value);toast("Status updated");return;}
  if(t.dataset&&t.dataset.field&&(t.tagName==="SELECT"||t.type==="date")){queueField(id,t.dataset.field,t.value);flushFields();if(t.dataset.field==="season"||t.dataset.field==="release")setTimeout(()=>render(true),50);}
  if(t.id==="fileIn"&&id){uploadFiles(id,[...t.files]);t.value="";}
  if(t.id==="gstage"){gFilterStage=t.value;render(true);return;}
  if(t.id==="headIn"){uploadHeadshot(curGuestId(),t.files[0]);t.value="";return;}
  if(t.matches&&t.matches("[data-linkguest]")&&t.value&&id){gUpdate(t.value,{episodeId:id});toast("Guest linked");render(true);return;}
  if(t.dataset&&t.dataset.gfield&&(t.tagName==="SELECT"||t.type==="date")){const gid=curGuestId();if(!gid)return;if(t.dataset.gfield==="category"){gPending.subtype=G_CATS[t.value][0];patchLocal("guests",gid,{subtype:G_CATS[t.value][0]});}queueGuest(gid,t.dataset.gfield,t.value);flushGuest();setTimeout(()=>render(true),50);}
});
document.addEventListener("dragover",e=>{const dz=e.target.closest&&e.target.closest("#drop");if(dz){e.preventDefault();dz.style.borderColor="var(--coral)";}});
document.addEventListener("drop",e=>{const dz=e.target.closest&&e.target.closest("#drop");if(dz){e.preventDefault();const id=curEpId();if(id)uploadFiles(id,[...e.dataTransfer.files]);}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeSheet();closeTp();}if((e.metaKey||e.ctrlKey)&&e.key==="s"&&editorFor){e.preventDefault();flushScript();}});

/* ---------- marketing events ---------- */
document.addEventListener("click",async e=>{
  const el=e.target.closest("[data-mtab],[data-mk],[data-post],[data-calv],[data-calnav],[data-gfx-new],[data-gcolor],[data-gexp],[data-clip],[data-nl],[data-nl-new],[data-nltab],[data-unsub],[data-sub-del],[data-ctask],[data-ctask-del],[data-campep-del],[data-promo-done],[data-promo-inc],[data-promo-go]");
  if(!el||el.closest(".sheet")) return;
  const d=el.dataset, r=route();
  const epId=curEpId(), campId=r.startsWith("camp-")?r.slice(5):null, gfxId=r.startsWith("gfx-")?r.slice(4):null;
  if(el.tagName==="A"&&el.getAttribute("href")==="#") e.preventDefault();
  if(d.mtab){flushCamp();mTab=d.mtab;if(r!=="marketing")location.hash="marketing";else render(true);return;}
  if(d.post){if(e.defaultPrevented&&el.tagName!=="A"){}return postSheet(d.post);}
  if(d.calv){calView=d.calv;render(true);return;}
  if(d.calnav!=null){const n=+d.calnav;if(n===0)calCursor=today();else{const c=calCursor||today();calCursor=calView==="month"?new Date(c.getFullYear(),c.getMonth()+n,1):addDays(c,7*n);}render(true);return;}
  if(d.gfxNew) return gfxNew(d.gfxNew);
  if(d.gcolor&&gfxId){const [k,c]=d.gcolor.split("|");const g=S.graphics.find(x=>x.id===gfxId);queueGfx(gfxId,{colors:Object.assign({},g.colors,{[k]:c})});document.querySelectorAll(`[data-gcolor^="${k}|"]`).forEach(b=>b.classList.toggle("on",b===el));return;}
  if(d.gexp&&gfxId) return gfxExport(gfxId,d.gexp);
  if(d.clip) return clipSheet(d.clip);
  if(d.nl) return nlSheet(d.nl);
  if(d.nlNew) return nlNew(d.nlNew);
  if(d.nltab){nlTab=d.nltab;render(true);return;}
  if(d.unsub){await mkSave("subscribers",d.unsub,{status:"unsubscribed",unsubscribedAt:new Date().toISOString()});toast("Unsubscribed. They won't get future emails.");render(true);return;}
  if(d.subDel){if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Sure?";el.style.width="auto";return;}S.subscribers=S.subscribers.filter(x=>x.id!==d.subDel);await write("subscribers/"+d.subDel,null,"delete");toast("Subscriber deleted");render(true);return;}
  if(d.ctask!=null&&campId){const c=campById(campId);const t=(c.tasks||[]).map(x=>Object.assign({},x));t[+d.ctask].done=!t[+d.ctask].done;campUpdate(campId,{tasks:t});return;}
  if(d.ctaskDel!=null&&campId){const c=campById(campId);const t=(c.tasks||[]).slice();t.splice(+d.ctaskDel,1);campUpdate(campId,{tasks:t});return;}
  if(d.campepDel&&campId){const c=campById(campId);campUpdate(campId,{episodeIds:(c.episodeIds||[]).filter(x=>x!==d.campepDel)});return;}
  if(d.promoDone!=null&&epId){const it=(epById(epId).promo||[]).map(x=>Object.assign({},x));const x=it[+d.promoDone];x.done=(x.done||0)>=x.qty?0:x.qty;epUpdate(epId,{promo:it});render(true);return;}
  if(d.promoInc&&epId){const [i,n]=d.promoInc.split("|").map(Number);const it=(epById(epId).promo||[]).map(x=>Object.assign({},x));it[i].done=Math.max(0,Math.min(it[i].qty,(it[i].done||0)+n));epUpdate(epId,{promo:it});render(true);return;}
  if(d.promoGo) return promoGo(d.promoGo,epId);
  switch(d.mk){
    case "camp-new": return campNewSheet(null);
    case "camp-ep": return campNewSheet(epId);
    case "post-new": return postSheet(null);
    case "post-sched": return postSheet(null,{date:iso(addDays(today(),1)),time:"12:00",approval:"Approved"});
    case "post-on": return postSheet(null,{date:d.date});
    case "post-ep": return postSheet(null,{episodeId:epId});
    case "post-camp": return postSheet(null,{campaignId:campId});
    case "asset-up": return assetSheet();
    case "weekly": return weeklySheet();
    case "ctask-add":{const v=($("#ctaskNew").value||"").trim();if(!v)return;const c=campById(campId);campUpdate(campId,{tasks:[...(c.tasks||[]),{t:v,done:false}]});return;}
    case "camp-del":{if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Tap again: posts stay, but lose this campaign tag";return;}S.campaigns=S.campaigns.filter(x=>x.id!==campId);await write("campaigns/"+campId,null,"delete");mTab="campaigns";location.hash="marketing";return;}
    case "ai-go": return aiGenerate();
    case "ai-stop": if(aiCtl)aiCtl.abort(); return;
    case "ai-copy":{try{await navigator.clipboard.writeText($("#ai_out").value);toast("Copied");}catch(_){toast("Copy was blocked");}return;}
    case "ai-post":{const txt=$("#ai_out").value.trim();if(!txt){toast("Nothing to save yet");return;}const ep=epById($("#ai_ep").value),type=$("#ai_type").value,t=AI_TYPES.find(x=>x[0]===type);const id=nid("p");
      await mkSave("posts",id,{platform:t[2],category:type==="question"?"Audience question / poll":type==="carousel"?"Educational takeaway":"New episode announcement",title:`${t[1]}${ep?" · "+epLabel(ep):""}`,caption:txt,episodeId:ep?ep.id:"",episodeTitleAtWrite:ep?ep.title:"",campaignId:"",date:"",time:"",media:"",approval:"Awaiting approval",publishing:"Unscheduled",source:"ai",createdAt:new Date().toISOString()},true);
      toast("Saved. Awaiting your approval");postSheet(id);return;}
    case "ai-nl":{const txt=$("#ai_out").value.trim();if(!txt){toast("Nothing to save yet");return;}return nlNew("New Episode Alert",$("#ai_ep").value,txt);}
    case "gfx-del":{if(!el.dataset.armed){el.dataset.armed="1";el.textContent="Tap again to delete";return;}S.graphics=S.graphics.filter(x=>x.id!==gfxId);await write("graphics/"+gfxId,null,"delete");mTab="graphics";location.hash="marketing";return;}
    case "gfx-img-del": queueGfx(gfxId,{image:""}); render(true); return;
    case "gfx-tofiles":{const g=S.graphics.find(x=>x.id===gfxId);if(!assetsApi){toast("Saving files isn't available right now");return;}if(!g.episodeId&&!g.campaignId){toast("Link an episode or campaign first");return;}toast("Saving PNG…");try{const {blob}=await gfxBlob(g,"png");const r2=await assetsApi.upload(blob,{type:"image/png",name:(g.name||"Graphic")+".png"});const fid=nid("f");const doc={episodeId:g.episodeId||"",campaignId:g.campaignId||"",category:"promo",kind:"upload",name:(g.name||"Graphic")+".png",assetId:r2.id,contentType:"image/png",size:r2.sizeBytes,uploadedAt:new Date().toISOString(),graphicId:gfxId};S.files.push(Object.assign({id:fid},doc));await write("files/"+fid,doc,"set");toast("Saved to files. You can attach it to posts.");}catch(err){toast("Couldn't save the PNG");}return;}
    case "clip-new": return clipSheet(null);
    case "sub-new": return subSheet();
    case "sub-import": return subImportSheet();
    case "sub-copy":{const em=S.subscribers.filter(x=>x.status!=="unsubscribed").map(x=>x.email).join(", ");if(!em){toast("No subscribers yet");return;}try{await navigator.clipboard.writeText(em);toast("Emails copied");}catch(_){toast("Copy was blocked");}return;}
    case "promo-gen":{await epUpdate(epId,{promo:PROMO_DEFAULT.map(([key,label,qty])=>({key,label,qty,done:0}))});toast("Promo checklist created");render(true);return;}
  }
});
function assetSheet(){
  if(!assetsApi){toast("Uploads aren't available right now");return;}
  openSheet(`<h3>Upload promotional asset</h3><form><input type="file" id="f_file" accept="image/*,.pdf,.mp4,.webm" required>
   <label>Type</label><select id="f_cat"><option value="promo">Promo asset</option><option value="artwork">Artwork</option></select>
   <div class="twoi"><div><label>Episode</label><select id="f_ep"><option value="">None</option>${sortEps(S.episodes).map(x=>`<option value="${x.id}">${esc(epLabel(x))}</option>`).join("")}</select></div><div><label>Campaign</label><select id="f_camp"><option value="">None</option>${S.campaigns.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></div></div>
   <div class="acts"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Upload</button></div></form>`,
  s=>s.querySelector("form").addEventListener("submit",async ev=>{ev.preventDefault();const f=s.querySelector("#f_file").files[0];if(!f)return;const b=s.querySelector(".btn.primary");b.disabled=true;b.textContent="Uploading…";
    try{const r2=await assetsApi.upload(f,!f.type&&/pdf$/i.test(f.name)?{type:"application/pdf"}:undefined);const fid=nid("f");const doc={episodeId:s.querySelector("#f_ep").value,campaignId:s.querySelector("#f_camp").value,category:s.querySelector("#f_cat").value,kind:"upload",name:f.name,assetId:r2.id,contentType:r2.contentType,size:r2.sizeBytes,uploadedAt:new Date().toISOString()};S.files.push(Object.assign({id:fid},doc));await write("files/"+fid,doc,"set");closeSheet();toast("Uploaded. You can attach it to a post.");render(true);}
    catch(err){b.disabled=false;b.textContent="Upload";toast(err&&err.code==="too_large"?"File is over 20 MB":"Couldn't upload that file");}}));
}
document.addEventListener("input",e=>{
  const t=e.target, r=route();
  if(t.dataset.gf&&r.startsWith("gfx-")){const id=r.slice(4);const g=S.graphics.find(x=>x.id===id);queueGfx(id,{fields:Object.assign({},g.fields,{[t.dataset.gf]:t.value})});return;}
  if(t.dataset.gx==="name"&&r.startsWith("gfx-")){queueGfx(r.slice(4),{name:t.value});return;}
  if(t.dataset.cfield&&r.startsWith("camp-")){queueCamp(r.slice(5),t.dataset.cfield,t.value);return;}
  if(t.dataset.cmetric&&r.startsWith("camp-")){const id=r.slice(5);const c=campById(id);queueCamp(id,"metrics",Object.assign({},c.metrics||{},{[t.dataset.cmetric]:t.value===""?null:+t.value}));return;}
});
document.addEventListener("change",async e=>{
  const t=e.target, r=route();
  if(t.dataset.gx&&t.dataset.gx!=="name"&&r.startsWith("gfx-")){queueGfx(r.slice(4),{[t.dataset.gx]:t.value});return;}
  if(t.dataset.gcolorCustom&&r.startsWith("gfx-")){const id=r.slice(4);const g=S.graphics.find(x=>x.id===id);queueGfx(id,{colors:Object.assign({},g.colors,{[t.dataset.gcolorCustom]:t.value})});return;}
  if(t.id==="gfxImg"&&r.startsWith("gfx-")){const f=t.files[0];if(!f||!assetsApi)return;toast("Uploading photo…");try{const r2=await assetsApi.upload(f);queueGfx(r.slice(4),{image:r2.id});render(true);}catch(err){toast("Couldn't upload the photo");}return;}
  if(t.dataset.cfield&&r.startsWith("camp-")&&(t.tagName==="SELECT"||t.type==="date")){queueCamp(r.slice(5),t.dataset.cfield,t.value);flushCamp();setTimeout(()=>render(true),50);return;}
  if(t.matches("[data-campep]")&&t.value&&r.startsWith("camp-")){const c=campById(r.slice(5));campUpdate(c.id,{episodeIds:[...(c.episodeIds||[]),t.value]});return;}
  if(t.dataset.promoQty!=null){const id=curEpId();const it=(epById(id).promo||[]).map(x=>Object.assign({},x));it[+t.dataset.promoQty].qty=+t.value;it[+t.dataset.promoQty].done=Math.min(it[+t.dataset.promoQty].done||0,+t.value);epUpdate(id,{promo:it});render(true);return;}
});

/* ---------- data ---------- */
render(true);
function subscribe(){
  const timer=setTimeout(()=>{if(!Object.values(ready).every(Boolean)){loadNote="Still connecting to your studio data… check your connection.";render();}},10000);
  const done=()=>{if(Object.values(ready).every(Boolean)){clearTimeout(timer);loadNote="";}render();};
  const fail=err=>{clearTimeout(timer);db=null;loadNote=err&&err.code==="revoked"?"Access to this studio's data ended.":"Couldn't load your studio data. Reopen the page to try again.";Object.keys(ready).forEach(k=>ready[k]=true);render(true);};
  db.doc("settings/brand").onSnapshot(s=>{S.settings=s.exists?s.data():{};ready.settings=true;done();},fail);
  db.doc("settings/marketing").onSnapshot(s=>{S.marketing=s.exists?s.data():{};ready.marketing=true;done();},fail);
  db.doc("settings/templates").onSnapshot(s=>{S.templates=s.exists?s.data():{};ready.templates=true;done();},fail);
  COLLS.forEach(c=>{
    db.collection(c).onSnapshot(q=>{
      const local=S[c];
      S[c]=q.docs.map(x=>Object.assign({id:x.id},x.data()));
      if(c==="episodes"&&fieldEp&&Object.keys(fieldPending).length){const e=S[c].find(x=>x.id===fieldEp);if(e)Object.assign(e,fieldPending);}
      ready[c]=true;done();
    },fail);
  });
}
const NOT_SIGNED="Sign in to Mina HQ to load your studio.";
if(window.claude&&window.claude.use){
  window.claude.use("db").then(d=>{if(!d){loadNote=NOT_SIGNED;render(true);return;}db=d;subscribe();}).catch(()=>{loadNote=NOT_SIGNED;render(true);});
  window.claude.use("assets").then(a=>{assetsApi=a;if(route().startsWith("ep-")&&wsTab==="files")render();}).catch(()=>{});
  window.claude.use("downloads").then(a=>{downloadsApi=a;}).catch(()=>{});
  window.claude.use("sample").then(a=>{sampleApi=a;if(route()==="marketing"&&mTab==="ai")render();}).catch(()=>{});
} else {loadNote=NOT_SIGNED;render(true);}
})();
