const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const s=fs.readFileSync('wspolne.js','utf8');
test('Kreator pobiera mapy wyboru z tych samych rzeczywistych geometrii województw',()=>{
  const geometry=JSON.parse(fs.readFileSync('woj-lekkie.json','utf8')).features;
  assert.equal(geometry.length,16);
  const projection=s.slice(s.indexOf('function projection('),s.indexOf('/* ---- pasek czasu'));
  const renderer=s.slice(s.indexOf('function ilustracjeObszaru('),s.indexOf('function krIkona('));
  const cele=[{dataset:{krMapa:'pl'}},{dataset:{krMapa:'woj'}}];
  vm.runInNewContext(projection+'\n'+renderer+'\nilustracjeObszaru(lista,box)',{lista:geometry.map(f=>({f})),box:{querySelectorAll:()=>cele}});
  cele.forEach(el=>{
    assert.equal((el.innerHTML.match(/<path d=/g)||[]).length,16);
    assert.ok(el.innerHTML.length>1600,'nie uproszczona, wymyślona figura');
  });
  assert.match(cele[1].innerHTML,/kr-podzial/);
  assert.doesNotMatch(cele[0].innerHTML,/kr-podzial/);
});
test('Kreator używa wspólnego zestawu ikon i aktualizuje semantyczny stan zaznaczeń',()=>{
  assert.match(s,/krIkona\('compass'\)/);
  assert.match(s,/krIkona\('swords'\)/);
  assert.match(s,/Krok '\+\(i\+1\)\+' z '/);
  assert.match(s,/querySelectorAll\("\[data-w\],\[data-v\]"\)/);
  assert.equal((s.match(/b\.setAttribute\("aria-pressed",String\(b\.classList\.contains\("wybrana"\)\)\)/g)||[]).length,3);
});
