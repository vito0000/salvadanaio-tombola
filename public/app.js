const LABEL={ambo:"Ambo",terno:"Terno",quaterna:"Quaterna",cinquina:"Cinquina",tombola:"Tombola",tombolino:"Tombolino"};
const KEYS=Object.keys(LABEL),COUNT={ambo:2,terno:3,quaterna:4,cinquina:5};
const DEF={ambo:0,terno:10,quaterna:15,cinquina:25,tombola:50,tombolino:0};
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}};
// Ogni tavolo ha un codice nell'indirizzo (/t/CODICE) e un accesso separato salvato sul telefono.
const TABLE=(location.pathname.match(/^\/t\/([A-Za-z0-9]{6})\/?$/)||[])[1]?.toUpperCase()||null;
const LINK=location.origin+"/t/"+TABLE,KT="t:"+TABLE,KS="seen:"+TABLE;
const tables=()=>{try{return JSON.parse(store.get("tavoli")||"[]")}catch{return []}};
const remember=(on)=>{const l=tables().filter(x=>x.c!==TABLE);if(on)l.unshift({c:TABLE,d:Date.now()});store.set("tavoli",JSON.stringify(l.slice(0,20)))};
// Chi giocava prima dell'arrivo dei codici ritrova il suo tavolo nell'elenco.
if(store.get("t")){store.set("t:TAVOLO",store.get("t"));store.set("t",null);store.set("tavoli",JSON.stringify([{c:"TAVOLO",d:Date.now()},...tables()]))}
let token=store.get(KT),missing=false,S=null,tab="gioco",busy=false,online=true,cards=null,cardsGame=null;
let pick=null,picked=new Set(),openP=null,sellP=null,adding=false,topup=false,showQr=false,passing=false;
let wasHost=null,lastPot=0;
let seen=new Set(JSON.parse(store.get(KS)||"[]")),known=null;
const draft={};
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const eur=c=>(c<0?"−":"")+(Math.abs(c)/100).toFixed(2).replace(".",",")+" €";
const cents=v=>{v=String(v||"").trim().replace("€","").trim().replace(",",".");return /^\d+(\.\d{1,2})?$/.test(v)?Math.round(parseFloat(v)*100):NaN};
const byId=id=>S.players.find(p=>p.id===id);
const COL=["#ffc53d","#ff9fb2","#a9ecc0","#9fd3ff","#ffb07a","#d9c2ff","#f2ef8a","#8fe3dc"];
const av=id=>`<span class="av" aria-hidden="true" style="background:${COL[(parseInt(id.slice(1))||0)%COL.length]}">${esc([...(byId(id)?.name||"?")][0].toUpperCase())}</span>`;
const nm=id=>esc(byId(id)?.name||"?");
const cart=n=>n+(n===1?" cartella":" cartelle");
const game=()=>S.games?.at(-1);
const val=(id,d="")=>esc(draft[id]??d);

// Logo: il maialino salvadanaio con il 90 che gli cade nella schiena e una fila di cartella sulla pancia.
const coin=(x,y,rad,n,rot=0)=>`<g transform="translate(${x} ${y}) rotate(${rot})"><circle r="${rad}" fill="#ffc53d" stroke="#0b2b23" stroke-width="4"/><circle r="${rad-6}" fill="#fff6e0"/><text y="${rad*.32}" text-anchor="middle" font-size="${rad*.9}" font-weight="800" fill="#0b2b23">${n}</text></g>`;
const logo=(cls="")=>`<svg class="logo ${cls}" xmlns="http://www.w3.org/2000/svg" font-family="Bricolage Grotesque,sans-serif" viewBox="0 0 220 190" aria-hidden="true"><g stroke="#0b2b23" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M32 104c-15 3-25-6-20-16 4-8 15-5 13 3-2 7-13 7-18 1" fill="none" stroke="#0b2b23" stroke-width="13"/><path d="M32 104c-15 3-25-6-20-16 4-8 15-5 13 3-2 7-13 7-18 1" fill="none" stroke="#ff9fb2" stroke-width="6"/><path d="M80 150v26c0 6-24 6-24 0v-32zM160 148v28c0 6-24 6-24 0v-26z" fill="#e9728b"/><path d="M103 50c-44 0-76 25-76 60 0 34 33 56 76 56 31 0 56-9 70-26 7-1 14-3 20-6 9-4 14-11 14-20s-5-17-14-20c-3-1-6-2-8-4-13-25-42-40-82-40Z" fill="#ff9fb2"/><path d="M133 57c4-17 17-28 35-27 4 17-1 31-12 42Z" fill="#e9728b"/></g><path d="M37 128c10 21 35 33 66 33 28 0 51-8 64-23-14 7-34 11-60 11-30 0-55-7-70-21Z" fill="#e9728b"/><path d="M42 90c6-13 17-22 31-27" fill="none" stroke="#ffd6de" stroke-width="7" stroke-linecap="round"/><ellipse cx="197" cy="114" rx="13" ry="20" fill="#ffc4cf" stroke="#0b2b23" stroke-width="5"/><path d="M193 108v5M202 108v5" stroke="#0b2b23" stroke-width="5" stroke-linecap="round"/><circle cx="163" cy="93" r="6.500" fill="#0b2b23"/><circle cx="165" cy="90.500" r="2.200" fill="#fff"/><ellipse cx="159" cy="114" rx="9" ry="6" fill="#ff6f8d"/><path d="M168 129c5 4 11 4 15 0" fill="none" stroke="#0b2b23" stroke-width="4.500" stroke-linecap="round"/><g class="drop">${coin(96,36,29,90,-8)}</g><path d="M63 68q33-7 66 0" fill="none" stroke="#0b2b23" stroke-width="10" stroke-linecap="round"/><g transform="rotate(-2 92 113)"><rect x="44" y="97" width="95" height="30" rx="4" fill="#fff6e0" stroke="#0b2b23" stroke-width="4"/><path d="M63 97v30M82 97v30M101 97v30M120 97v30" stroke="#0b2b23" stroke-width="3"/><g font-size="12.500" font-weight="800" fill="#0b2b23" text-anchor="middle"><text x="54" y="117">7</text><text x="91.500" y="117">47</text><text x="129" y="117">77</text></g><circle cx="72.500" cy="112" r="6.500" fill="#d42f3c"/><circle cx="110.500" cy="112" r="6.500" fill="#d42f3c"/></g></svg>`;
const brand=()=>`<header class="brand">${logo()}<span>Salvadanaio<br>della tombola</span></header>`;
const tokens=()=>[[9,8,22,"4",-14],[90,10,19,"23",12],[95,68,23,"61",-8],[4,66,20,"88",10]].map(([x,y,q,n,a])=>`<svg class="tok" style="left:${x}%;top:${y}%;width:${q*2.4}px" viewBox="-32 -32 64 64" aria-hidden="true">${coin(0,0,28,n,a)}</svg>`).join("");

