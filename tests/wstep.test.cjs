/* Bez zależności: node --test tests/wstep.test.cjs */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const czytaj=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
// PK.plansza na sztucznej pamięci telefonu: zwraca, czy pokazano wstęp i dokąd poszedł gracz
function plansza(pamiec,search=''){
 const p={...pamiec},w={idz:null,wstep:null};
 const ctx={localStorage:{getItem:k=>p[k]??null,setItem:(k,v)=>{p[k]=String(v);}},location:{pathname:'/index.html',search,replace:u=>{w.idz=u;}},history:{replaceState(){}},
  document:{readyState:'loading',addEventListener(){}},Wstep:{pokaz:o=>{w.wstep=o;}}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(czytaj('pierwsze-kroki.js'),ctx);
 w.wynik=ctx.PK.plansza('wyzwanie.html?tryb=saga&poziom=0');w.pamiec=p;return w;
}
test('nowy gracz: wstęp, a po nim pierwsze pytanie',()=>{
 const w=plansza({'tm-od':'2026-12-20'});assert.equal(w.idz,null);assert.equal(w.wstep.koniec,'Gramy!');
 w.wstep.po();assert.match(w.idz,/poziom=0&pierwszy=1$/);assert.equal(w.pamiec['pk-start'],'1');
});
test('kto już grał, nie widzi wstępu sam z siebie',()=>{
 for(const p of [{'tm-od':'?'},{'pk-start':'1'},{'saga-v1':'{"gw":{"0":2}}'}])assert.equal(plansza(p).wstep,null);
});
test('Profil → Jak grać: wstęp wraca, a gracz z postępem zostaje na planszy',()=>{
 const w=plansza({'saga-v1':'{"gw":{"0":2}}'},'?wstep=1');assert.equal(w.wstep.po,undefined);assert.match(czytaj('profil.html'),/index\.html\?wstep=1/);
});
test('wstęp ma „Pomiń” i wczytuje się po maskotce',()=>{
 const h=czytaj('index.html');assert.match(czytaj('wstep.js'),/Pomiń/);assert.ok(h.indexOf('polandball.js')<h.indexOf('wstep.js'));assert.ok(h.indexOf('wstep.js')<h.indexOf('PK.plansza('));
});
test('ekran startowy: najpierw gry, potem Codzienne, a Podbój dopiero później jako nowy tryb',()=>{
 const s=czytaj('wstep.js'),st=s.slice(s.indexOf('function start(o)')),i=k=>{const n=st.indexOf(k);assert.ok(n>0,k);return n;};
 assert.ok(i('data-graj>')<i('st-gry"')&&i('st-gry"')<i('st-cdz"')&&i('st-cdz"')<i('st-pd"')&&i('st-pd"')<i('Gdzie co jest'));assert.match(st,/Nowy tryb/);
 const e=s.slice(s.indexOf('const EKRANY='));assert.ok(e.indexOf('Jakie są gry</h1>')>0&&e.indexOf('Jakie są gry</h1>')<e.indexOf('>Codzienne</h1>')&&e.indexOf('>Codzienne</h1>')<e.indexOf('Podbój Polski</h1>'));
});
