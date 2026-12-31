/* Join real county statistics to the existing, immutable resource geography. */
(function(root){'use strict';
const fieldMap={tax:'localTaxRevenuePerPerson',business:'businessesPer1000',unemployment:'unemploymentRate',tourism:'touristBedsPer1000',roads:'pavedRoadDensity'};
const rank=(value,thresholds)=>Number.isFinite(value)&&Array.isArray(thresholds)&&thresholds.length===4?1+thresholds.filter(t=>value>t).length:null;
function quantiles(values){const a=values.filter(Number.isFinite).sort((a,b)=>a-b);return a.length?[.2,.4,.6,.8].map(p=>a[Math.ceil(a.length*p)-1]):[];}
function join(resources,indicators){const ids=Object.keys(resources.counties).sort();if(ids.length!==380||Object.keys(indicators.counties||{}).length!==ids.length||!ids.every(id=>Object.hasOwn(indicators.counties,id)))throw Error('Niezgodny wykaz wskaźników 380 powiatów.');
 const road=Object.fromEntries(ids.map(id=>{const r=resources.counties[id].raw||{};return [id,Number.isFinite(r.pavedRoadKm)&&r.pavedRoadKm>=0&&Number.isFinite(r.areaHa)&&r.areaHa>0?10000*r.pavedRoadKm/r.areaHa:null];}));
 const limits={...indicators.thresholds,pavedRoadDensity:quantiles(Object.values(road))};for(const key of Object.values(fieldMap)){const a=limits[key];if(!Array.isArray(a)||a.length!==4||!a.every((v,i)=>Number.isFinite(v)&&(i===0||v>=a[i-1])))throw Error('Niepoprawne progi '+key);}
 const counties=Object.fromEntries(ids.map(id=>{const v=indicators.counties[id],values=Object.fromEntries(Object.values(fieldMap).map(k=>[k,k==='pavedRoadDensity'?road[id]:Number.isFinite(v[k])&&v[k]>=0?v[k]:null]));values.unemploymentWorkingAgePct=Number.isFinite(v.unemploymentWorkingAgePct)?v.unemploymentWorkingAgePct:null;const tiers=Object.fromEntries(Object.entries(fieldMap).map(([k,f])=>[k,rank(values[f],limits[f])]));return [id,{...resources.counties[id],traits:{values,tiers}}];}));return {...resources,counties};
}
const api={join,rank,quantiles};root.CountyTraits=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
