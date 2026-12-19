/* Wskaźniki gmin z mapapolski.com (plik mapa-dane.json, buduje go narzedzia/dane_mapapolski.py).
   MapaDane.zaladuj()            – wczytuje plik raz, zwraca {wskazniki, dzialy, zbudowano}
   MapaDane.gmina(kod)           – lista {w, v} wskaźników gminy, które mają wartość
   MapaDane.tekst(w, v)          – wartość z jednostką, np. „8 962 zł”
   MapaDane.zrodlo(w)            – krótka nazwa źródła z rokiem, np. „IMGW-PIB, 2025”
   MapaDane.adres(kod)           – adres gminy na mapie */
(function(root){
  // jedyne miejsce z adresem mapy: po przeprowadzce na mapapolski.com wystarczy zmienić tę linię
  const MAPA="https://xoogklastry.github.io/plots/mapapolski/";
  let D=null,obiet=null;
  function zaladuj(){
    if(!obiet)obiet=fetch("mapa-dane.json").then(r=>{if(!r.ok)throw Error("Nie udało się wczytać danych z mapy");return r.json();}).then(przyjmij).catch(e=>{obiet=null;throw e;});
    return obiet;
  }
  function przyjmij(j){
    if(!j||j.wersja!==1||!Array.isArray(j.gminy)||!Array.isArray(j.wskazniki))throw Error("Nieobsługiwany plik danych z mapy");
    D={...j,nr:new Map(j.gminy.map((k,i)=>[k,i]))};return D;
  }
  const wartosc=(w,kod)=>{const i=D.nr.get(kod);return i===undefined?null:w.v[i]??null;};
  const gmina=kod=>D.wskazniki.map(w=>({w,v:wartosc(w,kod)})).filter(x=>x.v!==null);
  function tekst(w,v){
    if(v===null||v===undefined)return "brak danych";
    const l=Number(v).toLocaleString("pl-PL",{maximumFractionDigits:w.m,useGrouping:"always"});
    const znak=w.k==="ludnosc_zmiana_1995"&&v>0?"+":"";
    return znak+l+(w.j==="szt."?"":w.j==="%"?"%":" "+(w.j==="lat"&&w.m===0?odmien(v,"rok","lata","lat"):w.j==="dni"&&v===1?"dzień":w.j));
  }
  // 1 rok, 2 lata, 5 lat, 12 lat, 22 lata
  function odmien(n,jeden,kilka,duzo){n=Math.abs(n);const d=n%10,s=n%100;return n===1?jeden:d>=2&&d<=4&&(s<12||s>14)?kilka:duzo;}
  const zrodlo=w=>String(w.zrodlo).replace(/^© /,"").split(/[,(;]| – /)[0].trim()+", "+w.rok;
  const adres=kod=>MAPA+(kod?"?q="+encodeURIComponent(kod)+"&tab=przeglad":"");

  /* „Więcej czy mniej?”: miejsce każdej gminy w kolejności wskaźnika (0–1, remisy razem), żeby trudność nie zależała od jednostki */
  function pozycje(w,lista){
    const z=lista.map(g=>({g,v:wartosc(w,g.k)})).filter(x=>x.v!==null).sort((a,b)=>a.v-b.v),m=new Map();
    for(let i=0;i<z.length;){let j=i+1;while(j<z.length&&z[j].v===z[i].v)j++;for(let t=i;t<j;t++)m.set(z[t].g.k,(i+j-1)/2/Math.max(1,z.length-1));i=j;}
    return m;
  }
  // im dłuższa seria, tym bliżej siebie leżą obie gminy
  const pasmo=seria=>seria<4?[.35,1]:seria<9?[.2,.6]:seria<15?[.1,.35]:[.04,.2];
  /* rywal dla gminy a: różna wartość i odległość w paśmie trudności; gdy nikogo nie ma, dowolna gmina z inną wartością */
  function rywal(w,a,lista,uzyte,seria,poz,losuj){
    const va=wartosc(w,a.k);if(va===null)return null;
    const pa=poz.get(a.k),[lo,hi]=pasmo(seria);
    // dane są zaokrąglone do dokładności wskaźnika, więc różna liczba to zawsze różny napis na karcie
    const inne=lista.filter(g=>g!==a&&!uzyte.has(g.k)&&poz.has(g.k)&&wartosc(w,g.k)!==va);
    const bliskie=inne.filter(g=>{const d=Math.abs(poz.get(g.k)-pa);return d>=lo&&d<=hi;});
    const pula=bliskie.length?bliskie:inne;
    return pula.length?pula[Math.floor((losuj||Math.random)()*pula.length)]:null;
  }
  root.MapaDane={zaladuj,przyjmij,wartosc,gmina,tekst,zrodlo,adres,odmien,pozycje,rywal,MAPA};
})(typeof window!=="undefined"?window:globalThis);
