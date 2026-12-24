/* Dane samouczka z tych samych wejść i tej samej projekcji co właściwe gry.
   node narzedzia/generuj-wstep-dane.cjs --write
   Po aktualizacji granic/GUS odświeża osadzony, dostępny offline blok wstep.js.
   Bez pobierania danych, zmian kont lub progresu. */
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const codes={gdynia:"2262",warszawa:"1465",krakow:"1261",gdansk:"2261"};
const round=(v,n=1)=>Number(v.toFixed(n));
function build(root){
 const read=name=>fs.readFileSync(path.join(root,name),"utf8"),json=name=>JSON.parse(read(name));
 const topo=require(path.join(root,"topojson-client.min.js"));
 const ctx={window:{PB:{}},document:{readyState:"loading",addEventListener(){}}};
 vm.createContext(ctx);
 // Pomijamy wyłącznie start bramki kont. Funkcje projekcji i normowania są produkcyjne.
 const src=read("wspolne.js"),end=src.indexOf("// Konfiguracja i kontrola kont po załadowaniu strony.");
 vm.runInContext(end<0?src:src.slice(0,end),ctx);const Z=ctx.window.ZP;
 const woj=json("woj-lekkie.json").features,tp=json("powiaty-lekkie.json"),o=tp.objects.powiaty;
 const pw=topo.feature(tp,o).features,nb=topo.neighbors(o.geometries);
 const by=new Map(pw.map((f,i)=>[f.properties.k,{f,i,code:f.properties.k,n:f.properties.n}]));
 const all=P=>P.map(x=>typeof x==="string"?by.get(x).f:x);
 function ext(geom){
  const polys=geom.type==="Polygon"?[geom.coordinates]:geom.coordinates,b=[Infinity,Infinity,-Infinity,-Infinity];
  let sx=0,sy=0,n=0;
  // Dokładnie to samo co cieplo.html: średnia wierzchołków zewnętrznych.
  polys.forEach(p=>p[0].forEach(([x,y])=>{b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);sx+=x;sy+=y;n++;}));
  return {bb:b,lon:sx/n,lat:sy/n,c:[(b[0]+b[2])/2,(b[1]+b[3])/2]};
 }
 const p=Z.projection(woj,500,8),pos=(P,x,y)=>[round(P.x(x)),round(P.y(y))],h=P=>round(P.H,0);
 const regions=woj.map(w=>p.path(w.geometry)).join("");
 // Mesh — wspólna granica każdego powiatu tylko raz. Rysujemy prawdziwe łuki TopoJSON
 // w tej samej projekcji i z tą samą tolerancją ekranową co ZP.path (0,6 px).
 function linePath(lines,tol=0.6){return lines.map(l=>{let arr=[],prev=[Infinity,Infinity];for(let i=0;i<l.length;i++){const xy=pos(p,...l[i]);if(i===l.length-1||Math.abs(xy[0]-prev[0])+Math.abs(xy[1]-prev[1])>=tol){arr.push(xy.join(" "));prev=xy;}}return arr.length>1?"M"+arr.join("L"):"";}).join("");}
 const counties=linePath(topo.mesh(tp,o,(a,b)=>a!==b).coordinates);
 const [_,lat,lon]=Z.FALLBACK.find(x=>x[0]==="Gdynia");
 const kt=json("konturowka.json").zestawy.find(z=>z.id==="wojewodzkie").o;
 const board=kt.map(x=>({n:x.n,c:pos(p,...x.x)}));
 function local(keys,w=500,pad=14){
  const fs=all(keys),P=Z.projection(fs,w,pad);
  return {P,W:w,H:h(P),items:keys.map(k=>({k,n:by.get(k).n,d:P.path(by.get(k).f.geometry),c:pos(P,...ext(by.get(k).f.geometry).c)}))};
 }
 const areaKeys=["2408","2477","2414"],area=local(areaKeys),near=[...new Set(areaKeys.flatMap(k=>nb[by.get(k).i].map(i=>pw[i].properties.k)))].filter(k=>!areaKeys.includes(k));
 area.context=near.map(k=>area.P.path(by.get(k).f.geometry)).join("");delete area.P;
 const listKeys=pw.filter(f=>f.properties.k.startsWith("16")).map(f=>f.properties.k),list=local(listKeys,500,12);delete list.P;
 const route=local(["1661","1609","1611"],500,14);delete route.P;
 if(!nb[by.get("1661").i].includes(by.get("1609").i)||!nb[by.get("1609").i].includes(by.get("1611").i))throw Error("Trasa przykładowa utraciła sąsiedztwo");
 const kf=by.get(codes.krakow).f,shapeP=Z.projection([kf],400,14),box=ext(kf.geometry).bb;
 const shape={W:400,H:h(shapeP),d:shapeP.path(kf.geometry),bbox:box.map(x=>round(x,5)),image:[round(shapeP.x(box[0])),round(shapeP.y(box[3])),round(shapeP.x(box[2])-shapeP.x(box[0])),round(shapeP.y(box[1])-shapeP.y(box[3]))]};
 const b=json("baza.json").powiaty,pop={};for(const k of [codes.krakow,codes.gdansk])pop[k]=b.find(x=>x.k===k).ludnosc;
 const gm=json("gminy.topojson"),go=gm.objects.gminy||Object.values(gm.objects).sort((a,b)=>b.geometries.length-a.geometries.length)[0];
 const gf=topo.feature(gm,go).features,gnb=topo.neighbors(go.geometries),wkey="1261011",wi=gf.findIndex(f=>f.properties.k===wkey);
 if(wi<0)throw Error("Brak gminy Kraków");
 const valid=gf.map((f,i)=>({f,i,k:String(f.properties.k),n:f.properties.n})).filter(x=>x.f.geometry&&/^[0-9]{6}[123]$/.test(x.k));
 const counts=new Map(),same=new Map();for(const a of valid){counts.set(a.n,(counts.get(a.n)||0)+1);const k=a.n+"|"+a.k.slice(0,4);same.set(k,(same.get(k)||0)+1);}
 const adjacent=new Set(gnb[wi]);
 const warm=valid.map(a=>{
  const pow=by.get(a.k.slice(0,4)),kind=a.k.slice(-1),powLabel=pow?(+pow.code.slice(2)>=60?"miasto ":"pow. ")+pow.n:"";
  const label=counts.get(a.n)>1?a.n+" ("+(same.get(a.n+"|"+a.k.slice(0,4))>1?(kind==="1"?"miasto":"gmina wiejska"):powLabel)+")":a.n;
  const e=ext(a.f.geometry);
  // [TERYT, nazwa, etykieta jak w Gminie dnia, lon, lat, czy sąsiaduje z celem]
  return [a.k,a.n,label,round(e.lon,6),round(e.lat,6),adjacent.has(a.i)?1:0];
 });
 return {W:500,H:h(p),geo:[p.lon(0),p.lat(0),p.lon(1)-p.lon(0),p.lat(1)-p.lat(0)],regions,counties,cityNames:Z.FALLBACK.map(r=>r[0]),city:pos(p,lon,lat),cityGeo:[lon,lat],board,area,list,route,shape,pop,wkey,warm};
}
if(require.main===module){
 const root=path.resolve(process.argv[2]&&process.argv[2]!=="--write"?process.argv[2]:path.join(__dirname,".."));
 const d=build(root);if(process.argv.includes("--write")){
  const file=path.join(root,"wstep.js"),s=fs.readFileSync(file,"utf8"),before=JSON.parse(s.match(/^ const DEMO_MAP=(.*);$/m)[1]);
  if(before.shape&&JSON.stringify(before.shape.bbox)!==JSON.stringify(d.shape.bbox))throw Error("Zmieniono obwiednię Krakowa — odśwież ortofoto shapePhoto, potem dane");
  const next=s.replace(/^ const DEMO_MAP=.*;$/m," const DEMO_MAP="+JSON.stringify(d)+";");
  if(next===s&&!s.includes("const DEMO_MAP="+JSON.stringify(d)))throw Error("Brak bloku DEMO_MAP");
  fs.writeFileSync(file,next,"utf8");
 }else process.stdout.write(JSON.stringify(d));
}
module.exports={build};
