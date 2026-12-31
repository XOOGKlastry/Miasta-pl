/* Królestwa: używa oryginalnego generatora Podboju. Gminy są wyłącznie pytaniem, nie jednostkami gospodarki. */
(function(root){
'use strict';
const PP=root.PodbojPytania||(typeof require==='function'?require('../podboj-pytania.js'):null);
const OP=root.OdkryciaPytania||(typeof require==='function'?require('../odkrycia-pytania.js'):null);
const pick=(rnd,a)=>a[Math.floor(rnd()*a.length)];
function shuffle(rnd,a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function data(pow,tab,herbs,places,rivers,discoveries,corrections={}){
 const h=corrections.herby||{},r=corrections.rzeki||{};
 return {powAll:pow,tab,herby:(herbs.miasta||[]).filter(c=>c.img&&h[c.n]!==false),miejsca:(places.miasta||[]).filter(c=>c.zdjecia?.length),rzeki:(rivers.miasta||[]).filter(c=>r[c.n]!=='').map(c=>({...c,rzeka:r[c.n]||c.rzeka})),...OP.przygotuj(discoveries)};
}
function units(t,topo){const o=Object.values(t.objects).sort((a,b)=>b.geometries.length-a.geometries.length)[0];return o.geometries.filter(g=>/^[0-9]{6}[123]$/.test(String(g.properties.k)));}
function gminaRound(D,cid,t,topo,rnd){if(!t||!topo)return null;const p=D.powAll.find(x=>x.k===cid);if(!p)return null;
 const by=new Map();for(const g of units(t,topo)){let k=g.properties.k.slice(0,4);if(!by.has(k))by.set(k,[]);by.get(k).push(g);}
 const eligible=x=>(by.get(x.k)||[]).length>=4;const area=eligible(p)?p:(PP.okolica(D.powAll,p).find(eligible)||D.powAll.filter(eligible).sort((a,b)=>OP.km(p,a)-OP.km(p,b))[0]);if(!area)return null;
 const gs=by.get(area.k);const counts={};gs.forEach(g=>counts[g.properties.n]=(counts[g.properties.n]||0)+1);
 const features=gs.map(g=>{const f=topo.feature(t,g);const k=g.properties.k,n=g.properties.n;return {k,name:n+(counts[n]>1?(k.endsWith('1')?' (miasto)':k.endsWith('2')?' (wiejska)':' (miejsko-wiejska)'):''),f};});
 return {t:'gm',area,features,targets:shuffle(rnd,features).slice(0,3).map(g=>g.k)};
}
function normal(q){if(!q)return null;let prompt,answer,choices=q.opcje,detail='',type=q.t;
 switch(type){
 case'k':prompt='Który to powiat?';answer=q.p.label;break;
 case's':prompt='Czy te powiaty graniczą?';detail=(q.a.label||q.a.n)+' i '+(q.b.label||q.b.n);choices=['Graniczą','Nie graniczą'];answer=choices[q.sas?0:1];break;
 case't':prompt='Skąd jest to auto?';answer=q.p.nazwa;break;
 case'h':prompt='Czyj to herb?';answer=q.c.n;break;
 case'z':prompt='Jakie to miasto z lotu ptaka?';answer=q.c.n;break;
 case'g':prompt='Wskaż na mapie: '+q.c.n;return {...q,prompt};
 case'p':prompt='W którym powiecie leży '+q.c.n+'?';answer=q.pw.label;break;
 case'm':prompt='Co to za miasto?';answer=q.c.n;break;
 case'r':prompt='Nad jaką rzeką leży '+q.c.n+'?';answer=q.c.rzeka;break;
 case'o':prompt='Gdzie urodziła się ta osoba?';detail=q.c.n+(q.c.opis?' · '+q.c.opis:'');answer=q.c.mn;break;
 case'a':prompt=q.c.typ==='w'?'W którym powiecie to było?':'W którym powiecie znajduje się ten zabytek?';detail=q.c.n+(q.c.typ==='w'&&q.c.rok?' · '+q.c.rok:'');answer=q.pw.label;break;
 case'w':prompt='Które miasto ma więcej mieszkańców?';choices=[q.a.n,q.b.n];answer=q.a.pop>q.b.pop?q.a.n:q.b.n;break;
 default:return null;
 }
 if(!Array.isArray(choices)||new Set(choices).size!==choices.length||!choices.includes(answer))return null;
 return {...q,prompt,answer,choices,detail};
}
function easier(D,cid,rnd){const p=D.powAll.find(x=>x.k===cid),region=PP.okolica(D.powAll,p),c=pick(rnd,region),woj=[...new Set(D.powAll.map(x=>x.woj))];return {t:'v',prompt:'W którym województwie leży '+c.full+'?',answer:c.woj,choices:shuffle(rnd,[c.woj,...shuffle(rnd,woj.filter(x=>x!==c.woj)).slice(0,3)])};}
function rounds(D,cid,t,topo,rnd=Math.random){const original=PP.zestaw(D,cid,rnd).map(normal).filter(Boolean);const extra=gminaRound(D,cid,t,topo,rnd);const seven=original.slice();if(seven.length>7){const protectedTypes=new Set(['h','k','g']);const drop=seven.findIndex((q,i)=>seven.some((r,j)=>j<i&&r.t===q.t));const optional=seven.map((q,i)=>({q,i})).filter(x=>!protectedTypes.has(x.q.t));seven.splice(drop>=0?drop:optional.length?pick(rnd,optional).i:seven.length-1,1);}while(seven.length<7)seven.push(easier(D,cid,rnd));
 // Jedna konturówka w każdym zestawie; pozostałych 7 pochodzi z Podboju.
 seven.splice(3,0,extra||original[7]||easier(D,cid,rnd));return seven;}
function distance(a,b){return OP.km(a,b);}
function locationCorrect(a,b){return PP.dobra({t:'g',pts:distance(a,b)<=5?1000:Math.round(1000*Math.exp(-(distance(a,b)-5)/150))});}
const api={data,units,gminaRound,normal,easier,rounds,distance,locationCorrect};root.KingdomQuiz=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
