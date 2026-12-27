/* Instalacja aplikacji z przeglądarki: na Androidzie i komputerze systemowe okno instalacji,
   na iPhonie krótka instrukcja (Safari nie pozwala wywołać instalacji z kodu).
   Przeglądarka wbudowana w Facebooka, Messengera czy Instagrama nie umie instalować ani logować przez Google:
   tam prowadzimy do Chrome albo Safari. */
window.Instaluj=(function(){
  let odlozone=null;const sluchacze=[];
  window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();odlozone=e;try{localStorage.removeItem("zainstalowana");}catch(x){}sluchacze.forEach(f=>f());});
  window.addEventListener("appinstalled",()=>{odlozone=null;try{localStorage.setItem("zainstalowana","1");}catch(x){}sluchacze.forEach(f=>f());});
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!window.MSStream;
  const ua=navigator.userAgent,android=/android/i.test(ua);
  const wbudowana=/FBAN|FBAV|FB_IAB|Instagram|Messenger|TikTok|musical_ly|Snapchat|LinkedInApp|GSA\//i.test(ua)||(android&&/; wv\)/.test(ua));
  const wChrome=()=>"intent://"+location.host+location.pathname+location.search+"#Intent;scheme=https;package=com.android.chrome;end";
  const display=m=>!!window.matchMedia&&window.matchMedia("(display-mode: "+m+")").matches;
  const pelny=()=>!!document.fullscreenElement;
  // Tryb bieżącego okna nie jest dowodem instalacji na urządzeniu.
  function zainstalowana(){return display("standalone")||navigator.standalone===true;}
  function pamiecInstalacji(){try{return localStorage.getItem("zainstalowana")==="1";}catch(e){return false;}}
  const widokAplikacji=()=>zainstalowana()||display("fullscreen")||pelny();
  function mozna(){return !widokAplikacji()&&(!!odlozone||ios||wbudowana);}
  function status(){
    if(pelny()||display("fullscreen"))return {tytul:"Tryb pełnoekranowy",opis:"Dłuższa gra bez paska przeglądarki: uruchamiaj ikonę Atlas Game."};
    if(zainstalowana())return {tytul:"Tryb aplikacji",opis:"Widzisz pasek adresu? Otwórz osobno ikonę Atlas Game."};
    if(pamiecInstalacji()&&!odlozone)return {tytul:"Otwórz z ekranu telefonu",opis:"Gra była instalowana. Odszukaj ikonę Atlas Game."};
    if(wbudowana)return {tytul:android?"Otwórz w Chrome":"Otwórz w Safari",opis:"Przeglądarka wewnętrzna może pozostawić pasek adresu."};
    return {tytul:"Zainstaluj aplikację",opis:"Ikona na ekranie telefonu, działa też bez internetu."};
  }
  function mozePelny(){return typeof document.documentElement.requestFullscreen==="function"&&document.fullscreenEnabled!==false;}
  function informacjaPelny(){return {tytul:pelny()?"Wyjdź z pełnego ekranu":display("fullscreen")?"Pełny ekran – informacje":"Pełny ekran",opis:pelny()?"Przywróć standardowy widok":display("fullscreen")?"Okno jest w trybie pełnoekranowym":mozePelny()?"Ukryj pasek przeglądarki na tym ekranie":"Jak grać bez paska przeglądarki"};}
  function okno(html){
    const o=document.createElement("div");
    o.style.cssText="position:fixed;inset:0;z-index:5000;background:rgba(40,28,10,.6);display:flex;align-items:flex-end;justify-content:center;padding:12px";
    o.innerHTML='<div style="width:100%;max-width:520px;background:#FFF6E0;color:#3A2A14;border:4px solid #3A2A14;border-radius:18px;box-shadow:0 6px 0 #3A2A14;padding:18px;font-family:Rubik,RubikZ,system-ui,sans-serif">'+html
      +'<button style="margin-top:12px;width:100%;min-height:50px;border:4px solid #3A2A14;border-radius:14px;background:#F5B82E;font:700 16px Rubik,RubikZ,sans-serif;box-shadow:0 5px 0 #3A2A14">Rozumiem</button></div>';
    o.onclick=e=>{if(e.target===o||e.target.tagName==="BUTTON")o.remove();};
    document.body.appendChild(o);
  }
  function pomocPelny(){
    const link=android?'<p style="margin:12px 0 0"><a href="'+wChrome().replace(/&/g,"&amp;").replace(/"/g,"&quot;")+'" style="display:grid;place-items:center;min-height:44px;border:3px solid #3A2A14;border-radius:12px;background:#fff;color:#3A2A14;font-weight:700;text-decoration:none">Otwórz w Chrome</a></p>':'';
    okno('<b style="font-size:20px">Gra bez paska przeglądarki</b><p style="margin:8px 0;line-height:1.5;font-size:15px">Najpewniejszy sposób: zamknij podgląd strony i uruchom <b>Atlas Game</b> z jego własnej ikony na ekranie telefonu, a nie z linku w innej aplikacji lub mapie.</p><p style="font-size:14px;line-height:1.5">Jeżeli ikony nie ma, otwórz stronę gry w '+(ios?'Safari':'Chrome')+' i wybierz w menu instalację lub dodanie do ekranu głównego. Niektóre przeglądarki nie pozwalają stronie ukryć swojego paska; pełny ekran w przeglądarce może skończyć się po przejściu do następnej strony.</p>'+link);
  }
  async function przelaczPelnyEkran(){
    try{
      if(pelny()){await document.exitFullscreen();return true;}
      if(!display("fullscreen")&&mozePelny()){await document.documentElement.requestFullscreen();return true;}
    }catch(e){}
    pomocPelny();return false;
  }
  async function zainstaluj(){
    if(odlozone){odlozone.prompt();const w=await odlozone.userChoice.catch(()=>null);odlozone=null;sluchacze.forEach(f=>f());return w&&w.outcome==="accepted";}
    if(zainstalowana()||display("fullscreen")||pamiecInstalacji()){pomocPelny();return false;}
    if(wbudowana){okno(android
      ?'<b style="font-size:20px">Otwórz grę w Chrome</b><p style="margin:8px 0 12px;line-height:1.5;font-size:15px">Ta strona jest otwarta wewnątrz innej aplikacji, a ona nie pozwala instalować gier.</p><a href="'+wChrome().replace(/&/g,"&amp;").replace(/"/g,"&quot;")+'" style="display:grid;place-items:center;min-height:50px;border:4px solid #3A2A14;border-radius:14px;background:#fff;color:#3A2A14;font-weight:700;text-decoration:none">Otwórz w Chrome</a>'
      :'<b style="font-size:20px">Otwórz grę w Safari</b><p style="margin:8px 0 0;line-height:1.5;font-size:15px">Ta strona jest otwarta wewnątrz innej aplikacji. Stuknij <b>⋯</b> albo ikonę kompasu i wybierz <b>„Otwórz w Safari”</b>, a potem zainstaluj grę.</p>');return false;}
    if(ios){okno('<b style="font-size:20px">Zainstaluj na iPhonie</b><ol style="margin:10px 0 0;padding-left:20px;line-height:1.6;font-size:15px"><li>Otwórz grę w <b>Safari</b>.</li><li>Stuknij <b>Udostępnij</b> (kwadrat ze strzałką w górę) na dole ekranu.</li><li>Wybierz <b>„Do ekranu początkowego”</b> i stuknij <b>„Dodaj”</b>.</li></ol>');return false;}
    okno('<b style="font-size:20px">Zainstaluj aplikację</b><p style="margin:8px 0 0;line-height:1.5;font-size:15px">W menu przeglądarki (⋮ albo ikona instalacji na pasku adresu) wybierz <b>„Zainstaluj aplikację”</b> albo <b>„Dodaj do ekranu głównego”</b>.</p><p style="margin:8px 0 0;line-height:1.5;font-size:14px">Nie ma takiej pozycji? Gra jest już zainstalowana (poszukaj ikony z kulką) albo przeglądarka tego nie umie. Wtedy otwórz stronę w <b>Chrome</b>.</p>');
    return false;
  }
  function naZmiane(f){sluchacze.push(f);}
  const zmiana=()=>sluchacze.forEach(f=>f());
  document.addEventListener("fullscreenchange",zmiana);
  if(window.matchMedia)for(const m of ["standalone","fullscreen","browser","minimal-ui"]){const q=window.matchMedia("(display-mode: "+m+")");if(q.addEventListener)q.addEventListener("change",zmiana);else if(q.addListener)q.addListener(zmiana);}
  function headerPelny(){
    const row=document.querySelector("header.pa-common-header .pa-context-row");if(!row)return;
    let b=row.querySelector(".pa-pelny-ekran");
    // Nie polegamy na samym standalone: na Androidzie może istnieć pasek systemowy albo podgląd PWA.
    const visible=pelny()||!display("fullscreen");
    if(!visible){if(b)b.remove();return;}
    if(!b){b=document.createElement("button");b.type="button";b.className="pa-pelny-ekran";
      b.style.cssText="flex:0 0 34px;width:34px;height:34px;min-width:34px;padding:4px;display:grid;place-items:center;box-sizing:border-box;border:2px solid #5B4830;border-radius:8px;color:#3A2A14;background:#FFF6E0;cursor:pointer;touch-action:manipulation";
      b.addEventListener("click",()=>przelaczPelnyEkran());row.appendChild(b);
    }
    const label=pelny()?"Wyjdź z pełnego ekranu":mozePelny()?"Włącz pełny ekran":"Jak grać na pełnym ekranie";b.title=label;b.setAttribute("aria-label",label);
    b.innerHTML='<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="'+(pelny()?"M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5":"M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5")+'"/></svg>';
  }
  naZmiane(headerPelny);if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",headerPelny,{once:true});else headerPelny();
  return {mozna,zainstaluj,zainstalowana,naZmiane,ios,wbudowana,android,wChrome,status,pelny,widokAplikacji,mozePelny,informacjaPelny,przelaczPelnyEkran};
})();