function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("on"),3600)}

async function api(action,body={},okMsg){
  if(busy)return false;busy=true;lock();
  let ok=false;
  try{
    const r=await fetch("/api/"+TABLE,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action,token,...body})});
    const j=await r.json();
    if(j.missing)notFound();
    if(!j.ok)toast(j.error);
    else{
      ok=j;
      if(j.token){token=j.token;store.set(KT,token);remember(true)}
      if(j.token)hello();
      if(okMsg)toast(okMsg);
    }
    busy=false;
    if(ok)take(j.state,true);else lock();
  }catch{busy=false;lock();toast("Connessione assente: riprova tra un attimo.")}
  return ok;
}
function lock(){document.querySelectorAll("#app button[data-do]").forEach(b=>{if(busy){b.dataset.was=b.disabled?"1":"";b.disabled=true}else b.disabled=b.dataset.was==="1"})}

let ws,retry=0,beat;
const hello=()=>{if(ws?.readyState===1)ws.send(JSON.stringify({token}))};
function connect(){
  clearTimeout(connect.t);
  const w=ws=new WebSocket(location.origin.replace(/^http/,"ws")+"/ws/"+TABLE);
  w.onopen=()=>{retry=0;hello();clearInterval(beat);let miss=0;w.pong=()=>miss=0;beat=setInterval(()=>{if(++miss>2)w.close();else if(w.readyState===1)w.send("ping")},25000)};
  w.onmessage=e=>{if(w!==ws)return;if(e.data==="pong")return w.pong?.();online=true;take(JSON.parse(e.data))};
  w.onclose=()=>{if(w!==ws||missing)return;clearInterval(beat);clearTimeout(connect.o);connect.o=setTimeout(()=>{if(ws?.readyState!==1&&Date.now()-last>9000&&online){online=false;later()}},10000);connect.t=setTimeout(connect,Math.min(8000,500*2**retry++))};
}
document.addEventListener("visibilitychange",()=>{if(document.hidden||!TABLE||missing)return;if(!ws||ws.readyState>1)connect();else hello();awake()});
// Tiene acceso lo schermo, così l'avviso della vincita si vede.
let wl;async function awake(){try{if(S?.me&&!document.hidden&&(!wl||wl.released))wl=await navigator.wakeLock?.request("screen")}catch{}}

let AC;addEventListener("pointerdown",()=>{try{AC??=new(window.AudioContext||webkitAudioContext)();AC.resume()}catch{}awake()});
function jingle(){try{[523,659,784,1047,784,1047].forEach((f,i)=>{const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+i*.13;o.type="triangle";o.frequency.value=f;g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+.3);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+.32)})}catch{}try{navigator.vibrate?.([200,80,200,80,400])}catch{}}

