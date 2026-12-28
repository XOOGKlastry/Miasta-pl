const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {model,W,H,kolor}=require('../wynik-share.js');
const href="https://xoogklastry.github.io/Miasta-pl/wyzwanie.html?od=sekret&wynik=999999#access_token=secret";
test('Post 9:16 odzwierciedla rzeczywiste rundy i bonus, nie obcina punktów do 100 procent',()=>{
 const m=model({href,tryb:'dzien',nr:101,date:'2026-12-29',res:[{t:'g',pts:1200},{t:'h',pts:1000}]});
 assert.equal(W/H,9/16);assert.equal(m.suma,2200);assert.equal(m.max,2000);assert.equal(m.proc,110);
 assert.equal(m.ranga,'Geograf roku');assert.deepEqual(m.count,{g:2,y:0,r:0});assert.equal(m.title,'Wyzwanie dnia #101');assert.equal(m.date,'29.12.2026');
 assert.equal(m.rows[0].ikona,'pin');assert.equal(m.rows[0].pts,1200);
 assert.equal(m.url,'https://xoogklastry.github.io/Miasta-pl/wyzwanie.html');assert.equal(m.address,'xoogklastry.github.io/Miasta-pl');assert.doesNotMatch(m.text,/sekret|999999|secret/);
});
test('Link do rzeczywistego trybu działa na starej i nowej domenie i nie kopiuje nieznanych danych',()=>{
 const res=[{t:'h',pts:500}];
 const mini=model({href:'https://gra.polskiatlas.pl/wyzwanie.html?x=1',tryb:'mini',gra:'a',res});
 assert.equal(mini.title,'Zabytki i bitwy');assert.equal(mini.url,'https://gra.polskiatlas.pl/wyzwanie.html?tryb=mini&gra=a');assert.equal(mini.address,'gra.polskiatlas.pl');
 const kostka=model({href,tryb:'kostka',kat:'granice',res});assert.match(kostka.url,/tryb=kostka&kat=granice$/);
 const turniej=model({href,tryb:'turniej',seed:'abc123',kod:'eyJ0IjoiZSJ9',res});
 assert.equal(turniej.url,'https://xoogklastry.github.io/Miasta-pl/wyzwanie.html?tryb=turniej&seed=abc123&k=eyJ0IjoiZSJ9');
 assert.equal(turniej.cta,'Zagraj w ten zestaw');
 const invalid=model({href,tryb:'turniej',seed:'<x>',kod:'%x',res});assert.match(invalid.url,/\?tryb=turniej$/);
});
test('Kolory wynikają z używanych w grze progów punktowych i wszystkie rundy są liczone',()=>{
 const res=Array.from({length:35},(_,i)=>({t:'z',pts:[0,299,300,699,700][i%5]}));
 const m=model({href,tryb:'turniej',res});
 assert.deepEqual(m.count,{g:7,y:14,r:14});assert.equal(m.rows.length,35);assert.equal(kolor(700),'g');assert.equal(kolor(699),'y');assert.equal(kolor(299),'r');
 assert.throws(()=>model({href,tryb:'dzien',res:[]}));
 assert.throws(()=>model({href,tryb:'dzien',res:[{t:'h',pts:NaN}]}));
 assert.throws(()=>model({href,tryb:'dzien',res:[{t:'h',pts:1300}]}));
 assert.throws(()=>model({href,tryb:'podboj',res:[{t:'h',pts:1000}]}));
});
test('Obraz działa w istniejącym ekranie wyniku; brak zmian w nagrodach/rankingu oraz niezależny zapis PNG',()=>{
 const s=fs.readFileSync('wyzwanie.html','utf8'),js=fs.readFileSync('wynik-share.js','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.match(s,/onclick=\(\)=>WynikShare\.otworz\(\{res,tryb:TRYB/);assert.match(s,/nagrodaDnia\("wyzwanie"/);assert.match(s,/rzucWyzwanie\(res,suma\)/);
 assert.match(js,/a\.download="polski-atlas-wynik-9x16.png"/);assert.match(js,/navigator\.share\(payload\)/);assert.match(js,/navigator\.canShare/);assert.match(js,/input\.select\(\)/);
 assert.doesNotMatch(js,/localStorage|Online\.|Karty\.|Postep\.|\.nagroda|publish_score/); // wyłącznie graficzny konsument wyniku
 for(const file of ['wynik-share.js?v=1','wynik-share.css?v=1'])assert.ok(sw.includes('./'+file));
});
