/* Szafa Polandballa. Wyłącznie wygląd maskotki, bez zmiany punktów i nagród.
   Frakcje SVG w kanonicznym układzie PB: viewBox 0 0 82 88, środek 41,42. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.Wardrobe=api;})(typeof window==='undefined'?globalThis:window,function(root){
 'use strict';
 const KEY='atlas-gablota-v1',SLOTS=['hat','glasses','medal'];
 const SLOT_NAMES={hat:'Nakrycia głowy',glasses:'Okulary',medal:'Ordery i dodatki'};
 const C=[
  ['hat','beanie','Czapka zimowa',null,'Dostępna od początku'],
  ['hat','beret','Beret artysty',null,'Dostępny od początku'],
  ['hat','cap','Czapka odkrywcy','region-1','Ukończ jedną krainę'],
  ['hat','hat','Kapelusz podróżnika','hits-100','Zdobądź 100 trafień'],
  ['hat','sailor','Czapka marynarza','chain-10','Rekord 10 gmin w łańcuchu'],
  ['hat','helmet','Kask terenowy','card-25','Zdobądź 25 kart gmin'],
  ['hat','graduate','Biret geografa','card-100','Zdobądź 100 kart gmin'],
  ['hat','crown','Korona atlasu','region-all','Ukończ wszystkie krainy pierwszej planszy'],
  ['glasses','round','Okrągłe okulary',null,'Dostępne od początku'],
  ['glasses','square','Brązowe oprawki',null,'Dostępne od początku'],
  ['glasses','monocle','Monokl kartografa','card-1','Zdobądź pierwszą kartę gminy'],
  ['glasses','aviator','Awiatory','region-1','Ukończ jedną krainę'],
  ['glasses','sport','Gogle odkrywcy','chain-10','Rekord 10 gmin w łańcuchu'],
  ['glasses','gold','Złote okulary','legend','Zdobądź legendarną kartę'],
  ['medal','rosette','Biało-czerwona kokarda',null,'Dostępna od początku'],
  ['medal','scarf','Szalik kolekcjonera','card-1','Zdobądź pierwszą kartę gminy'],
  ['medal','compass','Kompas podróżnika','region-1','Ukończ jedną krainę'],
  ['medal','bronze','Brązowy medal','hits-100','Zdobądź 100 trafień'],
  ['medal','silver','Srebrny medal','streak-7','Utrzymaj serię 7 dni'],
  ['medal','order','Order odkrywcy','card-25','Zdobądź 25 kart gmin'],
  ['medal','medal','Medal kolekcjonera','badge','Zdobądź odznakę rekordzistek'],
  ['medal','goldmedal','Złoty medal','card-100','Zdobądź 100 kart gmin'],
  ['medal','star','Gwiazda atlasu','region-all','Ukończ wszystkie krainy pierwszej planszy']
 ].map(([slot,id,name,trophy,condition])=>Object.freeze({slot,id,name,trophy,condition}));
 const catalog=Object.freeze(C),byId=new Map(C.map(c=>[c.id,c]));
 const empty=()=>({hat:'',glasses:'',medal:''});
 function clean(input){const out=empty();for(const slot of SLOTS){const v=input?.[slot];if(typeof v==='string'&&byId.get(v)?.slot===slot)out[slot]=v;}return out;}
 function available(earned=[]){const ids=new Set((Array.isArray(earned)?earned:[]).map(x=>x?.id).filter(x=>typeof x==='string'));return C.map(c=>({...c,unlocked:!c.trophy||(c.trophy==='badge'?[...ids].some(id=>id.startsWith('set:')):ids.has(c.trophy))}));}
 function validate(input,earned){const out=clean(input),enabled=new Set(available(earned).filter(c=>c.unlocked).map(c=>c.id));for(const slot of SLOTS)if(!enabled.has(out[slot]))out[slot]='';return out;}
 function fromSaved(raw,owner){
  let saved;try{saved=typeof raw==='string'?JSON.parse(raw):raw;}catch(_){return empty();}
  if(typeof owner!=='string'||!owner||saved?.owner!==owner)return empty();
  // Starszy profil miał tylko jedną ozdobę. Nie usuwaj wyboru, lecz przenieś go do właściwego slotu.
  if(Object.prototype.hasOwnProperty.call(saved,'wardrobe'))return clean(saved.wardrobe);
  const old=byId.get(saved?.cosmetic);return clean(old?{[old.slot]:old.id}:{});
 }
 function selection(){
  try{const p=JSON.parse(root.localStorage.getItem('profil-v1')||'null');return fromSaved(root.localStorage.getItem(KEY),p?.id);}
  catch(_){return empty();}
 }
 const stroke='#2b1d0e';
 const grp=(s,w=1.6)=>'<g stroke="'+stroke+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round">'+s+'</g>';
 const medal=(fill,ribbon,symbol)=>grp('<path d="M32 53l9 8 9-8 4 5-10 13-3-4-3 4-10-13z" fill="'+ribbon+'"/><circle cx="41" cy="68.5" r="8.7" fill="'+fill+'"/><circle cx="41" cy="68.5" r="6.4" fill="none" stroke="#fff1ce" stroke-width=".8"/>'+symbol,1.3);
 const star='<path d="M41 63.6l1.5 3.2 3.5.5-2.6 2.4.6 3.5-3-1.6-3 1.6.6-3.5-2.6-2.4 3.5-.5z" fill="#fff3b8" stroke="none"/>';
 const ART={
  beanie:grp('<path d="M18 20Q18 7 28 5q13-8 25 0 10 4 12 15z" fill="#bd4b36"/><circle cx="40" cy="5.5" r="4.3" fill="#f3c35b"/><path d="M24 17q2-9 12-10M47 8q9 2 11 9" fill="none" stroke="#e18666"/><rect x="17" y="16" width="49" height="8" rx="3" fill="#f3c35b"/><path d="M24 18v4m9-4v4m9-4v4m9-4v4m9-4v4" stroke="#b48b47" stroke-width="1"/>'),
  beret:grp('<path d="M14 18Q15 6 35 4q23-1 35 10 1 4-10 7L24 25z" fill="#315976"/><path d="M20 20q21-5 43-3l1 5q-20 1-41 4z" fill="#214457"/><path d="M43 5l2-4" stroke-width="2.7"/>'),
  cap:grp('<path d="M15 17Q18 2 42 1Q62 1 67 15L65 22Q39 15 15 22Z" fill="#659651"/><path d="M15 19Q41 14 67 18L77 21Q57 30 33 23Z" fill="#376741"/><path d="M38 5q-5 5-6 12" stroke="#a4bc78" fill="none"/>'),
  hat:grp('<path d="M22 18l4-13q2-5 9-3l8 3 7-3q7-2 9 2l4 14Z" fill="#d5b681"/><path d="M23 13q20 4 38-1l2 5-41 4z" fill="#80573b"/><path d="M5 19q12-6 18-3 21 5 38 0 7-2 17 2-1 9-17 10H24Q9 28 5 19Z" fill="#e9cc93"/>'),
  sailor:grp('<path d="M16 20L19 9Q41 0 63 9l4 11z" fill="#fff8e4"/><path d="M17 16q24 6 49 0l-2 7q-20 5-44 0z" fill="#315976"/><path d="M41 9v8m-3-6h6m-7 3q4 5 8 0" fill="none" stroke="#c89531" stroke-width="1.5"/>'),
  helmet:grp('<path d="M15 19Q17 5 31 4q14-5 26 1 9 4 11 14z" fill="#edb337"/><path d="M32 4l-3 15m22-15 3 15M14 19h55l4 5H10z" fill="#e8a52a"/><path d="M38 4h7v15h-7z" fill="#f6d174"/>'),
  graduate:grp('<path d="M24 13h34v10q-17 4-34 0z" fill="#334d57"/><path d="M7 10L41 1l34 9-34 10z" fill="#405e70"/><path d="M42 10l27 2v12" fill="none" stroke="#e9b23c"/><path d="M66 24h6v4h-6z" fill="#e9b23c"/>'),
  crown:grp('<path d="M18 3l14 7 9-9 9 9 14-7-4 19q-20-4-38 0z" fill="#f2c14e"/><path d="M23 16q17-4 37 0l-1 5q-17-4-36 0z" fill="#dca339"/><path d="M41 7l5 4-5 4-5-4z" fill="#b94a36"/>'),
  round:grp('<path d="M20 35l-5-2m24 3q4-3 8-1m14-3 6-2" fill="none"/><circle cx="30.6" cy="36.2" r="8.8" fill="#edf6fa" fill-opacity=".09"/><circle cx="50.8" cy="33.5" r="8.8" fill="#edf6fa" fill-opacity=".09"/>',1.8),
  square:grp('<path d="M17 34l5 1m17 0 5-1m17-2 6-2" fill="none"/><rect x="21" y="28" width="18" height="17" rx="3" fill="none" transform="rotate(-7 30 36)"/><rect x="42" y="25.4" width="18" height="17" rx="3" fill="none" transform="rotate(-7 51 34)"/>',2.2),
  monocle:grp('<circle cx="50.8" cy="33.5" r="9" fill="none" stroke="#946c22" stroke-width="2.2"/><path d="M58 39q6 8 2 18" fill="none" stroke="#a77c28" stroke-width="1.2"/><circle cx="60" cy="57" r="1.4" fill="#d4ab46"/>'),
  aviator:grp('<path d="M20 32q10-6 20-1l-1 10q-9 10-17 0zM42 29q9-6 20-1l-1 10q-9 10-17 0z" fill="#9dc8cb" fill-opacity=".28"/><path d="M40 32l3-1M39 28l5-1" fill="none" stroke="#b98f36" stroke-width="2"/>',1.6),
  sport:grp('<path d="M19 30q12-4 22 0 10-7 20-4l3 12-9 7-13-5-9 8-13-6z" fill="#9ebed6" fill-opacity=".14" stroke="#315976" stroke-width="2.8"/><path d="M19 34l-7 1m52-3 6-1" stroke="#315976" stroke-width="2.5"/>'),
  gold:grp('<ellipse cx="30.6" cy="36.2" rx="9" ry="8" fill="none" stroke="#c28d2e" stroke-width="2.5"/><ellipse cx="50.8" cy="33.5" rx="9" ry="8" fill="none" stroke="#c28d2e" stroke-width="2.5"/><path d="M39 34l3-1m-21 1-7-2m46-1 8-2" fill="none" stroke="#a77828" stroke-width="2"/>'),
  scarf:grp('<path d="M13 57q28 10 56-3l-2 8q-28 12-51 2z" fill="#316e52"/><path d="M56 62l8 3 2 15-9-2-2-13" fill="#316e52"/><path d="M57 74l9 2" stroke="#e9c65e"/>'),
  rosette:grp('<path d="M57 59l-5 13 7-3 4 5 3-13z" fill="#fff8e4"/><circle cx="62" cy="56.5" r="7" fill="#fff8e4"/><circle cx="62" cy="56.5" r="4.5" fill="#d94a3f"/><circle cx="62" cy="56.5" r="2" fill="#fff8e4"/>',1.2),
  compass:medal('#e9c475','#497867','<path d="M41 62l3 6.5-3 6-3-6z" fill="#fff7df" stroke="#6b4c29" stroke-width=".6"/><path d="M41 62l3 6.5h-3z" fill="#c44d3b" stroke="none"/>'),
  bronze:medal('#c99360','#4a805f',star),
  silver:medal('#a9c0cc','#426a95',star),
  goldmedal:medal('#e9b840','#98523b',star),
  medal:medal('#e5b043','#3e6ba2',star),
  order:grp('<path d="M41 54l2 5 5-2 1 5 6 2-3 5 3 5-6 2-1 5-5-2-2 5-3-5-5 2-1-5-6-2 3-5-3-5 6-2 1-5 5 2z" fill="#e2b345"/><circle cx="41" cy="69" r="6" fill="#597d5d"/>'+star,1.15),
  star:grp('<path d="M41 54l4.7 8.7 10.1 1.4-7.3 7.1 1.6 9.8-9.1-4.7-9.1 4.7 1.6-9.8-7.3-7.1 10.1-1.4z" fill="#e4b943"/><circle cx="41" cy="69" r="6.5" fill="#a94b38"/><path d="M41 64v10m-5-5h10" stroke="#fff3b8" stroke-width="1.8"/>',1.4)
 };
 function svg(input=selection()){
  const out=clean(input);return SLOTS.map(slot=>out[slot]?'<g class="pb-wardrobe" data-slot="'+slot+'" data-item="'+out[slot]+'">'+ART[out[slot]]+'</g>':'').join('');
 }
 return Object.freeze({KEY,SLOTS:Object.freeze(SLOTS),SLOT_NAMES:Object.freeze(SLOT_NAMES),catalog,empty,clean,available,validate,fromSaved,selection,svg});
});
