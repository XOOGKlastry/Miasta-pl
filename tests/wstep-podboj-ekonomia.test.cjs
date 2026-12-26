const {test}=require("node:test");
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n),"utf8");
const E=require("../wstep-podboj-ekonomia.js");
const data=JSON.parse(read("wstep.js").match(/^ const DEMO_MAP=(.*);$/m)[1]);
const css=read("wstep-podboj-ekonomia.css"),src=read("wstep-podboj-ekonomia.js");

test("domyślne ceny i premie scen wynikają z rzeczywistych migracji Podboju",()=>{
 const a=read("supabase/migrations/20261016_podboj_ekonomia2.sql"),b=read("supabase/migrations/20261017_podboj_weekend_ataki50.sql"),c=read("supabase/migrations/20261023_podboj_ceny_podpowiedzi.sql"),d=read("supabase/migrations/20261012_podboj_tarcza_bezpieczna_stolica.sql");
 const value=(s,k)=>+s.match(new RegExp("\\('"+k+"',\\s*(\\d+)"))[1];
 for(const [k,v] of Object.entries({szanse:E.rules.free,godzinowe:E.rules.rate,koszt_ataku:E.rules.attack,koszt_tarczy:E.rules.shield,koszt_stolicy:E.rules.capitalMove,stolica_woj_dzienne:E.rules.wojDaily,stolica_woj_dzienne_weekend:E.rules.wojDailyWeekend,stolica_woj_szanse:E.rules.wojAttack,stolica_woj_odkrycie:E.rules.wojFirst}))assert.equal(value(a,k),v,k);
 assert.equal(value(b,"ataki_max"),E.rules.limit);assert.match(b,new RegExp("wartosc = "+E.rules.weekendRate+",[\\s\\S]*?where klucz = 'godzinowe_weekend'"));
 assert.equal(value(c,"koszt_ataku_przyrost"),E.rules.attackStep);
 assert.match(a,/v_ile < 10/);assert.match(a,/interval '24 hours'/);assert.match(a,/interval '3 days'/);
 assert.match(a,/\) >= 2 then raise exception 'Możesz mieć najwyżej 2 tarcze naraz/);
 assert.match(a,/then case when public\._conq_stolica_bezpieczna\(p\) then 3 else 2 end/);
 assert.match(d,/s\.nb <> s\.k and q\.owner is distinct from p/);
});

test("geometrie i wszystkie rzeczywiste sąsiedztwa stolicy pochodzą z PRG; dochody zwykłych niegranicznych powiatów",()=>{
 const topo=require("../topojson-client.min.js");
 for(const n of ["powiaty.topojson","powiaty-lekkie.json"]){
   const t=JSON.parse(read(n)),g=t.objects.powiaty.geometries,nb=topo.neighbors(g),index=k=>g.findIndex(x=>x.properties.k===k);
   const get=k=>nb[index(k)].map(i=>g[i].properties.k).sort();
   assert.deepEqual(E.neighbors.slice().sort(),get("1609"));
   assert.ok(get("1604").some(k=>!E.capitalOwned.includes(k)),"stara stolica nie jest bezpieczna");
   assert.equal(E.capitalOwned.length,10);
   assert.ok(get("1609").every(k=>E.capitalOwned.includes(k)),"nowa stolica bezpieczna");
   assert.ok(E.owned.slice(1).every(k=>get("1609").includes(k)),"dochód rośnie o sąsiednie powiaty");
   assert.equal(g[index("1661")].properties.n,"Opole");
 }
 const boundary=read("supabase/migrations/20261014_podboj_skarby_nowy_start.sql").split("\n").find(x=>x.includes("insert into public.conq_granica"));
 assert.ok(E.owned.every(k=>!boundary.includes("('"+k+"')")));
 assert.ok(E.capitalOwned.every(k=>data.list.items.some(x=>x.k===k&&x.d&&x.c)));
 assert.equal(E.capitalOwned.length,new Set(E.capitalOwned).size);
});