const queue=[];
let last=0;
function take(s,now){
  if(!s.me&&token&&s.gone!==token)return; // risposta vecchia, di prima dell'accesso
  S=s;online=true;last=Date.now();
  if(!s.admin&&tab==="cassa")tab="gioco";
  if(s.admin&&wasHost===false){tab="cassa";toast("Il tabellone è tuo: da qui gestisci la serata.")}
  wasHost=s.me?s.admin:null;
  if(s.gone&&s.gone===token){token=null;store.set(KT,null);seen.clear();store.set(KS,null)}
  if(s.games){
    const g=game();
    if(g?.id!==cardsGame){cardsGame=g?.id;cards=null;pick=null;sellP=null}
    const all=s.games.flatMap(g=>Object.entries(g.awards).map(([k,a])=>({g,k,a})));
    for(const {g,k,a} of all){
      const mine=a.winners.find(w=>w.id===s.me);
      if(mine&&!seen.has(a.id)){seen.add(a.id);store.set(KS,JSON.stringify([...seen]));queue.push({g,k,amount:mine.amount})}
      else if(!mine&&known&&!known.has(a.id)&&!now)toast(LABEL[k]+" a "+a.winners.map(w=>byId(w.id).name).join(" e "));
    }
    if(known&&!now){const live=new Set(all.map(x=>x.a.id));if([...known].some(id=>!live.has(id))&&s.games.length)toast("È stato corretto un premio.")}
    known=new Set(all.map(x=>x.a.id));
  }
  celebrate();
  now?render():later();
}
function celebrate(){
  const w=$("#win");if(w.classList.contains("on")||!queue.length)return;
  const {k,g,amount}=queue.shift();
  w.innerHTML=Array.from({length:26},(_,i)=>`<i style="left:${(i*37)%100}%;animation-delay:-${(i*.41)%3}s;animation-duration:${2.4+(i%5)*.4}s"></i>`).join("")+
   `${logo("big")}<h1>${LABEL[k]}!</h1><div class="pot">+${eur(amount)}</div><p>Partita ${g.n}. Ora hai <b>${eur(byId(S.me).balance)}</b>.</p><button class="btn" id="winok">Incassa</button>`;
  w.classList.add("on");$("#winok").onclick=()=>{w.classList.remove("on");celebrate()};$("#winok").focus();jingle();
}
// Se qualcuno sta scrivendo, l'aggiornamento della pagina aspetta che finisca.
let waiting=false;
function later(){if(document.activeElement?.tagName==="INPUT"){waiting=true;return}render()}
document.addEventListener("focusout",()=>setTimeout(()=>{if(waiting&&document.activeElement?.tagName!=="INPUT")render()},350));
document.addEventListener("input",e=>{if(e.target.id){draft[e.target.id]=e.target.value;if(/^q_|^price/.test(e.target.id))sum()}});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.tagName==="INPUT"){const b=e.target.closest("[data-form]")?.querySelector(".btn[data-do]");if(b){e.preventDefault();b.click()}}});

function render(){
  waiting=false;if(!S)return;
  const y=scrollY;
  let h=online?"":'<div class="off">Connessione persa, sto riprovando…</div>';
  if(!S.me)h+=join();
  else if(!S.host)h+=choose();
  else h+=(tab==="gioco"?"":brand())+"<main>"+(tab==="gioco"?play():tab==="conti"?conti():cassa())+"</main>";
  if(S.me&&S.host)h+='<nav>'+[["gioco","Gioco"],["conti","Conti"],["cassa","Cassa"]].filter(([k])=>k!=="cassa"||S.admin).map(([k,l])=>`<button data-do="tab" data-k="${k}" ${tab===k?'aria-current="page"':""}>${l}</button>`).join("")+"</nav>";
  $("#app").innerHTML=h;scrollTo(0,y);sum();if(busy)lock();
}
const hero=()=>`<header class="hero">${tokens()}${logo("big")}<h1>Salvadanaio<br><span>della tombola</span></h1></header>`;
function home(){
  const l=tables();
  $("#app").innerHTML=hero()+`<main class="sheet"><p><b>Basta monetine e contanti sul tavolo.</b> La tombola resta quella vera: cartelle e vincite le conta il sito, e alla fine dice a ognuno a chi deve dare i soldi e quanto.</p>
<button class="btn main" data-do="create">Crea un tavolo</button><p class="or">Hai già un codice?</p>
<div data-form><label for="h_code">Codice del tavolo</label><div class="row"><input id="h_code" class="grow" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn sm" style="min-height:54px" data-do="open">Vai</button></div></div>
${l.length?`<h2>I tuoi tavoli</h2><ul class="list tables">${l.map(x=>`<li><a href="/t/${esc(x.c)}"><span class="code">${esc(x.c)}</span><span class="grow soft">${new Date(x.d).toLocaleDateString("it-IT",{day:"numeric",month:"long"})}</span>Apri</a></li>`).join("")}</ul>`:""}
<p class="soft" style="margin-top:28px">Fino a 50 persone per tavolo. Il sito non muove soldi veri e cancella ogni tavolo dopo 30 giorni che nessuno lo usa.</p></main>`;
}
function notFound(){
  missing=true;remember(false);try{ws?.close()}catch{}
  $("#app").innerHTML=brand()+`<main><h1>Questo tavolo non c'è</h1><p>Controlla il codice <span class="code">${esc(TABLE)}</span>. Se è giusto, il tavolo è stato cancellato perché nessuno lo usava da 30 giorni.</p><a class="btn main" href="/">Torna all'inizio</a></main>`;
}
const join=()=>`${hero()}<main data-form class="sheet"><p class="or" style="margin:0">Tavolo</p><p class="codebig" style="text-align:center">${TABLE}</p><p>Le cartelle sono sul tavolo, i soldi li conta questo sito. Entra e scegli quanto vuoi giocarti stasera.</p>
<label for="j_name">Nome</label><input id="j_name" autocomplete="given-name" maxlength="24" value="${val("j_name")}">
<label for="j_phone">Cellulare</label><input id="j_phone" type="tel" autocomplete="tel" value="${val("j_phone")}">
<label for="j_budget">Budget per la serata</label><div class="euro"><input id="j_budget" inputmode="decimal" value="${val("j_budget","10")}"></div>
<p style="margin-top:20px"><button class="btn main" data-do="join">Entra</button></p>
<p class="soft">Eri già dentro? Metti lo stesso nome e numero: ritrovi il tuo saldo. Il numero lo vede solo chi tiene il tabellone e sparisce quando il tavolo viene cancellato.</p></main>`;

