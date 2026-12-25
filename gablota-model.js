/* Tylko odczyt prawdziwego postępu planszy/nauki. Ulubione karty to prywatna
   preferencja urządzenia, nie nowa waluta ani zapis w grze. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GablotaModel=api;})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const MAX=5,KEY='atlas-gablota-v1';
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
 return {MAX,KEY,clean,favorite,buildRegions,weak,count};
});
