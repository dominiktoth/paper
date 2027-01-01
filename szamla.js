// Számlák közös része: nevek, meder, naptár, napi gyertya-chart, bot-kapcsoló és a PIN-es kérések
const DATA_URL=BASE+'accounts.json';
const S={data:null,sel:null,month:null,day:null,ctl:null,pin:null,busy:false,charts:{},cwin:'trade'};
const nf2={format:x=>grp(x,2)};
const short=id=>{const s=String(id); return s.length>10?'…'+s.slice(-6):s;};
const todayNY=()=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hour12:false}).formatToParts(new Date()); const g=k=>p.find(x=>x.type===k).value; let d=new Date(`${g('year')}-${g('month')}-${g('day')}T12:00:00`); if(+g('hour')>=18) d.setDate(d.getDate()+1); return d.toISOString().slice(0,10);};
const dLabel=iso=>new Date(iso+'T12:00:00').toLocaleDateString('hu-HU',{year:'numeric',month:'long',day:'numeric',weekday:'long'});
const PH={eval:'eval',funded:'funded',live:'élő',papir:'papír'}, AL={'aktív':'aktív','passzolt':'átment','bukott':'bukott','lezárt':'lezárt'};
const huErr=e=>/tradovate/i.test(e)&&/401|expired|token/i.test(e)?'login':e, maPnl=a=>((a.napok||{})[todayNY()]||{}).pnl||0;
const accType=a=>{const c=a.csomag||'',g=a.ceg||'';return (c.toLowerCase().startsWith(g.toLowerCase())?c:(g+' '+c).trim())+' '+(PH[a.fazis]||'');}, accName=a=>a.nev||accType(a);
function fixAccts(D){for(const a of D.szamlak||[])if(a.fazis==='eval'&&a.allapot==='aktív'&&/complet|pass/i.test(a.statusz||''))a.allapot='passzolt';return D;}
const no4=a=>String(a.id).slice(-4);
// a kártya színe: cég + szakasz; ismeretlen cégnél a névből, hogy mindig ugyanaz maradjon
const CC={lucid:{funded:'#2438C9',eval:'#5A2BC4'},myfundedfutures:{funded:'#BF420D',eval:'#0F7466'},topstep:{funded:'#1E5B8F',eval:'#3F4E63'},fundednext:{funded:'#A81E63',eval:'#7A2E8E'}},CX=['#8A2B3C','#1F6A3A','#6B4A12','#2C5F7C','#4B3F9E'];
const cardCol=a=>{const c=String(a.ceg||'').toLowerCase().split(' ')[0];if(a.fazis==='live')return '#14161B';return (CC[c]||{})[a.fazis]||CX[[...c].reduce((s,x)=>s+x.charCodeAt(0),0)%CX.length];};
const start=a=>a.kezdo!=null?a.kezdo:a.egyenleg-a.pnl, goalOf=a=>a.fazis==='eval'&&a.cel?start(a)+a.cel:null;
// a sáv jobb széle: evalnál a cél, fundednél az a szint, ahonnan a legkisebb kifizetés kijön (Lucid: a profit fele, legalább $500)
const topOf=a=>goalOf(a)||start(a)+(/lucid/i.test(a.ceg)?1000:a.mll||1000), progOf=a=>a.padlo==null?0:Math.max(0,Math.min(1,(a.egyenleg-a.padlo)/((Math.max(topOf(a),a.egyenleg)-a.padlo)||1)));
function card(a,x){x=x||{};const t=x.href?'a':'button',bad=a.parna!=null&&a.parna<=0,nm=a.nev||accType(a).replace(/ (eval|funded|élő)$/,'').replace('Builder ','');
  return `<${t} class="cd ${a.allapot==='aktív'?'':'off'} ${x.cls||''}" style="--c:${cardCol(a)}" ${x.href?`href="${x.href}"`:'type="button"'} ${x.attr||''}><span class="c1"><span style="min-width:0"><b>${esc(nm)}</b><small>${PH[a.fazis]||''}, ${esc(no4(a))}</small></span><em>${usd(a.egyenleg)}<small>${sgn(a.pnl)}</small></em>${x.ck?'<span class="ck"></span>':''}</span>${a.padlo!=null?`<span class="c3"><b>${usd(Math.max(0,a.parna))}</b>${bad?'elérte a padlót':'hely a padlóig'}<i><u style="width:${progOf(a)*100}%"></u></i><span class="en"><span>padló ${usd(a.padlo)}</span><span>${goalOf(a)?'cél':'kifizetéshez'} ${usd(topOf(a))}</span></span></span>`:''}</${t}>`;}