const hostChips=()=>`<div class="chips">${S.players.filter(p=>p.phone!==null&&p.id!==S.host).map(p=>`<button class="chip" data-do="host" data-id="${p.id}">${av(p.id)}${esc(p.name)}</button>`).join("")}</div>`;
const invite=()=>`<p style="margin:0">Codice del tavolo</p><p class="codebig">${TABLE}</p><button class="btn" data-do="share">Manda il link</button>${showQr?`<div class="qr">${qr()}</div>`:`<button class="link" data-do="qr">Mostra il QR</button>`}`;
const choose=()=>`${brand()}<main><h1>Chi tiene il tabellone?</h1><p>Chi ha il tabellone completo estrae i numeri, apre le partite e assegna i premi da questo sito. Decidete insieme e toccate il suo nome.</p>${hostChips()}<p class="soft">Se manca qualcuno, aspettate che entri: comparirà qui.</p><h2>Fai entrare gli altri</h2>${invite()}</main>`;

const cells=k=>k==="tombola"||k==="tombolino"?`<div class="cells" aria-hidden="true">${'<i class="on"></i>'.repeat(15)}</div>`:`<div class="cells" aria-hidden="true">${[1,2,3,4,5].map(i=>`<i class="${i<=COUNT[k]?"on":""}"></i>`).join("")}</div>`;
function waLink(p,g,k,amount){
  if(!p.phone)return"";
  const m=`${LABEL[k]}! 🎉 ${p.name}, hai vinto ${eur(amount)} nella partita ${g.n}. Adesso nel salvadanaio hai ${eur(p.balance)}.`;
  return `<a class="btn sm" style="display:inline-block;margin:8px 8px 0 0" target="_blank" rel="noopener" href="https://wa.me/${p.phone.slice(1)}?text=${encodeURIComponent(m)}">WhatsApp a ${esc(p.name)}</a>`;
}
function prizes(g,edit){
  return `<div class="prizes">`+g.prizes.map(({key:k})=>{
    const a=g.awards[k];let x="";
    if(a){
      x=`<div class="who">${a.winners.map(w=>nm(w.id)+(a.winners.length>1?` <span>${eur(w.amount)}</span>`:"")).join(", ")}</div>`;
      if(edit)x+=`<div>${a.winners.map(w=>waLink(byId(w.id),g,k,w.amount)).join("")}<button class="link bad" data-do="unaward" data-k="${k}">Annulla premio</button></div>`;
    }else if(edit&&g.phase==="play"){
      if(pick===k){
        const n=picked.size,each=n?Math.floor(g.amounts[k]/n):0;
        x=`<p style="margin:12px 0 0">Chi ha fatto ${LABEL[k].toLowerCase()}? Se sono in più, toccali tutti.</p><div class="chips">${Object.keys(g.entries).map(id=>`<button class="chip" data-do="who" data-id="${id}" aria-pressed="${picked.has(id)}">${av(id)}${nm(id)}</button>`).join("")}</div>
        <button class="btn main" data-do="award" ${n?"":"disabled"}>${n?`Dai ${eur(each)}${n>1?" a testa":" a "+nm([...picked][0])}`:"Scegli chi ha vinto"}</button><button class="link" data-do="pick" data-k="">Chiudi</button>`;
      }
    }
    const act=edit&&!a&&g.phase==="play"&&pick!==k?`<button class="btn sm" data-do="pick" data-k="${k}" aria-label="Assegna ${LABEL[k]}">Assegna</button>`:"";
    return `<div class="prize"><div class="line">${act?"":cells(k)}<div class="nm">${LABEL[k]}</div><div class="am">${eur(g.amounts[k])}</div>${act}</div>${x}</div>`;
  }).join("")+"</div>";
}
const buyers=g=>{const e=Object.entries(g.entries).sort((a,b)=>b[1]-a[1]);return e.length?`<ul class="list">${e.map(([id,n])=>`<li class="row">${av(id)}<span class="grow n">${nm(id)}</span><span class="v">${cart(n)}</span></li>`).join("")}</ul>`:'<p class="soft">Ancora nessuno.</p>'};

