const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const topojson=require('../topojson-client.min.js');
const T=require('../trasa-logika.js');
function powiaty(){
  const t=JSON.parse(fs.readFileSync('powiaty.topojson','utf8')),o=t.objects.powiaty,nbi=topojson.neighbors(o.geometries),f=topojson.feature(t,o).features;
  const p=f.map((x,i)=>({k:x.properties.k,n:x.properties.n,city:+x.properties.k.slice(2)>=60,nbi:nbi[i]}));
  p.forEach(x=>{x.nb=[...new Set(x.nbi.map(i=>p[i].k))].filter(k=>k!==x.k);});return p;
}
function rnd(s){let a=s>>>0;return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const P=powiaty();

test('Trasa dnia: start i meta to powiaty ziemskie 4 do 6 kroków od siebie, ta sama z tego samego ziarna',()=>{
  for(let s=1;s<=60;s++){
    const z=T.zagadka(P,rnd(s)),z2=T.zagadka(P,rnd(s));
    assert.ok(z,'brak zagadki dla ziarna '+s);assert.equal(z.a,z2.a);assert.equal(z.b,z2.b);
    assert.ok(z.kroki>=4&&z.kroki<=6);assert.equal(z.limit,z.pomiedzy+4);
    const a=P.find(p=>p.k===z.a),b=P.find(p=>p.k===z.b);assert.ok(!a.city&&!b.city);
    const tr=T.trasa(P,z,[]);assert.equal(tr.length,z.kroki+1);assert.equal(tr[0],z.a);assert.equal(tr.at(-1),z.b);
    for(let i=1;i<tr.length;i++)assert.ok(P.find(p=>p.k===tr[i-1]).nb.includes(tr[i]),'trasa przez niesąsiadów');
    tr.slice(1,-1).forEach(k=>assert.equal(T.ocena(z,k),'tak'));
    assert.equal(T.polaczone(P,z,tr.slice(1,-1)),true);
    assert.equal(T.polaczone(P,z,tr.slice(2,-1)),false);
  }
});

test('Ocena: sąsiad trasy to „blisko”, odległy powiat to „daleko”, podpowiedź daje brakujący powiat z trasy',()=>{
  const z=T.zagadka(P,rnd(7)),tr=T.trasa(P,z,[]);
  const bl=[...z.blisko][0];assert.equal(T.ocena(z,bl),'blisko');
  const daleko=P.find(p=>!z.naTrasie.has(p.k)&&!z.blisko.has(p.k)&&p.k!==z.a&&p.k!==z.b);assert.equal(T.ocena(z,daleko.k),'daleko');
  const pp=T.podpowiedz(P,z,[tr[1]]);assert.ok(z.naTrasie.has(pp));assert.notEqual(pp,tr[1]);
});

test('Wejście trening=1 z katalogu losuje nowe ziarno, jawna trasa pozostaje powtarzalna',()=>{
  let n=0; const los=()=>String(++n);
  assert.equal(T.ziarnoTreningu('1',los),'1');
  assert.equal(T.ziarnoTreningu('1',los),'2');
  assert.equal(T.ziarnoTreningu('',los),'3');
  assert.equal(T.ziarnoTreningu('123456',los),'123456');
  assert.equal(n,3);
  assert.match(fs.readFileSync('trasa.html','utf8'),/TRENING\?T\.ziarnoTreningu\(URLP\.get\("trening"\)\):"trasa-"\+DZIEN/);
});

test('Prawdziwy dłuższy łańcuch wygrywa również przy wpisywaniu w dowolnej kolejności',()=>{
  const z=T.opis(P,'2410','1601');
  const detour=['2477','2408','2405','1611','1609']; // Tychy i dalsze powiaty
  const chain=[z.a,...detour,z.b];
  for(let i=1;i<chain.length;i++)assert.ok(P.find(p=>p.k===chain[i-1]).nb.includes(chain[i]));
  assert.equal(T.ocena(z,'2477'),'blisko');
  assert.equal(detour.length,z.pomiedzy+1);
  assert.ok(detour.length<=z.limit);
  assert.equal(T.polaczone(P,z,detour),true);
  assert.equal(T.polaczone(P,z,[...detour].reverse()),true);
});

test('Rzeczywisty handler: dłuższa trasa nie dodaje błędów do nauki, wskazówki i nagrody bez zmian',()=>{
  const vm=require('node:vm');
  const html=fs.readFileSync('trasa.html','utf8');
  const handler=html.slice(html.indexOf('function zgadnij(k,podp){'),html.indexOf('$("forma").onsubmit'));
  assert.ok(handler.includes('function zgadnij'));
  assert.match(html,/Wpisuj powiaty w dowolnej kolejności/);
  const z=T.opis(P,'2410','1601'),detour=['2477','2408','2405','1611','1609'];
  const far=P.find(p=>p.k!==z.a&&p.k!==z.b&&T.ocena(z,p.k)==='daleko').k;
  for(const training of [false,true]){
    const writes=[],ends=[],saved=[],elements=new Map();
    const S={proby:[],podp:[],koniec:null};
    const $=id=>{if(!elements.has(id))elements.set(id,{textContent:'',value:''});return elements.get(id);};
    const ctx={T,Z:z,S,POW:P,EMO:{tak:'G',blisko:'Y',daleko:'X'},$,
      ZP:{zapisz:(...args)=>writes.push(args)},nazwa:k=>k,
      podpowiedziWpisu:()=>{},zapiszStan:()=>{if(!training)saved.push(S.koniec);},
      odswiez:()=>{},koniec:fresh=>ends.push([S.koniec,fresh])};
    vm.createContext(ctx);vm.runInContext(handler,ctx);
    ctx.zgadnij(z.a);assert.equal(S.proby.length,0);
    ctx.zgadnij(far);assert.equal(S.kratki,'X');assert.deepEqual(writes,[]);
    ctx.zgadnij('2477');assert.equal(S.kratki,'XY');assert.deepEqual(writes,[]);
    ctx.zgadnij('2477');assert.equal(S.proby.length,2);
    // Jeden poprawny powiat z podpowiedzi nie otrzymuje punktu.
    const hinted=detour.find(k=>T.ocena(z,k)==='tak');
    ctx.zgadnij(hinted,true);assert.ok(S.podp.includes(hinted));assert.deepEqual(writes,[]);
    for(const k of [...detour].reverse().filter(k=>k!=='2477'&&k!==hinted))ctx.zgadnij(k);
    assert.equal(S.koniec,'wygrana');
    assert.deepEqual(ends,[['wygrana',true]]);
    assert.deepEqual(writes, [...detour].reverse().filter(k=>k!==hinted&&T.ocena(z,k)==='tak').map(k=>['powiat',k,true,true]));
    assert.equal(saved.length,training?0:S.proby.length);
  }
  assert.match(html,/if\(w\)ZP\.nagrodaDnia\("trasa",DZIEN,\{ukonczone:true,poddane:false\}\)/);
});
