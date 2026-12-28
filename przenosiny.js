/* Sprawdzenie gotowości do zmiany urządzenia/adresu.
   Nie przenosi sesji, sekretu gościa, pliku lokalnego ani pieniędzy.
   Potwierdza wyłącznie stan gry objęty zwykłą synchronizacją na koncie. */
(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.Przenosiny=api;
})(typeof window!=="undefined"?window:null,()=>{
  const obiekt=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
  const konto=s=>s?.user?.id||"";
  function identyczne(a,b){
    if(!obiekt(a)||!obiekt(b))return false;
    const k=Object.keys(a);
    return k.length===Object.keys(b).length&&k.every(i=>Object.prototype.hasOwnProperty.call(b,i)&&typeof a[i]==="string"&&a[i]===b[i]);
  }
  // Postep.zapisany celowo pomija bardzo duże wartości. Nie dajemy wtedy zielonego światła.
  function duzyZapis(postep,storage){
    for(let i=0;i<storage.length;i++){
      const k=storage.key(i);
      if(postep.nalezy(k)&&(storage.getItem(k)?.length||0)>=400000)return true;
    }
    return false;
  }
  function brak(powod){return {ok:false,powod};}
  async function potwierdz(online,postep,storage){
    try{
      const start=konto(await online.session());
      if(!start)return brak("konto");
      const st0=postep.stan();
      if(st0.konto&&st0.konto!==start)return brak("inne-konto");
      if(duzyZapis(postep,storage))return brak("za-duzy");
      // To normalny, jawnie uruchomiony zapis. Nie importujemy żadnych danych z pliku.
      await postep.synchronizuj();
      const koniec=konto(await online.session());
      if(koniec!==start)return brak("konto");
      const z=await online.postep.pobierz();
      const st=postep.stan();
      if(konto(await online.session())!==start||st.konto!==start)return brak("konto");
      if(duzyZapis(postep,storage))return brak("za-duzy");
      if(!z||!Number.isInteger(z.wersja)||z.wersja<=0||st.wersja!==z.wersja||!identyczne(postep.zapisany(),z.dane))return brak("niezgodny");
      return {ok:true};
    }catch(e){return brak("polaczenie");}
  }
  const TEKST={
    konto:"Nie potwierdzono sesji. Zaloguj się do swojego konta ponownie na tym adresie.",
    "inne-konto":"Na tym urządzeniu zapis dotyczy innego konta. Nie uruchomiono dodatkowej synchronizacji. Sprawdź konto przed zmianą adresu.",
    "za-duzy":"Część postępu przekracza limit zapisu. Nie zmieniaj jeszcze adresu; skontaktuj się z pomocą.",
    niezgodny:"Nie udało się potwierdzić identycznego stanu na serwerze. Zostań na tym adresie i spróbuj ponownie.",
    polaczenie:"Nie udało się sprawdzić zapisu na serwerze. Zostań na tym adresie i spróbuj po odzyskaniu połączenia."
  };
  function komunikat(w){
    return w.ok?"Potwierdzono zapis synchronizowanego postępu na tym koncie (karty, gwiazdki i rekordy). Na nowym adresie sprawdź go oraz ranking, Podbój, wygląd maskotki i ustawienia.":TEKST[w.powod]||TEKST.polaczenie;
  }
  return {identyczne,potwierdz,komunikat};
});