const recharge=()=>`<div data-form style="margin-top:14px"><b>Quanto vuoi ricaricare?</b><div class="chips">${[5,10,20].map(n=>`<button class="chip" style="flex:1" data-do="quick" data-n="${n}">+${n} €</button>`).join("")}</div><div class="row"><div class="euro grow"><input id="t_am" aria-label="Altro importo" placeholder="Altro importo" inputmode="decimal" value="${val("t_am")}"></div><button class="btn sm" style="min-height:52px" data-do="dotopup">Ricarica</button></div><p class="soft" style="margin-top:10px">Non paghi niente adesso. Alla fine conta solo quanto hai perso o vinto, non quanto hai ricaricato.</p></div>`;
const tableFoot=()=>`<h2>Tavolo <span class="code">${TABLE}</span></h2><button class="link" data-do="share">Manda il link</button><br><a class="link" href="/" style="display:inline-block">Vai a un altro tavolo</a>`;
function play(){
  const me=byId(S.me),g=game();let h="";
  if(me){
    h+=`<div class="top">${logo()}<div class="grow"><div class="name">${esc(me.name)}</div><button class="link" style="padding:2px 0;min-height:36px" data-do="topup">${topup?"Chiudi":"Ricarica"}</button></div><b aria-label="Saldo">${eur(me.balance)}</b></div>`;
    if(topup)h+=recharge();
  }
  h+=`<p style="margin:12px 0 0">${S.admin?"Il tabellone lo tieni tu.":`Tabellone e numeri: <b>${nm(S.host)}</b>`}</p>`;
  if(!g)return h+`<h1>Si comincia tra poco</h1><p>${S.admin?"Apri la prima partita dalla Cassa: poi qui":"Quando "+nm(S.host)+" apre la prima partita, qui"} scegli quante cartelle prendere.</p>`+tableFoot();
  h+=`${g.done?result()+'<button class="link" data-do="tab" data-k="conti">Vedi tutti i conti</button>':""}<h2>Partita ${g.n}: ${g.done?"finita":g.phase==="sale"?"cartelle in vendita":"si gioca"}</h2><section class="bank"><div><div class="pot">${eur(g.pot)}</div><p>nel salvadanaio, con ${cart(Object.values(g.entries).reduce((a,b)=>a+b,0))} da ${eur(g.price)}</p></div>${logo(g.pot>lastPot?"bump":"")}</section>`;lastPot=g.pot;
  if(me){
    const mine=g.entries[me.id]||0;
    if(g.phase==="sale"){
      const free=me.balance+mine*g.price,max=Math.min(200,Math.floor(free/g.price)),n=Math.max(0,Math.min(cards??(mine||1),max));
      if(max||mine)h+=`<div class="step"><button data-do="dec" aria-label="Una in meno" ${n<=0?"disabled":""}>−</button><div aria-live="polite"><b>${n}</b><small>${n===1?"cartella":"cartelle"}, ${eur(n*g.price)}</small></div><button data-do="inc" aria-label="Una in più" ${n>=max?"disabled":""}>+</button></div>`;
      if(S.admin&&n!==6&&max>=6)h+=`<button class="link" data-do="six">Prendi tutto il tabellone: 6 cartelle</button>`;
      if(n===mine)h+=mine?`<p><b>Hai preso ${cart(mine)}.</b> Puoi cambiare finché non si parte.</p>`:max?"":`<h2>Hai finito i soldi</h2><p>Ti restano ${eur(me.balance)} e una cartella costa ${eur(g.price)}. Ricarica e continui a giocare.</p>`+(topup?"":recharge());
      else h+=`<button class="btn main" data-do="buy" data-n="${n}">${n?`${mine?"Cambia: metti":"Metti"} ${eur(n*g.price)}`:"Ridammi i soldi"}</button><p class="soft" style="margin-top:8px">Te ne restano ${eur(free-n*g.price)}.</p>`;
    }else h+=`<p>${mine?`Giochi con <b>${cart(mine)}</b>.`:"Questa partita la guardi."}</p>`;
  }
  h+=prizes(g);
  return h+`<h2>Chi gioca</h2>`+buyers(g)+tableFoot();
}

const total=l=>l.reduce((a,m)=>a+m.amount,0);
const moveRows=l=>`<div class="heads"><span>Chi dà</span><span>Chi riceve</span></div>`+l.map(m=>`<div class="move ${m.from===S.me||m.to===S.me?"me":""}"><div class="p">${av(m.from)}<span>${nm(m.from)}</span></div><div class="a" aria-label="dà ${eur(m.amount)} a">${eur(m.amount)}</div><div class="p to">${av(m.to)}<span>${nm(m.to)}</span></div></div>`).join("");
const moves=()=>S.settle.moves.length?`<div class="card pad">${moveRows(S.settle.moves)}</div><p class="soft">Vale per tutta la serata finora. Pagate una volta sola, alla fine: il sito non sposta soldi veri.</p>`:`<p>Per ora siete pari.</p>`;
function mineBox(){
  if(!S.games.some(g=>g.done))return `<div class="money"><h2>Ancora nessun conto</h2><p>Appena finisce la prima partita, qui leggi a chi devi dare i soldi o da chi li ricevi.</p></div>`;
  const give=S.settle.moves.filter(m=>m.from===S.me),get=S.settle.moves.filter(m=>m.to===S.me);
  if(give.length)return `<div class="money give"><h2>Finora devi dare</h2><div class="tot">${eur(total(give))}</div><ul>${give.map(m=>`<li>${av(m.to)}<span class="grow">a ${nm(m.to)}</span><b>${eur(m.amount)}</b></li>`).join("")}</ul></div>`;
  if(get.length)return `<div class="money get"><h2>Finora devi ricevere</h2><div class="tot">${eur(total(get))}</div><ul>${get.map(m=>`<li>${av(m.from)}<span class="grow">da ${nm(m.from)}</span><b>${eur(m.amount)}</b></li>`).join("")}</ul></div>`;
  return `<div class="money"><h2>Sei in pari</h2><p>Non devi dare e non devi ricevere niente.</p></div>`;
}
const result=()=>mineBox()+`<h2>Chi deve dare a chi</h2>`+moves();

