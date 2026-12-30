/* Polski Atlas: The Game – lokalny prototyp gospodarczy. No network or production state. */
(function(root,factory){const E=factory();if(typeof module==='object'&&module.exports)module.exports=E;else root.PodbojGospodarkaEngine=E;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const HOUR=3600000,MIN=60000,DAY=24*HOUR,VERSION=1,MAX_LEVEL=5,MAX_ARMY=8,DAILY_ATTACKS=10,MAX_SHIELDS=2;
const RES=['gold','wood','food','stone','metal'];
// Balance constants for the local sandbox. Rarity refers only to the
// evidence-backed tier in immutable potential data, never raw deposit count.
const ECON_BALANCE=Object.freeze({
 rarity:[1,1.35,1.95,2.7],fortressMultiplier:2.4,capitalMultiplier:1.55,campaignStep:0.15,
 recruitBase:{gold:70,food:32,wood:12,metal:14},recruitSlotStep:0.15,fortifyBase:{gold:80,stone:28,wood:18,metal:8},fortifyExponent:1.8
});
const BUILDINGS=Object.freeze({
 ratusz:{name:'Ratusz',icon:'🏛️',description:'Zwiększa limit zakładów, energię i dostępne poziomy zabudowy.',cost:{gold:120,wood:50,stone:35},minutes:0},
 tartak:{name:'Tartak',icon:'🪵',description:'Produkuje drewno, zależnie od lesistości powiatu.',resource:'wood',cost:{gold:90,wood:30,stone:20},minutes:0},
 farma:{name:'Gospodarstwo',icon:'🌾',description:'Żywność – potencjał użytków rolnych.',resource:'food',cost:{gold:90,wood:30,stone:15},minutes:0},
 kamieniolom:{name:'Kamieniołom',icon:'🪨',description:'Kamień – potwierdzony potencjał mineralny.',resource:'stone',cost:{gold:110,wood:40,metal:15},minutes:0},
 warsztat:{name:'Warsztat',icon:'⚙️',description:'Metal – potencjał przemysłowy.',resource:'metal',cost:{gold:140,wood:45,stone:40},minutes:0},
 elektrownia:{name:'Elektrownia',icon:'⚡',description:'Energia potrzebna do funkcjonowania zakładów.',cost:{gold:170,stone:50,metal:35},minutes:0},
 magazyn:{name:'Magazyn',icon:'📦',description:'Zwiększa pojemność każdego surowca.',cost:{gold:100,wood:40,stone:30},minutes:0},
 koszary:{name:'Koszary',icon:'🏰',description:'Natychmiastowa rekrutacja. Każdy kolejny poziom obniża jej koszt o 5%.',cost:{gold:200,wood:75,stone:65,metal:30},minutes:0},
 targ:{name:'Targ',icon:'⚖️',description:'Wymiana surowców w lokalnym prototypie.',cost:{gold:120,wood:50,stone:20},minutes:0}
});
const PLANTS=Object.keys(BUILDINGS).filter(k=>!!BUILDINGS[k].resource);
const emptyBuildings=()=>Object.fromEntries(Object.keys(BUILDINGS).map(k=>[k,0]));
const zero=()=>Object.fromEntries(RES.map(k=>[k,0]));
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const int=(n,min,max,def=0)=>Number.isFinite(n)?clamp(Math.trunc(n),min,max):def;
const copy=o=>JSON.parse(JSON.stringify(o));
const own=(s,id)=>s.counties[id]?.owner==='player';
const owned=s=>Object.values(s.counties).filter(c=>c.owner==='player');
const fail=error=>({ok:false,error,message:error});
const ok=(message,other={})=>({ok:true,message,...other});
const day=t=>Math.floor(t/DAY);
const validTime=t=>Number.isSafeInteger(t)&&t>=0;
const sortedIds=o=>Object.keys(o).sort();
const costWith=(o,m)=>Object.fromEntries(RES.filter(k=>(o[k]||0)>0).map(k=>[k,Math.ceil(o[k]*m)]));
const canPay=(s,c)=>Object.entries(c).every(([k,v])=>RES.includes(k)&&Number.isSafeInteger(v)&&v>=0&&s.stock[k]>=v);
const debit=(s,c)=>{for(const [k,v] of Object.entries(c))s.stock[k]-=v;};
function event(s,type,message,countyId,at=s.now){s.events.unshift({at,type,message,...(countyId?{countyId}:null)});s.events=s.events.slice(0,40);}
function normalizePotential(src){
 const out={};
 for(const k of ['wood','food','stone','metal','energy'])out[k]=src[k]===null||src[k]===undefined?null:int(src[k],0,5,null);
 out.rareTier=src.rareTier===null||src.rareTier===undefined?null:int(src.rareTier,0,3,null);
 out.rare=Array.isArray(src.rare)?copy(src.rare):[];
 out.raw=src.raw&&typeof src.raw==='object'?copy(src.raw):{};
 return out;
}
// Old paid journeys are not repriced when we refresh immutable geography.
function ensureAttackPricing(s){
 for(const j of s.queue)if(j.type==='attack'&&!j.pricing){
  const c=s.counties[j.countyId];
  if(c)j.pricing={required:needStrength(c),rareTier:c.potential.rareTier??null};
 }
}
function refreshPotentials(s,freshCounties){
 if(!s||s.version!==VERSION||!freshCounties||typeof freshCounties!=='object')throw new Error('Brak aktualnych danych potencjału.');
 const ids=sortedIds(s.counties),fresh=sortedIds(freshCounties);
 if(ids.length!==fresh.length||!ids.every((id,i)=>id===fresh[i]&&freshCounties[id]&&typeof freshCounties[id]==='object'))throw new Error('Niezgodny komplet powiatów.');
 // Prepare everything first, so an invalid dataset cannot partly alter a save.
 const potentials=Object.fromEntries(ids.map(id=>[id,normalizePotential(freshCounties[id])]));
 ensureAttackPricing(s);
 let updated=0;
 for(const id of ids){const c=s.counties[id],p=potentials[id];if(JSON.stringify(c.potential)!==JSON.stringify(p)){c.potential=p;updated++;}}
 return {ok:true,updated};
}
function newGame(cfg){
 if(!cfg||!cfg.counties||typeof cfg.counties!=='object')throw new Error('Brak danych powiatów.');
 const now=cfg.now??Date.now();if(!validTime(now))throw new Error('Nieprawidłowy czas.');
 const counties=Object.create(null),adjacency=Object.create(null);
 for(const id of sortedIds(cfg.counties)){
  if(!/^\d{4}$/.test(id))throw new Error('Nieprawidłowy TERYT powiatu: '+id);
  const c=cfg.counties[id]||{};counties[id]={id,name:String(c.name||c.label||id),potential:normalizePotential(c),owner:null,defense:0,capital:false,revision:0,shieldUntil:0,shieldAt:null,protectedUntil:0,buildings:emptyBuildings()};adjacency[id]=[];
 }
 const ids=sortedIds(counties),start=String(cfg.start??ids[0]);if(!counties[start])throw new Error('Brak powiatu startowego.');
 for(const id of ids){const nb=cfg.adjacency?.[id];if(!Array.isArray(nb))continue;for(const toRaw of nb){const to=String(toRaw);if(to!==id&&counties[to]&&!adjacency[id].includes(to)){adjacency[id].push(to);adjacency[to].push(id);}}}
 for(const id of ids)adjacency[id]=Array.from(new Set(adjacency[id])).sort();
 const s={version:VERSION,offline:true,now,lastProduction:now,startedAt:now,day:day(now),attacksUsed:0,queue:[],events:[],sieges:{},quizRewards:[],stock:{gold:850,wood:300,food:240,stone:180,metal:130},army:5,counties,adjacency,nextId:1,botEnabled:cfg.botEnabled!==false};
 function seedBot(id,opts={}){
  const c=counties[id];if(!c||id===start)return; c.owner='bot';c.defense=int(opts.defense,1,8,4);c.capital=!!opts.capital;
  c.shieldUntil=validTime(opts.shieldUntil)?opts.shieldUntil:0;c.protectedUntil=validTime(opts.protectedUntil)?opts.protectedUntil:0;
  c.buildings.ratusz=1;c.buildings.koszary=1;
 }
 if(cfg.opponents&&typeof cfg.opponents==='object'){
  for(const [id,opts] of Object.entries(cfg.opponents))if(opts&&opts.owner!==null)seedBot(id,opts);
 }else{
  const near=adjacency[start]; if(near[1])seedBot(near[1],{defense:4});if(near[2])seedBot(near[2],{defense:8});if(near[3])seedBot(near[3],{defense:7,capital:true});
  ids.forEach((id,i)=>{if(i%17===7&&!near.includes(id))seedBot(id,{defense:5});});
 }
 const c=counties[start];c.owner='player';c.defense=5;c.buildings.ratusz=1;c.buildings.koszary=1;
 if(c.potential.wood>0)c.buildings.tartak=1;
 if(c.potential.food>0)c.buildings.farma=1;
 // Protect first player county against local mock retaliation until first hostile attack.
 c.protectedUntil=now+48*HOUR;
 event(s,'start','Rozpoczynasz od powiatu: '+c.name,start);
 return s;
}
function stats(s){
 const ownList=owned(s), production=zero();let activePlants=0,used=0,capacityEnergy=0,storage=800,maxPlants=3,rareGoldBonus=0;
 const maxTown=ownList.reduce((m,c)=>Math.max(m,c.buildings.ratusz||0),0);
 maxPlants=Math.min(7,3+Math.max(0,maxTown-1));
 for(const c of ownList){
  const b=c.buildings; production.gold+=5*(c.capital?2:1);
  // Only current, explicitly matched mining areas give the game bonus.
  // Legacy deposit-only classifications have no entitlement; capitals do not multiply it.
  const ogBonus=c.potential.rare?.some(r=>r?.economicEligible===true)?([0,1,3,6][c.potential.rareTier??0]||0):0;
  rareGoldBonus+=ogBonus;production.gold+=ogBonus;
  storage+=250*(b.magazyn||0);
  capacityEnergy+=(b.ratusz?5+2*(b.ratusz-1):0)+(b.elektrownia||0)*(3+Math.max(0,c.potential.energy||0));
  for(const key of PLANTS){
   const lv=b[key]||0;
   if(lv>0){activePlants++;if(activePlants>maxPlants)continue;used+=lv;
    const r=BUILDINGS[key].resource;
    const potential=c.potential[r]; if(potential>0)production[r]+=3*lv*potential;
   }
  }
 }
 // Power loss is possible when a power-producing county is captured by the mock opponent.
 if(used>capacityEnergy&&used>0)for(const r of RES)if(r!=='gold')production[r]=Math.floor(production[r]*capacityEnergy/used);
 return {stock:{...s.stock},capacity:{gold:Math.max(3000,storage*3),wood:storage,food:storage,stone:storage,metal:storage},production,rareGoldBonus,energy:{capacity:capacityEnergy,used},army:s.army,armyMax:MAX_ARMY,activePlants,maxPlants,inactivePlants:Math.max(0,activePlants-maxPlants),owned:ownList.length,attacksLeft:Math.max(0,DAILY_ATTACKS-s.attacksUsed),queue:s.queue.map(x=>({...x})),day:s.day};
}
function summary(s){return stats(s);}
function clipStock(s){const c=stats(s).capacity;for(const r of RES)s.stock[r]=clamp(s.stock[r],0,c[r]);}
function accrue(s,until){
 const hours=Math.floor((until-s.lastProduction)/HOUR);
 if(hours<=0)return;const q=stats(s);
 for(const r of RES)s.stock[r]=Math.min(q.capacity[r],s.stock[r]+q.production[r]*hours);
 s.lastProduction+=hours*HOUR;
}
const isProtected=(s,c)=>c.shieldUntil>s.now||c.protectedUntil>s.now;
function campaignKey(c){return JSON.stringify([c.owner,c.defense,c.capital,c.shieldUntil,c.protectedUntil,c.revision||0]);}
function syncSieges(s){for(const [id,p] of Object.entries(s.sieges)){const c=s.counties[id];if(!c||p.key!==campaignKey(c)||c.owner==='player')delete s.sieges[id];}}
function tick(s,now){
 if(!s||s.version!==VERSION)throw new Error('Nieobsługiwana wersja gospodarki.');
 if(!validTime(now)||now<s.now)return s; // no backwards time; no repeated production
 ensureAttackPricing(s);syncSieges(s);
 // Migrate only legacy paid build/recruit jobs; settle at their original
 // deadline if due, otherwise complete now. Attacks keep their deadlines.
 for(const j of s.queue)if(j.type==='build'||j.type==='recruit')j.readyAt=Math.min(j.readyAt,now);
 while(true){
  let j=s.queue.filter(x=>x.readyAt<=now).sort((a,b)=>a.readyAt-b.readyAt||a.id-b.id)[0];
  if(!j)break;
  accrue(s,j.readyAt);s.now=j.readyAt;rollover(s);
  s.queue=s.queue.filter(x=>x.id!==j.id);
  if(j.type==='build'){
   if(own(s,j.countyId)){
    const c=s.counties[j.countyId];c.buildings[j.building]=j.level;event(s,'build',BUILDINGS[j.building].name+' – poziom '+j.level+' gotowy!',j.countyId);
   }else event(s,'cancel','Budowa przerwana: utracony powiat.',j.countyId);
  }else if(j.type==='recruit'){
   if(own(s,j.countyId)){
    s.army=Math.min(MAX_ARMY,s.army+j.strength);event(s,'recruit','Oddział +'+j.strength+' gotowy.',j.countyId);
   }else event(s,'cancel','Rekrutacja przerwana: utracony powiat.',j.countyId);
  }else if(j.type==='attack')resolveAttack(s,j);
  else if(j.type==='botAttack')resolveBotAttack(s,j);
  clipStock(s);
 }
 accrue(s,now);s.now=now;rollover(s);syncSieges(s);clipStock(s);
 return s;
}
function rollover(s){const d=day(s.now);if(d!==s.day){s.day=d;s.attacksUsed=0;}}
function validMutate(s,now){if(!validTime(now)||now<s.now)return false;tick(s,now);return true;}
function quoteBuild(s,id,key){
 const meta=BUILDINGS[key],c=s.counties[id];if(!meta||!c)return fail('Nieznany budynek lub powiat.');
 if(!own(s,id))return fail('Można budować tylko we własnym powiecie.');
 const current=c.buildings[key]||0,level=current+1;
 if(level>MAX_LEVEL)return fail('Maksymalny poziom budynku.');
 if(key!=='ratusz'&&level>(c.buildings.ratusz||0))return fail('Podnieś poziom ratusza.');
 const q=stats(s);
 if(meta.resource){
  if(!(c.potential[meta.resource]>0))return fail('Brak potwierdzonego potencjału tego surowca na tym terenie.');
  if(current===0&&q.activePlants>=q.maxPlants)return fail('Limit zakładów. Ulepsz ratusz lub rozwijaj istniejące.');
  if(q.energy.used+1>q.energy.capacity)return fail('Brakuje energii – rozbuduj źródło energii.');
 }
 const cost=costWith(meta.cost,(key==='koszary'?1.7:1.55)**current),durationMs=0;
 if(!canPay(s,cost))return {...fail('Brakuje surowców.'),cost,durationMs,level,building:key,countyId:id};
 return {ok:true,cost,durationMs,level,building:key,countyId:id};
}
function enqueue(s,j){const entry={id:s.nextId++,...j};s.queue.push(entry);return entry;}
function build(s,id,key,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const q=quoteBuild(s,id,key);if(!q.ok)return q;debit(s,q.cost);
 s.counties[id].buildings[key]=q.level;clipStock(s);
 event(s,'build',BUILDINGS[key].name+' – poziom '+q.level+' gotowy!',id);return ok(BUILDINGS[key].name+' – poziom '+q.level+' gotowy!',{building:key,level:q.level,cost:q.cost});
}
function recruitQuote(s,id,strength){
 const c=s.counties[id];if(!c||!own(s,id))return fail('Rekrutacja tylko w swoim powiecie.');
 if(!c.buildings.koszary)return fail('Najpierw wybuduj koszary.');
 if(!Number.isInteger(strength)||strength<1||strength>MAX_ARMY)return fail('Wybierz 1–8 jednostek.');
 const away=s.queue.filter(j=>j.type==='attack').reduce((n,j)=>n+j.strength,0);
 if(s.army+away+strength>MAX_ARMY)return fail('Limit armii: 8, wliczając oddziały w drodze.');
 const discount=1-.05*((c.buildings.koszary||1)-1),cost=zero(),durationMs=0;
 // Charge per marginal unit, including units in transit; splitting a purchase
 // into smaller clicks must not produce a cheaper full army.
 for(let i=1;i<=strength;i++){
  const slot=s.army+away+i,m=(1+ECON_BALANCE.recruitSlotStep*Math.max(0,slot-4))*discount;
  for(const [k,v] of Object.entries(costWith(ECON_BALANCE.recruitBase,m)))cost[k]+=v;
 }
 delete cost.stone;
 if(!canPay(s,cost))return {...fail('Brakuje surowców do rekrutacji.'),cost,durationMs,strength,countyId:id};
 return {ok:true,cost,durationMs,strength,countyId:id};
}
function recruit(s,id,strength,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const q=recruitQuote(s,id,strength);if(!q.ok)return q;debit(s,q.cost);
 s.army+=strength;
 event(s,'recruit','Oddział +'+strength+' gotowy.',id);return ok('Oddział +'+strength+' gotowy.',{strength,cost:q.cost});
}
function neighbors(s,a,b){return !!s.adjacency[a]?.includes(b);}
function needStrength(c){const fortress=c.defense===8,rareTier=c.potential.rareTier||0;
 return fortress?8:Math.min(8,(c.owner?Math.max(1,c.defense+1):5)+rareTier);
}
function campaignSteps(c){return c.defense===8||c.capital?3:1;}
function progressFor(s,c){const p=s.sieges[c.id];return p&&p.key===campaignKey(c)?p.completed:0;}
function attackQuote(s,fromId,toId,strength){
 const from=s.counties[fromId],to=s.counties[toId];
 if(!from||!to||!own(s,fromId)||to.owner==='player'||!neighbors(s,fromId,toId))return fail('Możesz zaatakować tylko sąsiada własnego powiatu.');
 if(s.attacksUsed>=DAILY_ATTACKS)return fail('Wykorzystano limit ataków na dziś.');
 if(s.queue.some(q=>q.type==='attack'))return fail('Jeden oddział jest już w drodze.');
 if(isProtected(s,to))return fail('Powiat jest chroniony tarczą lub ochroną.');
 if(!Number.isInteger(strength)||strength<1||strength>MAX_ARMY)return fail('Wybierz siłę 1–8.');
 const rareTier=to.potential.rareTier,tier=rareTier??0,fortress=to.defense===8,capital=!!to.capital,steps=campaignSteps(to),stage=progressFor(s,to)+1;
 const required=needStrength(to);
 const multiplier=ECON_BALANCE.rarity[tier]*(fortress?ECON_BALANCE.fortressMultiplier:1)*(capital?ECON_BALANCE.capitalMultiplier:1)*(1+ECON_BALANCE.campaignStep*(stage-1));
 const cost=costWith({gold:90+30*strength,food:25+10*strength,wood:18+7*strength,stone:10+5*strength,metal:8+4*strength},multiplier);
 const durationMs=Math.ceil((20+strength*3)*(1+tier*.55+(fortress?2:0)+(capital?.6:0)))*MIN;
 const details={cost,durationMs,required,minStrength:required,rareTier,rareKnown:rareTier!==null,fortress,capital,stage,steps,strength,fromId,toId,countyId:toId};
 if(strength<required)return {...fail('Wymagana siła '+required+'. '+(fortress?'Twierdza 8/8 wymaga trzech etapów.':rareTier?'To powiat o rzadkich zasobach.':'')),...details};
 if(s.army<strength)return {...fail('Nie masz wystarczającej liczby jednostek.'),...details};
 if(!canPay(s,cost))return {...fail('Brakuje surowców na atak.'),...details};
 return {ok:true,...details};
}
function breakFirstProtection(s){for(const c of owned(s))c.protectedUntil=0;}
function attack(s,fromId,toId,strength,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const q=attackQuote(s,fromId,toId,strength);if(!q.ok)return q;debit(s,q.cost);s.army-=strength;s.attacksUsed++;
 const c=s.counties[toId];if(c.owner==='bot')breakFirstProtection(s);
 const j=enqueue(s,{type:'attack',countyId:toId,fromId,strength,readyAt:s.now+q.durationMs,cost:q.cost,targetOwner:c.owner,targetKey:campaignKey(c),pricing:{required:q.required,rareTier:q.rareTier},stage:q.stage,steps:q.steps});
 event(s,'order','Oddział wyruszył: '+c.name+(q.steps>1?' – etap '+q.stage+'/'+q.steps:'')+'.',toId);return ok('Rozpoczęto podbój gospodarczy.',{job:j});
}
function returnArmy(s,j,loss){s.army=Math.min(MAX_ARMY,s.army+Math.max(0,j.strength-loss));}
function capture(s,c,defense){
 c.revision=(c.revision||0)+1;c.owner='player';c.defense=clamp(defense,1,8);c.capital=false;c.shieldUntil=0;c.shieldAt=null;c.protectedUntil=0;
 c.buildings=emptyBuildings();c.buildings.ratusz=1;
 delete s.sieges[c.id];
 event(s,'capture','Powiat zdobyty! '+c.name,c.id);
 maybeBotThreat(s,c);
}
function resolveAttack(s,j){
 const c=s.counties[j.countyId];
 if(!c||!own(s,j.fromId)||!neighbors(s,j.fromId,j.countyId)||c.owner!==j.targetOwner||campaignKey(c)!==j.targetKey||isProtected(s,c)){
  returnArmy(s,j,1);event(s,'cancel','Wyprawa przerwana – zmieniła się własność lub ochrona powiatu.',j.countyId);return;
 }
 if(j.strength<(j.pricing?.required??needStrength(c))){returnArmy(s,j,Math.min(j.strength,3));event(s,'loss','Obrona wzrosła. Oddział wycofał się.',j.countyId);return;}
 const steps=campaignSteps(c),completed=progressFor(s,c)+1;
 // Each stage consumes a full attack and loses units; no one-shot fortress capture.
 const loss=Math.min(j.strength,Math.max(1,c.defense===8?4:Math.ceil(j.strength*.22)+(j.pricing?j.pricing.rareTier??0:c.potential.rareTier||0)));
 returnArmy(s,j,loss);
 if(completed<steps){s.sieges[c.id]={owner:c.owner,key:campaignKey(c),completed,required:steps,updatedAt:s.now};event(s,'siege','Postęp oblężenia: '+completed+'/'+steps+'. Pozostało '+(steps-completed)+' zwycięstw.',c.id);}
 else capture(s,c,j.strength);
}
function maybeBotThreat(s,c){
 if(!s.botEnabled||c.defense>=8||s.queue.some(x=>x.type==='botAttack'))return;
 const hostile=s.adjacency[c.id]?.find(i=>s.counties[i].owner==='bot'&&s.counties[i].defense>c.defense);
 if(!hostile)return;const strength=Math.min(7,c.defense+1);if(strength<=c.defense)return;
 const j=enqueue(s,{type:'botAttack',countyId:c.id,fromId:hostile,strength,readyAt:s.now+2*HOUR,cost:{}});
 event(s,'warning','Bot demonstracyjny wysyła oddział. Masz 2 godziny na reakcję.',j.countyId);
}
function resolveBotAttack(s,j){
 const c=s.counties[j.countyId];
 if(!c||!own(s,c.id)||s.counties[j.fromId]?.owner!=='bot'||!neighbors(s,j.fromId,c.id)||isProtected(s,c)||c.defense>=j.strength||c.capital){
  event(s,'defended','Powiat obroniony przed demonstracyjnym botem.',j.countyId);return;
 }
 // Never take the last territory in this sandbox; keep the local player able to continue.
 if(owned(s).length<=1){event(s,'defended','Ostatni powiat jest bezpieczny w wersji demo.',c.id);return;}
 c.revision=(c.revision||0)+1;c.owner='bot';c.defense=j.strength;c.capital=false;c.shieldUntil=0;c.protectedUntil=0;c.buildings=emptyBuildings();c.buildings.ratusz=1;c.buildings.koszary=1;delete s.sieges[c.id];
 event(s,'loss','Bot demonstracyjny zdobył powiat. Możesz go odbić.',c.id);
}
function fortifyQuote(s,id){
 if(!own(s,id))return fail('Umocnij własny powiat.');const c=s.counties[id];
 if(c.defense>=8)return fail('To już twierdza 8/8.');
 const next=c.defense+1,cost=costWith(ECON_BALANCE.fortifyBase,(next/3)**ECON_BALANCE.fortifyExponent);
 if(!canPay(s,cost))return {...fail('Brakuje surowców na fortyfikacje.'),cost,next};
 return {ok:true,cost,next};
}
function fortify(s,id,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const q=fortifyQuote(s,id);if(!q.ok)return q;const c=s.counties[id],{cost,next}=q;
 debit(s,cost);c.revision=(c.revision||0)+1;c.defense=next;event(s,next===8?'fortress':'defense',next===8?'Twierdza 8/8 gotowa!':'Obrona '+next+'/8.',id);return ok('Obrona '+next+'/8.',{cost,defense:next});
}
function shield(s,id,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 if(!own(s,id))return fail('Tarcza tylko na własny powiat.');const c=s.counties[id];
 if(c.shieldUntil>s.now||owned(s).filter(x=>x.shieldUntil>s.now).length>=MAX_SHIELDS)return fail('Limit aktywnych tarcz.');
 if(Number.isSafeInteger(c.shieldAt)&&s.now-c.shieldAt<3*DAY)return fail('Tarcza tego powiatu dostępna raz na 3 dni.');
 const cost={gold:300};if(!canPay(s,cost))return {...fail('Brakuje złota na tarczę.'),cost};
 debit(s,cost);c.revision=(c.revision||0)+1;c.shieldAt=s.now;c.shieldUntil=s.now+DAY;event(s,'shield','Tarcza aktywna przez dobę.',id);return ok('Tarcza aktywna.',{cost,until:c.shieldUntil});
}
function trade(s,from,to,amount,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 if(!owned(s).some(c=>c.buildings.targ>0))return fail('Najpierw wybuduj targ.');
 if(!RES.includes(from)||!RES.includes(to)||from===to||!Number.isInteger(amount)||amount<3||amount>300)return fail('Wybierz różne surowce i ilość 3–300.');
 const out=Math.floor(amount/3);if(s.stock[from]<amount)return fail('Brakuje surowca.');
 if(s.stock[to]+out>stats(s).capacity[to])return fail('Brak miejsca w magazynie.');
 s.stock[from]-=amount;s.stock[to]+=out;event(s,'trade','Wymiana na targu: '+amount+' → '+out+'.');return ok('Wymiana 3:1 zakończona.',{received:out});
}
function quizReward(s,id,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 if(!own(s,id))return fail('Premia tylko we własnym powiecie.');
 // Local demo API accepts a UI-verified win, never a production quiz result.
 s.quizRewards=s.quizRewards.filter(t=>s.now-t<DAY);
 if(s.quizRewards.length>=3||s.quizRewards.some(t=>s.now-t<5*MIN))return fail('Premia maksymalnie 3 razy na 24 godziny, co najmniej 5 min przerwy.');
 s.quizRewards.push(s.now);const q=stats(s);for(const r of ['wood','food','stone','metal'])s.stock[r]=Math.min(q.capacity[r],s.stock[r]+8);
 event(s,'reward','Premia minigry: po 8 surowców.',id);return ok('Mała premia za minigrę.');
}
function quizClaim(s,id,score,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const c=s.counties[id];if(!c||!Number.isInteger(score)||score<0||score>8)return fail('Nieprawidłowy wynik symulacji.');
 if(s.attacksUsed>=DAILY_ATTACKS)return fail('Limit ataków na dziś.');
 if(c.owner==='player'){
  if(score<=c.defense)return fail('Potrzeba lepszego wyniku.');
  s.attacksUsed++;c.revision=(c.revision||0)+1;c.defense=score;event(s,'defense','Symulacja quizu: obrona '+score+'/8.',id);return ok('Obrona wzmocniona.');
 }
 if(!s.adjacency[id]?.some(x=>own(s,x)))return fail('Powiat nie sąsiaduje z Twoim.');
 if(isProtected(s,c))return fail('Powiat chroniony.');
 if(s.queue.some(q=>q.type==='attack'&&q.countyId===id))return fail('Oddział już atakuje ten powiat.');
 // Explicit demo path only. Existing production quiz remains untouched.
 s.attacksUsed++;if(c.owner==='bot')breakFirstProtection(s);
 const required=c.defense===8?8:(c.owner?Math.max(1,c.defense+1):5);
 if(score<required){event(s,'loss','Symulacja quizu zakończona porażką.',id);return fail('Wynik za niski.');}
 const steps=campaignSteps(c),completed=progressFor(s,c)+1;
 if(completed<steps){s.sieges[id]={owner:c.owner,key:campaignKey(c),completed,required:steps,updatedAt:s.now};event(s,'siege','Symulowany pojedynek: '+completed+'/'+steps+'.',id);return ok('Postęp '+completed+'/'+steps+'.');}
 capture(s,c,score);return ok('Powiat zdobyty w symulacji quizu.');
}
return Object.freeze({VERSION,HOUR,MIN,DAY,BUILDINGS,RES,MAX_LEVEL,MAX_ARMY,DAILY_ATTACKS,newGame,tick,summary,refreshPotentials,buildQuote:quoteBuild,recruitQuote,attackQuote,build,recruit,attack,fortifyQuote,fortify,shield,trade,quizReward,quizClaim,needStrength,campaignSteps});
});
