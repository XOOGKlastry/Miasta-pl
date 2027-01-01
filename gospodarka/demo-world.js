/* Separate, fictional scenario on the actual PRG county adjacency graph.
   All real player operations still use EconEngine; bot-v-bot is a demonstration,
   not a multiplayer server or a claim about real countries. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.KingdomDemo=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const FACTIONS=Object.freeze([
 {id:'amber',seed:'3262',name:'Bursztynowi',skin:'se',color:'#d6a64d'},
 {id:'blue',seed:'2261',name:'Błękitni',skin:'fr',color:'#6896c5'},
 {id:'purple',seed:'1465',name:'Purpurowi',skin:'gb',color:'#a284b6'},
 {id:'copper',seed:'0264',name:'Miedziani',skin:'cz',color:'#d47c61'},
 {id:'teal',seed:'1261',name:'Morscy',skin:'it',color:'#6da9a2'}
]);
const byId=id=>FACTIONS.find(f=>f.id===id);
const owner=c=>c?.owner==='bot'?(byId(c.demoFaction)?.id||'bot'):c?.owner;
const label=id=>id==='player'?'Ty':byId(id)?.name||'Rywal';
const look=id=>{const f=byId(id);return f?{skin:f.skin,color:f.color,outfit:{},cosmetics:{}}:null;};
const copy=o=>JSON.parse(JSON.stringify(o));
function seed(E,cfg){
 const s=E.newGame({...cfg,opponents:{},botEnabled:true}),ids=Object.keys(s.counties).sort(),start=s.startCounty,own=new Set([start,...s.adjacency[start]]);
 const assignment=new Map(),queue=[];
 // Multi-source BFS gives contiguous, reproducible regions; player starts with
 // a small connected cluster. Every non-player county belongs to a rival.
 for(const f of FACTIONS){const id=s.counties[f.seed]&&!own.has(f.seed)?f.seed:ids.find(k=>!own.has(k)&&!assignment.has(k));if(id){assignment.set(id,f.id);queue.push(id);}}
 for(let at=0;at<queue.length;at++){const id=queue[at];for(const k of s.adjacency[id]||[]){if(own.has(k)||assignment.has(k))continue;assignment.set(k,assignment.get(id));queue.push(k);}}
 for(const id of ids){const c=s.counties[id],n=Number(id);if(own.has(id)){c.owner='player';c.capital=id===start;c.defense=id===start?7:3+n%3;c.army=id===start?8:5+n%3;c.protectedUntil=0;c.buildings.ratusz=2;c.buildings.koszary=1;c.buildings.magazyn=1;c.stock={gold:2200,wood:750,food:720,metal:1350};if(c.potential.wood>0)c.buildings.tartak=1;if(c.potential.food>0)c.buildings.farma=1;if(c.potential.coastal)c.buildings.port=1;else c.buildings.targ=1;}else{const f=byId(assignment.get(id))||FACTIONS[n%FACTIONS.length];c.owner='bot';c.demoFaction=f.id;c.capital=id===f.seed;c.defense=c.capital||n%29===0?8:2+n%5;c.demoArmy=3+n%6;c.buildings.ratusz=1;c.buildings.koszary=1;}}
 s.demo={version:1,serial:0,jobs:[],last:null};s.events=[{at:s.now,type:'start',message:'Scenariusz pokazowy: '+own.size+' Twoich powiatów, reszta zajęta przez pięć królestw botów.',countyId:start}];
 // Start with an actual incoming engine attack against a weak border county.
 const threatened=ids.find(id=>own.has(id)&&id!==start&&s.adjacency[id].some(k=>s.counties[k].owner==='bot'&&s.counties[k].defense>s.counties[id].defense));
 if(threatened){const c=s.counties[threatened],fromId=s.adjacency[threatened].find(k=>s.counties[k].owner==='bot'&&s.counties[k].defense>c.defense);s.queue.push({id:s.nextId++,type:'botAttack',fromId,countyId:threatened,strength:Math.min(7,c.defense+1),startedAt:s.now,readyAt:s.now+2*E.HOUR,cost:{}});s.events.unshift({at:s.now,type:'warning',message:'Rywal ruszył na '+c.name+'! Włącz tarczę lub umocnij obronę.',countyId:threatened});}
 schedule(E,s);return s;
}
function schedule(E,s){
 if(!s.demo||s.demo.jobs.length)return null;
 const choices=[];for(const c of Object.values(s.counties)){if(c.owner!=='bot'||c.burnt)continue;for(const id of s.adjacency[c.id]){const t=s.counties[id];if(t.owner!=='bot'||owner(c)===owner(t)||t.capital||t.defense===8||t.shieldUntil>s.now||t.protectedUntil>s.now||s.queue.some(j=>j.countyId===id))continue;const strength=E.needStrength(t);if((c.demoArmy||0)>=strength)choices.push({fromId:c.id,countyId:id,strength,attacker:owner(c),defender:owner(t),revision:t.revision});}}
 if(!choices.length)return null;
 const j={...choices[(s.demo.serial*17+11)%choices.length],id:'demo-'+(++s.demo.serial),type:'demoBattle',startedAt:s.now,readyAt:s.now+45*E.MIN};
 s.demo.jobs.push(j);return j;
}
function settle(E,s){
 if(!s.demo)return [];
 const completed=[];for(const j of s.demo.jobs.filter(j=>j.readyAt<=s.now)){const from=s.counties[j.fromId],to=s.counties[j.countyId];if(from.owner!=='bot'||to.owner!=='bot'||owner(from)!==j.attacker||owner(to)!==j.defender||to.revision!==j.revision||to.capital||to.defense===8||to.shieldUntil>s.now||to.protectedUntil>s.now||s.queue.some(a=>a.countyId===to.id)||from.demoArmy<j.strength)continue;
  const losses=Math.max(1,Math.ceil(j.strength*.22)+(to.potential.rareTier||0));from.demoArmy-=j.strength;to.demoArmy=Math.max(0,j.strength-losses);to.demoFaction=j.attacker;to.defense=j.strength;to.revision++;to.occupation++;to.burnt=true;to.buildings=Object.fromEntries(Object.keys(E.BUILDINGS).map(k=>[k,0]));to.demoRebuildAt=s.now+4*E.HOUR;delete s.sieges[to.id];const e={id:to.id,attacker:j.attacker,defender:j.defender,fromId:from.id,strength:j.strength,losses};s.demo.last=e;completed.push(e);s.events.unshift({at:s.now,type:'demo-battle',countyId:to.id,message:label(j.attacker)+' zdobyli '+to.name+' · −'+losses+' oddz. · odbudowa'});}
 s.demo.jobs=s.demo.jobs.filter(j=>j.readyAt>s.now);
 for(const c of Object.values(s.counties)){if(c.owner==='bot'&&c.demoRebuildAt&&c.demoRebuildAt<=s.now){c.burnt=false;c.buildings.ratusz=1;c.buildings.koszary=1;delete c.demoRebuildAt;}}
 s.events=s.events.slice(0,40);schedule(E,s);return completed;
}
function counts(s){const out={player:0,...Object.fromEntries(FACTIONS.map(f=>[f.id,0]))};for(const c of Object.values(s.counties)){const k=owner(c);if(k in out)out[k]++;}return out;}
return {FACTIONS,owner,label,look,seed,schedule,settle,counts};
});