function conti(){
  const g=game(),open=g&&!g.done,net=Object.fromEntries(S.settle.nets.map(n=>[n.id,n.net]));
  let h=`<h1>I conti della serata</h1>`;
  if(open)h+=`<p class="soft">La partita ${g.n} è ancora in corso: entra in questi conti quando finisce.</p>`;
  h+=mineBox()+`<h2>Totale: chi deve dare a chi</h2>`+moves();
  const ps=[...S.players].sort((a,b)=>net[b.id]-net[a.id]);
  const grp=(t,l)=>l.length?`<h2>${t}</h2><ul class="list">${l.map(p=>`<li class="row">${av(p.id)}<span class="grow n">${esc(p.name)}<small>Ha speso ${eur(spent[p.id]||0)}, ha preso ${eur(won[p.id]||0)}</small></span><span class="v">${net[p.id]>0?"+":""}${eur(net[p.id])}</span></li>`).join("")}</ul>`:"";
  const spent={},won={};
  for(const x of S.games.filter(x=>x.done)){for(const [id,n] of Object.entries(x.entries))spent[id]=(spent[id]||0)+n*x.price;for(const a of Object.values(x.awards))for(const w of a.winners)won[w.id]=(won[w.id]||0)+w.amount}
  h+=grp("Chi ha vinto",ps.filter(p=>net[p.id]>0))+grp("Chi ha perso",ps.filter(p=>net[p.id]<0).reverse())+grp("Chi è in pari",ps.filter(p=>!net[p.id]));
  const old=S.games.filter(g=>g.done).reverse();
  if(old.length)h+=`<h2>Storico delle partite</h2><p class="soft">Qui ogni partita è contata da sola. Per pagare guardate il totale qui sopra, che le somma tutte.</p>`+old.map(g=>`<div class="card pad"><div class="row" style="font-size:21px;font-weight:800"><span class="grow">Partita ${g.n}</span><span>${eur(g.pot)}</span></div>
    <p class="soft">${g.prizes.map(({key:k})=>`${LABEL[k]}: ${g.awards[k].winners.map(w=>nm(w.id)+" "+eur(w.amount)).join(", ")}`).join("<br>")}</p>
    <ul class="list">${g.settle.nets.filter(n=>g.entries[n.id]).sort((a,b)=>b.net-a.net).map(n=>`<li class="row"><span class="grow n">${nm(n.id)} ${n.net>0?"ha vinto":n.net<0?"ha perso":"è in pari"}</span><span class="v">${n.net>0?"+":""}${eur(n.net)}</span></li>`).join("")}</ul>
    <div style="margin-top:12px">${g.settle.moves.length?moveRows(g.settle.moves):"Nessuno deve niente."}</div></div>`).join("");
  return h;
}

