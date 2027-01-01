const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('Wynik w silniku Wyzwania ma jeden przewijany obszar, także w zagnieżdżonej Sadze i Podboju',()=>{
 const html=read('wyzwanie.html');
 assert.match(html,/#wynik\{[^}]*overflow-y:auto;[^}]*overflow-x:hidden/);
 assert.match(html,/#wynik>\*\{[^}]*flex:none/);
 assert.match(html,/#wynik>\.saga-wynik\{[^}]*flex:none;[^}]*min-height:auto/);
 assert.match(html,/#wynik>\.saga-wynik>\*\{[^}]*flex-shrink:0/);
 assert.match(html,/#wynik \.rows\{[^}]*flex:none;[^}]*overflow:visible/);
 assert.match(html,/<section class="wynik hidden" id="wynik" aria-label="Wynik gry" tabindex="0">/);
 // Zasady wyniku nie wyłączają rozpoznawania przejścia przez wspólny silnik.
 const shared=read('wspolne.js');
 assert.match(shared,/\["summary","done","wynik","koniec"\]/);
 assert.match(shared,/linkMapy\(el\);powrotGry\(el\);sprawdz\(el\)/);
 const sw=read('sw.js');
 assert.match(sw,/podboj-gra\.js\?v=12/);
 assert.match(html,/podboj-gra\.js\?v=12/);
});

test('Podbój: zachowuje rzeczywistą punktację i wiersze po rozliczeniu, a powrót w nagłówku kieruje na właściwy powiat',async()=>{
 const nodes=new Map();
 function node(id){
  if(nodes.has(id))return nodes.get(id);
  const el={id,textContent:'',innerHTML:'',scrollTop:230,attributes:{},attrs:[],
    classList:{add(){},remove(){}},
    setAttribute(k,v){this.attributes[k]=v;},
    querySelector(s){return node(id+' '+s);},appendChild(x){this.attrs.push(x);}};
  nodes.set(id,el);return el;
 }
 const res=Array.from({length:8},(_,i)=>({t:'h',pts:i<5?1000:0}));
 const row={res,wynik:{wynik:'zdobyty',score:5}};
 const c={window:{},URLSearchParams,location:{search:'?tryb=podboj&proba=test&k=1414&seed=x'},localStorage:{getItem:k=>k==='podboj-proba-test'?JSON.stringify(row):null},
  $:node,schowaj(){},ZP:{},PodbojPytania:{dobra:r=>r.pts>=500},TYPY:{h:['','Herb']},
  document:{querySelector:s=>node(s),createElement:()=>({className:'',innerHTML:'',querySelector:()=>({})})}};
 vm.createContext(c);vm.runInContext(read('podboj-gra.js'),c);
 await c.window.Podboj.start();
 const w=node('wynik');
 assert.match(w.innerHTML,/<div class="pd-licznik"><b>5<\/b><span>\/ 8<\/span><\/div>/);
 assert.match(w.innerHTML,/href="podboj\.html\?k=1414">Mapa Podboju/);
 assert.equal(w.scrollTop,0);
 assert.equal(node('header .back').href,'podboj.html?k=1414');
 assert.equal(node('header .back').attributes['aria-label'],'Wróć do mapy Podboju');
 assert.equal(node('wynik .rows').attrs.length,8);
});
test('Podbój: animacja nie przesłania pierwszego wyniku i pozostaje przed długą listą odpowiedzi',()=>{
 const js=read('podboj-gra.js'),markup=js.slice(js.indexOf("box.innerHTML="),js.indexOf("const rows=box.querySelector"));
 assert.ok(markup.indexOf('pd-licznik')<markup.indexOf('pcs-result-scene'));
 assert.ok(markup.indexOf('pcs-result-scene')<markup.indexOf('Mapa Podboju'));
 assert.ok(markup.indexOf('Mapa Podboju')<markup.indexOf('class="rows"'));
 assert.match(js,/PodbojSceny\?\.playSequence\(box\.querySelector\('#pcs-result-scene'\),sceny\.map/);
});
