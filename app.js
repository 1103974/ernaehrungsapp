// Ernährungsapp: Berechnungen, Ansichten und Bedienung
/* ---------- Datum ---------- */
const START='2026-12-28',pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),D8=s=>{const [y,m,d]=s.split('-');return new Date(+y,m-1,+d,12)};
const add=(s,n)=>{const d=D8(s);d.setDate(d.getDate()+n);return iso(d)},ix=s=>(D8(s).getDay()+6)%7,mon=s=>add(s,-ix(s)),dm=s=>{const d=D8(s);return d.getDate()+'.'+(d.getMonth()+1)+'.'};
const gap=(a,b)=>Math.round((D8(b)-D8(a))/864e5),kw=s=>{const t=add(mon(s),3),y=t.slice(0,4);return 1+Math.floor(gap(y+'-01-01',t)/7)};
let today=iso(new Date());const first=()=>today<START?START:today;

/* ---------- Speichern ---------- */
let S=DB.get().docs,note='',wait=false;
function put(id,data){S[id]=data;note=DB.save()?'':'Nicht gespeichert, der Speicher ist voll. Sichere deine Daten unter „Mehr“.'}
/* Während einer Eingabe nicht neu zeichnen */
const typing=()=>[...v.querySelectorAll('input')].some(e=>e==document.activeElement||e.type!='file'&&e.value!=e.defaultValue);
function soft(){if(typing())wait=true;else draw()}

/* ---------- Rechnen ---------- */
const cfg=()=>S.set||{},V=()=>cfg().V||{},adjs=()=>cfg().adj||[],adj=s=>adjs().reduce((t,a)=>t+(a.from<=s?a.x:0),0);
const plank=s=>P[ix(s)],ent=s=>S['d-'+s]?.e||plank(s).map(k=>({k,p:1,c:null})),don=s=>S['d-'+s]?.d||[false,false,false,false];
const setDay=(s,fn)=>{const e=ent(s).map(x=>({...x})),d=[...don(s)];fn(e,d);put('d-'+s,{e,d});later()};
const wdoc=m=>({b:{},v:{},...S['w-'+m]}),setSet=x=>put('set',{...cfg(),...x});
const key=n=>{n=n.replace(/ \(.*\)$/,'');return RN[n]||n};
const raw=k=>R[k][1].map((x,i)=>x+R[k][2].split('|').reduce((s,z)=>{const [n,a]=z.split(':'),q=key(n);return s+(V()[q]?(V()[q][i]-V0[q][i])*parseFloat(a)/100:0)},0));
const items=e=>e.c?[]:R[e.k][2].split('|').map(z=>{const [n,a]=z.split(':'),[x,u]=a.split(' ');return [n,x*e.p,u]});
const val=e=>e.c?e.c.v:raw(e.k).map(x=>Math.max(0,Math.round(x*e.p))),own=e=>items(e).some(z=>V()[key(z[0])]),nm=e=>e.c?esc(e.c.n):R[e.k][0];
const ch=(s,j)=>{const e=ent(s)[j];return !!e.c||e.p!=1||e.k!=plank(s)[j]};
const tgt=(s,k)=>T[ix(s)][k]+(k==0?adj(s):k==3?Math.round(adj(s)/4):0);
const rd=(s,k)=>T[ix(s)][k]-plank(s).reduce((t,q)=>t+R[q][1][k],0),plan=(s,k,es=ent(s))=>es.reduce((t,e)=>t+val(e)[k],rd(s,k));
const got=(s,k)=>ent(s).reduce((t,e,j)=>t+(don(s)[j]?val(e)[k]:0),don(s).every(Boolean)?rd(s,k):0),pc=(s,k)=>Math.round(got(s,k)/tgt(s,k)*100);
const PT=[[.5,'½'],[.75,'¾'],[1,'1'],[1.25,'1¼'],[1.5,'1½']],pl=p=>PT.find(x=>x[0]==p)?.[1]||f(p,p%1?(p*2%1?2:1):0);
/* Portion einer offenen Mahlzeit, mit der kcal und Protein am besten passen */
function suggest(s){if(s<today)return null;const es=ent(s),d=don(s),score=e=>Math.abs(plan(s,0,e)-tgt(s,0))/tgt(s,0)+.5*Math.max(0,tgt(s,1)-plan(s,1,e))/tgt(s,1);
if(Math.abs(plan(s,0)-tgt(s,0))<75)return null;let b=null,b0=score(es);
es.forEach((e,j)=>{if(d[j]||e.c)return;PT.forEach(([p])=>{if(p==e.p)return;const n=es.map((x,i)=>i==j?{...x,p}:x),q=score(n);if(q<b0-.015&&(!b||q<b.q-1e-9))b={q,j,p,kcal:plan(s,0,n),prot:plan(s,1,n)}})});return b}
function need(es){const s={};es.forEach(e=>items(e).forEach(([n,x,u])=>{n=key(n);s[n]=s[n]||[0,u];s[n][0]+=x}));return s}
const week=m=>[0,1,2,3,4,5,6].map(i=>add(m,i));
/* Vorkochen für die Woche ab Montag m */
const PREP=['M1','M2']; /* nur diese Gerichte werden vorgekocht, egal ob mittags oder abends */
function cook(m){const o=[];[['so',-1,[0,1,2]],['mi',2,[3,4,5]]].forEach(([id,at,ds])=>{const g={};ds.forEach(i=>[1,3].forEach(j=>{const s=add(m,i),e=ent(s)[j];if(!e.c&&PREP.includes(e.k)&&!don(s)[j]){g[e.k]=g[e.k]||{p:0,ds:[]};g[e.k].p+=e.p;g[e.k].ds.push(N[i].slice(0,2)+(j==3?' abends':''))}}));
Object.entries(g).forEach(([k,x])=>o.push({id:id+'-'+k,m,date:add(m,at),k,p:x.p,n:x.ds.length,t:`${R[k][0].replace(' (Prep)','')} für ${x.ds.join(', ')}`,es:[{k,p:x.p,c:null}]}))});
week(m).forEach(s=>{const e=ent(s)[0];if(!e.c&&e.k=='F3'&&!don(s)[0])o.push({id:'o-'+s,m,date:add(s,-1),k:'F3',p:e.p,n:1,oat:1,t:`Overnight Oats für ${N[ix(s)]}`,es:[e]})});return o.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0)}
const tasks=s=>[...new Set([mon(s),mon(add(s,1))])].filter(m=>m>=START).flatMap(cook).filter(c=>c.date==s);

