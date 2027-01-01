nav('Áttekintés');let F=null;
function headline(){const A=accts().filter(a=>a.allapot==='aktív'),E=((S.data||{}).hibak||[]).map(huErr),pay=A.filter(a=>a.kifizetheto&&a.kifizetheto.lehet),st=A.map(a=>botSt(a.id)).filter(Boolean),run=st.filter(x=>x.k==='run').length,dry=F?BOOK.filter(l=>{const s=fw.dd(F,l);return s[s.length-1].dd>=LIM[l];}):[];
  let h,p=[];if(E.includes('login')){h='Lejárt a Tradovate-belépés';p.push('Az egyenleg nem friss, és a bot sem tud elindulni, amíg a Mac-ről újra be nem jelentkezel.');}
  else if(pay.length){h='Kifizetést kérhetsz: '+usd(pay.reduce((s,a)=>s+a.kifizetheto.osszeg,0));p.push(pay.map(accName).join(', ')+'.');}
  else if(!A.length)h='Nincs aktív számla';else if(st.some(x=>x.k==='down'))h='A bot nem fut';else if(run)h=run===1?'A bot kereskedik':run+' bot kereskedik';else h=st.length?'A bot szünetel':'Nincs bot a számlán';
  E.filter(x=>x!=='login').forEach(x=>p.push('Hiba: '+x));if(dry.length)p.push('Átlépte a határát: '+dry.map(l=>N[l][0]).join(', ')+'.');else if(F)p.push('Mind az öt stratégia a határán belül van.');
  $('h1').textContent=h;$('sub').textContent=p.join(' ');}
function renderAcc(){const A=accts().filter(a=>a.allapot==='aktív');$('acc').innerHTML=A.length?A.map(a=>card(a,{href:'szamlak#'+encodeURIComponent(a.id)})).join(''):'<p class="muted">Itt jelennek meg az aktív számláid. Újat a <a href="szamlak">Számlák</a> oldalon vehetsz fel.</p>';}
function render(){if(!S.data)return;renderAcc();headline();}
function renderFw(){if(!F)return;['limSec','bookSec','lastSec'].forEach(i=>$(i).hidden=false);limits($('bas'),BOOK.map(l=>({n:N[l][0],href:'strategiak#'+l,lim:LIM[l],s:fw.dd(F,l)})));const s=fw.dd(F,'book'),e=s[s.length-1],L=fw.live(F,fw.legs(F,'book')),b=band(F.ref.book,s.length);
  $('bookP').textContent=`2026 eleje óta ${rr(e.v)}, kötésenként $${F.kockazat} kockázattal ${sgn(e.v*F.kockazat)}. Az év nagy része utólag visszajátszott; ${md(nextDay(F.telepitve))} óta élő, azóta ${L.length} kötés, ${rr(fw.sum(L))}. A halvány sáv a backteszt alapján várt tartomány.`;
  curve($('bookCh'),bookPts(F),F.ref.book,bookLi(F));const T=F.tradek.filter(t=>N[t.lab]&&!VAR.includes(t.lab)).sort((a,b)=>a.tbe<b.tbe?1:-1).slice(0,8);
  $('last').innerHTML=`<table><thead><tr><th>Nap (New York)</th><th>Stratégia</th><th>Irány</th><th>Zárás oka</th><th class="r">Eredmény</th></tr></thead><tbody>${T.map(t=>`<tr><td>${md(t.nap)} ${t.tbe.slice(11,16)}</td><td>${N[t.lab][0]}${BOOK.includes(t.lab)?'':' <span class="muted">(nem a könyvben)</span>'}</td><td>${t.irany>0?'long':'short'}</td><td>${esc(KI[t.ok]||t.ok)}</td><td class="r ${cls(t.R)}">${rr(t.R,2)}</td></tr>`).join('')}</tbody></table>`;}
async function load(){const [D,f]=await Promise.all([getJ('accounts.json'),getJ('forward.json'),loadCtl()]);if(f&&(!F||F.frissitve!==f.frissitve)){F=f;renderFw();}
  if(D){S.data=fixAccts(D);render();upd(D.frissitve,Date.now()-new Date(D.frissitve)>10*60000);}else if(!S.data){$('h1').textContent='Az adat most nem érhető el';$('sub').textContent='Az oldal percenként újrapróbálja.';}else render();}
load();setInterval(load,60000);onW(renderFw);
