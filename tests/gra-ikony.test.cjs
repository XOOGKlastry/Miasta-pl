const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const A=require("../gra-ikony.js");
test("lokalne ikony: każdy klucz ma istniejący symbol z właściwym viewBox",()=>{
 assert.ok(Object.keys(A.assets).length>=50);
 for(const [id,a] of Object.entries(A.assets)){
  const [file]=a.href.split('?'),s=fs.readFileSync(file,'utf8');
  assert.match(s,new RegExp('<symbol id="'+id+'" viewBox="0 0 '+a.box+' '+a.box+'"'));
  assert.match(A.svg(id),/aria-hidden="true"/);
 }
 assert.equal(A.svg('x" onclick="alert(1)'),"");assert.equal(A.svg('constructor'),"");
 assert.match(A.svg('medal-gold','Miejsce 1 < "x"'),/aria-label="Miejsce 1 &lt; &quot;x&quot;"/);
});
test("statusy na mapie są skupione wokół faktycznego środka i skalowane",()=>{
 const m=A.mapa(['shield','capital','flame'],30,40,9,16);
 const boxes=[...m.matchAll(/x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map(a=>a.slice(1).map(Number));
 assert.equal(boxes.length,3); assert.ok(boxes[2][0]+boxes[2][2]-boxes[0][0]<=16.02);
 assert.ok(Math.abs((boxes[2][0]+boxes[2][2]+boxes[0][0])/2-30)<.02);
 assert.ok(Math.abs(boxes[0][1]+boxes[0][3]/2-40)<.02);
 assert.match(m,/pointer-events="none"/);assert.match(m,/#shield/);
 assert.equal(A.mapa(['shield'],NaN,0,9),"");assert.equal(A.mapa(['unknown'],1,1,1),"");
});
test("zmiana dekoracji nie nadpisuje treści gracza, dzieląc etykietę i tekst",()=>{
 const nodes=[],make=(name)=>({name,attrs:{},children:[],setAttribute(k,v){this.attrs[k]=String(v)},appendChild(v){this.children.push(v)}});
 const d={createElementNS(_,name){return make(name)}},el={ownerDocument:d,replaceChildren(){nodes.length=0},appendChild(n){nodes.push(n)},append(t){nodes.push(t)}};
 A.ustaw(el,'flame','<nie jest HTML>');assert.equal(nodes[0].name,"svg");assert.equal(nodes[0].attrs["aria-hidden"],"true");assert.equal(nodes[1]," <nie jest HTML>");
 A.ustaw(el,'medal-silver','','Miejsce 2');assert.equal(nodes[0].attrs["aria-label"],"Miejsce 2");assert.equal(nodes.length,1);
 A.ustaw(el,'bad','tekst');assert.deepEqual(nodes,['tekst']);
});
test("ikony w rzeczywistych widokach, nie w udostępnianej treści lub wiadomościach",()=>{
 const p=fs.readFileSync("podboj.js","utf8"),w=fs.readFileSync("wyzwanie.html","utf8"),r=fs.readFileSync("ranking-spolecznosc.js","utf8"),t=fs.readFileSync("tablice-app.js","utf8");
 assert.match(p,/PAIkony\?\.mapa\(zn/);assert.match(p,/ik\('shield'\).*Tarcza 24 h/);
 assert.match(w,/PAIkony\.ustaw\(\$\("chip"\)/);assert.match(w,/WynikShare\.otworz\(\{res,/);assert.match(fs.readFileSync("wynik-share.js","utf8"),/root\.PAIkony\?\.assets/);
 assert.match(r,/esc\(m.body\)/);assert.match(r,/Miejsce '\+r.place/);
 assert.match(t,/flash\('×5', 'fire', 'flame'\)/);assert.match(t,/navigator.share/);
});