/* ---------- Gewicht ---------- */
function meas(q){const o={};Object.keys(S).sort().forEach(k=>{if(k.startsWith('m-'))Object.assign(o,S[k][q]||{})});return o}
const setMeas=(s,q,x)=>{const id='m-'+s.slice(0,7),o={g:{},u:{},...S[id]},c={...o[q]};if(x==null)delete c[s];else c[s]=x;put(id,{...o,[q]:c})};
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
const m7=(G,s)=>{const a=[];for(let i=0;i<7;i++){const x=G[add(s,-i)];if(x!=null)a.push(x)}return a.length>3?avg(a):null};
function advice(G,U){const ds=Object.keys(G).sort(),t=ds[ds.length-1],tt=3150+adj('9999-12-31'),la=adjs()[adjs().length-1],m=t&&m7(G,t),p=t&&m7(G,add(t,-7)),q=t&&m7(G,add(t,-21));
if(!ds.length)return ['Noch keine Werte','Wiege dich morgens nüchtern. Ab 4 Werten rechnet die App das 7-Tage-Mittel aus.','accent'];
const ks=Kraft.status();if(la&&t<add(la.from,14))return [`Neues Ziel: ${f(tt)} kcal`,`Gilt ab ${dm(la.from)} Die nächste Bewertung ist ab ${dm(add(la.from,14))} möglich.`,'accent',0,1];
if(ks?.sinkt)return ['+150 kcal pro Tag',`Deine Kraftwerte aus der Fitnessapp sinken seit 2 Wochen. Neues Ziel wären ${f(tt+150)} kcal.`,'warning',150];
if(m==null||p==null)return ['Noch zu wenig Werte',`Für die Empfehlung braucht die App aus zwei Wochen je mindestens 4 Gewichtswerte. Bis dahin bleibt es bei ${f(tt)} kcal.`,'accent'];
const r=+(m-p).toFixed(2),us=Object.keys(U).sort(),ul=us[us.length-1],uo=us.filter(x=>gap(x,ul)>=18).pop();
if(r<-.4)return ['+150 kcal pro Tag',`Dein Gewicht fällt schneller als 0,4 kg pro Woche. Neues Ziel wären ${f(tt+150)} kcal.`,'warning',150];
if(q!=null&&Math.abs(m-q)<.3&&uo&&gap(ul,t)<8&&Math.abs(U[ul]-U[uo])<.5&&(!la||t>=add(la.from,21)))return ['−150 kcal pro Tag',`Gewicht und Bauch sind seit 3 Wochen unverändert. Neues Ziel wären ${f(tt-150)} kcal. Beilagen kürzen, Protein bleibt.`,'warning',-150];
if(r<-.3)return ['Beobachten',`Etwas schneller als dein Ziel, aber noch nicht über 0,4 kg pro Woche. Es bleibt bei ${f(tt)} kcal.`,'accent'];
if(r>-.1)return ['Abwarten','Langsamer als dein Ziel. Eine Änderung sieht der Plan erst nach 3 Wochen ohne Veränderung vor.','accent'];
return ['Alles im Ziel',`Es bleibt bei ${f(tt)} kcal pro Tag.`,'success']}

