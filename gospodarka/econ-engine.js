/* Polski Atlas: The Game – lokalny prototyp gospodarczy. No network or production state. */
(function(root,factory){const E=factory();if(typeof module==='object'&&module.exports)module.exports=E;else root.PodbojGospodarkaEngine=E;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const HOUR=3600000,MIN=60000,DAY=24*HOUR,VERSION=1,LOCAL_VERSION=2,MAX_LEVEL=5,MAX_ARMY=8,DAILY_ATTACKS=10,MAX_SHIELDS=2;
const RES=['gold','wood','food','metal']; // metal retains its storage key; now represents combined building materials
const TRAIT_KEYS=['tax','business','unemployment','tourism','roads'];
// Balance constants for the local sandbox. Rarity refers only to the
// evidence-backed tier in immutable potential data, never raw deposit count.
const ECON_BALANCE=Object.freeze({
 rarity:[1,1.35,1.95,2.7],fortressMultiplier:2.4,capitalMultiplier:1.55,campaignStep:0.15,
 recruitBase:{gold:70,food:32,wood:12,metal:14},recruitSlotStep:0.15,fortifyBase:{gold:80,wood:18,metal:36},fortifyExponent:1.8
});
const BUILDINGS=Object.freeze({
 ratusz:{name:'Ratusz',icon:'🏛️',description:'Zwiększa limit zakładów i dostępne poziomy zabudowy.',cost:{gold:120,wood:50,metal:35},minutes:0},
 tartak:{name:'Tartak',icon:'🪵',description:'Produkuje drewno, zależnie od lesistości powiatu.',resource:'wood',cost:{gold:90,wood:30,metal:20},minutes:0},
 farma:{name:'Gospodarstwo',icon:'🌾',description:'Żywność – potencjał użytków rolnych.',resource:'food',cost:{gold:90,wood:30,metal:15},minutes:0},
 kamieniolom:{name:'Zakład materiałów',icon:'🪨',description:'Wytwarza umowne materiały budowlane. Nie oznacza czynnego kamieniołomu.',resource:'metal',cost:{gold:110,wood:40,metal:15},minutes:0},
 warsztat:{name:'Warsztat',icon:'⚙️',description:'Materiały – potencjał przemysłowy i premia za przedsiębiorczość.',resource:'metal',cost:{gold:140,wood:45,metal:40},minutes:0},
 elektrownia:{name:'Elektrownia',icon:'⚡',description:'Zwiększa produkcję drewna, żywności i materiałów o maksymalnie 25%. Wskaźnik zużycia energii jest umowną cechą gry, nie rzeczywistą produkcją.',cost:{gold:170,metal:85},minutes:0},
 magazyn:{name:'Magazyn',icon:'📦',description:'Zwiększa pojemność każdego surowca.',cost:{gold:100,wood:40,metal:30},minutes:0},
 koszary:{name:'Koszary',icon:'🏰',description:'Rekrutacja jednego oddziału trwa 2–8 h. Kolejny poziom obniża koszt o 5% i skraca czas o 30 min (minimum 2 h).',cost:{gold:200,wood:75,metal:95},minutes:0},
 targ:{name:'Targ',icon:'⚖️',description:'Wymiana lokalna 3:1 w powiecie śródlądowym.',cost:{gold:120,wood:50,metal:20},minutes:0},
 port:{name:'Port',icon:'⚓',description:'Na wybrzeżu zastępuje targ: wymiana 1:1 przez otwarty rynek morski i dostęp do rozgrywki morskiej.',cost:{gold:120,wood:50,metal:20},minutes:0}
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
const canPay=(county,c)=>Object.entries(c).every(([k,v])=>RES.includes(k)&&Number.isSafeInteger(v)&&v>=0&&county.stock[k]>=v);
const debit=(county,c)=>{for(const [k,v] of Object.entries(c))county.stock[k]-=v;};
function event(s,type,message,countyId,at=s.now){s.events.unshift({at,type,message,...(countyId?{countyId}:null)});s.events=s.events.slice(0,40);}
function normalizePotential(src){
 const out={};
 for(const k of ['wood','food','stone','metal','energy'])out[k]=src[k]===null||src[k]===undefined?null:int(src[k],0,5,null);
 out.coastal=src.coastal===true;
 out.rareTier=src.rareTier===null||src.rareTier===undefined?null:int(src.rareTier,0,3,null);
 out.rare=Array.isArray(src.rare)?copy(src.rare):[];
 out.raw=src.raw&&typeof src.raw==='object'?copy(src.raw):{};
 out.traits={values:src.traits?.values&&typeof src.traits.values==='object'?copy(src.traits.values):{},tiers:Object.fromEntries(TRAIT_KEYS.map(k=>[k,Number.isInteger(src.traits?.tiers?.[k])&&src.traits.tiers[k]>=1&&src.traits.tiers[k]<=5?src.traits.tiers[k]:null]))};
 const recruit=src.recruitment;
 out.recruitment=recruit&&typeof recruit==='object'?{population:Number.isSafeInteger(recruit.population)&&recruit.population>=0?recruit.population:null,tier:Number.isInteger(recruit.tier)&&recruit.tier>=1&&recruit.tier<=5?recruit.tier:null,source:typeof recruit.source==='string'?recruit.source:null,year:Number.isInteger(recruit.year)?recruit.year:null}:null;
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
 migrateLocal(s);ensureAttackPricing(s);
 let updated=0;
 for(const id of ids){const c=s.counties[id],p=potentials[id];if(JSON.stringify(c.potential)!==JSON.stringify(p)){c.potential=p;updated++;} normalizeHarbor(s,c);}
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
 const s={version:VERSION,offline:true,now,lastProduction:now,startedAt:now,day:day(now),attacksUsed:0,queue:[],events:[],sieges:{},quizRewards:[],stock:{gold:850,wood:300,food:240,metal:310},army:5,counties,adjacency,nextId:1,botEnabled:cfg.botEnabled!==false};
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
 s.startCounty=start;migrateLocal(s);if(Array.isArray(cfg.memoryCatalog))configureMemory(s,cfg.memoryCatalog);return s;
}
// A province owns its own stores, energy, garrison and clock. The old
// campaign-wide pool is migrated exactly once rather than copied to each county.
function budget(c){
 const b=c.buildings||{},storage=800+250*(b.magazyn||0);
 return {gold:Math.max(3000,storage*3),wood:storage,food:storage,metal:storage*2};
}
function orderedOwned(s){
 const selected=s.startCounty??s.events?.find(e=>e.type==='start')?.countyId;
 return owned(s).slice().sort((a,b)=>(Number(b.id===selected)-Number(a.id===selected))||(Number(!!b.capital)-Number(!!a.capital))||a.id.localeCompare(b.id));
}
function reservation(s,id){
 // Reserve both destination arrival and source return until a journey ends.
 // Recruit jobs reserve their new soldier. Never count the same unit twice
 // in actual stock/garrison totals; this is only a local admission limit.
 const c=s.counties[id],stamp=c.occupation;return s.queue.reduce((n,j)=>n+(((j.type==='attack'&&j.fromId===id&&(j.fromOccupation??0)===stamp)||(j.type==='transfer'&&j.route?.some(p=>p.id===id&&p.occupation===stamp)&&(j.fromId===id||j.countyId===id))||(j.type==='recruit'&&j.countyId===id&&(j.occupation??0)===stamp))?j.strength||0:0),0);
}
function supplyReservation(s,id,r,exclude=null){
 const stamp=s.counties[id].occupation;return s.queue.reduce((n,j)=>n+(j!==exclude&&j.type==='supply'&&j.resource===r&&(j.fromId===id||j.countyId===id)&&j.route?.some(p=>p.id===id&&p.occupation===stamp)?j.amount:0),0);
}
function freeArmy(s,id){const c=s.counties[id];return Math.max(0,MAX_ARMY-c.army-reservation(s,id));}
function availableCapacity(s,c,r,exclude=null){return Math.max(0,budget(c)[r]-c.stock[r]-supplyReservation(s,c.id,r,exclude));}
function safeBalance(v){if(!Number.isSafeInteger(v)||v<0)throw new Error('Nieprawidłowe saldo zapisu.');return v;}
function safeArmy(v){if(!Number.isSafeInteger(v)||v<0)throw new Error('Nieprawidłowy garnizon zapisu.');return v;}
function normalizeHarbor(s,c){
 if(c.potential?.coastal===true){c.buildings.port=Math.max(c.buildings.port||0,c.buildings.targ||0);c.buildings.targ=0;
  for(const j of s.queue)if(j.type==='build'&&j.countyId===c.id&&j.building==='targ')j.building='port';
 }else{c.buildings.port=c.buildings.port||0;}
}
function combineStock(stock){const m=safeBalance(stock?.metal),st=stock?.stone===undefined?0:safeBalance(stock.stone);return {gold:safeBalance(stock?.gold),wood:safeBalance(stock?.wood),food:safeBalance(stock?.food),metal:safeBalance(m+st)};}
function mergePaidCost(cost){if(!cost||typeof cost!=='object')return cost;const out={...cost};if(Object.hasOwn(out,'stone')){out.metal=safeBalance((out.metal||0)+safeBalance(out.stone));delete out.stone;}return out;}
function mergeOldJobs(s){for(const j of s.queue){if(j.resource==='stone')j.resource='metal';if(j.cost)j.cost=mergePaidCost(j.cost);}}
function migrateLocal(s){
 if(!s||s.version!==VERSION)throw new Error('Nieobsługiwana wersja gospodarki.');
 if(s.localEconomyVersion===LOCAL_VERSION){if(s.maritimeVersion!==1){for(const c of Object.values(s.counties))normalizeHarbor(s,c);s.maritimeVersion=1;}return s;}
 if(s.localEconomyVersion===1){const plan=Object.values(s.counties).map(c=>[c,combineStock(c.stock)]);for(const j of s.queue)mergePaidCost(j.cost);for(const [c,stock] of plan)c.stock=stock;mergeOldJobs(s);s.localEconomyVersion=LOCAL_VERSION;for(const c of Object.values(s.counties))normalizeHarbor(s,c);s.maritimeVersion=1;return s;}
 if(s.localEconomyVersion!==undefined)throw new Error('Nieobsługiwana wersja lokalnych magazynów.');
 const legacyStock=combineStock(s.stock),legacyArmy=safeArmy(s.army);
 const localOwners=orderedOwned(s);if(!localOwners.length&&(Object.values(legacyStock).some(Boolean)||legacyArmy))throw new Error('Nie można przenieść skarbca zapisu bez własnego powiatu.');
 ensureAttackPricing(s);
 for(const c of Object.values(s.counties)){
  c.stock=zero();c.army=0;c.burnt=false;c.occupation=Number.isSafeInteger(c.occupation)?c.occupation:0;c.lastProduction=validTime(s.lastProduction)?s.lastProduction:s.now;
 }
 // Legacy army already excludes paid journeys. Pending jobs preserve times.
 // Capture identity guards apply to future jobs; old attack snapshots stay intact.
 for(const j of s.queue){
  if(j.type==='attack')j.fromOccupation=s.counties[j.fromId]?.occupation??0;
  if(j.type==='build'||j.type==='recruit')j.occupation=s.counties[j.countyId]?.occupation??0;
 }
 for(const r of RES){let remaining=legacyStock[r];for(const c of localOwners){const add=Math.min(remaining,budget(c)[r]);c.stock[r]=add;remaining-=add;}
  // Honest overflow preservation for unusual migrated saves. It cannot
  // produce additional stock above normal capacity until it is spent.
  if(remaining&&localOwners.length)localOwners[0].stock[r]+=remaining;
 }
 let remaining=legacyArmy;for(const c of localOwners){const add=Math.min(remaining,freeArmy(s,c.id));c.army+=add;remaining-=add;}
 if(remaining&&localOwners.length)localOwners[0].army+=remaining;
 if(!s.startCounty&&localOwners.length)s.startCounty=localOwners[0].id;
 delete s.stock;delete s.army;delete s.lastProduction;
 s.nextId=Math.max(s.nextId||1,...s.queue.map(j=>(Number.isSafeInteger(j.id)?j.id+1:1)));mergeOldJobs(s);s.localEconomyVersion=LOCAL_VERSION;for(const c of Object.values(s.counties))normalizeHarbor(s,c);s.maritimeVersion=1;return s;
}
// Every owned county has a modest baseline; minimum materials are simulated
// household recovery/commerce, not evidence for actual local deposits.
const REBUILD_COST=BUILDINGS.ratusz.cost;
const traitTier=(c,key)=>c.potential.traits?.tiers?.[key]??null;
const traitStep=(c,key)=>Math.max(0,(traitTier(c,key)??1)-1);
function traitBonuses(c){return {taxGold:traitStep(c,'tax'),tourismGold:traitStep(c,'tourism'),businessPct:traitStep(c,'business')*3,rebuildPct:traitStep(c,'unemployment')*2.5,roadPct:traitStep(c,'roads')*5,energyPct:c.burnt||!c.buildings?.ratusz?0:Math.min(25,(c.buildings.elektrownia||0)*(5+(c.potential.energy??0)))};}
function repairCost(c){const pct=traitBonuses(c).rebuildPct;return {gold:REBUILD_COST.gold,wood:Math.ceil(REBUILD_COST.wood*(1-pct/100)),metal:Math.ceil(REBUILD_COST.metal*(1-pct/100))};}
function plantPotential(c,key){return key==='kamieniolom'?Math.max(1,c.potential.metal||0):c.potential[BUILDINGS[key].resource];}
function baseline(c){
 const out=zero();if(c.owner!=='player')return out;
 out.gold=4+(c.potential.recruitment?.tier??1);
 for(const r of ['wood','food'])out[r]=Math.max(1,2*(c.potential[r]||0));out.metal=Math.max(2,4*(c.potential.metal||0));
 return out;
}
function rebuildStatus(s,c){
 if(c.owner!=='player'||!c.burnt)return null;
 const rate=baseline(c),cost=repairCost(c),remainingByResource={};
 let work=0,total=0,hours=0;
 for(const [r,n] of Object.entries(cost)){const left=Math.max(0,n-c.stock[r]);remainingByResource[r]=left;total+=n;work+=n-left;hours=Math.max(hours,Math.ceil(left/rate[r]));}
 const readyAt=hours?Math.max(s.now,c.lastProduction+hours*HOUR):s.now;
 return {cost,progress:work,required:total,remaining:total-work,remainingByResource,rate,hours,etaMs:readyAt-s.now,readyAt};
}
function rebuildCounty(s,c,at,free=false){
 const cost=repairCost(c);if(!own(s,c.id)||!c.burnt||(!free&&!canPay(c,cost)))return false;
 if(!free)debit(c,cost);
 c.buildings.ratusz=Math.max(1,c.buildings.ratusz||0);c.burnt=false;
 event(s,'rebuild',free?'Perfekcyjny quiz: ratusz odbudowany bez kosztu.':'Ratusz odbudowany automatycznie z miejscowych zasobów.',c.id,at);return true;
}
function countyStats(s,c){
 if(!c)throw new Error('Nieznany powiat.');
 const base=baseline(c),production={...base},capacity=budget(c),b=c.buildings||{};
 const bonuses=traitBonuses(c);let activePlants=0,rareGoldBonus=0;
 const inhabited=c.owner==='player'&&!c.burnt&&!!b.ratusz,maxPlants=inhabited?Math.min(7,3+Math.max(0,b.ratusz-1)):0;
 if(inhabited){
  production.gold+=5*(c.capital?2:1)+bonuses.taxGold+bonuses.tourismGold;
  rareGoldBonus=c.potential.rare?.some(r=>r?.economicEligible===true)?([0,1,3,6][c.potential.rareTier??0]||0):0;
  production.gold+=rareGoldBonus;
  for(const key of PLANTS){const lv=b[key]||0;if(lv>0){activePlants++;if(activePlants>maxPlants)continue;const r=BUILDINGS[key].resource,potential=plantPotential(c,key);if(potential>0){const output=3*lv*potential;production[r]+=output+(key==='warsztat'?Math.floor(output*bonuses.businessPct/100):0);}}}
  // Electricity is a bounded production upgrade, not a second capacity wall.
  for(const r of ['wood','food','metal'])production[r]+=Math.floor(production[r]*bonuses.energyPct/100);
 }
 return {countyId:c.id,burnt:!!c.burnt,stock:{...c.stock},capacity,production,baseline:base,rebuild:rebuildStatus(s,c),coastal:c.potential.coastal===true,portOperational:portOperational(s,c.id),rareGoldBonus,traits:c.potential.traits||{values:{},tiers:{}},bonuses,energy:{potential:c.potential.energy??null,bonusPct:inhabited?bonuses.energyPct:0,plantLevel:inhabited?b.elektrownia||0:0,unit:'premia produkcji w grze'},army:c.army,armyMax:MAX_ARMY,armyReserved:reservation(s,c.id),activePlants,maxPlants,inactivePlants:Math.max(0,activePlants-maxPlants),owned:own(s,c.id)?1:0,attacksLeft:Math.max(0,DAILY_ATTACKS-s.attacksUsed),queue:s.queue.filter(j=>j.countyId===c.id||j.fromId===c.id).map(copy),day:s.day,recruitment:c.potential.recruitment};
}
function countySummary(s,id){migrateLocal(s);return countyStats(s,s.counties[id]);}
function stats(s){
 const list=owned(s),stock=zero(),production=zero(),capacity=zero(),ret={stock,production,capacity,rareGoldBonus:0,army:0,armyMax:list.length*MAX_ARMY,armyReserved:0,activePlants:0,maxPlants:0,inactivePlants:0,owned:list.length,attacksLeft:Math.max(0,DAILY_ATTACKS-s.attacksUsed),queue:s.queue.map(copy),day:s.day};
 for(const c of list){const q=countyStats(s,c);for(const r of RES){stock[r]+=q.stock[r];capacity[r]+=q.capacity[r];production[r]+=q.production[r];}
  for(const n of ['rareGoldBonus','army','armyReserved','activePlants','maxPlants','inactivePlants'])ret[n]+=q[n];
 }
 ret.inFlightArmy=s.queue.filter(j=>j.type==='attack'||j.type==='transfer').reduce((n,j)=>n+j.strength,0);
 return ret;
}
function summary(s,id){migrateLocal(s);return id===undefined?stats(s):countyStats(s,s.counties[id]);}
// Legacy overflow and in-transit reservations cannot be destroyed by a
// capacity refresh or generated above capacity by passive accrual.
function accrue(s,until){
 for(const c of owned(s)){
  // Resolve the automatic threshold at its exact hour, including long offline
  // periods, then accrue ordinary production for remaining complete hours.
  rebuildCounty(s,c,s.now);
  let hours=Math.floor((until-c.lastProduction)/HOUR);if(hours<=0)continue;
  if(c.burnt){
   const work=rebuildStatus(s,c),phase=Math.min(hours,work.hours),q=countyStats(s,c);
   for(const r of RES){const room=availableCapacity(s,c,r);if(room>0)c.stock[r]+=Math.min(room,q.production[r]*phase);}
   c.lastProduction+=phase*HOUR;hours-=phase;
   rebuildCounty(s,c,c.lastProduction);
  }
  if(hours>0){const q=countyStats(s,c);
   for(const r of RES){const room=availableCapacity(s,c,r);if(room>0)c.stock[r]+=Math.min(room,q.production[r]*hours);}
   c.lastProduction+=hours*HOUR;
  }
 }
}
const isProtected=(s,c)=>c.shieldUntil>s.now||c.protectedUntil>s.now;
function campaignKey(c){return JSON.stringify([c.owner,c.defense,c.capital,c.shieldUntil,c.protectedUntil,c.revision||0]);}
function syncSieges(s){for(const [id,p] of Object.entries(s.sieges)){const c=s.counties[id];if(!c||p.key!==campaignKey(c)||c.owner==='player')delete s.sieges[id];}}
function tick(s,now){
 migrateLocal(s);
 if(!validTime(now)||now<s.now)return s;
 ensureAttackPricing(s);syncSieges(s);
 while(true){
  let j=s.queue.filter(x=>x.readyAt<=now).sort((a,b)=>a.readyAt-b.readyAt||a.id-b.id)[0];
  if(!j)break;
  // A legacy deadline may have passed before saving. Never move time backward.
  const due=Math.max(s.now,j.readyAt);accrue(s,due);s.now=due;rollover(s);
  s.queue=s.queue.filter(x=>x.id!==j.id);
  if(j.type==='build'){
   if(own(s,j.countyId)&&s.counties[j.countyId].occupation===(j.occupation??0)){
    const c=s.counties[j.countyId];c.buildings[j.building]=j.level;if(j.building==='ratusz'&&c.burnt){c.burnt=false;c.lastProduction=due;}
    event(s,'build',BUILDINGS[j.building].name+' – poziom '+j.level+' gotowy!',j.countyId);
   }else event(s,'cancel','Budowa przerwana: utracony powiat.',j.countyId);
  }else if(j.type==='recruit'){
   const c=s.counties[j.countyId];
   if(own(s,j.countyId)&&c.occupation===(j.occupation??0)&&!c.burnt&&c.buildings.koszary){
    c.army+=j.strength;event(s,'recruit','Oddział +'+j.strength+' gotowy w '+c.name+'.',j.countyId);
   }else event(s,'cancel','Rekrutacja przerwana: utracony lub zniszczony powiat.',j.countyId);
  }else if(j.type==='attack')resolveAttack(s,j);
  else if(j.type==='botAttack')resolveBotAttack(s,j);
  else if(j.type==='transfer')resolveTransfer(s,j);
  else if(j.type==='supply')resolveSupply(s,j);
 }
 accrue(s,now);s.now=now;for(const c of owned(s))rebuildCounty(s,c,now);rollover(s);syncSieges(s);settleMemoryClock(s);return s;
}
function rollover(s){const d=day(s.now);if(d!==s.day){s.day=d;s.attacksUsed=0;}}
function validMutate(s,now){if(!validTime(now)||now<s.now)return false;tick(s,now);return true;}
function quoteBuild(s,id,key){
 migrateLocal(s);const meta=BUILDINGS[key],c=s.counties[id];if(!meta||!c)return fail('Nieznany budynek lub powiat.');
 if(!own(s,id))return fail('Można budować tylko we własnym powiecie.');
 const current=c.buildings[key]||0,level=current+1;
 if(level>MAX_LEVEL)return fail('Maksymalny poziom budynku.');
 if(c.burnt)return {...fail('Powiat spalony. Ratusz odbuduje się automatycznie; przyspiesz dostawami lub quizem 8/8.'),cost:key==='ratusz'?repairCost(c):undefined,rebuild:rebuildStatus(s,c)};
 if(key==='port'&&!c.potential.coastal)return fail('Port można zbudować tylko na wybrzeżu.');
 if(key==='targ'&&c.potential.coastal)return fail('Na wybrzeżu zamiast targu zbuduj port.');
 if(key!=='ratusz'&&level>(c.buildings.ratusz||0))return fail('Podnieś poziom ratusza.');
 const q=countyStats(s,c);
 if(meta.resource){
  if(!(plantPotential(c,key)>0))return fail('Brak potwierdzonego potencjału tego surowca na tym terenie.');
  if(current===0&&q.activePlants>=q.maxPlants)return fail('Limit zakładów. Ulepsz ratusz lub rozwijaj istniejące.');
 }
 const cost=costWith(meta.cost,(key==='koszary'?1.7:1.55)**current),durationMs=0;
 if(!canPay(c,cost))return {...fail('Brakuje miejscowych surowców.'),cost,durationMs,level,building:key,countyId:id};
 return {ok:true,cost,durationMs,level,building:key,countyId:id};
}
function enqueue(s,j){const entry={id:s.nextId++,startedAt:s.now,...j};s.queue.push(entry);return entry;}
function build(s,id,key,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const q=quoteBuild(s,id,key);if(!q.ok)return q;const c=s.counties[id];debit(c,q.cost);
 c.buildings[key]=q.level;if(key==='ratusz'&&c.burnt){c.burnt=false;c.lastProduction=s.now;event(s,'rebuild','Ratusz odbudowany. Powiat wraca do działania.',id);}
 event(s,'build',BUILDINGS[key].name+' – poziom '+q.level+' gotowy!',id);return ok(BUILDINGS[key].name+' – poziom '+q.level+' gotowy!',{building:key,level:q.level,cost:q.cost});
}
function recruitQuote(s,id,strength=1){
 migrateLocal(s);const c=s.counties[id];if(!c||!own(s,id))return fail('Rekrutacja tylko w swoim powiecie.');
 if(c.burnt)return fail('Powiat spalony. Najpierw odbuduj ratusz i koszary.');
 if(!c.buildings.koszary||!c.buildings.ratusz)return fail('Najpierw wybuduj koszary.');
 if(strength!==1)return fail('Rekrutuje się pojedynczo, po jednym oddziale.');
 if(s.queue.some(j=>j.type==='recruit'&&j.countyId===id))return fail('W tym powiecie już trwa rekrutacja.');
 if(freeArmy(s,id)<1)return fail('Limit lokalnego garnizonu: 8, wliczając zarezerwowane miejsca.');
 const level=c.buildings.koszary||1,discount=1-.05*(level-1),slot=c.army+reservation(s,id)+1,m=(1+ECON_BALANCE.recruitSlotStep*Math.max(0,slot-4))*discount,cost=costWith(ECON_BALANCE.recruitBase,m);
 const tier=c.potential.recruitment?.tier??null,baseHours=tier===null?8:[8,6.5,5,3.5,2][tier-1],durationMs=Math.max(2,baseHours-.5*(level-1))*HOUR;
 const details={cost,durationMs,strength:1,countyId:id,recruitmentTier:tier,recruitmentPopulation:c.potential.recruitment?.population??null,barracksLevel:level};
 if(!canPay(c,cost))return {...fail('Brakuje miejscowych surowców do rekrutacji.'),...details};
 return {ok:true,...details};
}
function recruit(s,id,strength,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const q=recruitQuote(s,id,strength);if(!q.ok)return q;const c=s.counties[id];debit(c,q.cost);
 const job=enqueue(s,{type:'recruit',countyId:id,strength:1,readyAt:s.now+q.durationMs,cost:q.cost,occupation:c.occupation});
 event(s,'order','Rozpoczęto rekrutację w '+c.name+'.',id);return ok('Rozpoczęto rekrutację jednego oddziału.',{strength:1,cost:q.cost,job});
}
function neighbors(s,a,b){return !!s.adjacency[a]?.includes(b);}
function portOperational(s,id){const c=s.counties[id];return !!(own(s,id)&&c.potential.coastal===true&&!c.burnt&&c.buildings.ratusz&&c.buildings.port);}
function routeMode(s,a,b){
 if(a===b||!s.counties[a]||!s.counties[b])return null;
 if(neighbors(s,a,b))return 'land';
 return portOperational(s,a)&&s.counties[b].potential.coastal===true?'sea':null;
}
function seaTradePartners(s,id){
 if(!portOperational(s,id))return [];
 // Each other maritime county denotes an abstract open market in this game,
 // not a real port or an interaction with that county's actual local stock.
 return Object.values(s.counties).filter(c=>c.id!==id&&c.potential.coastal===true).map(c=>c.id).sort();
}
function needStrength(c){const fortress=c.defense===8,rareTier=c.potential.rareTier||0;
 return fortress?8:Math.min(8,(c.owner?Math.max(1,c.defense+1):5)+rareTier);
}
function campaignSteps(c){return c.defense===8||c.capital?3:1;}
function progressFor(s,c){const p=s.sieges[c.id];return p&&p.key===campaignKey(c)?p.completed:0;}
function attackQuote(s,fromId,toId,strength){
 migrateLocal(s);const from=s.counties[fromId],to=s.counties[toId];
 const mode=routeMode(s,fromId,toId),minimum=to?needStrength(to):null;
 const denied=msg=>({...fail(msg),required:minimum,minStrength:minimum,routeMode:mode});
 if(!from||!to||!own(s,fromId)||to.owner==='player'||!mode)return denied('Możesz zaatakować sąsiada lub popłynąć z działającego portu do powiatu nadmorskiego.');
 if(s.attacksUsed>=DAILY_ATTACKS)return denied('Wykorzystano limit ataków na dziś.');
 if(s.queue.some(q=>q.type==='attack'))return denied('Jeden oddział jest już w drodze.');
 if(isProtected(s,to))return denied('Powiat jest chroniony tarczą lub ochroną.');
 if(!Number.isInteger(strength)||strength<1||strength>MAX_ARMY)return denied('Wybierz siłę 1–8.');
 const rareTier=to.potential.rareTier,tier=rareTier??0,fortress=to.defense===8,capital=!!to.capital,steps=campaignSteps(to),stage=progressFor(s,to)+1;
 const required=needStrength(to);
 const multiplier=ECON_BALANCE.rarity[tier]*(fortress?ECON_BALANCE.fortressMultiplier:1)*(capital?ECON_BALANCE.capitalMultiplier:1)*(1+ECON_BALANCE.campaignStep*(stage-1))*(mode==='sea'?1.4:1);
 const cost=costWith({gold:90+30*strength,food:25+10*strength,wood:18+7*strength,metal:18+9*strength},multiplier);
 const durationMs=Math.ceil((20+strength*3)*(1+tier*.55+(fortress?2:0)+(capital?.6:0))*(mode==='sea'?2:1))*MIN;
 const details={cost,durationMs,required,minStrength:required,rareTier,rareKnown:rareTier!==null,routeMode:mode,fortress,capital,stage,steps,strength,fromId,toId,countyId:toId};
 if(strength<required)return {...fail('Wymagana siła '+required+'. '+(fortress?'Twierdza 8/8 wymaga trzech etapów.':rareTier?'To powiat o rzadkich zasobach.':'')),...details};
 if(from.burnt||!from.buildings.ratusz)return {...fail('Najpierw odbuduj powiat źródłowy.'),...details};
 if(from.army<strength)return {...fail('Brakuje jednostek w garnizonie wybranego powiatu.'),...details};
 if(!canPay(from,cost))return {...fail('Brakuje miejscowych surowców na atak.'),...details};
 return {ok:true,...details};
}
function breakFirstProtection(s){for(const c of owned(s))c.protectedUntil=0;}
function attack(s,fromId,toId,strength,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const q=attackQuote(s,fromId,toId,strength);if(!q.ok)return q;abandonOpenMemory(s);const from=s.counties[fromId];debit(from,q.cost);from.army-=strength;s.attacksUsed++;
 const c=s.counties[toId];if(c.owner==='bot')breakFirstProtection(s);
 const j=enqueue(s,{type:'attack',countyId:toId,fromId,strength,readyAt:s.now+q.durationMs,cost:q.cost,fromOccupation:from.occupation,routeMode:q.routeMode,targetOwner:c.owner,targetKey:campaignKey(c),pricing:{required:q.required,rareTier:q.rareTier},stage:q.stage,steps:q.steps});
 event(s,'order','Oddział wyruszył: '+c.name+(q.steps>1?' – etap '+q.stage+'/'+q.steps:'')+'.',toId);return ok('Rozpoczęto podbój gospodarczy.',{job:j});
}
function unchangedOwn(s,id,occupation){return own(s,id)&&s.counties[id].occupation===(occupation??0);}
function returnArmy(s,j,loss=0){
 const survivors=Math.max(0,j.strength-loss);
 if(survivors&&unchangedOwn(s,j.fromId,j.fromOccupation)){
  s.counties[j.fromId].army+=survivors;return survivors;
 }
 // A lost origin cannot receive a returning army. It is not teleported to a
 // different province or to a later recapture of the old origin.
 if(survivors)event(s,'loss','Oddział bez własnego powiatu źródłowego został rozbity.',j.fromId);
 return 0;
}
function capture(s,c,defense,survivors=0){
 c.revision=(c.revision||0)+1;c.occupation=(c.occupation||0)+1;c.owner='player';c.defense=clamp(defense,1,8);c.capital=false;c.shieldUntil=0;c.shieldAt=null;c.protectedUntil=0;
 c.buildings=emptyBuildings();c.stock=zero();c.army=survivors;c.burnt=true;c.lastProduction=s.now;
 delete s.sieges[c.id];
 event(s,'capture','Powiat zdobyty! '+c.name+' – spalona zabudowa, potrzebna odbudowa.',c.id);
 maybeBotThreat(s,c);
}
function resolveAttack(s,j){
 const c=s.counties[j.countyId];
 if(!c||!unchangedOwn(s,j.fromId,j.fromOccupation)||((j.routeMode||'land')==='sea'?!portOperational(s,j.fromId)||c.potential.coastal!==true:!neighbors(s,j.fromId,j.countyId))||c.owner!==j.targetOwner||campaignKey(c)!==j.targetKey||isProtected(s,c)){
  returnArmy(s,j,1);event(s,'cancel','Wyprawa przerwana – zmieniła się własność lub ochrona powiatu.',j.countyId);return;
 }
 if(j.strength<(j.pricing?.required??needStrength(c))){returnArmy(s,j,Math.min(j.strength,3));event(s,'loss','Obrona wzrosła. Oddział wycofał się.',j.countyId);return;}
 const steps=campaignSteps(c),completed=progressFor(s,c)+1;
 const loss=Math.min(j.strength,Math.max(1,c.defense===8?4:Math.ceil(j.strength*.22)+(j.pricing?j.pricing.rareTier??0:c.potential.rareTier||0)));
 if(completed<steps){returnArmy(s,j,loss);s.sieges[c.id]={owner:c.owner,key:campaignKey(c),completed,required:steps,updatedAt:s.now};event(s,'siege','Postęp oblężenia: '+completed+'/'+steps+'. Pozostało '+(steps-completed)+' zwycięstw.',c.id);offerMemory(s,j,j.fromId,loss);}
 else{capture(s,c,j.strength,Math.max(0,j.strength-loss));offerMemory(s,j,c.id,loss);}
}
// The post-victory memory challenge is entirely local. The normal battle
// outcome and losses are settled first. A successful puzzle may restore up
// to two of those actual units, once, to their continuously held recipient.
// It never changes ownership, siege progress, defense, or resource costs.
const MEMORY_PAIRS=6,MEMORY_TIME=60*1000,MEMORY_LOCK=850;
const memoryOpen=m=>m&&(m.status==='pending'||m.status==='active');
function configureMemory(s,eligibleCountyIds){
 migrateLocal(s);
 if(!Array.isArray(eligibleCountyIds))return fail('Brak listy zweryfikowanych herbów powiatów.');
 const ids=Array.from(new Set(eligibleCountyIds.filter(id=>typeof id==='string'&&/^\d{4}$/.test(id)&&!!s.counties[id]))).sort();
 if(ids.length<MEMORY_PAIRS)return fail('Potrzeba co najmniej sześciu różnych herbów powiatów.');
 s.memoryCatalog=ids;return ok('Herby memory gotowe.',{count:ids.length});
}
function shuffleSeeded(array,seed){
 let h=2166136261;
 for(const c of String(seed)){h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;}
 const out=array.slice();
 for(let i=out.length-1;i>0;i--){h=(Math.imul(h,1664525)+1013904223)>>>0;const j=h%(i+1);[out[i],out[j]]=[out[j],out[i]];}
 return out;
}
function offerMemory(s,j,recipientId,loss){
 const recipient=s.counties[recipientId],catalog=s.memoryCatalog;
 if(!Number.isInteger(loss)||loss<1||!own(s,recipientId)||!Array.isArray(catalog)||catalog.length<MEMORY_PAIRS)return;
 const id='memory-'+j.id,indices=shuffleSeeded(catalog,id+':'+s.now).slice(0,MEMORY_PAIRS),deck=shuffleSeeded([...indices,...indices],id+':'+s.now+':deck');
 // A job is resolved once by tick; guard against stale/malformed duplicate IDs.
 if(s.memoryChallenge?.id===id)return;
 s.memoryChallenge={id,battleId:j.id,countyId:j.countyId,recipientId,recipientOccupation:recipient.occupation,offeredAt:s.now,baseLoss:loss,saveCount:Math.min(loss,2),saved:0,status:'pending',startedAt:null,deadline:null,lockedUntil:0,matched:[],shown:[],deck};
}
function finishMemory(s,m,status){
 if(!memoryOpen(m))return;
 m.status=status;m.resolvedAt=s.now;m.shown=[];m.lockedUntil=0;
 if(status==='won'){
  const recipient=s.counties[m.recipientId],saved=unchangedOwn(s,m.recipientId,m.recipientOccupation)?Math.max(0,Math.min(m.saveCount,freeArmy(s,m.recipientId))):0;
  m.saved=saved;
  if(saved)recipient.army+=saved;
  event(s,'memory',saved?'Memory wygrane! Uratowano '+saved+(saved===1?' oddział.':' oddziały.'):'Memory wygrane, lecz nie ma wolnego miejsca w garnizonie.',m.recipientId);
 }
}
function abandonOpenMemory(s){if(memoryOpen(s.memoryChallenge))finishMemory(s,s.memoryChallenge,'skipped');}
function settleMemoryClock(s){
 const m=s.memoryChallenge;if(!memoryOpen(m))return;
 if(!unchangedOwn(s,m.recipientId,m.recipientOccupation)){finishMemory(s,m,'lost');return;}
 if(m.status==='active'&&s.now>=m.deadline){finishMemory(s,m,'expired');return;}
 if(m.lockedUntil&&s.now>=m.lockedUntil){m.shown=[];m.lockedUntil=0;}
}
function memorySummary(s,now){
 migrateLocal(s);if(now!==undefined&&validTime(now)&&now>=s.now)tick(s,now);else settleMemoryClock(s);
 const m=s.memoryChallenge;if(!m)return null;
 const cards=m.deck.map((id,index)=>{const matched=m.matched.includes(index),faceUp=matched||m.shown.includes(index);return {index,countyId:faceUp?id:null,matched,faceUp};});
 return {id:m.id,battleId:m.battleId,countyId:m.countyId,recipientId:m.recipientId,status:m.status,baseLoss:m.baseLoss,saveCount:m.saveCount,saved:m.saved,offeredAt:m.offeredAt,startedAt:m.startedAt,deadline:m.deadline,remainingMs:m.status==='active'?Math.max(0,m.deadline-s.now):m.status==='pending'?MEMORY_TIME:0,matchedPairs:m.matched.length/2,pairCount:MEMORY_PAIRS,cards,lockedUntil:m.lockedUntil,resolvedAt:m.resolvedAt??null};
}
function memoryStart(s,id,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const m=s.memoryChallenge;if(!m||m.id!==id||m.status!=='pending')return fail('Ta rozgrywka memory jest już niedostępna.');
 m.status='active';m.startedAt=s.now;m.deadline=s.now+MEMORY_TIME;
 return ok('Odsłoń sześć par w 60 sekund.',{challenge:memorySummary(s)});
}
function memoryFlip(s,id,index,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const m=s.memoryChallenge;if(!m||m.id!==id||m.status!=='active')return {...fail('Ta rozgrywka memory nie jest aktywna.'),challenge:memorySummary(s)};
 if(!Number.isInteger(index)||index<0||index>=m.deck.length||m.matched.includes(index)||m.shown.includes(index)||m.lockedUntil>s.now)return {...fail('Nie można teraz odsłonić tej karty.'),challenge:memorySummary(s)};
 m.shown.push(index);
 let paired=null;
 if(m.shown.length===2){
  const [a,b]=m.shown;paired=m.deck[a]===m.deck[b];
  if(paired){m.matched.push(a,b);m.shown=[];if(m.matched.length===m.deck.length)finishMemory(s,m,'won');}
  else m.lockedUntil=s.now+MEMORY_LOCK;
 }
 return ok(paired===true?'Para!':paired===false?'Nie ta para.':'Odsłonięto kartę.',{paired,challenge:memorySummary(s)});
}
function memorySkip(s,id,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const m=s.memoryChallenge;if(!m||m.id!==id||!memoryOpen(m))return fail('Ta rozgrywka memory jest już zakończona.');
 finishMemory(s,m,'skipped');return ok('Pominięto memory. Straty bez zmian.',{challenge:memorySummary(s)});
}
// Transfers use the real, symmetric adjacency graph and an owned-only shortest
// route. A county recaptured mid-journey has a different occupation stamp.
function ownedRoute(s,fromId,toId){
 if(fromId===toId||!own(s,fromId)||!own(s,toId))return null;
 const parents=new Map([[fromId,null]]),todo=[fromId];
 for(let i=0;i<todo.length;i++){const id=todo[i];for(const nb of s.adjacency[id]||[]){
  if(!own(s,nb)||parents.has(nb))continue;parents.set(nb,id);todo.push(nb);
  if(nb===toId){const route=[];for(let p=nb;p!==null;p=parents.get(p))route.unshift(p);return route;}
 }}
 return null;
}
function routeSnapshot(s,route){return route.map(id=>({id,occupation:s.counties[id].occupation}));}
function routeIntact(s,j){
 return Array.isArray(j.route)&&j.route.length>=2&&j.route[0].id===j.fromId&&j.route.at(-1).id===j.countyId&&j.route.every((p,i)=>unchangedOwn(s,p.id,p.occupation)&&(!i||neighbors(s,j.route[i-1].id,p.id)));
}
function routeRoadPct(s,route){return Math.floor(route.reduce((n,id)=>n+traitBonuses(s.counties[id]).roadPct,0)/route.length);}
function transferQuote(s,fromId,toId,strength){
 migrateLocal(s);
 const route=ownedRoute(s,fromId,toId);if(!route)return fail('Brak połączenia przez własne powiaty.');
 const from=s.counties[fromId];if(!Number.isInteger(strength)||strength<1||strength>MAX_ARMY)return fail('Wybierz siłę 1–8.');
 const hops=route.length-1,cost={gold:10*hops+5*strength,food:5*hops*strength},roadPct=routeRoadPct(s,route),durationMs=Math.ceil((30*hops+5*strength)*(1-roadPct/100))*MIN,details={fromId,toId,countyId:toId,route,strength,cost,durationMs,hops,roadPct};
 if(from.army<strength)return {...fail('Brakuje jednostek w garnizonie źródłowym.'),...details};
 if(freeArmy(s,toId)<strength)return {...fail('Brak miejsca w garnizonie docelowym (wliczając oddziały w drodze i rekrutację).'),...details};
 if(!canPay(from,cost))return {...fail('Brakuje miejscowych zapasów na transport.'),...details};
 return {ok:true,...details};
}
function transfer(s,fromId,toId,strength,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');const q=transferQuote(s,fromId,toId,strength);if(!q.ok)return q;
 const from=s.counties[fromId];debit(from,q.cost);from.army-=strength;
 const job=enqueue(s,{type:'transfer',countyId:toId,fromId,strength,fromOccupation:from.occupation,route:routeSnapshot(s,q.route),readyAt:s.now+q.durationMs,cost:q.cost});
 event(s,'order','Armia wyruszyła z '+from.name+' do '+s.counties[toId].name+'.',toId);return ok('Rozpoczęto przerzut armii.',{job});
}
function resolveTransfer(s,j){
 const target=s.counties[j.countyId];
 if(routeIntact(s,j)){target.army+=j.strength;event(s,'transfer','Oddział +'+j.strength+' dotarł do '+target.name+'.',target.id);}
 else{const n=returnArmy(s,j);event(s,'cancel',n?'Przerzut przerwany – oddział wrócił do powiatu źródłowego.':'Przerzut przerwany – utracono powiat źródłowy.',j.countyId);}
}
function supplyQuote(s,fromId,toId,resource,amount){
 migrateLocal(s);
 const route=ownedRoute(s,fromId,toId);if(!route)return fail('Brak połączenia przez własne powiaty.');
 if(!RES.includes(resource)||!Number.isSafeInteger(amount)||amount<1||amount>3000)return fail('Wybierz surowiec i ilość 1–3000.');
 const from=s.counties[fromId],to=s.counties[toId],hops=route.length-1,cost={gold:5*hops+Math.ceil(amount/100)},roadPct=routeRoadPct(s,route),durationMs=Math.ceil((25*hops+5*Math.ceil(amount/100))*(1-roadPct/100))*MIN;
 const details={fromId,toId,countyId:toId,route,resource,amount,cost,durationMs,hops,roadPct};
 // The fee and payload may be the same resource (gold); count them together.
 const required=resource==='gold'?amount+cost.gold:amount;
 if(from.stock[resource]<required||!canPay(from,cost))return {...fail('Brakuje miejscowych zapasów na wysyłkę.'),...details};
 if(availableCapacity(s,to,resource)<amount)return {...fail('Brak miejsca w magazynie docelowym.'),...details};
 return {ok:true,...details};
}
function supply(s,fromId,toId,resource,amount,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');const q=supplyQuote(s,fromId,toId,resource,amount);if(!q.ok)return q;const from=s.counties[fromId];
 debit(from,q.cost);from.stock[resource]-=amount;
 const job=enqueue(s,{type:'supply',countyId:toId,fromId,resource,amount,fromOccupation:from.occupation,route:routeSnapshot(s,q.route),readyAt:s.now+q.durationMs,cost:q.cost});
 event(s,'order','Transport surowców w drodze do '+s.counties[toId].name+'.',toId);return ok('Rozpoczęto transport surowców.',{job});
}
function resolveSupply(s,j){
 const target=s.counties[j.countyId];
 if(routeIntact(s,j)){target.stock[j.resource]+=j.amount;event(s,'supply','Transport surowców dotarł do '+target.name+'.',target.id);}
 else if(unchangedOwn(s,j.fromId,j.fromOccupation)){s.counties[j.fromId].stock[j.resource]+=j.amount;event(s,'cancel','Transport przerwany – ładunek wrócił do powiatu źródłowego.',j.countyId);}
 else event(s,'loss','Transport utracony wraz z powiatem źródłowym.',j.countyId);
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
 c.revision=(c.revision||0)+1;c.occupation=(c.occupation||0)+1;c.owner='bot';if(s.demo){c.demoFaction=s.counties[j.fromId]?.demoFaction;c.demoArmy=Math.max(1,j.strength-1);c.demoRebuildAt=s.now+4*HOUR;}c.defense=j.strength;c.capital=false;c.shieldUntil=0;c.protectedUntil=0;c.buildings=emptyBuildings();c.stock=zero();c.army=0;c.burnt=true;c.lastProduction=s.now;delete s.sieges[c.id];
 event(s,'loss','Bot demonstracyjny zdobył powiat. Możesz go odbić.',c.id);
}
function fortifyQuote(s,id){
 migrateLocal(s);if(!own(s,id))return fail('Umocnij własny powiat.');const c=s.counties[id];
 if(c.defense>=8)return fail('To już twierdza 8/8.');
 const next=c.defense+1,cost=costWith(ECON_BALANCE.fortifyBase,(next/3)**ECON_BALANCE.fortifyExponent);
 if(c.burnt)return {...fail('Najpierw odbuduj ratusz.'),cost,next};
 if(!canPay(c,cost))return {...fail('Brakuje miejscowych surowców na fortyfikacje.'),cost,next};
 return {ok:true,cost,next};
}
function fortify(s,id,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const q=fortifyQuote(s,id);if(!q.ok)return q;const c=s.counties[id],{cost,next}=q;
 debit(c,cost);c.revision=(c.revision||0)+1;c.defense=next;event(s,next===8?'fortress':'defense',next===8?'Twierdza 8/8 gotowa!':'Obrona '+next+'/8.',id);return ok('Obrona '+next+'/8.',{cost,defense:next});
}
function shieldQuote(s,id){
 migrateLocal(s);if(!own(s,id))return fail('Tarcza tylko na własny powiat.');const c=s.counties[id],cost={gold:300};
 if(c.shieldUntil>s.now||owned(s).filter(x=>x.shieldUntil>s.now).length>=MAX_SHIELDS)return {...fail('Limit aktywnych tarcz.'),cost};
 if(Number.isSafeInteger(c.shieldAt)&&s.now-c.shieldAt<3*DAY)return {...fail('Tarcza tego powiatu dostępna raz na 3 dni.'),cost};
 if(!canPay(c,cost))return {...fail('Brakuje miejscowego złota na tarczę.'),cost};
 return {ok:true,cost,durationMs:DAY};
}
function shield(s,id,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const q=shieldQuote(s,id);if(!q.ok)return q;const c=s.counties[id],cost=q.cost;
 debit(c,cost);c.revision=(c.revision||0)+1;c.shieldAt=s.now;c.shieldUntil=s.now+DAY;event(s,'shield','Tarcza aktywna przez dobę.',id);return ok('Tarcza aktywna.',{cost,until:c.shieldUntil});
}
function tradeQuote(s,id,from,to,amount,partnerId){
 migrateLocal(s);const c=s.counties[id];
 if(!own(s,id)||c.burnt)return fail('Wymiana tylko w odbudowanym własnym powiecie.');
 const port=c.potential.coastal===true,partners=port?seaTradePartners(s,id):[],rate=port?1:3;
 if(port&&!portOperational(s,id))return fail('Najpierw zbuduj port.');
 if(port&&!partners.length)return fail('Brak innego powiatu nadmorskiego.');
 if(port&&partnerId!==undefined&&!partners.includes(partnerId))return fail('Wybierz inny powiat nadmorski.');
 if(!port&&partnerId!==undefined&&partnerId!==null)return fail('Targ śródlądowy nie wybiera partnera morskiego.');
 if(!port&&!c.buildings.targ)return fail('Najpierw wybuduj targ w tym powiecie.');
 if(!RES.includes(from)||!RES.includes(to)||from===to||!Number.isInteger(amount)||amount<rate||amount>300)return fail('Wybierz różne surowce i ilość '+rate+'–300.');
 const out=Math.floor(amount/rate),details={rate,received:out,partners,partnerId:port?(partnerId??partners[0]):null,mode:port?'sea':'land'};
 if(c.stock[from]<amount)return {...fail('Brakuje miejscowego surowca.'),...details};
 if(availableCapacity(s,c,to)<out)return {...fail('Brak miejsca w magazynie.'),...details};
 return {ok:true,...details};
}
function trade(s,id,from,to,amount,now,partnerId){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const q=tradeQuote(s,id,from,to,amount,partnerId);if(!q.ok)return q;const c=s.counties[id];
 c.stock[from]-=amount;c.stock[to]+=q.received;event(s,'trade','Wymiana '+q.rate+':1: '+amount+' → '+q.received+'.',id);return ok('Wymiana '+q.rate+':1 zakończona.',q);
}
function quizReward(s,id,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 if(!own(s,id)||s.counties[id].burnt)return fail('Premia tylko w odbudowanym własnym powiecie.');
 // Local demo API accepts a UI-verified win, never a production quiz result.
 s.quizRewards=s.quizRewards.filter(t=>s.now-t<DAY);
 if(s.quizRewards.length>=3||s.quizRewards.some(t=>s.now-t<5*MIN))return fail('Premia maksymalnie 3 razy na 24 godziny, co najmniej 5 min przerwy.');
 s.quizRewards.push(s.now);const c=s.counties[id];for(const r of ['wood','food','metal'])c.stock[r]+=Math.min(availableCapacity(s,c,r),r==='metal'?16:8);
 event(s,'reward','Premia minigry: zapasy żywności, drewna i materiałów.',id);return ok('Mała premia za minigrę.');
}
function quizQuote(s,id){
 migrateLocal(s);const c=s.counties[id];if(!c)return fail('Nieznany powiat.');
 if(c.owner==='player'&&c.burnt)return {ok:true,mode:'rebuild',required:8,minScore:8,steps:1,stage:1};
 if(c.owner==='player'){
  const required=c.defense+1,details={mode:'defend',required,minScore:required,steps:1,stage:1};
  if(s.attacksUsed>=DAILY_ATTACKS)return {...fail('Limit ataków na dziś.'),...details};
  if(required>8)return {...fail('To już obrona 8/8.'),...details};return {ok:true,...details};
 }
 const required=c.defense===8?8:(c.owner?Math.max(1,c.defense+1):5),details={mode:'capture',required,minScore:required,steps:campaignSteps(c),stage:progressFor(s,c)+1};
 if(s.attacksUsed>=DAILY_ATTACKS)return {...fail('Limit ataków na dziś.'),...details};
 if(!s.adjacency[id]?.some(x=>own(s,x)))return {...fail('Powiat nie sąsiaduje z Twoim.'),...details};
 if(isProtected(s,c))return {...fail('Powiat chroniony.'),...details};
 if(s.queue.some(q=>q.type==='attack'&&q.countyId===id))return {...fail('Oddział już atakuje ten powiat.'),...details};
 return {ok:true,...details};
}
function quizClaim(s,id,score,now){
 if(!validMutate(s,now))return fail('Nieprawidłowy czas.');
 const c=s.counties[id];if(!c||!Number.isInteger(score)||score<0||score>8)return fail('Nieprawidłowy wynik quizu.');
 if(c.owner==='player'&&c.burnt){
  if(score!==8)return fail('Do natychmiastowej odbudowy potrzebujesz 8/8.');
  rebuildCounty(s,c,s.now,true);return ok('Perfekcyjny quiz – ratusz odbudowany bez kosztu.',{rebuilt:true});
 }
 if(s.attacksUsed>=DAILY_ATTACKS)return fail('Limit ataków na dziś.');
 if(c.owner==='player'){
  if(score<=c.defense)return fail('Potrzeba lepszego wyniku.');
  s.attacksUsed++;c.revision=(c.revision||0)+1;c.defense=score;event(s,'defense','Quiz: obrona '+score+'/8.',id);return ok('Obrona wzmocniona.');
 }
 if(!s.adjacency[id]?.some(x=>own(s,x)))return fail('Powiat nie sąsiaduje z Twoim.');
 if(isProtected(s,c))return fail('Powiat chroniony.');
 if(s.queue.some(q=>q.type==='attack'&&q.countyId===id))return fail('Oddział już atakuje ten powiat.');
 // Explicit demo path only. Existing production quiz remains untouched.
 s.attacksUsed++;if(c.owner==='bot')breakFirstProtection(s);
 const required=c.defense===8?8:(c.owner?Math.max(1,c.defense+1):5);
 if(score<required){event(s,'loss','Quiz zakończony porażką.',id);return fail('Wynik za niski.');}
 const steps=campaignSteps(c),completed=progressFor(s,c)+1;
 if(completed<steps){s.sieges[id]={owner:c.owner,key:campaignKey(c),completed,required:steps,updatedAt:s.now};event(s,'siege','Pojedynek wiedzy: '+completed+'/'+steps+'.',id);return ok('Postęp '+completed+'/'+steps+'.');}
 capture(s,c,score,0);return ok('Powiat zdobyty w quizie. Odbuduj zabudowę i sprowadź garnizon.');
}
return Object.freeze({VERSION,HOUR,MIN,DAY,BUILDINGS,RES,MAX_LEVEL,MAX_ARMY,DAILY_ATTACKS,newGame,tick,summary,countySummary,migrateLocal,refreshPotentials,buildQuote:quoteBuild,recruitQuote,attackQuote,build,recruit,attack,transferQuote,transfer,supplyQuote,supply,ownedRoute,fortifyQuote,fortify,shieldQuote,shield,tradeQuote,trade,portOperational,seaTradePartners,routeMode,quizReward,quizQuote,quizClaim,needStrength,campaignSteps,configureMemory,memorySummary,memoryStart,memoryFlip,memorySkip});
});
