const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const plik=f=>path.join(__dirname,'..',f),czytaj=f=>fs.readFileSync(plik(f),'utf8');
const jest=n=>assert.ok(fs.statSync(plik('podglad/'+n+'.webp')).size>4000,n);
test('każda gra z listy gier zachowuje zrzut pytania; wstęp zawiera aktywne przykłady',()=>{
 const g=czytaj('gry.html'),m=vm.runInNewContext('('+g.match(/const PODGLAD=(\{.*?\});/)[1]+')');
 const adresy=[...g.matchAll(/<a class="pole gra[^"]*"[^>]*href="([^"]+)"|<a href="([^"]+)" class="pole gra/g)].map(x=>(x[1]||x[2]).replace(/&amp;/g,'&'));
 assert.ok(adresy.length>20,String(adresy.length));
 for(const a of adresy)if(!/encyklopedia|github\.io\/plots\//.test(a)){assert.ok(m[a],a);jest(m[a]);}
 const w=czytaj('wstep.js');
 for(const k of ['map','area','plate','type','list','board','compare','true','shape'])assert.match(w,new RegExp('(?:[",:])'+k+'(?:[",:])'));
 assert.doesNotMatch(w,/podglad\/[^"' ]+\.webp/);
});
test('podgląd mieści się w oknie i nie zasłania kafelka, gdy obok jest miejsce',()=>{
 const ctx={document:{},addEventListener(){}};ctx.window=ctx;vm.runInNewContext(czytaj('podglad.js'),ctx);
 const r=(left,top,w=280,h=80)=>({left,top,width:w,height:h,right:left+w,bottom:top+h});
 for(const [x,y] of [[20,20],[600,400],[1140,850]]){const k=r(x,y),[l,t]=ctx.Podglad.miejsce(k,1440,900);assert.ok(l>=8&&l+248<=1432&&t>=8&&t+458<=892);assert.ok(l>=k.right||l+248<=k.left);}
 assert.match(czytaj('podglad.js'),/hover:hover/);
});
