const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
test('mapa otwiera rzeczywistą aplikację, bez dawnego adresu ramki',()=>{
 for(const f of fs.readdirSync('.').filter(p=>p.endsWith('.html'))){
  const html=read(f);assert.doesNotMatch(html,/https:\/\/xoogklastry.github.io\/plots\/mapapolski\//,f);
  assert.doesNotMatch(html,/<iframe\b/i,f);
 }
 assert.match(read('wspolne.js'),/const MAPA_POLSKI="https:\/\/xoogklastry.github.io\/plots\/"/);
 assert.match(read('informacje.html'),/plots\/\?o-projekcie=1/);
});
test('Encyklopedia zachowuje działającą grę i otwiera pełną kartę, bez iframe',()=>{
 const s=read('wspolne.js'),src=s.slice(s.indexOf('function celEncykl('),s.indexOf('/* ---- środki miast'));
 const opens=[],nodes=[],txt={appendChild:a=>nodes.push(a)},ctx={window:{open:(...a)=>opens.push(a)},document:{createElement:t=>({tagName:t})}};
 vm.runInNewContext(src,ctx);
 ctx.encyklopedia({g:'2477011'});assert.deepEqual(opens,[['encyklopedia.html#g2477011','_blank','noopener']]);
 ctx.dopiszEncykl({querySelector:()=>txt},{p:'2477',nazwa:'Tychy'});assert.equal(nodes[0].tagName,'a');assert.equal(nodes[0].href,'encyklopedia.html#p2477');assert.equal(nodes[0].target,'_blank');assert.equal(nodes[0].rel,'noopener');
 assert.doesNotMatch(s,/<iframe\b/);assert.doesNotMatch(read('wspolne.css'),/#zp-ency iframe/);assert.match(read('encyklopedia.html'),/history.state\?\.encyCard/);
});