function cassa(){
  const g=game();let h=`<h1>La cassa</h1>`;
  if(g&&!g.done){
    h+=`<p>Partita ${g.n}, ${eur(g.price)} a cartella. Nel salvadanaio ci sono <b>${eur(g.pot)}</b>.</p>`;
    if(g.phase==="sale"){
      h+=`<button class="btn main" data-do="start" ${Object.keys(g.entries).length<2?"disabled":""}>Chiudi le vendite e gioca</button>${Object.keys(g.entries).length<2?'<p class="soft" style="margin-top:8px">Servono almeno due giocatori con le cartelle.</p>':""}<h2>Cartelle prese</h2><ul class="list">${S.players.map(p=>{const n=g.entries[p.id]||0;return `<li><div class="row">${av(p.id)}<span class="grow n">${esc(p.name)}<small>Saldo ${eur(p.balance)}</small></span><span class="v">${n}</span><button class="btn sm" data-do="sell" data-id="${p.id}">Cambia</button></div>${sellP===p.id?`<div class="row" data-form style="margin-top:10px"><input class="grow" id="sell" aria-label="Quante cartelle" inputmode="numeric" value="${val("sell",n)}"><button class="btn sm" style="min-height:52px" data-do="dosell" data-id="${p.id}">Salva</button></div>`:""}</li>`}).join("")}</ul>`;
    }else{
      h+=prizes(g,true);
      if(!Object.keys(g.awards).length)h+=`<button class="link" data-do="reopen">Riapri la vendita delle cartelle</button><br>`;
    }
    h+=`<button class="link bad" data-do="cancel">Annulla la partita e ridai i soldi</button>`;
  }else{
    if(g&&S.players.some(p=>p.phone&&p.id!==S.host))h+=`<h2 style="margin-top:14px">Chi tiene il tabellone nella partita ${g.n+1}?</h2><div class="row"><div class="grow">${av(S.host)} <b>${nm(S.host)}</b></div><button class="btn sm" data-do="pass">${passing?"Resta così":"Cambia"}</button></div>${passing?`<p style="margin:14px 0 0">Tocca chi lo prende: da quel momento gestisce tutto lui.</p>${hostChips()}`:""}`;
    const last=g?Object.fromEntries(KEYS.map(k=>[k,g.prizes.find(p=>p.key===k)?.pct||0])):DEF;
    h+=`<div data-form><h2>Apri la partita ${(g?.n||0)+1}</h2><label for="price">Prezzo di una cartella</label><div class="euro"><input id="price" inputmode="decimal" value="${val("price",g?(g.price/100).toFixed(2).replace(".",","):"0,50")}"></div>
    <h2 style="font-size:18px;margin-top:22px">Come si divide il salvadanaio</h2>${KEYS.map(k=>`<div class="quota"><label for="q_${k}">${LABEL[k]}</label><div class="pc"><input id="q_${k}" inputmode="numeric" value="${val("q_"+k,last[k])}"></div></div>`).join("")}<p id="sum" class="soft"></p><button class="btn main" data-do="newgame">Apri la vendita</button></div>`;
    if(g)h+=`<h2>Premi della partita ${g.n}, finita</h2>`+prizes(g,true);
  }
  h+=`<h2>Giocatori: ${S.players.length} su ${S.max}</h2><ul class="list">${S.players.map(p=>`<li><div class="row">${av(p.id)}<span class="grow n">${esc(p.name)}<small>${p.phone?esc(p.phone):"senza telefono"}</small></span><span class="v">${eur(p.balance)}</span><button class="btn sm" data-do="openp" data-id="${p.id}">${openP===p.id?"Chiudi":"Ricarica"}</button></div>${openP===p.id?`<label for="b_am">Importo</label><div class="euro"><input id="b_am" inputmode="decimal" value="${val("b_am","5")}"></div><div class="row" style="margin-top:10px"><button class="btn sm grow" data-do="bud" data-s="1" data-id="${p.id}">Ricarica</button><button class="btn sm grow" data-do="bud" data-s="-1" data-id="${p.id}">Togli</button></div>${p.played?"":`<button class="link bad" data-do="rm" data-id="${p.id}">Togli dal tavolo</button>`}`:""}</li>`).join("")}</ul>`;
  h+=adding?`<div data-form><label for="a_name">Nome</label><input id="a_name" maxlength="24" value="${val("a_name")}"><label for="a_phone">Cellulare, se ce l'ha</label><input id="a_phone" type="tel" value="${val("a_phone")}"><label for="a_budget">Budget</label><div class="euro"><input id="a_budget" inputmode="decimal" value="${val("a_budget","10")}"></div><p style="margin-top:14px"><button class="btn" data-do="doadd">Aggiungi</button></p></div>`:`<button class="link" data-do="add">Aggiungi chi non ha il telefono</button>`;
  if(!g?.done)h+=`<h2>Tabellone</h2><p>Lo tieni tu, quindi gestisci tu.</p>`+(passing?`<p style="margin:0">A chi lo passi?</p>${hostChips()}<button class="link" data-do="pass">Lascia stare</button>`:S.players.some(p=>p.phone&&p.id!==S.host)?`<button class="link" data-do="pass">Passalo a un altro</button>`:"");
  h+=`<h2>Fai entrare gli altri</h2>`+invite();
  return h+`<h2>Fine serata</h2><p>Prima guardate i conti e sistematevi. Poi puoi cancellare giocatori, numeri e partite.</p><button class="link bad" data-do="reset">Cancella tutto</button>`;
}
function qr(){const q=qrcode(0,"M");q.addData(LINK);q.make();return q.createSvgTag({cellSize:4,margin:0,scalable:true})}
function sum(){
  const el=$("#sum");if(!el)return;
  const t=KEYS.reduce((a,k)=>a+(parseInt($("#q_"+k).value)||0),0);
  el.textContent=t===100?"Totale 100%. Metti 0 ai premi che non usate.":`Totale ${t}%: deve fare 100%.`;
  el.style.color=t===100?"":"#ffb3b3";
}
const I=id=>$("#"+id)?.value||"";
const money=(id,f)=>{const c=cents(I(id));if(!(c>0)){toast("Scrivi un importo, per esempio 2,50.");return}return f(c)};
const clear=(...k)=>k.forEach(x=>delete draft[x]);

