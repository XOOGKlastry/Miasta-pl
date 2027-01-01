const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../gospodarka/city-art.js'),E=require('../gospodarka/econ-engine.js');
test('unique original building art for each existing economic building, all five levels and ruins',()=>{
 assert.deepEqual([...A.keys].sort(),Object.keys(E.BUILDINGS).sort());
 const unique=new Set();
 for(const k of A.keys){for(let l=1;l<=5;l++){const svg=A.svg(k,l);assert.match(svg,/^<svg .*viewBox="0 0 192 176"/);assert.match(svg,/<\/svg>$/);assert.doesNotMatch(svg,/NaN|undefined|<script/);assert.match(A.image(k,l),/^<img class="eco-sprite city-sprite"/);}
 unique.add(A.svg(k,1));assert.notEqual(A.svg(k,1),A.svg(k,1,true));assert.notEqual(A.svg(k,1),A.svg(k,5),k);}
 assert.equal(unique.size,A.keys.length);assert.equal(A.svg('invalid'), '');
});
test('county map uses visual state only, existing anchors and real quote, feedback uses same art',()=>{
 const app=fs.readFileSync('gospodarka/app.js','utf8'),feedback=fs.readFileSync('gospodarka/battle-feedback.js','utf8');
 assert.match(app,/cityArt.image\(k,lv\|\|1,c.burnt\)/);
 assert.match(app,/buildingLayout.layout\(rec.path,keys/);
 assert.match(app,/E.buildQuote\(state,c.id,k\).ok/);
 assert.match(feedback,/KingdomCityArt.image\(e.key,e.level\)/);
 assert.match(feedback,/classList.add\('kf-county-event'\)/);
});