// egyenleg-görbe a padlóval. A Lucid padlója nap végén a legmagasabb záró egyenleget követi, és a kezdő + $100-nál megáll; más cégnél csak a mostani padló ismert.
function eqChart(el,a){const k=start(a),E=(a.tradek||[]).filter(t=>!t.nyitott).map(t=>({d:t.nap,t:String(t.ki_t||t.t||''),v:t.pnl})).concat((a.kifizetesek||[]).map(p=>({d:p.nap,t:p.nap+'T23',v:-p.osszeg}))).sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:Date.parse(x.t)-Date.parse(y.t)||0);
  let s=a.egyenleg-E.reduce((q,e)=>q+e.v,0);if(Math.abs(s-k)<60)s=k;const P=[{v:s}];E.forEach(e=>P.push({v:s+=e.v,d:e.d}));if(P.length<2)P.push({v:a.egyenleg});P[P.length-1].v=a.egyenleg;
  const tr=a.forras==='tradovate'&&a.mll;let F=null;if(a.padlo!=null){if(tr){let top=k,f=k-a.mll,d=null;F=P.map((p,i)=>{if(d&&p.d&&p.d!==d){top=Math.max(top,P[i-1].v);f=Math.max(f,Math.min(k+100,top-a.mll));}d=p.d||d;return f;});F[F.length-1]=a.padlo;}else F=P.map(()=>a.padlo);}
  const G=goalOf(a),W=Math.max(300,el.clientWidth),H=W<500?190:250,n=P.length-1,A=P.map(p=>p.v).concat(F||[],G||[]),lo=Math.min(...A),hi=Math.max(...A),Y=v=>H-H*(v-lo)/((hi-lo)||1),X=i=>W*i/n,col=a.pnl<0?'var(--neg)':'var(--pos)',L=P.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(p.v).toFixed(1)).join(''),fl=F&&F.map((v,i)=>i?'H'+X(i).toFixed(1)+'V'+Y(v).toFixed(1):'M0 '+Y(v).toFixed(1)).join('');
  el.innerHTML=`<svg viewBox="0 -4 ${W} ${H+34}" role="img" aria-label="Egyenleg ${usd(a.egyenleg)}${G?', cél '+usd(G):''}${a.padlo!=null?', padló '+usd(a.padlo):''}">${G?`<line x2="${W}" y1="${Y(G)}" y2="${Y(G)}" stroke="var(--pos)" stroke-width="1.5" stroke-dasharray="2 6" stroke-linecap="round"/><text x="${W}" y="${Y(G)-15}" text-anchor="end">cél ${usd(G)}</text>`:''}${F?`<path d="${fl}" fill="none" stroke="var(--neg)" stroke-width="2" ${tr?'':'stroke-dasharray="2 6" stroke-linecap="round"'}/><text x="${W}" y="${Math.max(Y(a.padlo),Y(F[n-1]))+21}" text-anchor="end">padló ${tr?'':'most '}${usd(a.padlo)}</text>`:''}<path d="${L}L${W} ${H}H0Z" fill="${col}" opacity=".09"/><path d="${L}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><line class="vx" y1="0" y2="${H}" stroke="var(--line-2)" visibility="hidden"/><circle cx="${W}" cy="${Y(a.egyenleg)}" r="7" fill="${col}" stroke="var(--surface)" stroke-width="3"/></svg><div class="tip" hidden></div>`;
  const sv=el.querySelector('svg'),vx=el.querySelector('.vx'),tip=el.querySelector('.tip');sv.onpointermove=e=>{const r=sv.getBoundingClientRect(),i=Math.max(0,Math.min(n,Math.round((e.clientX-r.left)/r.width*n))),x=X(i)*r.width/W;vx.setAttribute('x1',X(i));vx.setAttribute('x2',X(i));vx.setAttribute('visibility','visible');tip.hidden=false;tip.innerHTML=`<b>${usd(P[i].v)}</b>${P[i].d?'<br>'+md(P[i].d):'<br>Kezdet'}${F?'<br>Padló '+usd(F[i]):''}`;tip.style.transform=`translate(${x+14+tip.offsetWidth>r.width?x-tip.offsetWidth-14:x+14}px,8px)`;};sv.onpointerleave=()=>{vx.setAttribute('visibility','hidden');tip.hidden=true;};}
