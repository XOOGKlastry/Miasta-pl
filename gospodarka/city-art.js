/* Original vector miniatures for the county game. All positions are existing game slots.
 * No real building footprint or industrial facility is represented by these miniatures. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.KingdomCityArt=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const keys=['ratusz','tartak','farma','kamieniolom','warsztat','elektrownia','magazyn','koszary','targ','port'];
const palette={stone:['#e7d6b3','#ae936d','#f7e7c7'],wood:['#b88a56','#795b42','#d8b27e'],brick:['#c58a63','#8b5a44','#eba987'],slate:['#7a8a87','#4d605f','#a6b2ac'],roof:['#a35d42','#713e36','#ca8860'],blue:['#648b8e','#3e656d','#8eb1ab'],gold:['#d4b565','#9d7842','#eed38b']};
const stroke='#514634',cache=new Map();
const pt=([x,y,z=0])=>[+(96+(x-y)*.90).toFixed(2),+(132+(x+y-80)*.43-z).toFixed(2)];
const poly=(points,fill,s=stroke,w=1.5)=>'<polygon points="'+points.map(pt).map(p=>p.join(',')).join(' ')+'" fill="'+fill+'" stroke="'+s+'" stroke-width="'+w+'" stroke-linejoin="round"/>';
const line=(points,c=stroke,w=1.5)=>'<polyline points="'+points.map(pt).map(p=>p.join(',')).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>';
function box(x,y,w,d,h,material='stone',z=0){const [l,r,t]=palette[material];return poly([[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]],t)+poly([[x,y+d,z],[x+w,y+d,z],[x+w,y+d,z+h],[x,y+d,z+h]],l)+poly([[x+w,y,z],[x+w,y+d,z],[x+w,y+d,z+h],[x+w,y,z+h]],r);}
function gable(x,y,w,d,h,rise,material='stone',roof='roof',z=0){
 const a=palette[roof],wall=palette[material],zz=z+h, ridge=x+w/2;
 return box(x,y,w,d,h,material,z)+poly([[x,y+d,zz],[ridge,y+d,zz+rise],[x+w,y+d,zz]],wall[0])+poly([[x-2,y-2,zz],[ridge,y-2,zz+rise],[ridge,y+d+2,zz+rise],[x-2,y+d+2,zz]],a[2])+poly([[ridge,y-2,zz+rise],[x+w+2,y-2,zz],[x+w+2,y+d+2,zz],[ridge,y+d+2,zz+rise]],a[0])+poly([[x-2,y+d+2,zz],[ridge,y+d+2,zz+rise],[x+w+2,y+d+2,zz]],a[1]);
}
function door(x,y,w,h,z=0){return poly([[x,y,z],[x+w,y,z],[x+w,y,z+h],[x,y,z+h]],'#524838')+line([[x+w/2,y,z+1],[x+w/2,y,z+h-1]],'#9b8767',1);}
function windowAt(x,y,w,h,z){return poly([[x,y,z],[x+w,y,z],[x+w,y,z+h],[x,y,z+h]],'#6b9595')+line([[x+w/2,y,z],[x+w/2,y,z+h]],'#ecdfbc',1);}
const post=(x,y,h=12)=>box(x,y,3,3,h,'wood');
function flag(x,y,z,color='#af5048'){return line([[x,y,z],[x,y,z+19]],stroke,2)+poly([[x,y,z+19],[x+14,y,z+15],[x+10,y,z+9],[x,y,z+12]],color);}
function cylinder(x,y,r,h,material='slate'){const [a,b,t]=palette[material],p=pt([x,y,0]),q=pt([x,y,h]);return '<path d="M'+(p[0]-r)+' '+p[1]+' V'+q[1]+' H'+(p[0]+r)+' V'+p[1]+' Q'+p[0]+' '+(p[1]+r*.82)+' '+(p[0]-r)+' '+p[1]+'Z" fill="'+a+'" stroke="'+stroke+'" stroke-width="1.5"/><path d="M'+p[0]+' '+(p[1]+r*.4)+' V'+q[1]+' H'+(p[0]+r)+' V'+p[1]+' Q'+(p[0]+r*.5)+' '+(p[1]+r*.4)+' '+p[0]+' '+(p[1]+r*.4)+'Z" fill="'+b+'"/><ellipse cx="'+q[0]+'" cy="'+q[1]+'" rx="'+r+'" ry="'+r*.42+'" fill="'+t+'" stroke="'+stroke+'" stroke-width="1.5"/>';}
function logs(x,y,n=3){let s='';for(let i=0;i<n;i++){let p=pt([x+i*6,y+14,4]);s+=box(x+i*6,y,5,14,5,'wood')+'<ellipse cx="'+p[0]+'" cy="'+p[1]+'" rx="2.7" ry="3.3" transform="rotate(-25 '+p.join(' ')+')" fill="#e1bd83" stroke="'+stroke+'" stroke-width=".8"/>';}return s;}
function tree(x,y){const p=pt([x,y,0]);return line([[x,y,0],[x,y,23]],'#6d553c',3)+'<path d="M'+p[0]+' '+(p[1]-39)+'l-10 15h5l-12 15q17 7 34 0l-12-15h5z" fill="#627f57" stroke="#45583e" stroke-width="1.4"/>'; }
function base(port){return '<ellipse cx="96" cy="158" rx="74" ry="15" fill="#453e32" opacity=".17"/>'+poly([[2,2,-4],[78,2,-4],[78,78,-4],[2,78,-4]],'#72734e')+poly([[2,2],[78,2],[78,78],[2,78]],port?'#699aa5':'#b0b47a')+poly([[2,78,-4],[78,78,-4],[78,78,0],[2,78,0]],'#83845a')+poly([[78,2,-4],[78,78,-4],[78,78,0],[78,2,0]],'#6c7051');}
function art(k,l){
 let s=base(k==='port');const rich=l>=3,top=l>=5;
 switch(k){
 case 'ratusz':
  s+=box(16,18,48,42,3,'stone')+gable(20,22,40,34,29,15,'stone')+box(29,25,20,19,rich?58:45,'stone')+gable(27,23,24,23,0,15,'stone','blue',rich?58:45)+flag(39,34,rich?74:61)+windowAt(33,44,12,10,rich?44:31)+door(36,56,11,17)+windowAt(24,56,8,11,11)+windowAt(50,56,8,11,11)+box(31,57,21,6,3,'stone');if(top)s+=box(12,46,6,7,17,'gold')+box(64,46,6,7,17,'gold');break;
 case 'tartak':
  s+=tree(17,11)+tree(58,12)+gable(16,23,40,28,21,12,'wood','blue')+door(26,51,21,16)+logs(19,54,rich?5:3)+logs(52,37,top?4:2);if(rich)s+=box(58,51,10,13,10,'wood');break;
 case 'farma':
  s+=poly([[42,18],[70,18],[70,68],[42,68]],'#b9974f');for(let i=44;i<=68;i+=6)s+=line([[i,20],[i,65]],'#e4ce81',2.6);
  s+=gable(10,18,28,32,24,13,'brick')+door(18,50,12,16)+windowAt(13,50,5,5,17)+cylinder(39,35,7,rich?34:24,'slate');if(top)s+=cylinder(38,51,6,23,'gold');break;
 case 'kamieniolom':
  s+=poly([[15,16],[66,16],[66,65],[15,65]],'#bcb3a0')+box(18,18,20,26,10,'slate')+box(38,21,24,25,17,'stone')+box(48,22,13,14,10,'stone',17)+box(14,48,22,19,7,'stone')+box(44,55,18,11,8,'slate');if(rich)s+=box(15,35,10,10,22,'slate');if(top)s+=box(33,53,10,10,14,'gold');break;
 case 'warsztat':
  s+=gable(18,20,41,38,28,12,'brick','slate')+box(53,21,10,11,rich?51:43,'brick')+door(29,58,18,17)+windowAt(20,58,7,8,15)+box(47,59,15,12,6,'slate');if(rich)s+=box(9,43,12,20,14,'wood');if(top)s+=box(58,36,9,10,35,'slate');break;
 case 'elektrownia':
  s+=cylinder(55,20,9,rich?65:52,'brick')+box(19,23,34,32,23,'slate')+box(16,20,40,38,5,'blue',23)+cylinder(62,43,10,rich?36:27,'slate')+door(29,55,13,19)+windowAt(20,55,7,8,12);if(top)s+=cylinder(57,62,7,30,'slate');break;
 case 'magazyn':
  s+=gable(14,18,48,38,25,13,'wood','slate')+door(25,56,25,20)+box(12,58,13,13,10,'wood')+box(57,60,11,10,8,'wood');if(rich)s+=box(12,58,13,13,9,'wood',10);if(top)s+=box(43,61,11,10,8,'wood');break;
 case 'koszary':
  s+=box(12,18,54,42,20,'stone')+box(29,25,19,20,20,'stone',20)+box(25,22,27,26,4,'slate',40)+box(29,24,19,20,4,'stone',44)+flag(38,34,50)+box(9,15,13,13,rich?36:28,'stone')+box(9,15,13,13,4,'slate',rich?36:28)+box(57,53,13,13,rich?36:28,'stone')+box(57,53,13,13,4,'slate',rich?36:28)+door(32,60,13,15);if(top)s+=box(11,54,12,12,31,'stone')+box(11,54,12,12,4,'slate',31);break;
 case 'targ':
  s+=box(11,17,58,48,2,'stone');for(const [x,y,c] of [[15,21,'roof'],[45,21,'blue'],[28,47,rich?'gold':'roof']]){s+=post(x,y)+post(x+20,y)+post(x,y+15)+post(x+20,y+15)+gable(x,y,20,15,0,9,'wood',c,13)+box(x+3,y+8,15,6,5,'wood');}if(top)s+=box(56,53,11,11,12,'wood');break;
 case 'port':
  s+=box(8,10,47,21,4,'stone')+box(43,31,12,37,3,'wood')+gable(13,11,28,19,17,9,'wood','roof',4)+door(22,30,10,11,4)+poly([[12,47],[27,38],[42,48],[38,65],[19,70]],'#725849')+poly([[15,47,4],[27,41,4],[38,49,4],[35,63,4],[20,66,4]],'#c6a674')+line([[26,55,4],[26,55,29]],stroke,2)+poly([[26,55,29],[26,55,7],[39,55,8]],'#f3e5bf');if(rich)s+=box(58,35,9,11,13,'wood');if(top)s+=flag(49,31,24,'#628b8e');break;
 }
 return s;
}
function ruins(key){return '<g opacity=".60">'+art(key,1)+'</g>'+poly([[15,16],[65,18],[65,63],[15,63]],'#8f8b77')+box(18,21,18,24,7,'slate')+box(35,21,24,9,12,'slate')+box(44,49,18,14,6,'slate')+line([[22,50],[40,36],[58,57]],'#615749',5)+box(26,57,9,8,5,'stone');}
function svg(key,level=1,burnt=false){if(!keys.includes(key))return '';const l=Math.min(5,Math.max(1,Number.isInteger(level)?level:1));return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 176" class="city-miniature" aria-hidden="true">'+(burnt?ruins(key):art(key,l))+'</svg>';}
function image(key,level=1,burnt=false){const k=key+'|'+level+'|'+!!burnt;if(!cache.has(k)){const source=svg(key,level,burnt);if(!source)return '';cache.set(k,'<img class="eco-sprite city-sprite" draggable="false" alt="" src="data:image/svg+xml,'+encodeURIComponent(source)+'">');}return cache.get(k);}
return Object.freeze({keys:Object.freeze(keys),svg,image});
});