/* ---------- Oberfläche ---------- */
let cur=first(),tab=0,op=-1,mode=0,zs=1,ws=0,ed=null,ck=null,msg='';
const $=i=>document.getElementById(i),v=$('v');
const f=(n,d=0)=>n.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}).replace('-','−'),sg=(n,d=0)=>(+n.toFixed(d)>0?'+':+n.toFixed(d)==0?'±':'')+f(+n.toFixed(d)||0,d);
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),num=s=>{s=String(s).trim().replace(',','.');return /^\d+(\.\d+)?$/.test(s)?+s:NaN};
const ma=a=>`P ${f(a[1])} · F ${f(a[2])} · KH ${f(a[3])} g`,C=['c-blue','c-teal','c-amber','c-purple'];
const line=(p,c)=>`<div class="bar"><svg aria-hidden="true">${p>0?`<rect class="${c}" width="${Math.min(100,p)}%" height="8" rx="4"/>`:''}</svg></div>`;
const seg=(a,l,x)=>`<div class="seg" style="grid-template-columns:repeat(${l.length},1fr)">${l.map((t,i)=>`<button data-${a}="${i}" aria-pressed="${x==i}">${t}</button>`).join('')}</div>`;
const wnav=()=>{const m=mon(cur);return `<div class="wn"><button data-w="-7" aria-label="Woche zurück"${m<=START?' disabled':''}>‹</button><span>${dm(m)} bis ${dm(add(m,6))}</span><button data-w="7" aria-label="Woche vor">›</button></div>`};
const pick=()=>`${wnav()}<div class="days">${week(mon(cur)).map((s,i)=>`<button data-d="${s}" aria-label="${N[i]}, ${dm(s)}" aria-pressed="${s==cur}"${s==today?' class="now"':''}>${N[i].slice(0,2)}<br><small>${D8(s).getDate()}</small></button>`).join('')}</div>`;
const amt=(n,s)=>`${ST[n]?`${f(Math.ceil(s[n][0]/ST[n]*2-.01)/2,Math.ceil(s[n][0]/ST[n]*2-.01)%2)} Stk. · `:''}${f(s[n][0])} ${s[n][1]}`,rows=l=>l.split('|').map(x=>x.split(':'));
const row=(n,label,a,u)=>`<li class="nr"><button class="nb" data-n="${n}" aria-expanded="${ed==n}"><span class="tx">${label}${V()[n]?'<br><span class="mut acc">eigene Nährwerte</span>':''}</span><span class="kc">${a}</span><span class="ch">${ed==n?'▴':'▾'}</span></button>${ed==n?`<div class="ne"><b>Nährwerte pro 100 ${u}</b><div class="f4">${['kcal','Protein','Fett','KH'].map((l,i)=>`<label>${l}<input id="n${i}" inputmode="decimal" value="${String((V()[n]||V0[n])[i]).replace('.',',')}"></label>`).join('')}</div><button class="act acc" data-a="n">Speichern</button>${V()[n]?'<button class="act" data-a="z">Zurücksetzen</button>':''}<div class="mut" id="err" role="status">Trag die Werte von deiner Packung ein. Sie gelten für alle Gerichte mit dieser Zutat.</div></div>`:''}</li>`;
function eq(e){const o=[];items(e).forEach(([n,x])=>X.forEach(g=>{const k=Object.keys(g).find(q=>n.startsWith(q));if(k&&k!='Magerquark')o.push(`${f(x)} g ${k} ≈ `+Object.keys(g).filter(q=>q!=k).map(q=>`${f(x/g[k]*g[q])} g ${q}`).join(' oder '))}));return o}
/* Auswahl beim Tauschen: mittags und abends stehen Mittags- und Abendgerichte bereit, die eigene Gruppe zuerst */
const swaps=g=>g=='F'?[['',g]]:g=='S'?[]:[['Mittagsgerichte','M'],['Abendgerichte','A']].sort((a,b)=>(b[1]==g)-(a[1]==g));
function panel(j){const e=ent(cur)[j],pk=plank(cur)[j],o=eq(e),alt=swaps(pk[0]).map(([t,g])=>[t,Object.keys(R).filter(k=>k[0]==g&&(k!=e.k||e.c))]).filter(x=>x[1].length);let h='<div class="ing">';
if(!e.c)h+=`<b>Portion</b><div class="por">${PT.map(([p,l])=>`<button data-p="${p}" aria-label="Portion ${l}" aria-pressed="${e.p==p}">${l}</button>`).join('')}</div>`;
if(ch(cur,j))h+='<button class="act" data-a="r">Zurück zum Plan</button>';
if(alt.length)h+=`<button class="act" data-a="1" aria-expanded="${mode==1}">Gericht tauschen</button>`;
if(mode==1)h+=`<div class="gap">${alt.map(([t,l])=>(t?`<div class="grp">${t}</div>`:'')+l.map(k=>{const w=raw(k).map(Math.round);return `<button class="alt" data-k="${k}"><span>${R[k][0]}<br><span class="mut">${ma(w)}</span></span><span class="kc mut">${k==pk?'laut Plan':sg(w[0]-Math.round(raw(pk)[0]))+' kcal'}</span></button>`}).join('')).join('')}</div>`;
h+=`<button class="act" data-a="2" aria-expanded="${mode==2}">Etwas anderes gegessen</button>`;
if(mode==2)h+=`<div class="gap"><input id="fn" aria-label="Was hast du gegessen?" maxlength="60" placeholder="Was? z. B. Döner"><div class="f4">${['kcal','Protein','Fett','KH'].map((l,i)=>`<label>${l}<input id="f${i}" inputmode="decimal" placeholder="0"></label>`).join('')}</div><button class="act acc" data-a="s">Übernehmen</button><button class="act" data-a="0">Mahlzeit ausgelassen</button><div class="mut" id="err" role="status"></div></div>`;
if(!e.c)h+=`<b>Zutaten für ${pl(e.p)} ${e.p==1?'Portion':'Portionen'}</b><div class="mut">Zutat antippen, um ihre Nährwerte zu ändern.</div><ul>${items(e).map(z=>row(key(z[0]),e.p==1?z[0]:z[0].replace(/\(\d Stk\. M\)/,'(M)').replace(/ \(\d Stk\.\)/,'').replace(/\d (Stk\.|Dose), /,''),f(z[1])+' '+z[2],z[2])).join('')}</ul>${o.length?`<b>Ersatz laut Plan (± 10 %)</b><p>${o.join('<br>')}</p>`:''}<b>Zubereitung</b><p style="margin-bottom:0">${R[e.k][3]}</p>`;
return h+'</div>'}
/* Vorkoch-Karte */
function ckCard(c,full){const on=!!wdoc(c.m).v[c.id],o=ck==c.id,s=need(c.es);
return `<div class="card"><div class="top"><button class="hit sm" data-t="${c.id}" data-m0="${c.m}" aria-label="${c.t} erledigt" aria-pressed="${on}"><span class="ck">${on?'✓':''}</span></button><button class="open sm" data-c="${c.id}" aria-expanded="${o}"><span class="tx"><span class="mut">${full?`${N[ix(c.date)]}, ${dm(c.date)}`:c.oat?'Heute Abend ansetzen':'Heute vorkochen'}</span><br>${c.t}</span><span class="ch">${o?'▴':'▾'}</span></button></div>${o?`<div class="in"><b>Mengen für ${pl(c.p)} ${c.p==1?'Portion':'Portionen'}</b><ul>${Object.keys(s).map(n=>`<li><span>${n}</span><span class="kc">${amt(n,s)}</span></li>`).join('')}</ul><p>${R[c.k][3]}${c.oat?'':' Höchstens 3 Tage im Kühlschrank lagern, Reis schnell abkühlen.'}</p></div>`:''}</div>`}
const tr=()=>({days:[0,1,2,3,4],time:'17:30',lead:75,on:['so','mi','oat','snack'],so:'17:00',mi:'19:00',oat:'20:30',wi:'06:30',...cfg().r});
const minus=(t,n)=>{const [h,m]=t.split(':'),x=(h*60+ +m-n+1440)%1440;return pad(Math.floor(x/60))+':'+pad(x%60)};
function vDay(){const s=cur,es=ent(s),d=don(s),nx=s==today?d.indexOf(false):-1,sug=suggest(s),t=tr(),snack=t.days.includes(ix(s));let h=`<div class="hd"><h2>${s==today?'Heute':N[ix(s)]}<small>${s==today?N[ix(s)]+', ':''}${dm(s)}</small></h2>${s!=first()?`<button class="lnk" data-d="${first()}">${today<START?'Zum Start':'Heute'}</button>`:''}</div>`;
if(due())h+='<div class="sum"><div class="t2">Backup fällig</div><div class="mut">Seit mehr als 7 Tagen nicht gesichert. Sichere die Datei zum Beispiel in iCloud Drive.</div><button class="act" style="margin:10px 0 0" data-z="save">Backup sichern</button></div>';
if(today<START)h+=`<div class="sum"><div class="t2">Dein Plan startet am Montag, 28.12.</div><div class="mut">Vorher einkaufen und am Sonntag, 27.12. für Montag bis Mittwoch vorkochen.</div><div class="two"><button class="act" data-g="1">Einkaufsliste</button><button class="act" data-g="2">Vorkochen</button></div></div>`;
if(today<START)h+=tasks(today).map(c=>ckCard(c)).join('');
if(nx>=0){const e=es[nx];h+=`<div class="next"><div class="mut">Als Nächstes: ${M[nx]}${nx==2&&snack?', ca. '+minus(t.time,t.lead)+' Uhr':''}</div><div class="t2">${nm(e)}</div><div class="mut">${e.p!=1&&!e.c?pl(e.p)+' Portion · ':''}${f(val(e)[0])} kcal · ${ma(val(e))}</div><div class="two"><button class="act pri" data-m="${nx}">Gegessen</button><button class="act" data-o="${nx}">Rezept ansehen</button></div></div>`}
else if(s==today)h+='<div class="next"><div class="t2">Alles gegessen</div><div class="mut">Für heute hast du alle Mahlzeiten abgehakt.</div></div>';
if(s>=today)h+=tasks(s).map(c=>ckCard(c)).join('');
if(sug)h+=`<div class="next"><div class="mut">Vorschlag für den Rest des Tages</div><div class="t2">${M[sug.j]}: ${pl(sug.p)} Portion</div><div class="mut">Mit ${nm(es[sug.j])} in dieser Menge kommst du auf ${f(sug.kcal)} statt ${f(plan(s,0))} kcal und ${f(sug.prot)} g Protein. Ziel: ${f(tgt(s,0))} kcal und ${f(tgt(s,1))} g.</div><button class="act" style="margin:10px 0 0" data-u="${sug.j}|${sug.p}">Übernehmen</button></div>`;
h+=pick()+`<div class="sum"><div><span class="big">${f(got(s,0))}</span> <span class="mut">von ${f(tgt(s,0))} kcal erreicht</span></div>${line(pc(s,0),C[0])}<div class="mac">${[1,2,3].map(k=>`<div><span class="mut">${K[k]}</span><br>${f(got(s,k))} / ${f(tgt(s,k))} g</div>`).join('')}</div>${es.some((e,j)=>ch(s,j)||own(e))?`<div class="acc sm1">Mit deinen Änderungen: ${f(plan(s,0))} kcal am Tag (${sg(plan(s,0)-tgt(s,0))})</div>`:''}${adj(s)?`<div class="mut">Ziel angepasst: ${sg(adj(s))} kcal zum ursprünglichen Plan</div>`:''}</div>`;
h+=es.map((e,j)=>`<div class="meal"><div class="top"><button class="hit" data-m="${j}" aria-label="${nm(e)} gegessen" aria-pressed="${d[j]}"><span class="ck">${d[j]?'✓':''}</span></button><button class="open" data-o="${j}" aria-expanded="${op==j}"><span class="tx"><span class="mut">${M[j]}${j==2&&snack?' · '+minus(t.time,t.lead)+' Uhr':''}${ch(s,j)?` · <span class="acc">${e.c||e.k!=plank(s)[j]?'getauscht':pl(e.p)+' Portion'}</span>`:own(e)?' · <span class="acc">eigene Nährwerte</span>':''}</span><br>${nm(e)}<br><span class="mut kc">${ma(val(e))}</span></span><span class="kc">${f(val(e)[0])} kcal</span><span class="ch">${op==j?'▴':'▾'}</span></button></div>${op==j?panel(j):''}</div>`).join('');
return h+'<button class="act" style="margin-top:14px" data-g="r">Erinnerungen einrichten</button>'}
const g4=(a,b)=>K.map((q,k)=>`<div class="g"><span>${q}</span>${line(a[k]/b[k]*100,C[k])}<span>${f(a[k])} / ${f(b[k])}${k?' g':''}</span></div>`).join('');
function vWeek(){return wnav()+week(mon(cur)).map((s,i)=>`<button class="wk" data-d="${s}"><div class="wh"><span>${N[i]}, ${dm(s)}${ent(s).some((e,j)=>ch(s,j)||own(e))?' <span class="mut acc">angepasst</span>':''}</span><span>${pc(s,0)} %</span></div>${g4([0,1,2,3].map(k=>got(s,k)),[0,1,2,3].map(k=>tgt(s,k)))}</button>`).join('')}
function vHist(){const G=meas('g'),U=meas('u');const PR=cfg().pre||[];let h='',pre=PR.length?PR[PR.length-1][1]:null;const ws=[];for(let m=START;m<=today;m=add(m,7))ws.push(m);
const o=ws.map(m=>{const ds=week(m),l=ds.filter(s=>s<=today&&don(s).some(Boolean)&&(s<today||don(s).every(Boolean))),g=ds.map(s=>G[s]).filter(x=>x!=null),u=ds.filter(s=>U[s]!=null).pop(),w=g.length?avg(g):null,dl=w!=null&&pre!=null?w-pre:null;if(w!=null)pre=w;
const ok=l.filter(s=>Math.abs(got(s,0)-tgt(s,0))<=tgt(s,0)*.05).length;
return `<div class="wk"><div class="wh"><span>KW ${kw(m)}, ${dm(m)} bis ${dm(add(m,6))}</span></div>${l.length?`<div class="mut">Durchschnitt pro Tag · ${ok} von ${l.length} Tagen im Ziel</div>${g4([0,1,2,3].map(k=>avg(l.map(s=>got(s,k)))),[0,1,2,3].map(k=>avg(l.map(s=>tgt(s,k)))))}`:'<div class="mut">Noch kein abgeschlossener Tag.</div>'}${w!=null||u?`<div class="st">${w!=null?`<span>Gewicht ${f(w,1)} kg${dl!=null?` (${sg(dl,1)})`:''}</span>`:''}${u?`<span>Bauch ${f(U[u],1)} cm</span>`:''}</div>`:''}</div>`}).reverse();
if(!o.length)h+='<div class="sum">Dein Verlauf beginnt am Montag, 28.12. Ab dann siehst du hier jede Woche im Vergleich.</div>';
else h+='<div class="mut">Im Ziel heißt: höchstens 5 % neben deinem kcal-Ziel. Der laufende Tag zählt erst, wenn alles abgehakt ist.</div>';
if(today<'2027-01-20')h+='<div class="mut" style="margin-top:8px">Prüfung laut Plan: Mitte Januar, mit Blick auf Bauch und Gewichtstempo.</div>';
return h+o.join('')+(PR.length?'<h3>Vor dem Plan</h3><div class="mut">Wochenmittel vor dem Start</div><div class="bel">'+PR.slice(-5).map(x=>`<div>${f(x[1],1)} kg<br><span class="mut">${esc(x[0])}</span></div>`).join('')+'</div>':'')}
function list(es){const s=need(es);return Q.map(([t,l])=>{const h=rows(l).filter(r=>s[r[0]]);return h.length?`<h3>${t}</h3><ul class="li">${h.map(([n])=>row(n,n,amt(n,s),s[n][1])).join('')}</ul>`:''}).join('')}
function shop(){const m=mon(cur),B=wdoc(m).b,s=need(week(m).flatMap(ent));let tot=0,ok=0;const h=Q.map(([t,l],g)=>{const r=rows(l).filter(r=>s[r[0]]).map(([n,p,b,z])=>{const c=+p?Math.ceil(s[n][0]/p-.03)||1:1,q=b.split('/');
return [n,c,!+p?b:/^\d/.test(b)?(c>1?c+' × ':'')+b:c+' '+(c>1&&q[1]||q[0]),'Bedarf '+amt(n,s)+(z?' · '+z:'')]}).concat((XT[g]||[]).map(n=>[n,1,'','nach Bedarf']));
return r.length?`<h3>${t}</h3>${r.map(([n,c,b,z])=>{const on=B[n]>=c;tot++;ok+=on;return `<button class="buy" data-b="${n}" data-q="${c}" aria-pressed="${on}"><span class="ck">${on?'✓':''}</span><span class="tx">${n}<br><span class="mut">${z}</span></span><span class="pk">${b}</span></button>`}).join('')}`:''}).join('');
return `${wnav()}<div class="sum"><b>${ok} von ${tot} erledigt</b>${line(ok/tot*100,C[1])}<div class="mut">Hake auch ab, was du noch zu Hause hast. ${week(m).some(d=>ent(d).some((e,j)=>ch(d,j)))?'Deine Änderungen sind eingerechnet.':'Mengen laut Plan.'}</div></div>${h}${ok?'<button class="act" style="margin-top:14px" data-a="c">Alle Häkchen entfernen</button>':''}`}
function vIng(){let h='<h2>Zutaten</h2>'+seg('s',['Pro Tag','Einkauf','Vorkochen'],zs);
if(zs==0)h+=pick()+`<div class="mut">${N[ix(cur)]}, 1 Person. Mengen roh, Konserven abgetropft. Zutat antippen, um ihre Nährwerte zu ändern.</div>${list(ent(cur))}<p class="mut">Dazu nach Bedarf Gewürze, Knoblauch, Kräuter und Zitrone.</p>`;
else if(zs==1)h+=shop();
else{const c=cook(mon(cur));h+=wnav()+(c.length?c.map(x=>ckCard(x,1)).join(''):'<div class="sum">Für diese Woche ist nichts mehr vorzukochen.</div>')}
return h}
function kraftHtml(){const k=Kraft.status();if(!k)return '<div class="mut">Noch keine Werte aus der Fitnessapp. Sinken sie 2 Wochen lang, sieht dein Plan 150 kcal mehr vor.</div><button class="act" style="margin-top:8px" data-g="m">Fitnessapp verbinden</button>';
return `<div class="t2" style="color:var(--text-${k.sinkt?'warning':'primary'})">${k.sinkt?'Sinkt seit 2 Wochen':!k.fresh?'Zu wenig aktuelle Trainings':k.last.x<-1?'Leicht gesunken':k.last.x>1?'Steigt':'Stabil'}</div><div class="mut">${k.last?`Woche ab ${dm(k.last.w)}: ${sg(k.last.x,1)} % zur Vorwoche (geschätztes Maximalgewicht). `:''}Stand ${dm(iso(new Date(k.at)))} aus der Fitnessapp.</div>`}
function vBody(){const G=meas('g'),U=meas('u'),a=advice(G,U),ds=Object.keys(G).sort(),t=ds[ds.length-1],m=t?m7(G,t):null,p=t?m7(G,add(t,-7)):null,us=Object.keys(U).sort(),ul=us[us.length-1],uo=us.filter(x=>gap(x,ul)>=25&&gap(x,ul)<=38).pop();let c='';
const sh=ds.filter(s=>gap(s,t)<28);
if(sh.length>1){const n=gap(sh[0],t),W=sh.map(s=>G[s]),lo=Math.floor(Math.min(...W)),hi=Math.max(lo+1,Math.ceil(Math.max(...W))),x=s=>34+gap(sh[0],s)/n*284,y=q=>12+(hi-q)/(hi-lo)*110,st=Math.ceil((hi-lo)/4);let g='';for(let q=lo;q<=hi;q+=st)g+=`<line x1="34" x2="320" y1="${y(q)}" y2="${y(q)}" stroke="var(--border)"/><text class="ts" x="26" y="${y(q)+4}" text-anchor="end">${q}</text>`;
const pt=sh.map(s=>[s,m7(G,s)]).filter(z=>z[1]!=null);
c=`<svg viewBox="0 0 328 146" class="cht" role="img" aria-label="Verlauf des Gewichts der letzten 4 Wochen">${g}${sh.map(s=>`<circle cx="${x(s)}" cy="${y(G[s])}" r="2.5" style="fill:var(--text-muted)"/>`).join('')}${pt.length>1?`<polyline points="${pt.map(z=>x(z[0])+','+y(z[1])).join(' ')}" style="fill:none;stroke:var(--text-accent);stroke-width:2.5;stroke-linejoin:round"/>`:''}<text class="ts" x="34" y="142">${dm(sh[0])}</text><text class="ts" x="318" y="142" text-anchor="end">${dm(t)}</text></svg><div class="mut"><span class="acc">━</span> 7-Tage-Mittel &nbsp; ● Tageswert</div>`}
const log=[...ds.map(s=>[s,'g',f(G[s],1)+' kg']),...us.map(s=>[s,'u',f(U[s],1)+' cm Bauch'])].sort((a,b)=>a[0]<b[0]?1:-1).slice(0,8);
return `<h2>Körper</h2><div class="ent"><label>Datum<input id="id" type="date" value="${today}" max="${today}"></label><label>Gewicht (kg)<input id="iw" inputmode="decimal" placeholder="${t?f(G[t],1):'0,0'}"></label><label>Bauch (cm)<input id="ib" inputmode="decimal" placeholder="${ul?f(U[ul],1):'0,0'}"></label></div><button class="act pri" data-a="w">Speichern</button><div class="mut" id="err" role="status">${msg||'Täglich morgens nüchtern wiegen, Bauch einmal pro Woche messen.'}</div>
<div class="sum" style="margin-top:14px"><div class="mut">Empfehlung laut Plan</div><div class="t2" style="color:var(--text-${a[2]})">${a[0]}</div><div class="sm2">${a[1]}</div>${a[3]?`<button class="act" style="margin:10px 0 0" data-j="${a[3]}">Ab morgen übernehmen</button>`:''}${a[4]?'<button class="act" style="margin:10px 0 0" data-a="j">Anpassung zurücknehmen</button>':''}</div>
<h3>Gewicht</h3>${m!=null?`<div><span class="big">${f(m,1)}</span> <span class="mut">kg im 7-Tage-Mittel</span></div><div class="mut">${p!=null?sg(m-p,1)+' kg zur Vorwoche · ':''}Ziel −0,1 bis −0,3 kg pro Woche</div>`:`<div class="mut">Das 7-Tage-Mittel erscheint ab 4 Werten in 7 Tagen. Ziel: −0,1 bis −0,3 kg pro Woche.</div>`}${c}
<h3>Bauchumfang</h3>${ul?`<div><span class="big">${f(U[ul],1)}</span> <span class="mut">cm am ${dm(ul)}</span></div>`:''}<div class="mut">${uo?sg(U[ul]-U[uo],1)+` cm seit ${dm(uo)} · `:''}Ziel −1 bis −2 cm pro Monat</div>${us.length>1?`<div class="bel">${us.slice(-5).map(s=>`<div>${f(U[s],1)}<br><span class="mut">${dm(s)}</span></div>`).join('')}</div>`:''}
<h3>Kraft</h3>${kraftHtml()}
${log.length?`<h3>Letzte Einträge</h3><ul class="li">${log.map(l=>`<li style="align-items:center"><span>${dm(l[0])}</span><span class="kc" style="margin-left:auto">${l[2]}</span><button class="del" data-x="${l[0]}|${l[1]}" aria-label="Eintrag vom ${dm(l[0])} löschen">Löschen</button></li>`).join('')}</ul>`:''}`}
/* ---------- Erinnerungen ---------- */
const RL=[['so','Sonntag vorkochen','Mittagessen für Mo bis Mi'],['mi','Mittwoch vorkochen','Mittagessen für Do bis Sa'],['oat','Overnight Oats ansetzen','Dienstag- und Freitagabend'],['snack','Snack-Box','vor jedem Training'],['wi','Wiegen','jeden Morgen, montags auch Bauch messen']];
function vRem(){const t=tr();return `<div class="hd"><h2>Erinnerungen</h2><a class="lnk" style="display:grid;place-items:center;text-decoration:none" href="#/heute">Zurück</a></div><h3>Training</h3><div class="mut">Tage und Uhrzeit sind eine Annahme aus deinem Plan. Bitte prüfen.</div><div class="days" style="margin:8px 0">${N.map((n,i)=>`<button data-y="${i}" aria-label="${n}" aria-pressed="${t.days.includes(i)}">${n.slice(0,2)}</button>`).join('')}</div><div class="ent two2"><label>Beginn<input type="time" id="r-time" value="${t.time}"></label><label>Snack vorher (Min.)<input id="r-lead" inputmode="numeric" value="${t.lead}"></label></div>
<h3>Woran erinnern?</h3>${RL.map(([k,a,b])=>`<div class="rr"><button class="buy" data-e="${k}" aria-pressed="${t.on.includes(k)}" style="border:0"><span class="ck">${t.on.includes(k)?'✓':''}</span><span class="t3">${a}<br><span class="mut">${b}</span></span></button>${k=='snack'?`<span class="kc">${minus(t.time,t.lead)}</span>`:`<input type="time" id="r-${k}" value="${t[k]}" aria-label="Uhrzeit: ${a}">`}</div>`).join('')}
<button class="act pri" style="margin-top:14px" data-a="i">Kalenderdatei erstellen</button><div class="mut" id="err" role="status">${msg||'Wähle im Teilen-Menü den Kalender, falls er angeboten wird. Sonst sichere die Datei in „Dateien“, tippe sie dort an und füge die Termine hinzu. Der Kalender erinnert dich dann, auch wenn die App zu ist.'}</div><p class="mut">Änderst du später Zeiten, lösche zuerst die alten Termine im Kalender. Getauschte Gerichte ändern die Kalendertermine nicht. In der App selbst stimmen die Hinweise immer.</p>`}
function ics(t){const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ernaehrungsapp//DE','CALSCALE:GREGORIAN','METHOD:PUBLISH'],DY=['MO','TU','WE','TH','FR','SA','SU'],st=new Date().toISOString().replace(/[-:]|\.\d+/g,'');
const ev=(id,ds,time,min,sum,txt)=>{if(!t.on.includes(id)||!ds.length)return;let s=today>min?today:min;const now=new Date(),hm=pad(now.getHours())+':'+pad(now.getMinutes());while(!ds.includes(ix(s))||s==today&&time<=hm)s=add(s,1);const d=s.replace(/-/g,'');
L.push('BEGIN:VEVENT','UID:'+id+'-'+st+'@ernaehrungsapp','DTSTAMP:'+st,'DTSTART:'+d+'T'+time.replace(':','')+'00','DURATION:PT15M','RRULE:FREQ=WEEKLY;BYDAY='+ds.map(i=>DY[i]).join(','),'SUMMARY:'+sum,'DESCRIPTION:'+txt.replace(/,/g,'\\,'),'TRANSP:TRANSPARENT','BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0M','DESCRIPTION:'+sum,'END:VALARM','END:VEVENT')};
ev('so',[6],t.so,'2026-12-27','Vorkochen für Mo bis Mi','Hähnchen-Reis-Asia, 3 Portionen');ev('mi',[2],t.mi,'2026-12-30','Vorkochen für Do bis Sa','Chili con Carne, 3 Portionen');ev('oat',[1,4],t.oat,'2026-12-29','Overnight Oats ansetzen','Haferflocken, Milch und Whey verrühren und kühlen');
const sn=minus(t.time,t.lead);ev('snack',sn>t.time?t.days.map(i=>(i+6)%7):t.days,sn,START,'Snack-Box essen','Whey mit Milch, 2 Bananen, 6 Reiswaffeln');ev('wi',[0,1,2,3,4,5,6],t.wi,START,'Wiegen','Morgens nüchtern. Montags auch Bauch messen.');L.push('END:VCALENDAR');
const enc=new TextEncoder();return L.map(l=>{let o='',n=0;for(const c of l){const b=enc.encode(c).length;if(n+b>73){o+='\r\n ';n=1}o+=c;n+=b}return o}).join('\r\n')+'\r\n'}
/* Zeiten aus den Feldern übernehmen */
function readRem(){const t=tr();['so','mi','oat','wi','time'].forEach(k=>{const e=$('r-'+k);if(e?.value)t[k]=e.value});const l=num($('r-lead')?.value??t.lead);if(l>=15&&l<=240)t.lead=Math.round(l);return t}