test("sceny pokazują dokładne salda, blokadę dodatkowego ataku i rosnący dochód",()=>{
 const shield=E.render("tarcza",data.list),attack=E.render("atak",data.list),income=E.render("dochod",data.list);
 assert.match(shield,/<b>720<\/b>/);assert.match(shield,/<b>420<\/b>/);assert.match(shield,/− 300/);assert.match(shield,/24 h/);assert.match(shield,/Oblężenia tarcza nie zatrzymuje/);
 assert.match(shield,/data-county="1609"/);assert.match(shield,/wpe-shield-rival/);
 assert.match(attack,/10 \/ 10/);assert.match(attack,/Brakuje 80 monet/);assert.match(attack,/Podstawowe 10 ataków dziennie są darmowe/);assert.match(attack,/600<\/b>/);assert.match(attack,/700<\/b>/);
 const sums=[...income.matchAll(/wpe-hour-\d+"><b>(\d+)<\/b><small>([^<]+)<\/small>/g)].map(x=>[+x[1],x[2]]);
 assert.deepEqual(sums,[[420,"start"],[430,"+10"],[450,"+20"],[480,"+30"],[510,"+30"]]);
 assert.match(income,/510 monet: wystarczy/);assert.match(income,/bez innych wpływów i zakupów/);
 assert.equal((income.match(/class="wpe-region wpe-owned"/g)||[]).length,2);
 assert.equal((income.match(/class="wpe-region wpe-gain2"/g)||[]).length,2);
 assert.equal((income.match(/class="wpe-region wpe-gain3"/g)||[]).length,2);
});

test("stolica województwa ma odrębne premie od własnej stolicy i zmiana wynika z realnego sąsiedztwa",()=>{
 const regional=E.render("stolica-woj",data.list),capital=E.render("stolica",data.list);
 assert.match(regional,/Opole · stolica województwa/);assert.match(regional,/data-county="1661"/);
 assert.match(regional,/\+100<\/b>/);assert.match(regional,/\+300<\/b>/);assert.match(regional,/500 monet/);
 assert.match(regional,/nie za przeniesienie własnej stolicy/);
 assert.match(capital,/10 własnych powiatów/);assert.match(capital,/Kluczborski/);assert.match(capital,/Opolski/);assert.match(capital,/×2/);assert.match(capital,/×3/);assert.match(capital,/Wszyscy sąsiedzi Twoi/);assert.match(capital,/za darmo/);
 assert.match(capital,/− 500/);assert.match(capital,/<b>900<\/b>/);assert.match(capital,/<b>400<\/b>/);
 assert.match(capital,/wpe-cap-travel/);assert.match(capital,/\+ 1 atak dziennie/);
});

test("samodzielny moduł przeglądarkowy: pełna kolejność, deterministyczne renderowanie, brak zapisu i dostępne opisy/animacje",()=>{
 const ctx={window:{},setTimeout(){throw Error("unexpected timer");},fetch(){throw Error("unexpected network");},localStorage:{setItem(){throw Error("unexpected storage");}},sessionStorage:{setItem(){throw Error("unexpected storage");}}};
 vm.createContext(ctx);vm.runInContext(src,ctx);
 const A=ctx.window.WstepPodbojEconomy;
 assert.deepEqual(Array.from(A.keys),["tarcza","atak","dochod","stolica-woj","stolica"]);
 for(const k of A.keys){
   assert.equal(A.meta[k].key,k);assert.ok(A.meta[k].desc.length>50);assert.ok(A.meta[k].ms>=5000);
   const h=A.render(k,data.list);assert.match(h,/PRZYKŁAD ZASAD/);assert.match(h,/Bez zapisu/);assert.equal(h,E.render(k,data.list));
   assert.doesNotMatch(h,/<button|onclick=|<form|<input/);
 }
 assert.equal(A.render("unknown",data.list),"");
 assert.match(A.render("tarcza",null),/Mapa regionalna niedostępna/);
 assert.doesNotMatch(src,/Online\.podboj|conq_start|conq_wynik|localStorage|sessionStorage|fetch\(/);
 assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/wpeCapitalTravel/);assert.match(css,/wpeHour/);assert.match(css,/wpeShield/);
});
