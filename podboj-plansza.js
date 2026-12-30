/* Warstwa wizualna Podboju: pionki z rzeczywistym strojem; nie zmienia geometrii ani zasad gry. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.PodbojPlansza=api;})(typeof window==='undefined'?globalThis:window,function(root){
 'use strict';
 const P=()=>root.PodbojPionki||(typeof require==='function'?require('./podboj-pionki.js'):null);
 const C=()=>root.PodbojSceny||(typeof require==='function'?require('./podboj-sceny.js'):null);
 const S=()=>root.PodbojSklep||(typeof require==='function'?require('./podboj-sklep.js'):null);
 const num=n=>Number.isFinite(n)?Number(n.toFixed(2)):0;
 // Najpierw zaznaczony powiat, stolice oraz własne pionki. Rozstaw liczony w pikselach, nie kilometrach.
 function select(candidates,{view,scaleX,scaleY,selected,me,skip,capitals=new Map()}){
  if(!Array.isArray(view)||view.length!==4||!view.every(Number.isFinite)||!scaleX||!scaleY)return [];
  const near=view[2]<=270,px=near?42:32,gap=near?59:43;
  const list=candidates.filter(a=>a.owner&&a.k!==skip&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&a.x>=view[0]&&a.x<=view[0]+view[2]&&a.y>=view[1]&&a.y<=view[1]+view[3])
   .map(a=>({...a,capital:capitals.get(a.k)===a.owner,own:a.owner===me,selected:a.k===selected}))
   .sort((a,b)=>Number(b.selected)-Number(a.selected)||Number(b.capital)-Number(a.capital)||Number(b.own)-Number(a.own)||b.score-a.score||a.k.localeCompare(b.k));
  const result=[],owners=new Set();
  for(const a of list){
   if(!near&&owners.has(a.owner)&&!a.selected)continue;
   if(result.some(b=>Math.hypot((a.x-b.x)*scaleX,(a.y-b.y)*scaleY)<gap))continue;
   result.push({...a,size:px/Math.abs(scaleX),detail:near&&(a.selected||a.capital||a.score>=8)});owners.add(a.owner);
  }
  return result;
 }
 const castle='<g class="pd-map-castle" stroke="#514333" stroke-width="2.7" stroke-linejoin="round"><path d="M9 112V79h12V68h15v11h28V68h15v11h12v33Z" fill="#a5a08a"/><path d="M9 84h82v7H9z" fill="#d4c6a9"/><path d="M15 99h18m34 0h18" stroke="#d6ccb0"/><path d="M42 112V99q8-11 16 0v13" fill="#654b39"/></g>';
 function flag(s){
  const skin=s.skin==='neutral'?'neutral':P().valid(s.skin);
  return '<g class="pd-map-standard" transform="translate(-65 -7) scale(.62)"><path d="M218 166V63" stroke="#48301e" stroke-width="6" stroke-linecap="round"/><circle cx="218" cy="61" r="5" fill="#eac25b" stroke="#48301e" stroke-width="3"/><rect x="221" y="67" width="79" height="48" rx="3" fill="'+P().kolor(s.color)+'" stroke="#48301e" stroke-width="3"/><use href="podboj-flagi.svg?v=1#flag-'+skin+'" x="222" y="68" width="77" height="46"/>'+S().flagArt(s.cosmetics)+'</g>';
 }
 function marker(a,appearance){
  if(!/^\d{4}$/.test(a.k)||!Number.isFinite(a.size)||a.size<=0)return '';
  const c=S().clean(appearance?.cosmetics),s={...appearance,cosmetics:c},fort=a.detail&&a.score>=8&&!!c.fortress,standard=a.detail&&(a.capital||a.selected)&&!!c.flag;
  const factor=a.size/100;
  return '<g class="pd-map-pawn'+(a.selected?' pd-map-pawn-selected':'')+'" data-pionek-k="'+a.k+'" transform="translate('+num(a.x-a.size/2)+' '+num(a.y-a.size*1.01)+') scale('+Number(factor.toFixed(5))+')">'+
   (standard?flag(s):'')+C().actor(s,'pcs-pawn',0,fort?-24:0,100)+(fort?S().castleArt(castle,c):'')+'</g>';
 }
 function portrait(s){return '<svg class="pd-ball pd-dressed-ball" viewBox="-12 -14 124 136" aria-hidden="true" focusable="false">'+C().actor(s,'pcs-pawn',0,0,100)+'</svg>';}
 // Odczyt tylko widocznych właścicieli, nie każdego powiatu. Bez lokalnego zapisu prywatnej garderoby.
 // W razie zmiany widoku kolejka odrzuca niewidoczne; maksymalnie trzy żądania naraz.
 function createCache(fetchLook,onChange,{ttl=60000,max=3,now=()=>Date.now()}={}){
  const entries=new Map(),pending=new Map();let scope=null,generation=0,wanted=[],running=0;
  function setScope(id){id=id||null;if(id===scope)return;scope=id;generation++;entries.clear();wanted=[];}
  const get=id=>{const e=entries.get(id);return e&&now()-e.at<ttl?e.value:undefined;};
  function pump(){
   if(!scope)return;
   for(const id of wanted){
    if(running>=max)break;
    if(get(id)!==undefined||pending.has(id))continue;
    const gen=generation;running++;pending.set(id,gen);
    Promise.resolve().then(()=>gen===generation?fetchLook(id):{}).catch(()=>({})).then(value=>{
     if(gen!==generation)return;
     entries.set(id,{at:now(),value:value||{}});onChange?.(id);
    }).finally(()=>{running--;pending.delete(id);pump();});
   }
  }
  function update(ids){wanted=scope?[...new Set(ids.filter(id=>typeof id==='string'&&id&&id!==scope))].slice(0,48):[];pump();}
  return {setScope,get,update};
 }
 return {select,marker,portrait,createCache};
});
