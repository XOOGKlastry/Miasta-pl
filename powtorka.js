/* Wejście ze statystyk: pytania wyłącznie z dostępnych granic i faktycznych zapisów nauki. */
(function(){
  "use strict";
  const $=id=>document.getElementById(id),P=window.Powtorka;
  const par=new URLSearchParams(location.search),kind=par.get("rodzaj"),id=par.get("kod");
  let session,powiaty=[],visualStreak=0;
  function komunikat(txt){
    $("pow-info").hidden=false;$("pow-info").textContent=txt;
    const a=document.createElement("a");a.href="statystyki.html";a.className="big pow-back";a.textContent="Wróć do statystyk";$("pow-info").append(a);
    $("pow-play").hidden=true;$("pow-summary").hidden=true;
  }
  function svgRysuj(el,lista,cel,tol){
    const R=ZP.projection(lista.map(u=>u.f),500,10),ns="http://www.w3.org/2000/svg";
    el.setAttribute("viewBox","0 0 500 "+R.H.toFixed(1));el.replaceChildren();
    // Wyróżniony kształt na końcu, aby obrys nie znikał pod sąsiadami.
    for(const u of [...lista.filter(u=>u.k!==cel),...lista.filter(u=>u.k===cel)]){
      const p=document.createElementNS(ns,"path");p.setAttribute("d",R.path(u.f.geometry,tol));if(u.k===cel)p.classList.add("cel");el.append(p);
    }
  }
  const nazwa=u=>P.nazwa(kind,u);
  function pokaz(){
    const q=session.current;if(!q)return koniec();
    $("pow-nr").textContent="Pytanie "+(session.index+1)+" z 5";
    $("pow-badge").textContent=q.blad?"Twoja pomyłka":"Utrwalenie okolicy";
    $("pow-badge").classList.toggle("blad",q.blad);
    const progress=$("pow-progress");progress.replaceChildren();
    for(let i=0;i<5;i++){const w=document.createElement("i");const r=session.results[i];w.className=r?(r.trafione?"ok":"no"):i===session.index?"akt":"";progress.append(w);}
    $("pow-pytanie").textContent=kind==="powiat"?"Jaki powiat lub miasto na prawach powiatu zaznaczono?":"Jaką gminę zaznaczono?";
    svgRysuj($("pow-mapa"),q.context,q.id,.35);
    svgRysuj($("pow-locator"),powiaty,q.id.slice(0,4),2);
    const answers=$("pow-answers");answers.replaceChildren();$("pow-feedback").textContent="";$("pow-next").hidden=true;
    q.options.forEach(u=>{
      const b=document.createElement("button");b.type="button";b.dataset.k=u.k;b.textContent=nazwa(u);b.onclick=()=>odpowiedz(u.k);answers.append(b);
    });
    $("pow-pytanie").focus({preventScroll:true});
  }
  function odpowiedz(k){
    const r=session.answer(k,(kind,id,ok)=>P.odnotuj(localStorage,kind,id,ok,ZP.nauka()));if(!r)return;
    const a=$("pow-answers");
    for(const b of a.children){b.disabled=true;if(b.dataset.k===r.q.id)b.classList.add("right");else if(b.dataset.k===k)b.classList.add("wrong");else b.classList.add("fade");}
    $("pow-feedback").textContent=(r.trafione?"Dobrze! ":"Poprawna odpowiedź: ")+nazwa(r.q.unit)+"."+(r.saved?"":" Nie udało się zapisać tej odpowiedzi.");
    visualStreak=r.trafione?visualStreak+1:0;
    if(window.PB?.odpowiedz)PB.odpowiedz(r.trafione,visualStreak);
    else if(window.PB?.reakcja)PB.reakcja(r.trafione,r.trafione?"Tak jest!":"Jeszcze raz następnym razem.");
    const b=$("pow-next");b.textContent=session.index===4?"Zobacz wynik ›":"Dalej ›";b.hidden=false;b.focus({preventScroll:true});
  }
  $("pow-next").onclick=()=>{if(session?.next())pokaz();};
  function koniec(){
    $("pow-play").hidden=true;$("pow-summary").hidden=false;
    $("pow-total").textContent=session.score+" / 5";
    const results=session.results,ile=results.filter(r=>r.q.blad).length,ileOk=results.filter(r=>r.q.blad&&r.trafione).length;
    $("pow-summary-text").textContent="Twoje wcześniejsze pomyłki: "+ileOk+" z "+ile+" poprawnie. Reszta to utrwalenie okolicy."+ (results.some(r=>!r.saved)?" Część odpowiedzi nie została zapisana.":"");
    const list=$("pow-results");list.replaceChildren();for(const r of results){const li=document.createElement("li"),strong=document.createElement("strong"),small=document.createElement("small");strong.textContent=(r.trafione?"✓ ":"× ")+nazwa(r.q.unit);small.textContent=r.q.blad?"Twoja wcześniejsza pomyłka":"Utrwalenie okolicy";li.append(strong,small);list.append(li);}
    $("pow-summary").focus();if(window.Postep?.wyslij)Postep.wyslij().catch(()=>{});
  }
  $("pow-repeat").onclick=()=>location.reload();
  async function start(){
    if(!P.POPRAWNY_ID(kind,id)){komunikat("Wybierz powiat lub gminę ze statystyk.");return;}
    try{
      powiaty=await ZP.loadPowiaty();const lista=kind==="powiat"?powiaty:await ZP.loadGminy();
      const nauka=P.czytaj(localStorage),questions=P.plan({kind,id,lista,powiaty,nauka});
      if(questions.length!==5||questions.some(q=>q.options.length!==4)){komunikat("Nie ma zapisanej pomyłki dla tej jednostki lub brakuje aktualnych granic. Wybierz inne miejsce ze statystyk.");return;}
      visualStreak=0;session=P.session(questions);$("pow-info").hidden=true;$("pow-play").hidden=false;pokaz();
    }catch(_){komunikat("Nie udało się wczytać danych powtórki. Spróbuj ponownie ze statystyk.");}
  }
  ZP.fitViewport();ZP.registerSW();start();
})();
