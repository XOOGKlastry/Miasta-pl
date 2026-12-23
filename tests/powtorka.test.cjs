const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const P=require('../powtorka-model.js'),topo=require('../topojson-client.min.js');
const geo=(k,lon,lat,n=k)=>({k,n,lon,lat,full:n,woj:"woj",powiat:"powiat",f:{type:"Feature",geometry:{type:"Polygon",coordinates:[[[lon,lat],[lon+.1,lat],[lon+.1,lat+.1],[lon,lat]]]}}});
const LS=(start={})=>{const db=new Map(Object.entries(start)),writes=[];return {db,writes,getItem:k=>db.get(k)??null,setItem:(k,v)=>{writes.push(k);db.set(k,v);}};};
function prawdziwe(kind){
  const t=JSON.parse(fs.readFileSync(kind==="powiat"?"powiaty-lekkie.json":"gminy.topojson","utf8")),o=t.objects[kind==="powiat"?"powiaty":"gminy"]||Object.values(t.objects).sort((a,b)=>(b.geometries||[]).length-(a.geometries||[]).length)[0];
  const f=topo.feature(t,o).features,nb=kind==="powiat"?topo.neighbors(o.geometries):null;
  return f.map((v,i)=>{
    const k=String(v.properties.k),n=v.properties.n,vals=v.geometry.type==="Polygon"?v.geometry.coordinates[0]:v.geometry.coordinates[0][0];
    const [lon,lat]=vals[0];return {k,n,full:n,label:n,lon,lat,powiat:k.slice(0,4),woj:k.slice(0,2),f:v,nb:nb?nb[i].map(j=>String(f[j].properties.k)):[]};
  }).filter(u=>P.POPRAWNY_ID(kind,u.k));
}
test("Plan zawiera pięć różnych jednostek, wybór i lokalne błędy pierwsze; nie nazywa nowych pomyłkami",()=>{
  const lista=[geo("2401",19,50),geo("2402",19.1,50),geo("2403",19.2,50),geo("2404",19.3,50),geo("2405",19.4,50),geo("3001",18,52)];
  lista[0].nb=["2402"];
  const nauka={"powiat:2401":{ok:0,no:2},"powiat:2402":{ok:0,no:1},"powiat:2404":{ok:2,no:3},"powiat:3001":{ok:0,no:50}};
  const q=P.plan({kind:"powiat",id:"2401",lista,powiaty:lista,nauka,rand:()=>.1});
  assert.equal(q.length,5);assert.equal(new Set(q.map(x=>x.id)).size,5);assert.deepEqual(q.slice(0,3).map(x=>x.id),["2401","2402","2404"]);
  assert.deepEqual(q.map(x=>x.blad),[true,true,true,false,false]);assert(q.every(x=>x.options.length===4&&x.options.some(u=>u.k===x.id)));
  assert.equal(P.plan({kind:"powiat",id:"9999",lista,nauka}).length,0);
  assert.equal(P.plan({kind:"powiat",id:"2403",lista,nauka}).length,0);
  assert.equal(P.link("gmina","<img>"),null);
});
test("Prawdziwy katalog gmin i powiatów: zgodne TERYT, unikalne etykiety, bliższa gmina z błędem",()=>{
  const powiaty=prawdziwe("powiat"),gminy=prawdziwe("gmina");assert(powiaty.length>=380);assert(gminy.length>=2470);
  const cel=gminy.find(g=>g.k==="2411012")||gminy.find(g=>/^[0-9]{6}2$/.test(g.k));
  const other=gminy.find(g=>g.k!==cel.k&&g.k.slice(0,4)===cel.k.slice(0,4));
  const nauka={["gmina:"+cel.k]:{ok:1,no:3},["gmina:"+other.k]:{ok:1,no:3}};
  const q=P.plan({kind:"gmina",id:cel.k,lista:gminy,powiaty,nauka,rand:()=>.5});
  assert.equal(q.length,5);assert.equal(q[0].id,cel.k);assert.equal(q[1].id,other.k);
  for(const z of q){assert.equal(z.options.length,4);assert.equal(new Set(z.options.map(u=>P.nazwa("gmina",u))).size,4);assert(z.context.some(u=>u.k===z.id));}
  assert(P.bledy("gmina",gminy,{"gmina:9999992":{no:5}}).length===0);
});
test("Rejestr odpowiedzi: ten sam nauka-v1, bez dodatkowych kluczy, podwójnego kliku ani wymuszonej poprawności",()=>{
  const st=LS({"nauka-v1":JSON.stringify({"gmina:2411012":{ok:1,no:3,t:1},inne:{ok:1,no:0}}),"karty-zetony":"7"}),cache={};
  const u=geo("2411012",19,50),v=geo("2411022",20,50),q={kind:"gmina",id:u.k,unit:u,options:[u,v]};
  const s=P.session([q]),save=(k,id,ok)=>P.odnotuj(st,k,id,ok,cache,2);
  assert.equal(s.answer("9999992",save),null);assert.equal(s.next(),false);assert.equal(s.answer(v.k,save).trafione,false);assert.equal(s.answer(u.k,save),null);
  assert.deepEqual(st.writes,["nauka-v1"]);assert.deepEqual(JSON.parse(st.db.get("nauka-v1"))["gmina:2411012"],{ok:1,no:4,t:2});assert.equal(st.db.get("karty-zetony"),"7");assert.deepEqual(cache["gmina:2411012"],{ok:1,no:4,t:2});
  assert.equal(s.next(),true);assert.equal(s.done,true);assert.equal(s.score,0);
  const corrupt=LS({"nauka-v1":"uszkodzony"});assert.equal(P.odnotuj(corrupt,"gmina",u.k,true,{},2),false);assert.equal(corrupt.writes.length,0);
});
test("Statystyki łączą obie jednostki z powtórką, bez interpolowania nazw w HTML",()=>{
  const s=fs.readFileSync("statystyki.html","utf8"),h=fs.readFileSync("powtorka.html","utf8");
  assert.match(s,/id="map-gmina"/);assert.match(s,/id="powtorki"/);assert.match(s,/a\.setAttribute\("href",Powtorka\.link/);assert.match(s,/laczePowtorki\(r\.kind,u,r\)/);
  assert.match(h,/powtorka-model\.js\?v=1/);assert.match(h,/powtorka\.js\?v=1/);assert.match(h,/aria-live="polite"/);
});
test("Wykonanie prawdziwego skryptu strony: pięć odpowiedzi, powrót, brak nagrody",async()=>{
  function fake(tag){
    const x={tag,children:[],dataset:{},hidden:false,className:"",textContent:"",classList:{add(){},toggle(){}},setAttribute(){},append(...a){this.children.push(...a);},replaceChildren(...a){this.children=[...a];},focus(){}};
    return x;
  }
  const doc={items:new Map(),getElementById(k){if(!this.items.has(k))this.items.set(k,fake(k));return this.items.get(k);},createElement:fake,createElementNS:(_,tag)=>fake(tag)};
  const units=["2401","2402","2403","2404","2405","2406"].map((k,i)=>geo(k,19+i*.1,50)),ls=LS({"nauka-v1":JSON.stringify({"powiat:2401":{ok:0,no:2},"powiat:2402":{ok:0,no:1}}),"karty-zetony":"12"}),cache=P.czytaj(ls);
  let wyslij=0;const window={Powtorka:P,Postep:{wyslij:async()=>wyslij++}};
  const c={window,Postep:window.Postep,document:doc,location:{search:"?rodzaj=powiat&kod=2401"},URLSearchParams,localStorage:ls,ZP:{loadPowiaty:async()=>units,loadGminy:async()=>[],projection:()=>({H:500,path:()=>"M1 1L2 2Z"}),nauka:()=>cache,fitViewport(){},registerSW(){}}};
  vm.runInNewContext(fs.readFileSync("powtorka.js","utf8"),c);await new Promise(r=>setImmediate(r));
  assert.equal(doc.getElementById("pow-play").hidden,false);
  for(let i=0;i<5;i++){
    assert.equal(doc.getElementById("pow-nr").textContent,"Pytanie "+(i+1)+" z 5");
    const a=doc.getElementById("pow-answers");assert.equal(a.children.length,4);
    a.children[0].onclick();a.children[0].onclick();doc.getElementById("pow-next").onclick();
  }
  assert.equal(doc.getElementById("pow-summary").hidden,false);assert.equal(doc.getElementById("pow-results").children.length,5);assert.equal(ls.writes.length,5);assert(ls.writes.every(k=>k==="nauka-v1"));assert.equal(wyslij,1);
});
