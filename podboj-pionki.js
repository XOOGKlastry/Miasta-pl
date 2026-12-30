/* Wyłącznie wygląd Podboju. Kraje to skórki pionków, nie dane o narodowości graczy. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PodbojPionki=api;
})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const KRAJE=Object.freeze([
  ['pl','Polska'],['cz','Czechy'],['de','Niemcy'],['fr','Francja'],['it','Włochy'],['gb','Wielka Brytania'],
  ['ua','Ukraina'],['se','Szwecja'],['fi','Finlandia'],['no','Norwegia'],['dk','Dania'],['is','Islandia'],
  ['ch','Szwajcaria'],['at','Austria'],['nl','Niderlandy'],['be','Belgia'],['ie','Irlandia'],['es','Hiszpania'],
  ['lt','Litwa'],['lv','Łotwa'],['ee','Estonia'],['ro','Rumunia'],['gr','Grecja'],['hu','Węgry'],
  ['ah','Austro-Węgry','historyczny motyw obu części monarchii'],['pr','Prusy','historyczny motyw czarno-biały'],
  ['ron','Rzeczpospolita Obojga Narodów','motyw historyczny, nie flaga']
 ].map(([id,nazwa,opis])=>Object.freeze({id,nazwa,opis:opis||'Współczesny motyw flagi'})));
 const META=new Map(KRAJE.map(k=>[k.id,k]));
 const LKEY='atlas-podboj-pionek-v1',PKEY='atlas-podboj-scena-v1',TTL=30*60*1000;
 const valid=id=>META.has(id)?id:'pl';
 const kolor=s=>/^#[0-9a-f]{6}$/i.test(s||'')?s:'#81898e';
 const current=()=>{try{return valid(localStorage.getItem(LKEY));}catch(e){return'pl';}};
 function save(id){if(!META.has(id))return false;try{localStorage.setItem(LKEY,id);return true;}catch(e){return false;}}
 const name=id=>META.get(valid(id)).nazwa;
 const sprite='podboj-pionki.svg?v=1';
 function use(id,attrs){
  const skin=id==='neutral'?id:valid(id);
  return '<use href="'+sprite+'#ball-'+skin+'" '+(attrs||'')+'/>';
 }
 function svg(id,barwa){return '<svg class="pd-ball" viewBox="0 0 100 110" aria-hidden="true" focusable="false" style="color:'+kolor(barwa)+'">'+use(id,'width="100" height="110"')+'</svg>';}
 const read=()=>{try{return JSON.parse(sessionStorage.getItem(PKEY)||'null');}catch(e){return null;}};
 const write=x=>{try{sessionStorage.setItem(PKEY,JSON.stringify(x));}catch(e){}};
 const clear=()=>{try{sessionStorage.removeItem(PKEY);}catch(e){}};
 // Tylko własna próba z tej zakładki, z kontekstem mapy sprzed gry.
 function remember(id,k,me,oldOwner,barwa,enemy,ownSkin,context){
  if(typeof id!=='string'||!id||typeof k!=='string'||!/^\d{4}$/.test(k)||!me)return clear();
  write({id,k,me:String(me),oldOwner:oldOwner?String(oldOwner):null,barwa:kolor(barwa),enemy:META.has(enemy)?enemy:'neutral',skin:ownSkin?valid(ownSkin):current(),ownOutfit:context?.ownOutfit||null,enemyOutfit:context?.enemyOutfit||null,ownCosmetics:context?.ownCosmetics||null,enemyCosmetics:context?.enemyCosmetics||null,ownNick:context?.ownNick||"",enemyNick:context?.enemyNick||"",at:Date.now(),confirmed:false});
 }
 function pending(id,k){const v=read();return v&&v.id===id&&v.k===k&&Date.now()-v.at<TTL&&Date.now()>=v.at?v:null;}
 // Rzeczywista odpowiedź serwera; replay nie może wywołać nowej animacji.
 function confirmCapture(id,k,result){
  const v=pending(id,k);
  if(!v||v.confirmed||result!=='przejety'||!v.oldOwner||v.oldOwner===v.me){if(v&&!v.confirmed)clear();return null;}
  v.confirmed=true;v.at=Date.now();write(v);return v;
 }
 function takeCapture(k,me,map){
  const v=read();if(!v||!v.confirmed)return null;
  if(Date.now()-v.at>=TTL||Date.now()<v.at||v.me!==String(me||'')){clear();return null;}
  if(v.k!==k)return null;
  // Również odświeżona mapa ma potwierdzać naszą własność. Nie pokazuj spóźnionej sceny.
  if(!map||!map.get(v.k)||String(map.get(v.k).owner)!==v.me){clear();return null;}
  clear();return v;
 }
 // Najbliższy istniejący powiat rywala (tylko bezpośredni sąsiad); nie kreujemy jego ruchu na inny obszar.
 function retreat(p,byCode,state,oldOwner){
  return (p.nb||[]).map(k=>byCode.get(k)).filter(q=>q&&state.get(q.k)&&String(state.get(q.k).owner)===String(oldOwner))
   .sort((a,b)=>Math.hypot(a.lon-p.lon,a.lat-p.lat)-Math.hypot(b.lon-p.lon,b.lat-p.lat)||a.k.localeCompare(b.k))[0]||null;
 }
 function star(x,y,scale,cls){return '<g class="'+cls+'" transform="translate('+x+' '+y+') scale('+scale+')"><path d="M0 -12 3.5 -4 12 -3 6 3.5 7 12 0 8 -7 12 -6 3.5 -12 -3 -3.5 -4Z" fill="#FFD24D" stroke="#67472A" stroke-width="1.8"/></g>';}
 const hurt='<g class="pd-hurt" fill="#fffdf7" stroke="#34261f" stroke-width="2.4"><ellipse cx="37" cy="40" rx="10" ry="13.8" transform="rotate(-7 37 40)"/><ellipse cx="63" cy="40" rx="10" ry="13.8" transform="rotate(6 63 40)"/><path d="M32 36l10 10m0 -10l-10 10m26 -10l10 10m0 -10l-10 10" fill="none" stroke="#3b291c" stroke-width="2.8" stroke-linecap="round"/></g>';
 const art=(id,dir,losing)=>'<g'+(dir<0?' transform="translate(100 0) scale(-1 1)"':'')+'>'+use(id,'width="100" height="110"')+(losing?hurt:'')+'</g>';
 const bat='<g class="pd-bat-move"><path d="M3 31Q-1 35 -3 31L-8 22Q-9 19 -6 17L25 -39Q31 -48 40 -43Q50 -36 43 -28L8 27Z" fill="#C68B50" stroke="#422E19" stroke-width="2.7" stroke-linejoin="round"/><path d="M-5 23 5 29M-3 19 8 25M27 -36Q32 -42 38 -39" stroke="#8E633B" stroke-width="2.5" stroke-linecap="round"/><path d="M16 -14 33 -35" stroke="#F2C18A" stroke-width="3" stroke-linecap="round"/></g>';
 /** Anonimowy rywal ma jednolity kolor przypisany przez grę. */
 function scene(v,opts){
  opts=opts||{};const dir=opts.dir<0?-1:1;
  return '<div class="pd-scene-wrap"><svg class="pd-battle" viewBox="0 0 320 158" role="img" aria-label="Kreskówkowe przejęcie powiatu: Twój pionek wygrywa, pionek rywala się wycofuje"><ellipse cx="160" cy="127" rx="130" ry="15" fill="#936832" opacity=".11"/><g transform="translate(160 0) scale('+dir+' 1) translate(-160 0)"><g transform="translate(34 33)"><g class="pd-victor">'+art(v&&v.skin||current(),dir,false)+'<g transform="translate(75 60)">'+bat+'</g></g></g><g transform="translate(182 33)"><g class="pd-loser" style="color:'+kolor(v&&v.barwa)+'">'+art(v&&META.has(v.enemy)?v.enemy:'neutral',dir,true)+'</g></g><g class="pd-impact"><path d="M198 58l-13 -21 -7 16 -18 -14 3 19 -17 -1 8 16 -13 8 19 5 3 18 13 -15 10 16 6 -19 20 -1 -13 -14 9 -10z" fill="#FFE989" stroke="#BC7D21" stroke-width="3" stroke-linejoin="round"/><path d="M159 32l-7 -10M207 34l9 -12M223 74l18 -4" stroke="#895A31" stroke-width="3.5" stroke-linecap="round"/>'+star(204,27,.85,'pd-st1')+star(230,52,.65,'pd-st2')+star(174,24,.55,'pd-st3')+'</g></g></svg><span class="pd-scene-label">Przejęty!</span></div>';
 }
 function mapScene(v,loc,dest,scale,renderActor){
  const dir=dest&&dest.x<loc.x?-1:1,dx=dest?(dest.x-loc.x)*dir/scale:125,dy=dest?(dest.y-loc.y)/scale:5;
  const dressed=(id,losing)=>typeof renderActor==='function'?'<g'+(dir<0?' transform="translate(100 0) scale(-1 1)"':'')+'>'+renderActor({skin:id,outfit:losing?v.enemyOutfit:v.ownOutfit,cosmetics:losing?v.enemyCosmetics:v.ownCosmetics,color:losing?v.barwa:'#27AE60'},'pcs-pawn',0,0,100)+(losing?hurt:'')+'</g>':art(id,dir,losing);
  // Kierunek realnego sąsiada; pionek nie zmienia stanu mapy, efekt jest tylko wizualny.
  const ex=Math.max(-500,Math.min(500,dx)),ey=Math.max(-500,Math.min(500,dy));
  return '<g transform="translate('+loc.x+' '+loc.y+') scale('+(scale*dir)+' '+scale+')" class="pd-map-battle" aria-hidden="true">'
   +'<g transform="translate(-100 -90)"><g class="pd-victor">'+dressed(v.skin,false)+'<g transform="translate(75 60)">'+bat+'</g></g></g>'
   +'<g transform="translate(-50 -90)"><g class="pd-loser" style="color:'+kolor(v.barwa)+';--pd-out-x:'+ex+'px;--pd-out-y:'+ey+'px">'+dressed(META.has(v.enemy)?v.enemy:'neutral',true)+'</g></g>'
   +'<g class="pd-impact"><path d="M2 -50l-12 -19 -5 16 -15 -10 3 14 -14 1 7 11 -10 9 15 3 2 15 11 -11 9 11 5 -15 14 -2 -12 -10 6 -8z" fill="#FFE989" stroke="#BC7D21" stroke-width="2.5"/>'+star(6,-64,.7,'pd-st1')+star(27,-46,.48,'pd-st2')+star(-18,-72,.48,'pd-st3')+'</g></g>';
 }
 return {KRAJE,current,save,name,valid,kolor,use,svg,scene,remember,pending,confirmCapture,takeCapture,retreat,mapScene,clear};
});
