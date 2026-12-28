const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const html=fs.readFileSync("ranking.html","utf8"),js=fs.readFileSync("ranking-spolecznosc.js","utf8");
test("Ranking pokazuje wizytówkę i tabelę zamiast otwartego formularza",()=>{
 assert.match(html,/<h1>Ranking<small>/);
 assert.match(html,/<button[^>]*id="entry-edit"[^>]*aria-expanded="false"[^>]*aria-controls="publish"/);
 assert.match(html,/<form id="publish" hidden>/);
 assert.ok(html.indexOf('id="publish"')<html.indexOf('id="rows"'));
 assert.match(html,/<input id="visible" name="rank-visible" type="radio" checked>/);
 assert.match(html,/<input id="private" name="rank-visible" type="radio">/);
 assert.match(html,/<input id="avatar" type="checkbox">/);
 assert.match(js,/PB\.gracz\('zwykla',outfit\)/);
 assert.match(js,/avatarZProfilu=.*publicID\(p.public_id\)===id/);
});
test("Propozycja wyglądu jest domyślna tylko przy pierwszym świadomym zapisie",()=>{
 assert.match(js,/Online\.avatarAllowed\(\)\|\|\(!p\.nick&&!p\.avatarOwner&&!Online\.ja\(\)\)/);
 assert.match(js,/avatar=visible&&\$\('avatar'\)\.checked/);
 assert.match(js,/owner=Online\.avatarOwner\(s\)/);
 assert.match(js,/avatar:avatar&&!!owner,avatarOwner:owner/);
 assert.match(js,/\$\('avatar'\)\.disabled=!\$\('visible'\)\.checked/);
 assert.match(js,/if\(q\.has\('avatar'\)\)\{pokazFormularz\(true,false\)/);
});
