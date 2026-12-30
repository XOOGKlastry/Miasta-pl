const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('RPC nie ukrywa błędu zajętego pseudonimu i nie przechodzi na starszą funkcję',async()=>{
 const paths=[],storage=new Map([['ranking-urzadzenie',JSON.stringify({id:'11111111-1111-4111-8111-111111111111',sekret:'secret'})]]);
 const c={window:{ONLINE_CONFIG:{url:'https://test.supabase.co',key:'key'}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},Karty:{zaladuj:async()=>{},migracja:()=>{},zdobyte:()=>({mam:new Set()}),dane:()=>({PO_K:{},g:[]}),KOLEJ:[],odznaki:()=>({})},fetch:async(url,opt)=>{
  paths.push(url);return url.endsWith('ranking_nick_konflikt')?{ok:true,json:async()=>true}:{ok:false,status:409,json:async()=>({code:'23505',message:'Ten pseudonim jest już zajęty. Wybierz inny.'})};
 }};
 vm.createContext(c);vm.runInContext(fs.readFileSync('online.js','utf8'),c);
 await assert.rejects(c.window.Online.publishGuest('Panda',true,true),/Pseudonim jest już zajęty/i);
 assert.equal(paths.length,1);assert.match(paths[0],/publish_guest_score2$/);
 vm.runInContext(fs.readFileSync('ranking-nick.js','utf8'),c);
 assert.equal(await c.window.RankingNick.konflikt(),true);
});
test('profil po odmowie nie nadpisuje lokalnego nicku i pokazuje trwały błąd',async()=>{
 const html=fs.readFileSync('profil.html','utf8'), start=html.indexOf('let sprawdzNick=0;'),end=html.indexOf('// Jedynie prezentacja',start);
 const dom={nick:{value:'Panda'},nickStatus:{textContent:''}},profile={nick:'Dotychczasowy',visible:true,dm:true},writes=[];
 let msg='';
 const c={$:id=>dom[id],wRankingu:()=>true,Konto:{ustaw:p=>writes.push(p)},Online:{profilLokalny:()=>profile,session:async()=>null,publishGuest:async()=>{throw Error('Ten pseudonim jest już zajęty. Wybierz inny.');},},RankingNick:{konflikt:async()=>false},localStorage:{setItem:(k,v)=>writes.push([k,v])},ZP:{komunikat:t=>msg=t},gracz:()=>{dom.nick.value=profile.nick;}};
 vm.createContext(c);vm.runInContext(html.slice(start,end),c);
 await dom.nick.onchange();assert.equal(writes.length,0);assert.equal(dom.nick.value,'Dotychczasowy');assert.equal(dom.nick.disabled,false);assert.match(dom.nickStatus.textContent,/zajęty/);assert.match(msg,/zajęty/);
 c.RankingNick.konflikt=async()=>true;await vm.runInContext('sprawdzPseudonim()',c);assert.match(dom.nickStatus.textContent,/współdzielony/);
 c.RankingNick.konflikt=async()=>false;c.Online.publishGuest=async()=>{};dom.nick.value='Nowy';await dom.nick.onchange();
 assert.deepEqual(JSON.parse(writes[0][1]),{...profile,nick:'Nowy'});assert.equal(writes[1].nick,'Nowy');assert.equal(dom.nickStatus.textContent,'');
});
