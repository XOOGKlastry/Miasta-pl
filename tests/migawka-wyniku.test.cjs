const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
function fixture(){const s=read('wspolne.js');
  class El{constructor(){this.nodes=new Map();this.children=[]}querySelector(sel){if(sel==='.zp-migawka')return this.children.find(x=>x.className==='zp-migawka');if(sel==='button,.klocek,.zp-domapy')return null;if(!this.nodes.has(sel))this.nodes.set(sel,new El());return this.nodes.get(sel)}setAttribute(k,v){this[k]=v}append(x){x.parentNode=this;this.children.push(x)}remove(){this.parentNode.children=this.parentNode.children.filter(x=>x!==this)}};
  const ctx=vm.createContext({window:{},document:{createElement:()=>new El()}});vm.runInContext(s.slice(s.indexOf('function pokazMigawkeWyniku('),s.indexOf('function obserwujKoniec(')),ctx);return {ctx,el:new El()};}
test('Własne wyniki: prawdziwe zrealizowane próby, brak sztucznych procentów przy samych zaakceptowanych trafieniach',()=>{
  const {ctx,el}=fixture();ctx.pokazMigawkeWyniku(el,{ok:8,wszystkie:12,etykieta:'Pary'});assert.equal(el.children.length,1);let p=el.children[0];assert.match(p.innerHTML,/aria-valuenow="67"/);assert.equal(p.querySelector('.zm-liczba').textContent,'8 / 12');assert.equal(p.querySelector('.zm-opis small').textContent,'Pary');
  ctx.pokazMigawkeWyniku(el,{ok:5,etykieta:'Nowe ogniwa'});assert.equal(el.children.length,1);p=el.children[0];assert.doesNotMatch(p.innerHTML,/role="meter"/);assert.equal(p.querySelector('.zm-liczba').textContent,'5');
  ctx.pokazMigawkeWyniku(el,{ok:0,wszystkie:0});assert.equal(el.children.length,1);assert.doesNotMatch(el.children[0].innerHTML,/role="meter"/);
  ctx.pokazMigawkeWyniku(el,{ok:NaN,wszystkie:5});assert.equal(el.children.length,1);
});
test('Cztery niezależne tryby wywołują tylko ozdobę i korzystają ze swoich rzeczywistych danych',()=>{
  assert.match(read('memory.html'),/pokazMigawkeWyniku\?\.\([^;]+ok:gra.pary,wszystkie:gra.ruchy/);
  assert.match(read('strzal.html'),/pokazMigawkeWyniku\?\.\([^;]+ok:gra.dobre,wszystkie:gra.dobre\+gra.zle/);
  assert.match(read('trasa.html'),/const probyWlasne=S.proby.filter\(k=>PO.has\(k\)&&!\(S.podp\|\|\[\]\).includes\(k\)\);[\s\S]*?T.ocena\(Z,k\)==="tak"\).length,wszystkie:probyWlasne.length/);
  assert.match(read('lancuch.html'),/pokazMigawkeWyniku\?\.\([^;]+ok:w.ogniwa,etykieta:/);
  const s=read('wspolne.js'),part=s.slice(s.indexOf('function pokazMigawkeWyniku'),s.indexOf('function obserwujKoniec'));assert.doesNotMatch(part,/localStorage|nagrodaDnia|punktyMonet|kartyPoGrze|zapisz\(/);assert.match(s,/document.querySelector\("dialog.pk\[open\]"\)\|\|document.body\)\.appendChild\(c\)/);assert.match(s,/if\(!c.isConnected\)return;const dt=/);
});
