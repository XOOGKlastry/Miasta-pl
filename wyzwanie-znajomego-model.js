/* Bezpłatna zabawa na prawdziwych granicach gmin. Link przechowuje wyłącznie
   identyfikatory TERYT oraz kolejność odpowiedzi. Wynik z linku jest deklaracją,
   nie zweryfikowanym rezultatem rankingowym. Żadnego zapisu postępu ani nagród. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AtlasWyzwanie=api;
})(typeof window==='undefined'?globalThis:window,function(){
  'use strict';
  const N=5,NR=4,valid=k=>typeof k==='string'&&/^\d{6}[123]$/.test(k);
  function name(u){return [u.label||u.n,u.powiat,u.woj].filter(Boolean).join(' · ');}
  function prepare(lista){return [...new Map((Array.isArray(lista)?lista:[]).filter(u=>valid(u?.k)&&u.n&&Number.isFinite(u.lon)&&Number.isFinite(u.lat)&&['Polygon','MultiPolygon'].includes(u.f?.geometry?.type)).map(u=>[u.k,u])).values()].sort((a,b)=>a.k.localeCompare(b.k));}
  const distance=(a,b)=>Math.hypot((a.lon-b.lon)*Math.cos((a.lat+b.lat)*Math.PI/360),a.lat-b.lat);
  function near(u,lista){return lista.filter(v=>u.k!==v.k).sort((a,b)=>distance(u,a)-distance(u,b)||a.k.localeCompare(b.k));}
  function shuffle(arr,rand){const a=arr.slice();for(let i=a.length-1;i>0;i--){let j=Math.min(i,Math.max(0,Math.floor(rand()*(i+1))));[a[i],a[j]]=[a[j],a[i]];}return a;}
  function options(target,lista,rand){
    const ans=[target],seen=new Set([name(target)]);
    // Odrębne pełne etykiety, nawet tam gdzie nazwa gminy powtarza się w kraju.
    for(const other of near(target,lista)){if(!seen.has(name(other))){seen.add(name(other));ans.push(other);}if(ans.length===NR)break;}
    return shuffle(ans,rand);
  }
  function build(lista,id,rand=Math.random){
    const units=prepare(lista);if(units.length<N)return null;
    if(id!==null&&id!==undefined&&!valid(id))return null;
    const target=id?units.find(u=>u.k===id):null;if(id&&!target)return null;
    const chosen=target?[target,...near(target,units).slice(0,N-1)]:shuffle(units,rand).slice(0,N);
    const rows=chosen.map(u=>({id:u.k,options:options(u,units,rand).map(v=>v.k)}));return encode(rows)?rows:null;
  }
  function encode(rows){
    if(!Array.isArray(rows)||rows.length!==N)return null;
    const seen=new Set();for(const r of rows){if(!valid(r?.id)||seen.has(r.id)||!Array.isArray(r.options)||r.options.length!==NR||r.options.some(x=>!valid(x))||new Set(r.options).size!==NR||!r.options.includes(r.id))return null;seen.add(r.id);}
    return rows.map(r=>[r.id,...r.options].join('.')).join('~');
  }
  function decode(raw){
    // Limit długości i ścisły format, żadnych dowolnych identyfikatorów/adresów.
    if(typeof raw!=='string'||raw.length!==N*(5*7+4)+(N-1)||!/^[\d.~]+$/.test(raw))return null;
    const rows=raw.split('~').map(s=>{const [id,...options]=s.split('.');return {id,options};});return encode(rows)===raw?rows:null;
  }
  function materialize(rows,lista){
    if(!encode(rows))return null;const units=prepare(lista),byCode=new Map(units.map(u=>[u.k,u]));
    const queries=[];for(const r of rows){const target=byCode.get(r.id),answers=r.options.map(k=>byCode.get(k));
      // Jeśli TERYT zmienił się pomiędzy zaproszeniem a grą, nie podmieniamy pytania.
      if(!target||answers.some(x=>!x)||new Set(answers.map(name)).size!==NR)return null;
      queries.push({unit:target,id:target.k,options:answers,context:[target,...near(target,units).slice(0,12)]});
    }return queries;
  }
  function scoreParam(raw){return typeof raw==='string'&&/^[0-5]$/.test(raw)?Number(raw):null;}
  function link(rows,score=null){const pack=encode(rows);if(!pack)return null;const p=new URLSearchParams({zestaw:pack});if(Number.isInteger(score)&&score>=0&&score<=N)p.set('wynik',String(score));return 'wyzwanie-znajomego.html?'+p.toString();}
  // Lekkie wejście w PRG: identyczne źródła i pełne kody TERYT jak zwykłe gry,
  // bez wspolne.js, które automatycznie podłącza obecność w rankingu i ekonomię.
  const WOJ={"02":"dolnośląskie","04":"kujawsko-pomorskie","06":"lubelskie","08":"lubuskie","10":"łódzkie","12":"małopolskie","14":"mazowieckie","16":"opolskie","18":"podkarpackie","20":"podlaskie","22":"pomorskie","24":"śląskie","26":"świętokrzyskie","28":"warmińsko-mazurskie","30":"wielkopolskie","32":"zachodniopomorskie"};
  const TYP={"1":"gmina miejska","2":"gmina wiejska","3":"gmina miejsko-wiejska"};
  const polygons=g=>g.type==='Polygon'?[g.coordinates]:g.coordinates;
  function bounds(geo){let b=[Infinity,Infinity,-Infinity,-Infinity];for(const g of geo)for(const poly of polygons(g))for(const ring of poly)for(const [x,y] of ring){b=[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)];}return b;}
  function units(tp,tg,topo){
    const p=topo.feature(tp,tp.objects.powiaty).features, g=topo.feature(tg,tg.objects.gminy||Object.values(tg.objects).sort((a,b)=>(b.geometries?.length||0)-(a.geometries?.length||0))[0]).features;
    function make(f){const k=String(f.properties.k),n=f.properties.n,b=bounds([f.geometry]);return {f,k,n,woj:WOJ[k.slice(0,2)],lon:(b[0]+b[2])/2,lat:(b[1]+b[3])/2};}
    const powiaty=p.filter(f=>f.geometry&&/^\d{4}$/.test(String(f.properties.k))).map(f=>{const u=make(f);u.full=(+u.k.slice(2)>=60?'miasto ':'powiat ')+u.n;return u;}),po=new Map(powiaty.map(x=>[x.k,x]));
    const gminy=g.filter(f=>f.geometry&&valid(String(f.properties.k))).map(f=>{const u=make(f);u.label=u.n+' ('+TYP[u.k.slice(-1)]+')';u.powiat=po.get(u.k.slice(0,4))?.full||'';return u;});
    return {powiaty,gminy};
  }
  function projection(features,width,pad=0){
    const b=bounds(features.map(f=>f.geometry)),c=Math.cos((b[1]+b[3])/2*Math.PI/180),s=(width-2*pad)/((b[2]-b[0])*c),H=(b[3]-b[1])*s+2*pad;
    const x=lon=>pad+(lon-b[0])*c*s,y=lat=>pad+(b[3]-lat)*s;
    return {H,path(g,tol=.5){let d='';for(const p of polygons(g))for(const ring of p){let out=[],lx=Infinity,ly=Infinity;for(let i=0;i<ring.length;i++){const point=[x(ring[i][0]),y(ring[i][1])];if(i===ring.length-1||Math.abs(point[0]-lx)+Math.abs(point[1]-ly)>=tol){out.push(point.map(n=>n.toFixed(1)).join(' '));[lx,ly]=point;}}if(out.length>2)d+='M'+out.join('L')+'Z';}return d;}};
  }
  function seed(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19;}let a=h>>>0;return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
  function session(questions){
    let i=0,answered=false,score=0,results=[];
    return {get index(){return i;},get done(){return i>=questions.length;},get current(){return questions[i]||null;},get score(){return score;},get results(){return results.slice();},
      answer(k){const q=questions[i];if(!q||answered||!q.options.some(u=>u.k===k))return null;answered=true;const ok=k===q.id;if(ok)score++;const r={q,k,ok};results.push(r);return r;},
      next(){if(!answered)return false;i++;answered=false;return true;}
    };
  }
  return {N,valid,name,prepare,build,encode,decode,materialize,scoreParam,link,units,projection,seed,session};
});