function accts(){return S.data?S.data.szamlak:[];}
function sel(){return accts().concat((S.data&&S.data.papir)||[]).find(a=>a.id===S.sel);}
function calHtml(a){
  const days=a.napok||{}, keys=Object.keys(days).sort(); if(!S.month) S.month=(keys.length?keys[keys.length-1]:todayNY()).slice(0,7);
  const [y,m]=S.month.split('-').map(Number), first=new Date(y,m-1,1), last=new Date(y,m,0), today=todayNY();
  const pay={}; for(const k of a.kifizetesek||[]) (pay[k.nap]=pay[k.nap]||[]).push(k);
  let start=new Date(first); start.setDate(start.getDate()-((start.getDay()+6)%7));
  const mx=Math.max(1,...Object.values(days).map(v=>Math.abs(v.pnl)));
  let h=['H','K','Sze','Cs','P','Hét'].map(x=>`<div class="h">${x}</div>`).join(''), mT=0,mW=0,mL=0,mP=0;
  for(let d=new Date(start);;){
    let wk=0,wn=0;
    for(let i=0;i<7;i++){
      const iso=new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10), inM=d.getMonth()===m-1, v=days[iso];
      if(v){wk+=v.pnl;wn+=v.n; if(inM){mT+=v.pnl; if(v.pnl>0)mW++; else if(v.pnl<0)mL++;}}
      if(inM) for(const k of pay[iso]||[]) mP+=k.kapott!=null?k.kapott:k.osszeg;
      if(i<5) h+=`<div class="d ${v?(v.pnl>0?'w':v.pnl<0?'l':''):''} ${v?'has':''} ${inM?'':'out'} ${S.day===iso?'sel':''} ${iso===today?'today':''}" ${v?`style="--a:${(Math.abs(v.pnl)/mx).toFixed(2)}" data-d="${iso}" role="button" tabindex="0" aria-label="${dLabel(iso)}: ${sgn(v.pnl,1)}"`:''}><span class="dn">${d.getDate()}</span>${(pay[iso]||[]).map(k=>`<span class="evb">kifizetés ${usd(k.osszeg)}</span>`).join('')}${v?`<span><div class="pl ${cls(v.pnl)}">${sgn(v.pnl)}</div><div class="nt">${v.n} kötés</div></span>`:''}</div>`;
      d.setDate(d.getDate()+1);
    }
    h+=`<div class="d wk"><span></span>${wn?`<span><div class="pl ${cls(wk)}">${sgn(wk)}</div><div class="nt">${wn} kötés</div></span>`:''}</div>`;
    if(d>last) break;
  }
  return {html:h,label:first.toLocaleDateString('hu-HU',{year:'numeric',month:'long'}),sum:`A hónap: <b class="${cls(mT)}">${sgn(mT)}</b>, ${mW} nyerő és ${mL} vesztes nap${mP?`; kifizetve <b>${usd(mP)}</b>`:''}.`};
}
// ── napi chart: a nap 1 perces MNQ-gyertyái (a bot gyertya-gyorsítótárából, a Pi tölti fel: napi/<fiók>.json), rajta minden kötés belépője, SL-je, TP-je és kilépése
const OKT={nyitott:'Nyitott',tp:'Cél (TP)',stop:'Stop (SL)',sl:'Stop (SL)',time:'Idő-zárás',eod:'Nap végi zárás',be:'Nullszaldó-stop',flat:'Zárás',manual:'Kézi zárás',kill:'Napi limit'};
const PVAL={MNQ:2,NQ:20,MES:5,ES:50,M2K:5,RTY:50,MYM:.5,YM:5,MGC:10,GC:100,MCL:100,CL:1000};
const tsec=s=>{ if(!s) return null; const v=Date.parse(String(s).replace(/(\.\d{3})\d+/,'$1')); return isNaN(v)?null:v/1000; };
const NYF=new Intl.DateTimeFormat('hu-HU',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const hm=t=>{ if(t==null) return '–'; const x=NYF.format(new Date(t*1000)); return x.endsWith(':00')?x.slice(0,5):x; };
const px=v=>v==null?'–':nf2.format(v), pts=v=>grp(v,Math.abs(v)<10?2:1)+' pt';
const root=k=>{ const m=String(k||'').match(/^([A-Z0-9]+?)([FGHJKMNQUVXZ]\d{1,2})?$/); return m?m[1]:String(k||''); };
function dayList(a){ const c=S.charts[a.id], d=new Set(Object.keys(a.napok||{})); if(c&&c.d) Object.keys(c.d).forEach(x=>d.add(x)); return [...d].sort(); }
function chartDay(a){ const L=dayList(a); if(S.day&&L.includes(S.day)) return S.day; return S.day?S.day:L[L.length-1]||null; }
function dayPanel(a){
  if(!a.chart&&!(a.tradek||[]).some(t=>t.sl!=null)) return '';
  const cd=chartDay(a), L=dayList(a), i=L.indexOf(cd), TT=(a.tradek||[]).filter(t=>t.nap===cd&&t.lab!=='kézi'), v=(a.napok||{})[cd];
  return `<div class="full" id="dcPanel">
    <div class="hh"><h3>Napi chart${cd?', '+dLabel(cd):''}</h3><span class="dctl">${v?`<small class="${cls(v.pnl)}">${sgn(v.pnl,1)}</small>`:''}
      <span class="seg" role="group" aria-label="Időablak"><button type="button" data-w="trade" aria-pressed="${S.cwin!=='nap'}">A kötés körül</button><button type="button" data-w="nap" aria-pressed="${S.cwin==='nap'}">Egész nap</button></span>
      <span class="calnav"><button type="button" id="dPrev" aria-label="Előző kereskedési nap" ${i>0?'':'disabled'}>‹</button><button type="button" id="dNext" aria-label="Következő kereskedési nap" ${i>=0&&i<L.length-1?'':'disabled'}>›</button></span></span></div>
    <div class="dlg"><span><svg width="12" height="12" viewBox="0 0 12 12"><path d="M6 1 11 10H1Z" fill="var(--funded)"/></svg>Belépő</span><span><i style="background:color-mix(in srgb,var(--pos) 30%,transparent);border-top:2px solid var(--pos)"></i>Cél (TP)</span><span><i style="background:color-mix(in srgb,var(--neg) 30%,transparent);border-bottom:2px solid var(--neg)"></i>Stop (SL)</span><span><svg width="12" height="12" viewBox="0 0 12 12"><circle cx="6" cy="6" r="4.5" fill="var(--ink)"/></svg>Kilépő</span><span id="dcAgg">MNQ, New York-i idő</span></div>
    <div class="dc" id="dchart"><div class="empty">Betöltés…</div></div>
    ${TT.length?`<div class="tcards">${TT.map(tradeCard).join('')}</div>`:''}
  </div>`;
}
function tradeCard(t){
  const lg=t.o==='buy', e=tsec(t.t), x=tsec(t.ki_t), pv=PVAL[root(t.k)]||null, rsk=t.sl!=null&&t.ar!=null?Math.abs(t.ar-t.sl):null, rw=t.tp!=null&&t.ar!=null?Math.abs(t.tp-t.ar):null;
  const dur=e&&x?Math.round((x-e)/60):null, ok=t.ok?(OKT[t.ok]||t.ok):null;
  return `<div class="tcard" style="--c:var(${t.pnl>0?'--pos':t.pnl<0?'--neg':'--line-2'})"><div class="th"><b>${t.lab?esc(t.lab)+', ':''}${lg?'Long':'Short'} ${t.db??''} ${esc(t.kontr||root(t.k)||'')}</b><span class="res ${t.nyitott?'':cls(t.pnl)}">${t.nyitott?'Nyitott':sgn(t.pnl,1)}${t.R!=null?` <small class="muted" style="font-size:13px">${t.R>0?'+':t.R<0?'−':''}${grp(t.R,2)}R</small>`:''}</span></div>
    <dl><dt>Belépő</dt><dd>${px(t.ar)} <small class="muted">${hm(e)}</small></dd>${t.nyitott?'<dt>Állapot</dt><dd>Nyitott pozíció, még nincs kilépő</dd>':''}
    ${t.ki!=null?`<dt>Kilépő</dt><dd>${px(t.ki)} <small class="muted">${hm(x)}</small>${ok?` <small>${esc(ok)}</small>`:''}</dd>`:''}
    ${t.sl!=null?`<dt>Stop (SL)</dt><dd>${px(t.sl)} <small>${pts(rsk)}${pv&&t.db?', $'+grp(rsk*pv*t.db,0)+' kockázat':''}</small></dd>`:''}
    ${t.tp!=null?`<dt>Cél (TP)</dt><dd>${px(t.tp)} <small>${pts(rw)}${rsk?', '+grp(rw/rsk,2)+'R':''}</small></dd>`:''}
    ${dur!=null?`<dt>Időtartam</dt><dd>${dur<1?'1 percen belül':dur+' perc'}</dd>`:''}</dl></div>`;
}
// csak azok az oszlopok látszanak, amelyekben van adat (a kézi kötésnél nincs SL, TP, R)
function tradeTable(T){ const n=S.more?T.length:25, has=f=>T.some(f), sl=has(t=>t.sl!=null), tp=has(t=>t.tp!=null), ok=has(t=>t.ok), R=has(t=>t.R!=null), lab=has(t=>t.lab);
  return `<div class="tblwrap"><table class="tr"><thead><tr><th>Nap</th><th>Belépés</th>${lab?'<th>Láb</th>':''}<th>Irány</th><th class="r">Db</th><th class="r">Eredmény</th>${R?'<th class="r">R</th>':''}<th class="r">Be</th><th class="r">Ki</th>${sl?'<th class="r">SL</th>':''}${tp?'<th class="r">TP</th>':''}${ok?'<th class="ok">Zárás oka</th>':''}</tr></thead><tbody>${T.slice(0,n).map(t=>`<tr class="go" data-d="${esc(t.nap)}" tabindex="0" title="A nap chartja"><td>${md(t.nap)}</td><td>${hm(tsec(t.t))}</td>${lab?`<td>${esc(t.lab||'–')}</td>`:''}<td>${t.o==='buy'?'long':t.o==='sell'?'short':'–'}</td><td class="r">${t.db??'–'}</td><td class="r ${t.nyitott?'':cls(t.pnl)}"><b>${t.nyitott?'nyitott':sgn(t.pnl,1)}</b></td>${R?`<td class="r">${t.R==null?'–':rr(t.R,2)}</td>`:''}<td class="r">${px(t.ar)}</td><td class="r">${px(t.ki)}</td>${sl?`<td class="r">${px(t.sl)}</td>`:''}${tp?`<td class="r">${px(t.tp)}</td>`:''}${ok?`<td class="ok">${t.ok?esc(OKT[t.ok]||t.ok):'–'}</td>`:''}</tr>`).join('')}</tbody></table></div><p class="note" style="margin-top:10px">New York-i idő, az eredmény díjjal együtt.${T.length>n?` <button class="lnk" type="button" id="bMore">Mind a ${T.length} kötés</button>`:''}</p>`;
}
function toChart(){ const p=$('dcPanel'); if(!p) return; const r=p.getBoundingClientRect(); if(r.top<0||r.top>innerHeight*.55) p.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'}); }
function chartUrl(a){ return BASE+a.chart; }
async function loadChart(a){
  const o=S.charts[a.id]||{}; S.charts[a.id]=Object.assign({},o,{busy:true});
  try{ const r=await fetch(chartUrl(a)+'?t='+Date.now(),{cache:'no-store'}); if(!r.ok) throw 0; const j=await r.json(); S.charts[a.id]={d:j.napok||{},at:Date.now()}; }
  catch(e){ S.charts[a.id]={d:o.d||null,at:Date.now(),err:true}; }
}
function wireDay(a){
  const P=$('dcPanel'); if(!P) return; const L=dayList(a), cd=chartDay(a), i=L.indexOf(cd);
  const go=d=>{ S.day=d; S.month=d.slice(0,7); renderDetail(); };
  const pv=$('dPrev'), nx=$('dNext'); if(pv) pv.onclick=()=>{ if(i>0) go(L[i-1]); }; if(nx) nx.onclick=()=>{ if(i>=0&&i<L.length-1) go(L[i+1]); };
  P.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{ S.cwin=b.dataset.w; P.querySelectorAll('.seg button').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); paintDay(a,cd); });
  const c=S.charts[a.id];
  if(c&&c.d) paintDay(a,cd);
  if(a.chart&&(!c||(!c.busy&&Date.now()-(c.at||0)>300000))) loadChart(a).then(()=>{ if(S.sel!==a.id||!$('dchart')) return; const L2=dayList(a); if(L2.join()!==L.join()) renderDetail(); else paintDay(a,chartDay(a)); });
  else if(!a.chart) paintDay(a,cd);
}
function paintDay(a,cd){
  const box=$('dchart'); if(!box) return; const c=S.charts[a.id], B=c&&c.d&&cd?c.d[cd]:null, TT=(a.tradek||[]).filter(t=>t.nap===cd&&t.lab!=='kézi');
  if(!B||!B.m||!B.m.length){ box.innerHTML=`<div class="empty">${a.chart&&(!c||c.busy)?'Betöltés…':c&&c.err&&!c.d?'A chart-adat most nem érhető el.':'Ehhez a naphoz nincs gyertya-adat'+(TT.length?'; a kötések adatai lent.':'.')}</div>`; return; }
  const W=Math.max(300,Math.round(box.clientWidth)), mob=W<560, H=mob?300:400, L=6, R=mob?90:100, T=12, Bm=24, pw=W-L-R, ph=H-T-Bm;
  const ts=B.m.map(m=>B.t0+m*60); let a0=ts[0], a1=ts[ts.length-1]+60;
  if(S.cwin!=='nap'&&TT.length){ const en=TT.map(t=>tsec(t.t)).filter(Boolean), ex=TT.map(t=>tsec(t.ki_t)||tsec(t.t)).filter(Boolean);
    if(en.length){ let w0=Math.min(...en)-40*60, w1=Math.max(...ex)+40*60; if(w1-w0<120*60){ const md=(w0+w1)/2; w0=md-3600; w1=md+3600; } a0=Math.max(a0,Math.floor(w0/60)*60); a1=Math.min(a1,Math.ceil(w1/60)*60); } }
  const idx=[]; for(let i=0;i<ts.length;i++) if(ts[i]>=a0&&ts[i]<a1) idx.push(i);
  if(!idx.length){ box.innerHTML='<div class="empty">Ebben az ablakban nincs gyertya.</div>'; return; }
  a0=ts[idx[0]]; a1=ts[idx[idx.length-1]]+60;
  const g=[1,2,3,5,10,15,30].find(s=>pw/((a1-a0)/(60*s))>=5)||30, C=[];
  for(const i of idx){ const k=Math.floor(ts[i]/(g*60)); let q=C[C.length-1]; if(!q||q.k!==k){ q={k,t:k*g*60,o:B.o[i],h:B.h[i],l:B.l[i],c:B.c[i]}; C.push(q); } else { if(B.h[i]>q.h) q.h=B.h[i]; if(B.l[i]<q.l) q.l=B.l[i]; q.c=B.c[i]; } }
  const s0=Math.min(a0,C[0].t), s1=Math.max(a1,C[C.length-1].t+g*60);
  const vis=TT.filter(t=>{ const e=tsec(t.t); return e!=null&&e<s1&&(tsec(t.ki_t)||e)>=s0; });
  let lo=Math.min(...C.map(q=>q.l)), hi=Math.max(...C.map(q=>q.h));
  for(const t of vis) for(const v of [t.ar,t.sl,t.tp,t.ki]) if(v!=null){ lo=Math.min(lo,v); hi=Math.max(hi,v); }
  const pad=(hi-lo||10)*.06; lo-=pad; hi+=pad;
  const X=t=>L+pw*(t-s0)/(s1-s0), Y=v=>T+ph*(1-(v-lo)/(hi-lo)), f1=n=>n.toFixed(1);
  // időtengely: helyi (New York) percek a nap elejétől; a 09:30-as nyitás és a 16:00-s zárás jelölve
  const nyMin=t=>{ const p=NYF.format(new Date(t*1000)).split(':'); return (+p[0])*60+(+p[1]); }, off=((nyMin(s0)-Math.floor(s0/60))%1440+1440)%1440, loc=t=>((Math.floor(t/60)+off)%1440+1440)%1440;
  const stp=[5,10,15,30,60,120,240].find(m=>pw*(m*60)/(s1-s0)>=(mob?62:80))||240;
  let xt=''; for(let t=Math.ceil(s0/60)*60;t<=s1;t+=60){ const lm=loc(t); if(lm%stp) continue; const x=X(t); xt+=`<line x1="${f1(x)}" x2="${f1(x)}" y1="${T}" y2="${T+ph}" stroke="var(--line)" stroke-opacity=".55"/><text x="${f1(x)}" y="${H-6}" text-anchor="${x<L+18?'start':x>L+pw-18?'end':'middle'}">${String(Math.floor(lm/60)).padStart(2,'0')}:${String(lm%60).padStart(2,'0')}</text>`; }
  for(const [lm,nm] of [[570,'nyitás'],[960,'zárás']]){ for(let t=Math.ceil(s0/60)*60;t<=s1;t+=60) if(loc(t)===lm){ const x=X(t); xt+=`<line x1="${f1(x)}" x2="${f1(x)}" y1="${T}" y2="${T+ph}" stroke="var(--gold)" stroke-opacity=".55" stroke-dasharray="3 4"/><text x="${f1(x+4)}" y="${T+11}" style="fill:var(--gold)">${nm}</text>`; break; } }
  const raw=(hi-lo)/(mob?5:7), mag=Math.pow(10,Math.floor(Math.log10(raw))), ys=[1,2,2.5,5,10].map(m=>m*mag).find(v=>v>=raw)||10*mag;
  let yt=''; const yl=[]; for(let v=Math.ceil(lo/ys)*ys;v<=hi;v+=ys){ const y=Y(v); yt+=`<line x1="${L}" x2="${L+pw}" y1="${f1(y)}" y2="${f1(y)}" stroke="var(--line)" stroke-opacity=".55"/>`; yl.push([y,v]); }
  // gyertyák (növekvő: menta, csökkenő: rózsa); vékony test, kanóc 1 px
  const cw=Math.max(1,Math.min(11,pw*(g*60)/(s1-s0)*.68));
  let cs=''; for(const q of C){ const x=X(q.t+g*30), up=q.c>=q.o, col=up?'var(--pos)':'var(--neg)', y0=Y(Math.max(q.o,q.c)), y1=Y(Math.min(q.o,q.c));
    cs+=`<line x1="${f1(x)}" x2="${f1(x)}" y1="${f1(Y(q.h))}" y2="${f1(Y(q.l))}" stroke="${col}" stroke-opacity=".85"/><rect x="${f1(x-cw/2)}" y="${f1(y0)}" width="${f1(cw)}" height="${f1(Math.max(1,y1-y0))}" fill="${col}" fill-opacity="${up?.8:.85}"/>`; }
  // kötések: TP- és SL-sáv a belépőtől a kilépőig, a szintek vonala, belépő-háromszög, kilépő-kör; jobb oldalt ár-címkék
  let zs='', mk='', tags=[];
  vis.forEach((t,n)=>{ const e=tsec(t.t), x0=Math.max(L,X(e)), xx=tsec(t.ki_t), x1=xx!=null?Math.min(L+pw,X(xx)):x0, xe=Math.min(L+pw,Math.max(x1,x0+26)), lg=t.o==='buy', ye=Y(t.ar), nm='';
    if(t.tp!=null){ const y=Y(t.tp); zs+=`<rect x="${f1(x0)}" y="${f1(Math.min(y,ye))}" width="${f1(xe-x0)}" height="${f1(Math.abs(y-ye))}" fill="var(--pos)" fill-opacity=".13"/><line x1="${f1(x0)}" x2="${f1(xe)}" y1="${f1(y)}" y2="${f1(y)}" stroke="var(--pos)" stroke-width="1.5"/>`; tags.push({y,t:'TP'+nm+' '+px(t.tp),c:'var(--pos)'}); }
    if(t.sl!=null){ const y=Y(t.sl); zs+=`<rect x="${f1(x0)}" y="${f1(Math.min(y,ye))}" width="${f1(xe-x0)}" height="${f1(Math.abs(y-ye))}" fill="var(--neg)" fill-opacity=".13"/><line x1="${f1(x0)}" x2="${f1(xe)}" y1="${f1(y)}" y2="${f1(y)}" stroke="var(--neg)" stroke-width="1.5"/>`; tags.push({y,t:'SL'+nm+' '+px(t.sl),c:'var(--neg)'}); }
    zs+=`<line x1="${f1(x0)}" x2="${f1(xe)}" y1="${f1(ye)}" y2="${f1(ye)}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 3"/>`; tags.push({y:ye,t:'Be'+nm+' '+px(t.ar),c:'var(--funded)'});
    if(t.ki!=null&&xx!=null) mk+=`<line x1="${f1(x0)}" y1="${f1(ye)}" x2="${f1(x1)}" y2="${f1(Y(t.ki))}" stroke="var(--ink)" stroke-opacity=".7" stroke-dasharray="2 3"/><circle cx="${f1(x1)}" cy="${f1(Y(t.ki))}" r="5.5" fill="${t.pnl>0?'var(--pos)':t.pnl<0?'var(--neg)':'var(--ink)'}" stroke="var(--void)" stroke-width="2"><title>Kilépő ${hm(xx)} · ${px(t.ki)}</title></circle>`;
    const ty=lg?ye+12:ye-12, d=lg?`M${f1(x0)} ${f1(ye+3)}l7 12h-14Z`:`M${f1(x0)} ${f1(ye-3)}l7 -12h-14Z`;
    mk+=`<path d="${d}" fill="var(--funded)" stroke="var(--void)" stroke-width="2" paint-order="stroke"><title>Belépő ${hm(e)} · ${px(t.ar)} · ${lg?'long':'short'} ${t.db??''}</title></path>`; });
  tags.sort((p,q)=>p.y-q.y); for(let i=1;i<tags.length;i++) if(tags[i].y-tags[i-1].y<17) tags[i].y=tags[i-1].y+17;
  const over=tags.length?tags[tags.length-1].y-(T+ph-8):0; if(over>0) for(let i=tags.length-1;i>=0;i--){ tags[i].y-=over; if(i&&tags[i].y-tags[i-1].y>=17) break; }
  yt+=yl.filter(([y])=>!tags.some(q=>Math.abs(q.y-y)<12)).map(([y,v])=>`<text x="${W-4}" y="${f1(y+4)}" text-anchor="end">${grp(v,ys<1?2:0)}</text>`).join('');
  const tg=tags.map(q=>`<g class="tg"><rect x="${L+pw+2}" y="${f1(q.y-8.5)}" width="${R-4}" height="17" fill="var(--void)" stroke="${q.c}"/><text x="${L+pw+7}" y="${f1(q.y+4)}" style="fill:${q.c}">${q.t}</text></g>`).join('');
  const lab=`MNQ ${g} perces gyertyák, ${cd}, ${hm(s0)}–${hm(s1)} New York-i idő; ${vis.length} kötés: `+vis.map(t=>`${t.o==='buy'?'long':'short'} ${hm(tsec(t.t))} ${px(t.ar)}, SL ${px(t.sl)}, TP ${px(t.tp)}, kilépő ${px(t.ki)}, ${sgn(t.pnl,1)}`).join('; ');
  box.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(lab)}">${yt}${xt}${zs}${cs}${mk}${tg}
    <g class="hov" style="display:none"><line class="vx" y1="${T}" y2="${T+ph}" stroke="var(--ink)" stroke-opacity=".45" stroke-dasharray="3 3"/><line class="hy" x1="${L}" x2="${L+pw}" stroke="var(--ink)" stroke-opacity=".35" stroke-dasharray="3 3"/></g>
    <rect class="hit" x="${L}" y="${T}" width="${pw}" height="${ph}" fill="transparent"/></svg><div class="tip" hidden></div>`;
  const ag=$('dcAgg'); if(ag) ag.textContent=`MNQ ${g} perces gyertyák, New York-i idő`;
  const sv=box.querySelector('svg'), hv=sv.querySelector('.hov'), vx=hv.querySelector('.vx'), hy=hv.querySelector('.hy'), tip=box.querySelector('.tip');
  const mv=ev=>{ const r=sv.getBoundingClientRect(), mx=(ev.clientX-r.left)*W/r.width, my=(ev.clientY-r.top)*H/r.height; if(mx<L||mx>L+pw){ out(); return; }
    const t=s0+(mx-L)/pw*(s1-s0); let q=C[0]; for(const z of C){ if(z.t<=t) q=z; else break; } const x=X(q.t+g*30), pr=lo+(1-(my-T)/ph)*(hi-lo);
    hv.style.display=''; vx.setAttribute('x1',f1(x)); vx.setAttribute('x2',f1(x)); hy.setAttribute('y1',f1(my)); hy.setAttribute('y2',f1(my));
    tip.hidden=false; tip.innerHTML=`<b>${hm(q.t)}${g>1?'–'+hm(q.t+g*60):''}</b> · kurzor ${grp(pr,2)}<br>Nyitó ${px(q.o)} · Max ${px(q.h)}<br>Min ${px(q.l)} · Záró <span class="${q.c>=q.o?'pos':'neg'}">${px(q.c)}</span>`;
    const bw=box.clientWidth, tw=tip.offsetWidth, sx=x*r.width/W; tip.style.transform=`translate(${Math.round(sx+14+tw>bw?sx-tw-14:sx+14)}px,${Math.round(Math.max(0,Math.min(r.height-tip.offsetHeight,my*r.height/H-tip.offsetHeight-10)))}px)`; };
  const out=()=>{ hv.style.display='none'; tip.hidden=true; };
  const hit=sv.querySelector('.hit'); hit.addEventListener('pointermove',mv); hit.addEventListener('pointerdown',mv); hit.addEventListener('pointerleave',out);
}
function botSt(id){ const C=S.ctl; if(!C||!C.botok||!C.botok[id]) return null; const b=C.botok[id], on=!(C.allapot&&C.allapot[id]&&C.allapot[id].trade===false);
  return {b,on,k:!b.fut?'down':on?'run':'pause',t:!b.fut?'A bot nem fut':on?'Kereskedik':'Szünetel',d:!b.fut?(on?'a kapcsoló be van kapcsolva, de a program áll':'a kapcsoló ki van kapcsolva, a program áll'):on?(b.nyitott?b.nyitott+' nyitott pozíció':'új belépőt nyithat'):(b.nyitott?'új belépő nincs, '+b.nyitott+' nyitott pozíciót még kezel':'új belépőt nem nyit')}; }
function ctlDis(){ const C=S.ctl; return (!C||!ctlFresh()||C.zarolva||!C.pin_van||S.busy)?'disabled':''; }
function swBtn(id,s){ return `<span class="swl">${s.on?'BE':'KI'}</span><button type="button" class="sw" role="switch" aria-checked="${s.on}" aria-label="${esc(id)}: a bot kereskedjen" data-id="${esc(id)}" data-on="${s.on?1:0}" ${ctlDis()}></button>`; }
function botStrip(a){ const s=botSt(a.id);
  if(!s) return (a.allapot==='aktív'&&/[A-Za-z]/.test(a.id)&&S.ctl&&S.ctl.botok)?`<div class="bstrip none"><div class="bs"><b><i></i>Nincs bot ezen a fiókon</b><span>csak kézi kereskedés</span></div></div>`:'';
  return `<div class="bstrip ${s.k}"><div class="bs"><b><i></i>${botTxt(s)}</b><span>${s.d}${a.allapot!=='aktív'?', a fiók lezárult':''}</span></div>${swBtn(a.id,s)}</div>`; }
const botTxt=b=>b.k==='down'?'A bot nem fut':'Bot: '+b.t.toLowerCase();
function ctlFresh(){ return S.ctl&&S.ctl.frissitve&&(Date.now()-new Date(S.ctl.frissitve).getTime()<180000); }
async function loadCtl(){const c=await getJ('control.json');if(c){S.ctl=c;return true;}return false;}
document.addEventListener('click',ev=>{ const e=ev.target.closest&&ev.target.closest('.sw'); if(e&&!e.disabled){ ev.stopPropagation(); askPin(e.dataset.id,e.dataset.on!=='1'); } });
// ── kérések a Pi-nek: ask({t cím, d leírás, f mezők, ok gombfelirat, danger, body(v) → a kérés mezői, done(uzenet)})
function askPin(id,trade){ const a=accts().find(x=>x.id===id), nm=id==='*'?'Minden bot':(a?accName(a):id);
  ask({t:trade?'Kereskedés bekapcsolása':'Szüneteltetés',d:nm+(trade?': a bot újra nyithat pozíciót.':': a bot nem nyit új pozíciót, a nyitottakat tovább kezeli.')+' A bot egy percen belül veszi át.',ok:trade?'Bekapcsolás':'Szüneteltetés',body:()=>({szamla:id,trade})}); }
function fld(x){ const id='f_'+x.k, v=x.v==null?'':x.v, c=`id="${id}" name="${x.k}" ${x.req?'required':''}`;
  return `<div class="fld ${x.half?'half':''}"><label for="${id}">${x.l}</label>${x.opt?`<select ${c}>${x.opt.map(([a,b])=>`<option value="${esc(a)}" ${a===v?'selected':''}>${esc(b)}</option>`).join('')}</select>`:`<input ${c} type="${x.type||'text'}" ${x.type==='number'?'step="0.01" inputmode="decimal"':'maxlength="60"'} ${x.min!=null?`min="${x.min}"`:''} value="${esc(v)}" ${x.ph?`placeholder="${esc(x.ph)}"`:''} autocomplete="off">`}${x.h?`<small>${x.h}</small>`:''}</div>`; }
function ask(q){ S.req=q; $('pinT').textContent=q.t; $('pinD').textContent=q.d||''; $('pinF').innerHTML=(q.f||[]).map(fld).join(''); $('pinOk').textContent=q.ok; $('pinOk').className='btn '+(q.danger?'bad':'main');
  $('pinMsg').textContent=''; $('pinMsg').className=''; $('pinIn').value=S.pin||''; $('pinOk').disabled=false; $('pinDlg').showModal(); ($('pinF').querySelector('input,select')||$('pinIn')).focus(); }
async function sendCtl(){ const q=S.req, pin=$('pinIn').value.trim(), msg=$('pinMsg'); if(!q||!pin) return;
  const say=(t,c)=>{ msg.textContent=t; msg.className=c||'muted'; }, cap=t=>t.charAt(0).toUpperCase()+t.slice(1)+'.';
  const v={}; (q.f||[]).forEach(x=>{ const e=$('f_'+x.k), s=e.value.trim(); v[x.k]=x.type==='number'?(s===''?null:Number(s)):s; });
  $('pinOk').disabled=true; S.busy=true; say('Küldés a Pi-nek…');
  try{
    await loadCtl(); const u=S.ctl&&S.ctl.feltoltes&&S.ctl.feltoltes.url; if(!u||!ctlFresh()) throw new Error('A Pi most nem válaszol. Próbáld újra egy perc múlva.');
    const nonce=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)).slice(0,36);
    const r=await fetch(u,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin,nonce,...q.body(v)})});
    if(!r.ok) throw new Error('A kérés nem ment át, mert lejárt a cím vagy épp más kérés fut. Próbáld újra.');
    say(q.wait||'A Pi ellenőrzi a PIN-t…'); let res=null;
    for(let i=0;i<38&&!res;i++){ await new Promise(z=>setTimeout(z,2000)); await loadCtl(); const l=S.ctl&&S.ctl.utolso; if(l&&l.nonce===nonce) res=l; }
    if(!res) throw new Error('A Pi nem válaszolt időben. Nézd meg, megtörtént-e a változás, mielőtt újra küldöd.');
    if(res.ok){ S.pin=pin; say(cap(res.uzenet),'pos'); if(q.done) q.done(res.uzenet); setTimeout(()=>{ if($('pinDlg').open&&S.req===q) $('pinDlg').close(); },1600); if(typeof afterCtl==='function') afterCtl(q); }
    else{ if(/PIN/.test(res.uzenet)){ S.pin=null; $('pinIn').value=''; $('pinIn').focus(); } else S.pin=pin; say(cap(res.uzenet),'neg'); $('pinOk').disabled=false; }
  }catch(e){ say(e.message,'neg'); $('pinOk').disabled=false; }
  S.busy=false; render();
}
if($('pinForm')){ $('pinForm').addEventListener('submit',ev=>{ ev.preventDefault(); sendCtl(); }); $('pinNo').onclick=()=>$('pinDlg').close(); }

// ── telefonos értesítések (2027-01-01)
const IOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1), APP=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function info(t,html,btn,f){let d=$('infDlg');if(!d){d=document.createElement('dialog');d.id='infDlg';d.setAttribute('aria-labelledby','infT');document.body.append(d);}
  d.innerHTML=`<form method="dialog"><h3 id="infT">${t}</h3>${html}<div class="rowb"><button class="btn${btn?'':' main'}">Bezárás</button>${btn?`<button class="btn main" type="button" id="infOk">${btn}</button>`:''}</div></form>`;if(btn)$('infOk').onclick=()=>{d.close();f();};d.showModal();}
const ub64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0)), eszk=()=>{const u=navigator.userAgent;return /iPhone/.test(u)?'iPhone':IOS?'iPad':/Android/.test(u)?'Android':/Mac/.test(u)?'Mac':/Windows/.test(u)?'Windows':'Eszköz';};
async function ertes(){
  if(IOS&&!APP)return info('Előbb tedd ki a főképernyőre','<p>Az iPhone csak a főképernyőre kitett oldaltól enged értesítést.</p><ol class="steps"><li>Nyisd meg ezt az oldalt Safariban.</li><li>Koppints a Megosztás gombra.</li><li>Válaszd a Főképernyőhöz adás pontot.</li><li>Nyisd meg az új ikonról, lépj be, és koppints itt újra a harangra.</li></ol>');
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))return info('Itt nem megy az értesítés','<p>Ez a böngésző nem tud értesítést fogadni. Próbáld Chrome-mal, vagy iPhone-on Safarival.</p>');
  const engedely=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;   // azonnal a koppintásra, különben az iPhone nem kérdez rá
  if(engedely!=='granted')return info('Le van tiltva az értesítés','<p>A telefon vagy a böngésző beállításainál engedélyezd az értesítéseket ennek az oldalnak, aztán koppints újra a harangra.</p>');
  if(!S.ctl)await loadCtl();const kulcs=S.ctl&&S.ctl.push;if(!kulcs||!ctlFresh())return info('A Pi most nem válaszol','<p>Az értesítéseket a Pi küldi, ezért csak akkor lehet bekapcsolni, amikor elérhető. Próbáld újra egy perc múlva.</p>');
  let sub;try{const reg=await navigator.serviceWorker.ready;sub=await reg.pushManager.getSubscription();
    if(sub&&localStorage.getItem('ertKulcs')!==kulcs){await sub.unsubscribe();sub=null;}
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ub64(kulcs)});localStorage.setItem('ertKulcs',kulcs);}
  catch(e){return info('Nem sikerült bekapcsolni','<p>A böngésző nem engedte a feliratkozást. Töltsd újra az oldalt, és próbáld még egyszer.</p>');}
  const most=localStorage.getItem('ertes');
  ask({t:'Értesítések',d:most?'Ezen az eszközön be van kapcsolva.':'Ez az eszköz kapja majd az üzeneteket.',ok:'Mentés',wait:'A Pi küld egy próbaüzenetet…',f:[{k:'szint',l:'Miről szóljon',v:most||'minden',opt:[['minden','Minden: a bot kötései és a fontos események'],['fontos','Csak a fontos események'],...(most?[['ki','Semmi, kapcsold ki']]:[])],h:'Fontos esemény: átment vagy bukott fiók, közel a padló, kérhető kifizetés, új evalt kell venni, leállt bot, lejárt belépés. A kézi kötéseidről nem szól.'}],
    body:v=>{S.ert=v.szint;return v.szint==='ki'?{akcio:'ertesites_ki',endpoint:sub.endpoint}:{akcio:'ertesites',szint:v.szint,eszkoz:eszk(),sub:sub.toJSON()};},
    done:()=>{if(S.ert==='ki'){localStorage.removeItem('ertes');sub.unsubscribe();}else localStorage.setItem('ertes',S.ert);harang();}});}
function harang(){const b=$('bErt');if(b)b.classList.toggle('on',!!localStorage.getItem('ertes'));}
addEventListener('load',harang);
