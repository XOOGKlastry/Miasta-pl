const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..'),c=f=>fs.readFileSync(path.join(R,f),'utf8');
test('Prezentacja karty nie ma własnego przewijania (przechył 3D pokazywał paski)',()=>{
  for(const f of ['karty-v4.css','karty.js'])assert.doesNotMatch(c(f),/\.pk-karta\{[^}]*overflow[^:]*:(auto|scroll)/,f);
});
test('Pod wynikiem każdej gry jest powrót do wyboru gry',()=>{
  assert.match(c('wspolne.js'),/powrotGry\(el\);sprawdz\(el\)/);
  for(const f of ['lancuch.html','memory.html','strzal.html','trasa.html','wyzwanie.html','tablice.html','miasta.html','walka.js','karta-w-ciemno.js'])assert.match(c(f),/Wróć do wyboru gry/,f);
});
test('Ruch po najechaniu szanuje „ogranicz animacje” i jest na ekranach gry',()=>{
  assert.match(c('ruch.css'),/@media \(prefers-reduced-motion:no-preference\)\{/);assert.match(c('ruch.js'),/prefers-reduced-motion: reduce/);
  for(const f of ['index.html','gry.html','karty.html','codzienne.html','herb.html','tablice.html'])assert.match(c(f),/ruch\.css\?v=\d+"><script defer src="ruch\.js\?v=\d+/,f);
});
