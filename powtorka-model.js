/* Powtórki błędów: deterministyczne reguły doboru, bez punktów i nagród.
   Identyfikatory są identyczne z ZP.zapisz: powiat (4 cyfry), gmina (7 cyfr TERYT). */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports) module.exports=api;
  else root.Powtorka=api;
})(typeof window==="undefined"?globalThis:window,function(){
  "use strict";
  const KLUCZ="nauka-v1";
  const POPRAWNY_ID=(kind,id)=>typeof id==="string"&&(kind==="powiat"?/^\d{4}$/.test(id):kind==="gmina"?/^\d{6}[123]$/.test(id):false);
  const liczba=x=>Number.isSafeInteger(x)&&x>=0?x:0;
  const wynik=x=>({ok:liczba(x?.ok),no:liczba(x?.no)});
  const zapis=(s,kind,id)=>wynik(s?.[kind+":"+id]);
  const slaby=(r)=>r.no>0&&r.no>=r.ok;
  const dystans=(a,b)=>Math.hypot((a.lon-b.lon)*Math.cos((a.lat+b.lat)*Math.PI/360),a.lat-b.lat);
  const powiat=u=>u.k.slice(0,4);
  function zweryfikuj(kind,lista){
    return [...new Map((lista||[]).filter(u=>u&&POPRAWNY_ID(kind,u.k)&&u.n&&Number.isFinite(u.lat)&&Number.isFinite(u.lon)&&u.f?.geometry).map(u=>[u.k,u])).values()];
  }
  function nazwa(kind,u){
    // Gminy o tej samej nazwie rozróżnia typ, powiat i województwo.
    return kind==="gmina"?[u.label||u.n,u.powiat,u.woj].filter(Boolean).join(" · "):(u.full||u.label||u.n);
  }
  function bledy(kind,lista,s){
    return zweryfikuj(kind,lista).map(u=>({unit:u,...zapis(s,kind,u.k)})).filter(r=>r.no>0)
      .sort((a,b)=>(b.no-b.ok)-(a.no-a.ok)||b.no-a.no||a.unit.k.localeCompare(b.unit.k));
  }
  const przetasuj=(a,rand)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.min(i,Math.floor(Math.max(0,rand())*(i+1)));[a[i],a[j]]=[a[j],a[i]];}return a;};
  function plan({kind,id,lista,powiaty=[],nauka={},rand=Math.random}){
    if(!POPRAWNY_ID(kind,id))return [];
    const wszystkie=zweryfikuj(kind,lista),cel=wszystkie.find(x=>x.k===id);
    if(!cel||zapis(nauka,kind,id).no===0||wszystkie.length<5)return [];
    const p0=powiat(cel),p=powiaty.find(x=>x.k===p0),sasiedzi=new Set(p?.nb||[]);
    const strefa=u=>powiat(u)===p0?0:sasiedzi.has(powiat(u))?1:u.k.slice(0,2)===id.slice(0,2)?2:3;
    const poDystansie=(u,v)=>strefa(u)-strefa(v)||dystans(cel,u)-dystans(cel,v)||u.k.localeCompare(v.k);
    const pozostale=wszystkie.filter(u=>u!==cel),bledne=pozostale.filter(u=>slaby(zapis(nauka,kind,u.k))&&strefa(u)<3);
    bledne.sort((u,v)=>strefa(u)-strefa(v)||(zapis(nauka,kind,v.k).no-zapis(nauka,kind,v.k).ok)-(zapis(nauka,kind,u.k).no-zapis(nauka,kind,u.k).ok)||poDystansie(u,v));
    const wybrane=[cel,...bledne.slice(0,4)],juz=new Set(wybrane.map(x=>x.k));
    for(const u of pozostale.filter(u=>!juz.has(u.k)).sort(poDystansie)){if(wybrane.length===5)break;wybrane.push(u);juz.add(u.k);}
    return wybrane.map(u=>{
      const w=zapis(nauka,kind,u.k),inne=wszystkie.filter(v=>v.k!==u.k).sort((a,b)=>dystans(u,a)-dystans(u,b)||a.k.localeCompare(b.k));
      const opts=[u],etykiety=new Set([nazwa(kind,u)]);
      for(const v of inne){const n=nazwa(kind,v);if(etykiety.has(n))continue;opts.push(v);etykiety.add(n);if(opts.length===4)break;}
      return {id:u.k,kind,unit:u,blad:w.no>0,ok:w.ok,no:w.no,options:przetasuj(opts,rand),context:[u,...inne.slice(0,12)]};
    });
  }
  function czytaj(storage){
    const raw=storage.getItem(KLUCZ);
    if(raw===null)return {};
    const s=JSON.parse(raw);
    if(!s||typeof s!=="object"||Array.isArray(s))throw Error("Niepoprawny zapis nauki.");
    return s;
  }
  function odnotuj(storage,kind,id,ok,cache,when=Date.now()){
    // ZP.zapisz() przyznaje żetony i wywołuje efekty kart. W trybie nauki
    // aktualizujemy ten sam wpis nauka-v1, bez modyfikowania ekonomii, serii ani rekordów.
    if(!POPRAWNY_ID(kind,id)||typeof ok!=="boolean")return false;
    try{
      const s=czytaj(storage),k=kind+":"+id,przed=wynik(s[k]);
      const r={...s[k],ok:przed.ok+(ok?1:0),no:przed.no+(ok?0:1),t:when};
      s[k]=r;storage.setItem(KLUCZ,JSON.stringify(s));
      if(cache&&typeof cache==="object")cache[k]=r;
      return true;
    }catch(_){return false;}
  }
  function session(questions){
    let idx=0,answered=false,ok=0,results=[];
    return {
      get current(){return questions[idx]||null;},get index(){return idx;},get done(){return idx>=questions.length;},get answered(){return answered;},get score(){return ok;},get results(){return results.slice();},
      answer(id,save){
        const q=questions[idx];if(answered||!q||!q.options.some(u=>u.k===id))return null;
        const trafione=id===q.id,saved=save(q.kind,q.id,trafione);
        answered=true;if(trafione)ok++;const r={q,trafione,id,saved};results.push(r);return r;
      },
      next(){if(!answered)return false;idx++;answered=false;return true;}
    };
  }
  function link(kind,id){return POPRAWNY_ID(kind,id)?"powtorka.html?rodzaj="+kind+"&kod="+encodeURIComponent(id):null;}
  return {POPRAWNY_ID,nazwa,bledy,zapis,slaby,plan,czytaj,odnotuj,session,link};
});
