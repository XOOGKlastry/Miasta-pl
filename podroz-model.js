/* Kolejność rzeczywistych punktów na danej linii. Model bez DOM i bez zapisu postępów. */
(function(root,factory){
  if(typeof module==="object"&&module.exports)module.exports=factory();
  else root.PodrozModel=factory();
})(typeof window!=="undefined"?window:globalThis,function(){
  "use strict";
  const MODES=["mixed","rail","road"],LEVELS=[3,4,5],ROUNDS=5;
  function validSource(s){
    if(!s||typeof s.label!=="string"||!s.label.trim())return false;
    try{
      const u=new URL(s.url);
      if(u.protocol!=="https:"||!["www.plk-sa.pl","www.gov.pl","edziennik.gddkia.gov.pl"].includes(u.hostname))return false;
      if(s.edition){const v=new URL(s.edition);if(v.protocol!=="https:"||v.hostname!==u.hostname)return false;}
      return true;
    }catch(e){return false;}
  }
  function validate(data){
    if(!data||data.version!==1||!/^\d{4}-\d{2}-\d{2}$/.test(data.checked||"")||!Array.isArray(data.routes)||!data.sources)throw new Error("Nieprawidłowy katalog tras.");
    const seen=new Set();
    for(const r of data.routes){
      if(!r||!/^([a-z0-9]+)$/.test(r.id)||seen.has(r.id)||!["rail","road"].includes(r.type)||!r.label||!r.ref||!validSource(data.sources[r.source])||!Array.isArray(r.points)||r.points.length<5||r.points.length>50||r.points.some(x=>typeof x!=="string"||!x.trim())||new Set(r.points).size!==r.points.length)throw new Error("Nieprawidłowa trasa.");
      seen.add(r.id);
    }
    if(!data.routes.some(r=>r.type==="rail")||!data.routes.some(r=>r.type==="road"))throw new Error("Brak tras do gry.");
    return data;
  }
  function shuffle(list,rng=Math.random){
    const out=list.slice();
    for(let i=out.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor(rng()*(i+1))));[out[i],out[j]]=[out[j],out[i]];}
    return out;
  }
  function makeRound(route,level=4,rng=Math.random){
    if(!LEVELS.includes(level)||!route||!Array.isArray(route.points)||route.points.length<5)throw new Error("Nieprawidłowe ustawienia.");
    // Losujemy kierunek, odcinek i punkty pośrednie. Nie zmieniamy ich kolejności na linii.
    const all=rng()<.5?route.points.slice():route.points.slice().reverse();
    const count=Math.min(level,all.length-2),ends=count+2;
    const maxStart=all.length-ends;
    const start=Math.floor(rng()*(maxStart+1));
    const maxSpan=all.length-start-ends;
    const finish=start+ends-1+Math.floor(rng()*(maxSpan+1));
    const selected=new Set(shuffle(all.slice(start+1,finish),rng).slice(0,count));
    const order=all.slice(start+1,finish).filter(x=>selected.has(x));
    const options=shuffle(order,rng);
    if(options.every((x,i)=>x===order[i]))options.push(options.shift());
    return {id:route.id,type:route.type,label:route.label,source:route.source,ref:route.ref,start:all[start],finish:all[finish],order,options};
  }
  function session(data,mode="mixed",level=4,rng=Math.random){
    validate(data);
    if(!MODES.includes(mode)||!LEVELS.includes(level))throw new Error("Nieprawidłowy tryb.");
    let chosen;
    if(mode==="mixed"){
      const rails=shuffle(data.routes.filter(r=>r.type==="rail"),rng),roads=shuffle(data.routes.filter(r=>r.type==="road"),rng);
      chosen=shuffle([...rails.slice(0,3),...roads.slice(0,2)],rng);
    }else chosen=shuffle(data.routes.filter(r=>r.type===mode),rng).slice(0,ROUNDS);
    return chosen.map(r=>makeRound(r,level,rng));
  }
  function grade(round,selected){
    const correct=round.order,n=correct.length;
    if(!Array.isArray(selected)||selected.length!==n||new Set(selected).size!==n||selected.some(x=>!correct.includes(x)))return null;
    const positions=correct.map((x,i)=>selected[i]===x);
    const ok=positions.filter(Boolean).length;
    const firstWrong=positions.indexOf(false);
    return {ok,n,positions,perfect:ok===n,prefix:firstWrong<0?n:firstWrong};
  }
  function move(selected,index,direction){
    if(!Array.isArray(selected))return [];
    const out=selected.slice(),next=index+direction;
    if(!Number.isInteger(index)||![-1,1].includes(direction)||index<0||next<0||index>=out.length||next>=out.length)return out;
    [out[index],out[next]]=[out[next],out[index]];return out;
  }
  function summary(results){
    const ok=results.reduce((a,r)=>a+r.ok,0),n=results.reduce((a,r)=>a+r.n,0);
    return {ok,n,percent:n?Math.round(ok/n*100):0,perfect:results.filter(r=>r.perfect).length,rounds:results.length};
  }
  return {validate,shuffle,makeRound,session,grade,move,summary};
});
