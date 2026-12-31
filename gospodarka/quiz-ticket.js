/* One-use, same-tab continuation for the offline Królestwa quiz. */
(function(root){
"use strict";
const KEY="pa-krolestwa-quiz-ticket-v1",MAX_AGE=20*60*1000;
const validCounty=k=>typeof k==="string"&&/^\d{4}$/.test(k);
const validMode=m=>["capture","rebuild","defend"].includes(m);
const validRes=r=>Array.isArray(r)&&r.length<=8&&r.every(x=>typeof x.t==="string"&&Number.isInteger(x.pts)&&x.pts>=0&&x.pts<=1200);
function read(storage,now=Date.now()){try{const t=JSON.parse(storage.getItem(KEY)||"null");return t&&typeof t.id==="string"&&validCounty(t.county)&&validMode(t.mode)&&["ready","running","done"].includes(t.phase)&&Number.isInteger(t.required)&&t.required>=1&&t.required<=8&&Number.isFinite(t.createdAt)&&now>=t.createdAt&&now-t.createdAt<=MAX_AGE&&validRes(t.res)?t:null;}catch(e){return null;}}
function write(storage,t){storage.setItem(KEY,JSON.stringify(t));return t;}
function create(storage,county,mode,required,id,now=Date.now()){if(!validCounty(county)||!validMode(mode)||!Number.isInteger(required)||required<1||required>8||!id)throw Error("Nieprawidłowa próba.");return write(storage,{id,county,mode,required,createdAt:now,phase:"ready",res:[]});}
function begin(storage,id){const t=read(storage);if(!t||t.id!==id||t.phase!=="ready")return null;t.phase="running";return write(storage,t);}
function progress(storage,id,res){const t=read(storage);if(!t||t.id!==id||t.phase!=="running"||!validRes(res)||res.length!==t.res.length+1||!t.res.every((x,i)=>x.t===res[i].t&&x.pts===res[i].pts))return null;t.res=res.map(r=>({t:r.t,pts:r.pts}));return write(storage,t);}
function finish(storage,id){const t=read(storage);if(!t||t.id!==id||t.phase!=="running"||t.res.length!==8)return null;t.phase="done";return write(storage,t);}
function cancel(storage,id){const t=read(storage);if(t&&t.id===id)storage.removeItem(KEY);}
function consume(storage,id){const t=read(storage);if(!t||t.id!==id||t.phase!=="done"||t.res.length!==8)return null;storage.removeItem(KEY);return t;}
const API={KEY,create,read,begin,progress,finish,cancel,consume};root.KingdomQuizTicket=API;if(typeof module!=="undefined")module.exports=API;
})(typeof window==="undefined"?globalThis:window);