const DO={
  async create(){if(busy)return;busy=true;lock();try{const j=await(await fetch("/api/nuovo",{method:"POST"})).json();if(j.ok){location.href="/t/"+j.code;return}toast(j.error)}catch{toast("Connessione assente: riprova tra un attimo.")}busy=false;lock()},
  open(){const c=I("h_code").trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(c))return toast("Il codice ha 6 caratteri, lettere e numeri.");location.href="/t/"+c},
  tab(d){tab=d.k;render();scrollTo(0,0)},
  async join(){const r=await api("join",{name:I("j_name"),phone:I("j_phone"),budget:cents(I("j_budget"))||0});if(r){document.activeElement?.blur();toast(r.back?"Bentornato!":"Sei dentro!");scrollTo(0,0)}},
  topup(){topup=!topup;render()},
  dotopup(){money("t_am",async c=>{topup=false;if(!await api("topup",{amount:c},"Ricarica fatta"))topup=true;else clear("t_am")})},
  async quick(d){if(await api("topup",{amount:d.n*100},"Ricaricati "+d.n+" €")){topup=false;render()}},
  inc(){step(1)},dec(){step(-1)},
  buy(d){api("cards",{n:+d.n},+d.n?"Fatto, soldi nel salvadanaio":"Soldi tornati nel budget").then(r=>{if(r){cards=null;render()}})},
  async host(d){const n=byId(d.id).name,me=d.id===S.me;if(!confirm(me?"Tieni tu il tabellone e gestisci la serata?":"Il tabellone passa a "+n+", che da adesso gestisce la cassa. Confermi?"))return;if(await api("host",{id:d.id},me?"":"Il tabellone ce l'ha "+n)){passing=false;render();scrollTo(0,0)}},
  pass(){passing=!passing;render()},
  six(){cards=6;render()},
  start(){pick=null;api("start",{},"Vendite chiuse, si gioca")},
  reopen(){api("reopen")},
  cancel(){if(confirm("Annullo la partita? Tutti riprendono i soldi messi e i premi già dati spariscono."))api("cancelGame",{},"Partita annullata, soldi ridati")},
  pick(d){pick=d.k||null;picked.clear();render()},
  who(d){picked.has(d.id)?picked.delete(d.id):picked.add(d.id);render()},
  async award(){const k=pick;if(await api("award",{game:game().id,prize:k,winners:[...picked]},LABEL[k]+" assegnato")){pick=null;picked.clear();render()}},
  unaward(d){if(confirm("Annullo "+LABEL[d.k].toLowerCase()+"? I soldi tornano nel salvadanaio."))api("unaward",{prize:d.k})},
  sell(d){sellP=sellP===d.id?null:d.id;clear("sell");render();$("#sell")?.select()},
  async dosell(d){if(await api("cards",{id:d.id,n:/^\d+$/.test(I("sell"))?+I("sell"):-1})){sellP=null;render()}},
  newgame(){money("price",async price=>{const prizes=Object.fromEntries(KEYS.map(k=>[k,parseInt(I("q_"+k))||0]));if(await api("newGame",{price,prizes},"Vendita aperta")){clear("price",...KEYS.map(k=>"q_"+k));render();scrollTo(0,0)}})},
  openp(d){openP=openP===d.id?null:d.id;clear("b_am");render()},
  bud(d){money("b_am",async c=>{if(await api("budget",{id:d.id,amount:c*d.s},"Saldo aggiornato")){openP=null;render()}})},
  rm(d){if(confirm("Tolgo "+byId(d.id).name+" dal tavolo?"))api("removePlayer",{id:d.id})},
  add(){adding=true;render()},
  async doadd(){if(await api("addPlayer",{name:I("a_name"),phone:I("a_phone"),budget:cents(I("a_budget"))||0},"Aggiunto al tavolo")){adding=false;clear("a_name","a_phone","a_budget");render()}},
  async share(){const u=LINK;try{if(navigator.share)await navigator.share({title:"Il salvadanaio della tombola",text:"Entra nel mio tavolo "+TABLE+" del salvadanaio della tombola:",url:u});else{await navigator.clipboard.writeText(u);toast("Link copiato")}}catch{}},
  qr(){showQr=true;render()},
  reset(){if(confirm("Cancello tutti i giocatori, i numeri e le partite? Non si può tornare indietro."))api("reset",{},"Cancellato tutto")},
};
function step(d){const me=byId(S.me),g=game(),mine=g.entries[me.id]||0,max=Math.min(200,Math.floor((me.balance+mine*g.price)/g.price));cards=Math.max(0,Math.min(Math.min(cards??(mine||1),max)+d,max));render()}
document.addEventListener("click",e=>{const b=e.target.closest("[data-do]");if(b&&!b.disabled)DO[b.dataset.do](b.dataset)});
if(TABLE)connect();else home();
// Riserva: se la diretta non passa (reti che la bloccano), chiede lo stato ogni pochi secondi.
async function poll(){
  if(missing)return;
  if(ws?.readyState!==1&&!document.hidden&&!busy)try{
    const r=await fetch("/api/"+TABLE,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"state",token})}),j=await r.json();
    if(j.missing)return notFound();
    if(j.ok&&!busy&&ws?.readyState!==1)take(j.state);
  }catch{if(!S)$("#app").innerHTML="<main><h1>Connessione assente</h1><p>Riprovo tra pochi secondi…</p></main>"}
  setTimeout(poll,4000);
}
if(TABLE)setTimeout(poll,1500);
