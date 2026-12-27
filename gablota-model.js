/* Tylko odczyt prawdziwego postępu planszy/nauki. Ulubione karty to prywatna
   preferencja urządzenia, nie nowa waluta ani zapis w grze. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GablotaModel=api;})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const MAX=5,KEY='atlas-gablota-v1',MAX_TROPHIES=3;
 const gmina=x=>typeof x==='string'&&/^\d{6}[123]$/.test(x),powiat=x=>typeof x==='string'&&/^\d{4}$/.test(x);
 const count=x=>Number.isSafeInteger(x)&&x>=0?x:0;
 function clean(ids,owned,known){return [...new Set((Array.isArray(ids)?ids:[]).filter(k=>gmina(k)&&owned.has(k)&&known.has(k)))].slice(0,MAX);}
 function favorite(raw,owner,owned,known){let x;try{x=JSON.parse(raw||'null');}catch(_){return [];}return owner&&x?.owner===owner?clean(x.cards,owned,known):[];}
 function buildRegions(saga,sezon=1,state=saga.stan(sezon)){
  return saga.SWIATY.map((r,i)=>{
   let completed=0,stars=0;
   for(let j=0;j<saga.NA_SWIAT;j++){const n=i*saga.NA_SWIAT+j,gw=Math.min(3,count(state?.gw?.[n]));stars+=gw;if(gw>=saga.poziom(n,sezon).progGwiazd)completed++;}
   return {woj:r.woj,name:r.nazwa,completed,stars,max:saga.NA_SWIAT,status:completed===saga.NA_SWIAT?'complete':stars>0?'started':'untouched'};
  });
 }
 function weak(nauka,gminy,powiaty){
  const maps={gmina:new Map(gminy.map(x=>[x.k,x])),powiat:new Map(powiaty.map(x=>[x.k,x]))},out=[];
  for(const [key,r] of Object.entries(nauka&&typeof nauka==='object'?nauka:{})){
   const m=key.match(/^(gmina|powiat):(\d+)$/);if(!m)continue;const [,kind,id]=m;
   if(!(kind==='gmina'?gmina(id):powiat(id)))continue;const u=maps[kind].get(id),ok=count(r?.ok),no=count(r?.no);
   // Nie utożsamiamy 'brak danych' z nieznajomością. Wskazujemy jedynie realne pomyłki, których jest przynajmniej tyle co trafień.
   if(!u||no===0||no<ok)continue;
   out.push({kind,id,woj:u.woj,unit:u,ok,no});
  }
  return out.sort((a,b)=>(b.no-b.ok)-(a.no-a.ok)||b.no-a.no||a.id.localeCompare(b.id));
 }
 // Nagrody wystawowe są wyłącznie widokiem istniejących zapisów. Bez dopisywania
 // osiągnięć, żetonów, kart ani zmian reguł. Po utracie dowodu znikają z wyboru.
 const COSMETICS=[
  {id:'plain',name:'Klasyk',condition:'Dostępny od początku',trophy:null},
  {id:'scarf',name:'Szalik kolekcjonera',condition:'Zdobądź pierwszą kartę gminy',trophy:'card-1'},
  {id:'cap',name:'Czapka odkrywcy',condition:'Ukończ jedną krainę',trophy:'region-1'},
  {id:'hat',name:'Kapelusz podróżnika',condition:'Zdobądź 100 trafień',trophy:'hits-100'},
  {id:'medal',name:'Medal kolekcjonera',condition:'Zdobądź odznakę rekordzistek',trophy:'badge'},
  {id:'crown',name:'Korona atlasu',condition:'Ukończ wszystkie krainy pierwszej planszy',trophy:'region-all'}
 ];
 function trophies({owned,known,regions=[],xp=0,streak=0,chain=0,badges,validWoj=[]}={}){
  const cards=owned&&known?[...owned].filter(k=>gmina(k)&&known.has(k)).map(k=>known.get(k)):null;
  const done=regions.filter(r=>r.status==='complete').length,out=[];
  const add=(id,name,detail,icon,tone)=>out.push({id,name,detail,icon,tone});
  if(count(xp)>=100)add('hits-100','Sto celnych','100 trafień w grach','target','bronze');
  if(count(streak)>=7)add('streak-7','Siedem dni','Seria co najmniej 7 wyzwań','flame','gold');
  if(count(chain)>=10)add('chain-10','Mistrz łańcucha','Rekord co najmniej 10 gmin','chain','silver');
  if(cards?.length>=1)add('card-1','Pierwsza karta','Zdobyta karta gminy','cards','bronze');
  if(cards?.length>=25)add('card-25','Kolekcjoner','Co najmniej 25 kart','cards','silver');
  if(cards?.length>=100)add('card-100','Sto gmin','Co najmniej 100 kart','cards','gold');
  if(cards?.some(g=>g.rz==='legenda'))add('legend','Legendarna karta','Legendarna karta w albumie','star','gold');
  if(done>0)add('region-1','Podróżnik','Ukończona kraina na pierwszej planszy','map','bronze');
  if(regions.length===16&&done===16)add('region-all','Polska odkryta','16 ukończonych krain','map','gold');
  const valid=new Set(validWoj),b=Object.entries(badges&&typeof badges==='object'&&!Array.isArray(badges)?badges:{}).filter(([id,r])=>{
   const rok=String(r?.rok??'');return valid.has(r?.woj)&&/^(?:edycja )?\d{4}$/.test(rok)&&id===rok+':'+r.woj;
  }).sort((a,b)=>a[0].localeCompare(b[0],'pl'));
  for(const [id,r] of b)add('set:'+id,'Rekordzistki · '+r.woj,'Edycja '+String(r.rok).replace(/^edycja /,''),'trophy','gold');
  return out;
 }
 function cosmetics(earned){const ids=new Set(earned.map(x=>x.id));return COSMETICS.map(c=>({...c,unlocked:c.id==='plain'||(c.trophy==='badge'?earned.some(x=>x.id.startsWith('set:')):ids.has(c.trophy))}));}
 function preferences(raw,owner,earned){let v;try{v=JSON.parse(raw||'null');}catch(_){}if(!owner||v?.owner!==owner)v={};
  const ids=new Set(earned.map(x=>x.id)),list=cosmetics(earned);
  return {trophies:Array.isArray(v.trophies)?[...new Set(v.trophies.filter(k=>ids.has(k)))].slice(0,MAX_TROPHIES):earned.slice(0,MAX_TROPHIES).map(x=>x.id),
   cosmetic:list.some(c=>c.id===v.cosmetic&&c.unlocked)?v.cosmetic:'plain'};
 }
 return {MAX,KEY,MAX_TROPHIES,clean,favorite,buildRegions,weak,count,trophies,cosmetics,preferences};
});
