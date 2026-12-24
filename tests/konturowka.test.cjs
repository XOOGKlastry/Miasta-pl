const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..'),c=f=>fs.readFileSync(path.join(R,f),'utf8'),D=JSON.parse(c('konturowka.json'));
const zest=id=>D.zestawy.find(z=>z.id===id),strona=(id,n)=>zest(id).o.find(o=>o.n===n)?.s;
test('Dopływy Wisły i Odry mają właściwe strony',()=>{
  for(const n of ['Soła','Skawa','Raba','Dunajec','Wisłoka','San','Wieprz','Świder','Narew','Drwęca','Osa'])assert.equal(strona('d-wisla',n),'P',n);
  for(const n of ['Przemsza','Nida','Kamienna','Radomka','Pilica','Bzura','Brda','Wda','Wierzyca'])assert.equal(strona('d-wisla',n),'L',n);
  for(const n of ['Olza','Ruda','Kłodnica','Mała Panew','Widawa','Barycz','Obrzyca','Warta','Ina'])assert.equal(strona('d-odra',n),'P',n);
  for(const n of ['Osobłoga','Nysa Kłodzka','Oława','Ślęza','Bystrzyca','Kaczawa','Bóbr','Nysa Łużycka'])assert.equal(strona('d-odra',n),'L',n);
});
test('Dopływy idą od źródła do ujścia i kończą się przy rzece głównej',()=>{
  for(const z of D.zestawy.filter(z=>z.r==='doplywy')){let m=-1;for(const o of z.o){assert.ok(o.m>=m,o.n);m=o.m;const [x,y]=o.l.at(-1);
    assert.ok(Math.min(...z.l.map(p=>Math.hypot((p[0]-x)*.62,p[1]-y)))<.06,z.n+' '+o.n);}}
});
test('Zestawy: nazwy bez powtórzeń, obiekty w Polsce, w każdym co najmniej 11 najważniejszych',()=>{
  assert.equal(D.zestawy.length,12);
  for(const z of D.zestawy){assert.equal(new Set(z.o.map(o=>o.n)).size,z.o.length,z.id);assert.ok(z.o.filter(o=>o.w).length>=11,z.id);
    for(const o of z.o)for(const [x,y] of o.x?[o.x]:o.l||(o.p||[]).flat())assert.ok(x>13.4&&x<26&&y>48.6&&y<55.2,o.n);}
  assert.equal(zest('parki').o.length,23);assert.equal(zest('wojewodztwa').o.length,16);
});
test('Gra jest w menu i działa bez sieci',()=>{assert.match(c('gry.html'),/href="konturowka\.html"/);for(const f of ['konturowka.html','konturowka.js','konturowka.css','konturowka.json'])assert.ok(c('sw.js').includes('./'+f),f);assert.match(c('konturowka.css'),/prefers-reduced-motion:no-preference/);});

