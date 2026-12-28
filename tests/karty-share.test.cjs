const {test}=require("node:test");const assert=require("node:assert/strict");const fs=require("node:fs");const vm=require("node:vm");
const window={};vm.runInNewContext(fs.readFileSync("karty-share.js","utf8"),{window,URL});
const {snapshot}=window.KartyShare;
const card={classList:{contains:s=>s==="kk-odwrot"},querySelector:s=>({textContent:({".kk-ovr":"92",".kk-rz span":"ZŁOTA",".kk-rz span:last-child":"#2463"})[s]||""}),querySelectorAll:s=>[{classList:{contains:n=>n==="kk-skraj-plus"},querySelector:s=>({textContent:({em:"Ludność",i:"277 415 mieszk.",b:"92"})[s]||""})}]};
test("Rzeczywista strona karty, rzeczywiste wartości i link TERYT, bez danych konta",()=>{
 const g={k:"2463011",n:"Katowice",typ:"gmina miejska",woj:"śląskie",rz:"zloto",user:"secret"};
 const m=snapshot(g,card,"https://xoogklastry.github.io/plots/?q=2463011&tab=przeglad");
 assert.equal(m.side,"Rewers");assert.equal(m.ovr,"92");assert.equal(m.rows[0].value,"277 415 mieszk.");assert.doesNotMatch(JSON.stringify(m),/secret|localStorage/);
 assert.throws(()=>snapshot(g,card,"https://xoogklastry.github.io/plots/?q=2464011"));
 assert.throws(()=>snapshot(g,{...card,classList:{contains:s=>s==="zablokowana"}},"https://xoogklastry.github.io/plots/?q=2463011"));
});
test("Eksport tylko z posiadanej karty, w podglądzie obie proporcje, bez operacji na postępie",()=>{
 const html=fs.readFileSync("karty.html","utf8"),js=fs.readFileSync("wynik-share.js","utf8"),ks=fs.readFileSync("karty-share.js","utf8");
 assert.match(html,/kk-strona:not\(\[hidden\]\)/);assert.match(html,/KartyShare\.open\(g,card,link.href\)/);
 assert.match(js,/format==="1x1"/);assert.match(js,/token!==revision/);assert.match(js,/data-format="9x16"/);assert.match(js,/data-format="1x1"/);
 assert.doesNotMatch(ks,/localStorage|Online\.|\.nagroda|publish_score|fetch\(/);
});