const TAB=['heute','woche','zutaten','koerper','mehr','erinnerungen'];
const bar1=()=>{const b=$('note');b.hidden=!note;b.textContent=note};
function draw(){wait=false;S=DB.get().docs;const y=scrollY;bar1();document.querySelectorAll('.tabs a').forEach((a,k)=>{if(tab==k||tab==5&&k==0)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
v.innerHTML=tab==0?vDay():tab==1?'<h2>Woche</h2>'+seg('h',['Woche','Verlauf'],ws)+(ws?vHist():vWeek()):tab==2?vIng():tab==3?vBody():tab==4?vMore():vRem();scrollTo(0,y)}
const show=t=>{msg='';tab=t;op=-1;mode=0;ed=null;ck=null;if(t==4)loadPts();draw();scrollTo(0,0)},go=t=>{const h='#/'+TAB[t];if(location.hash==h)show(t);else location.hash=h},err=t=>{$('err').textContent=t;return 0};
/* Aktionen: Wert 0 heißt nicht neu zeichnen */
const A={
d:x=>{cur=x<START?START:x;op=-1;mode=0;ed=null;if(tab==1||tab==0){go(0);return 0}},w:x=>{const n=add(cur,+x);cur=n<START?START:n;op=-1;ed=null;ck=null},s:x=>{zs=+x;ed=null;ck=null},h:x=>{ws=+x},
g:x=>{if(x=='r')go(5);else if(x=='m')go(4);else{zs=+x;go(2)}return 0},o:x=>{op=op==x?-1:+x;mode=0;ed=null;if(op>=0){draw();v.querySelector('.meal [aria-expanded=true]')?.scrollIntoView({block:'start'});return 0}},n:x=>{ed=ed==x?null:x},c:x=>{ck=ck==x?null:x},
m:x=>setDay(cur,(e,d)=>{d[x]=!d[x]}),p:x=>setDay(cur,e=>{e[op].p=+x}),k:x=>{setDay(cur,e=>{e[op]={k:x,p:1,c:null}});mode=0;ed=null},u:x=>{const [j,p]=x.split('|');setDay(cur,e=>{e[j].p=+p})},
t:(x,b)=>{const m=b.dataset.m0,w=wdoc(m);put('w-'+m,{...w,v:{...w.v,[x]:!w.v[x]}})},b:(x,b)=>{const m=mon(cur),w=wdoc(m),B={...w.b};if(B[x]>=+b.dataset.q)delete B[x];else B[x]=+b.dataset.q;put('w-'+m,{...w,b:B})},
x:x=>{const [s,q]=x.split('|');setMeas(s,q,null)},j:x=>{Backup.snapshot('Vor Zielanpassung');setSet({adj:[...adjs(),{from:add(first(),1),x:+x}]})},
y:x=>{const t=readRem();x=+x;t.days=t.days.includes(x)?t.days.filter(i=>i!=x):[...t.days,x].sort();setSet({r:t})},e:x=>{const t=readRem();t.on=t.on.includes(x)?t.on.filter(i=>i!=x):[...t.on,x];setSet({r:t})},
a:x=>{if(x=='1'||x=='2')mode=mode==x?0:+x;
if(x=='r'){setDay(cur,e=>{e[op]={k:plank(cur)[op],p:1,c:null}});mode=0}
if(x=='0'){setDay(cur,(e,d)=>{e[op]={...e[op],p:1,c:{n:'Ausgelassen',v:[0,0,0,0]}};d[op]=true});mode=0}
if(x=='s'){const a=[0,1,2,3].map(i=>Math.round(num($('f'+i).value||'0')));if(!(a[0]>0&&a[0]<6000)||a.some(q=>!(q>=0&&q<6000)))return err('Bitte mindestens die kcal als Zahl eintragen.');const n=$('fn').value.trim()||'Eigene Mahlzeit';setDay(cur,(e,d)=>{e[op]={...e[op],p:1,c:{n,v:a}};d[op]=true});mode=0}
if(x=='z'){const q={...V()};delete q[ed];setSet({V:q});ed=null}
if(x=='n'){const a=[0,1,2,3].map(i=>num($('n'+i).value));if(a.some(q=>!(q>=0))||a[0]>900||a[1]+a[2]+a[3]>100.5)return err('Bitte alle vier Werte pro 100 g oder ml prüfen. Höchstens 900 kcal, Nährstoffe zusammen höchstens 100 g.');const q={...V()};if(a.some((z,i)=>z!=V0[ed][i]))q[ed]=a;else delete q[ed];setSet({V:q});ed=null}
if(x=='c'){Backup.snapshot('Vor Häkchen entfernen');const m=mon(cur);put('w-'+m,{...wdoc(m),b:{}})}
if(x=='j')setSet({adj:adjs().slice(0,-1)});
if(x=='w'){const s=$('id').value,W=$('iw').value.trim(),B=$('ib').value.trim(),a=num(W),b=num(B);if(!s||s>today)return err('Bitte ein Datum bis heute wählen.');if(!W&&!B||W&&!(a>=40&&a<=200)||B&&!(b>=50&&b<=200))return err('Bitte einen gültigen Wert eintragen, z. B. 88,1.');if(W)setMeas(s,'g',a);if(B)setMeas(s,'u',b);msg='Gespeichert.';setTimeout(()=>{msg=''},6000);Backup.snapshot('Nach Messwert');later()}
if(x=='i'){const t=readRem();setSet({r:t});if(!t.on.length)return err('Wähle mindestens eine Erinnerung aus.');Backup.share(ics(t),'ernaehrung-erinnerungen.ics','text/calendar').then(r=>{if($('err')&&r=='ok')err('Datei erstellt. Füge die Termine jetzt deinem Kalender hinzu.')});return 0}}};

/* ---------- Mehr: Datensicherung und Fitnessapp ---------- */
let pts=[],said='';
const loadPts=()=>Backup.list().then(l=>{pts=l;if(tab==4)soft()});
const st=s=>{const d=new Date(s);return dm(iso(d))+' '+pad(d.getHours())+':'+pad(d.getMinutes())};
const due=()=>{const l=DB.get().settings.lastBackup,n=Object.keys(S).filter(k=>/^[dm]-/.test(k)).sort();return n.length>2&&(!l||Date.now()-new Date(l)>7*864e5)};
function vMore(){const c=Backup.cfg(),l=DB.get().settings.lastBackup,k=Kraft.status();return `<h2>Mehr</h2><div class="mut" id="err" role="status" style="min-height:20px">${esc(said)}</div>
<h3>Datensicherung</h3><div class="mut">Deine Daten liegen nur auf diesem iPhone. Löschst du das App-Symbol, können sie weg sein. Letztes Backup: ${l?st(l):'noch keines'}.</div><button class="act pri" style="margin-top:8px" data-z="save">Backup sichern</button><label class="act">Backup-Datei laden<input type="file" id="fb" accept=".json,application/json"></label>
<h3>Fitnessapp</h3><div class="mut">Übernimmt Kraftwerte und fehlende Gewichtswerte. ${k?'Stand: '+st(k.at)+'.':'Sichere in der Fitnessapp ein Backup in „Dateien“ und lade es hier.'}</div><label class="act" style="margin-top:8px">Fitnessapp-Backup laden<input type="file" id="ff" accept=".json,application/json"></label>
<h3>Automatisch über GitHub</h3>${c?`<div class="mut">Verbunden mit ${esc(c.repo)}. ${c.error?'Fehler: '+esc(c.error):c.at?'Zuletzt gesichert: '+st(c.at)+'.':'Noch nicht gesichert.'} Liegt dort auch das Backup der Fitnessapp, liest diese App die Kraftwerte beim Start.</div><button class="act" style="margin-top:8px" data-z="up">Jetzt sichern und abgleichen</button><button class="act" data-z="cloud">Von GitHub wiederherstellen</button><button class="act" data-z="off">Trennen</button>`
:'<div class="mut">Freiwillig: Nimm dasselbe private Repo wie in der Fitnessapp. Dann sichert sich die App selbst und bekommt die Kraftwerte automatisch.</div><div class="ent two2"><label>Privates Repo<input id="gr" autocapitalize="off" autocorrect="off" placeholder="besitzer/name"></label><label>Token<input id="gt" type="password" autocomplete="off"></label></div><button class="act" data-z="on">Verbinden</button>'}
<h3>Wiederherstellungspunkte</h3>${pts.length?`<ul class="li">${pts.map(p=>`<li style="align-items:center"><span>${st(p.at)}<br><span class="mut">${esc(p.reason)}</span></span><button class="lnk" data-q0="${p.at}">Wiederherstellen</button></li>`).join('')}</ul>`:'<div class="mut">Noch keine. Die App legt sie täglich und vor wichtigen Schritten an.</div>'}
<h3>Erinnerungen</h3><button class="act" data-g="r">Erinnerungen einrichten</button><p class="mut" id="ver"></p>`}
const ask=(t,ok)=>new Promise(r=>{const d=$('ask');d.querySelector('p').textContent=t;const b=d.querySelectorAll('button');b[1].textContent=ok;b[0].onclick=()=>d.close('');b[1].onclick=()=>d.close('ok');d.onclose=()=>r(d.returnValue=='ok');d.returnValue='';d.showModal()});
const tell=t=>{said=t;setTimeout(()=>{if(said==t)said=''},12000);if(tab==4){draw();scrollTo(0,0)}};
const run=async fn=>{try{const t=await fn();if(t)tell(t)}catch(e){tell(Backup.text(e))}loadPts()};
const ZA={save:()=>run(async()=>await Backup.toFile()=='ok'?'Backup erstellt.':''),
up:()=>run(async()=>{const r=await Backup.upload(true),k=await Kraft.auto(true);return r=='ok'?'Gesichert.'+(k?' Kraftwerte sind aktuell.':' Es liegt noch kein Backup der Fitnessapp dort.'):Backup.cfg().error||'Nicht gesichert.'}),
cloud:()=>run(async()=>{if(!await ask('Den Stand von GitHub laden? Deine jetzigen Daten werden ersetzt. Vorher legt die App einen Wiederherstellungspunkt an.','Laden'))return '';await Backup.fromCloud();return 'Wiederhergestellt.'}),
off:()=>run(async()=>{if(!await ask('GitHub trennen? Der Token wird von diesem Gerät gelöscht. Dein Backup auf GitHub bleibt.','Trennen'))return '';Backup.setCfg(null);return 'Getrennt.'}),
on:()=>{const r=$('gr').value,t=$('gt').value;run(async()=>{const old=await Backup.connect(r,t);$('gr')&&($('gr').value='',$('gt').value='');if(old&&!Backup.count())return 'Verbunden. Auf GitHub liegt ein älteres Backup, das du wiederherstellen kannst.';if(old)return 'Verbunden. Dort liegt schon ein Backup. „Jetzt sichern“ ersetzt es, „Wiederherstellen“ lädt es.';await Backup.upload(true);await Kraft.auto(true);return 'Verbunden und gesichert.'})}};
A.z=x=>{ZA[x]();return 0};
v.addEventListener('change',e=>{const i=e.target,file=i.files?.[0];if(i.type!='file'||!file)return;run(async()=>{const t=await file.text();i.value='';
if(i.id=='ff'){if(!await Backup.snapshot('Vor Fitnessapp-Abgleich'))throw new Error('Der jetzige Stand ließ sich nicht sichern. Es wurde nichts geändert.');const n=Kraft.take(t);return 'Fitnessapp übernommen'+(n?', Gewichtswerte ergänzt: '+n+'.':'.')}
DB.check(t);if(Backup.count()&&!await ask('Dieses Backup laden? Deine jetzigen Daten werden ersetzt. Vorher legt die App einen Wiederherstellungspunkt an.','Laden'))return '';await Backup.replace(t,'Vor Import');return 'Backup geladen.'})});
v.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||b.disabled)return;
if(b.dataset.q0){run(async()=>{if(!await ask('Den Stand vom '+st(b.dataset.q0)+' wiederherstellen? Der jetzige Stand wird vorher gesichert.','Wiederherstellen'))return '';await Backup.restore(b.dataset.q0);return 'Wiederhergestellt.'});return}
const k=Object.keys(A).find(q=>b.dataset[q]!==undefined);if(k&&A[k](b.dataset[k],b)!==0)draw()});
v.addEventListener('focusout',()=>setTimeout(()=>{if(wait&&!typing())draw()},0));
/* Automatisches GitHub-Backup gesammelt nach Änderungen */
let lt;const later=()=>{clearTimeout(lt);lt=setTimeout(()=>Backup.upload(),15000)};
const route=()=>{const i=TAB.indexOf(location.hash.slice(2));show(i<0?0:i)};
addEventListener('hashchange',route);
document.querySelector('.tabs a').addEventListener('click',()=>{cur=first();if(tab==0)show(0)});
addEventListener('storage',e=>{if(e.key==DB.KEY){DB.load();soft()}});
addEventListener('online',()=>Backup.upload());
document.addEventListener('visibilitychange',()=>{if(document.hidden){Backup.upload();return}const n=iso(new Date());if(n!=today){const w=cur==first();today=n;if(w)cur=first()}Backup.daily();Kraft.auto().then(()=>soft())});
if(DB.broken())note='Deine gespeicherten Daten waren nicht lesbar. Stelle unter „Mehr“ einen früheren Stand wieder her.';
route();
setTimeout(()=>{Backup.daily();Backup.upload();Kraft.auto().then(x=>{if(x)soft()})},2000);

/* ---------- Offline-Start und Updates ---------- */
if('serviceWorker' in navigator){const had=!!navigator.serviceWorker.controller;
navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)$('banner').hidden=false});
navigator.serviceWorker.register('sw.js').then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})).catch(()=>{})}
$('banner').onclick=()=>location.reload();