const vm=require('node:vm');
const normSource=c('wspolne.js').match(/const norm=s=>[\s\S]*?;\n/)[0],pasujeSource=c('wspolne.js').match(/function pasuje\(wpis,poprawne\)\{[\s\S]*?\n\}/)[0];
const pasuje=vm.runInNewContext(normSource+pasujeSource+';pasuje');
async function uruchom({blad=false}={}){
  const els=new Map(),storage=new Map([['konturowka-ust',JSON.stringify({z:'parki',t:'t',i:'wsz'})]]),zapis=[];
  let gotowe=0,callback,opts;
  const element=(id='')=>{
    const classes=new Set(),a=new Map(),x={id,dataset:{},children:[],textContent:'',disabled:false,offsetWidth:100,value:'',
      classList:{add:(...l)=>l.forEach(v=>classes.add(v)),remove:(...l)=>l.forEach(v=>classes.delete(v)),contains:v=>classes.has(v),toggle:(v,b)=>b?classes.add(v):classes.delete(v)},
      addEventListener(){},setAttribute:(k,v)=>a.set(k,v),getAttribute:k=>a.get(k),removeAttribute:k=>a.delete(k),
      append(...l){this.children.push(...l);l.forEach(b=>b?.id&&els.set(b.id,b));},
      replaceChildren(...l){this.children=l;},scrollIntoView(){},focus(){},insertAdjacentHTML(){},
      querySelectorAll(sel){if(sel==='[data-n]')return this.children;if(sel==='.teraz')return this.children.filter(b=>b.classList.contains('teraz'));return [];},
      querySelector(){return this.b||(this.b=element('b'));},getBoundingClientRect:()=>({width:390,height:323})};
    Object.defineProperty(x,'innerHTML',{get:()=>x.html||'',set(html){x.html=html;if(id==='kt-tablica'){x.children=[...html.matchAll(/data-n="([^"]+)"/g)].map(m=>{const b=element();b.dataset.n=m[1];return b;});}}});
    return x;
  };
  const $=id=>{if(!els.has(id))els.set(id,element(id));return els.get(id);},main=element('main'),input=element('input');
  const doc={hidden:false,querySelector:()=>main,querySelectorAll:()=>[],createElement:()=>element()};
  const window={ZPStart:{czekaj:()=>()=>gotowe++}};
  const ctx={window,ZPStart:window.ZPStart,document:doc,location:{search:'?zestaw=parki',reload(){}},URLSearchParams,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v))},
    ZP:{$,pasuje,shuffle:x=>x,loadWoj:async()=>{if(blad)throw Error('offline');return [{f:{geometry:{}}}];},projection:()=>({x:x=>(x-14)*45,y:y=>(55-y)*65,H:500,path:()=>'M0 0L100 100Z'}),fitViewport(){},registerSW(){},
      poleWpisu:(el,lista,cb,o)=>{callback=cb;opts=o;return {input,wyczysc(){input.value='';},wylacz:b=>input.disabled=b,focus(){}};},komunikat(){},zapisz:(...v)=>zapis.push(v)},
    fetch:async()=>({ok:true,json:async()=>D}),addEventListener(){},setTimeout(){},clearTimeout(){},cancelAnimationFrame(){},matchMedia:()=>({matches:true})};
  vm.runInNewContext(c('konturowka.js'),ctx);await new Promise(r=>setImmediate(r));
  return {$,window,input,zapis,storage,gotowe:()=>gotowe,odpowiedz:v=>callback(v),opcje:()=>opts};
}
test('Oficjalne nazwy wszystkich 23 parków akceptowane jednoznacznie, bez zmian danych i punktacji',async()=>{
  const h=await uruchom(),{nazwy}=h.window.KONTUROWKA,parki=zest('parki').o;
  const wyjatki={'Bory Tucholskie':'Park Narodowy „Bory Tucholskie”','Góry Stołowe':'Park Narodowy Gór Stołowych','Ujście Warty':'Park Narodowy „Ujście Warty”'};
  for(const p of parki){
    const pelna=wyjatki[p.n]||p.n.replace(/ PN$/,' Park Narodowy');
    assert.ok(pasuje(pelna,nazwy(p,'parki')),pelna);
    assert.deepEqual(parki.filter(q=>pasuje(pelna,nazwy(q,'parki'))).map(q=>q.n),[p.n]);
    assert.ok(pasuje(p.n,nazwy(p,'parki')));
  }
  for(const z of D.zestawy){
    for(const o of z.o)assert.deepEqual(z.o.filter(q=>pasuje(o.n,nazwy(q,z.r))).map(q=>q.n),[o.n],z.id+': '+o.n);
  }
  assert.ok(pasuje('województwo śląskie',nazwy({n:'śląskie'},'woj')));
  assert.ok(pasuje('rzeka wisła',nazwy({n:'Wisła'},'rzeki')));
  assert.equal(pasuje('Park Narodowy',nazwy(parki[0],'parki')),false);
});
test('Konturówka: prawdziwy skrypt gry rozróżnia pomyłkę od trafienia, uznaje pełną nazwę i nie podwaja zapisu',async()=>{
  const h=await uruchom(),{$,window,input,zapis}=h;
  $('startBtn').onclick();
  const g=window.KONTUROWKA.stan(),kol=g.kol;
  assert.equal(g.q.n,'Babiogórski PN');assert.equal(g.pts,0);
  assert.match($('kt-mapa').innerHTML,/class="f-te"/);
  $('kt-nie').onclick();
  assert.equal(g.pts,0);assert.match($('kt-mapa').innerHTML,/class="f-bl kt-ujawniony"/);assert.match($('kt-mapa').getAttribute('aria-label'),/do powtórki/);
  $('kt-dalej').onclick();assert.match($('kt-mapa').innerHTML,/class="f-bl"/);
  input.value='Białowieski';$('kt-potwierdz').onclick();
  assert.equal(g.pts,5);assert.match($('kt-mapa').innerHTML,/class="f-zg kt-ujawniony"/);
  assert.match($('kt-mapa').getAttribute('aria-label'),/trafione/);assert.equal($('kt-potwierdz').disabled,true);
  $('kt-potwierdz').onclick();assert.equal(zapis.length,2);
  while(g.q.n!=='Bory Tucholskie'){if(!g.odp)$('kt-nie').onclick();$('kt-dalej').onclick();}
  assert.ok(pasuje('Park Narodowy „Bory Tucholskie”',h.opcje().poprawne()));
  h.odpowiedz('nie ten park');assert.equal(g.proby,1);
  input.value='Park Narodowy „Bory Tucholskie”';$('kt-potwierdz').onclick();
  assert.equal(g.pts,8);assert.deepEqual(zapis.at(-1),['konturowka','parki:Bory Tucholskie',true]);
  h.odpowiedz('Bory Tucholskie');assert.equal(zapis.length,5);
  assert.equal(g.kol,kol);assert.equal(g.hits,2);
});
test('Konturówka: błąd pobrania granic wyłącza start, przywraca ekran i daje ponowienie',async()=>{
  const h=await uruchom({blad:true});
  assert.equal(h.$('startBtn').disabled,true);assert.equal(h.gotowe(),1);
  assert.equal(h.$('datastate').children[1].textContent,'Spróbuj ponownie');
});
