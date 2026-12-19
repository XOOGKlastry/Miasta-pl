/* Przejście między mapapolski.com a grą PolskoZnawca: kulka rośnie od klikniętego miejsca i zasłania ekran,
   a po drugiej stronie zasłona otwiera się kołem. Ten sam plik jest w obu projektach (gra i mapa).
   Przejscie.do(adres, {x, y, kolor, ruch}) – zasłania ekran i przechodzi pod adres
   Druga strona odsłania się sama, jeśli przejście zaczęło się najwyżej kilka sekund wcześniej.
   Bez pamięci sesji, bez animacji albo przy innej domenie jest to zwykłe przejście pod adres. */
(function(root){
  const KLUCZ="pz-przejscie",WAZNE=12000;
  const KULKA='<svg viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="pzPr"><circle cx="50" cy="50" r="46"/></clipPath></defs><g clip-path="url(#pzPr)"><rect width="100" height="100" fill="#FFFDF6"/><rect x="-50" y="50" width="200" height="100" fill="#E23B3B"/></g><circle cx="50" cy="50" r="46" fill="none" stroke="#2B1D0E" stroke-width="3.6"/>'
    +[34,66].map(x=>'<ellipse cx="'+x+'" cy="40" rx="9.4" ry="12.4" fill="#fff" stroke="#2B1D0E" stroke-width="3"/><ellipse cx="'+(x+1.6)+'" cy="42.4" rx="5.4" ry="7.2" fill="#1D140A"/><circle cx="'+x+'" cy="39.4" r="2" fill="#fff"/>').join("")+'</svg>';
  const d=root.document;
  function zaslona(kolor){
    const z=d.createElement("div");z.id="pzPrzejscie";z.setAttribute("aria-hidden","true");
    z.style.cssText="position:fixed;inset:0;z-index:2147483000;overflow:hidden;pointer-events:all";
    // kolor i kulka to osobne warstwy: koło zasłony nie przycina kulki, która toczy się przed nim
    const t=d.createElement("div");t.style.cssText="position:absolute;inset:0;background:"+kolor;
    const k=d.createElement("div");k.style.cssText="position:absolute;left:50%;top:50%;width:132px;height:132px;margin:-66px 0 0 -66px";k.innerHTML=KULKA;
    z.append(t,k);return {z,k,t};
  }
  const prog=(x,y)=>Math.ceil(Math.hypot(Math.max(x,root.innerWidth-x),Math.max(y,root.innerHeight-y)))+4;
  // ruch(): czy wolno animować; mapa podmienia tę funkcję na swój przełącznik animacji
  const api={do:(a,o)=>idz(a,o),KULKA,ruch:()=>!(root.matchMedia&&root.matchMedia("(prefers-reduced-motion: reduce)").matches)};
  let trwa=false;
  function idz(adres,o){
    o=o||{};
    if(trwa)return;
    const kolor=o.kolor||"#7DB36B";
    if(o.ruch===false||!d.body.animate){root.location.href=adres;return;}
    trwa=true;
    const x=o.x??root.innerWidth/2,y=o.y??root.innerHeight/2,{z,k,t}=zaslona(kolor);
    d.body.appendChild(z);
    t.animate({clipPath:["circle(0px at "+x+"px "+y+"px)","circle("+prog(x,y)+"px at "+x+"px "+y+"px)"]},{duration:560,easing:"cubic-bezier(.6,0,.3,1)",fill:"forwards"});
    const ruch=k.animate([
      {transform:"translate("+(x-root.innerWidth/2)+"px,"+(y-root.innerHeight/2)+"px) scale(.16) rotate(-200deg)"},
      {transform:"translate(0,-26px) scale(1.06) rotate(8deg)",offset:.8},
      {transform:"translate(0,0) scale(1) rotate(0)"}],{duration:680,easing:"cubic-bezier(.3,.7,.3,1)",fill:"forwards"});
    let poszlo=false;
    const dalej=()=>{if(poszlo)return;poszlo=true;try{root.sessionStorage.setItem(KLUCZ,JSON.stringify({t:Date.now(),kolor}));}catch(e){}root.location.href=adres;};
    ruch.onfinish=dalej;setTimeout(dalej,900); // karta w tle może wstrzymać animację
  }
  // powrót przyciskiem „wstecz” pokazuje stronę z pamięci: zasłona nie może na niej zostać
  root.addEventListener("pageshow",e=>{if(e.persisted){trwa=false;const z=d.getElementById("pzPrzejscie");if(z)z.remove();}});

  function odslon(){
    let s=null;
    try{s=JSON.parse(root.sessionStorage.getItem(KLUCZ)||"null");root.sessionStorage.removeItem(KLUCZ);}catch(e){}
    if(!s||!(Date.now()-s.t<WAZNE)||!/^#[0-9a-f]{6}$/i.test(s.kolor||""))return;
    const {z,k,t}=zaslona(s.kolor);d.documentElement.appendChild(z);
    const koniec=()=>z.remove();
    const otworz=()=>{
      if(!z.animate)return koniec();
      k.animate([{transform:"scale(1)"},{transform:"translateY(8px) scale(1.12,.86)",offset:.25},{transform:"translateY(-34px) scale(1.05)",offset:.55},{transform:"scale(0) rotate(160deg)"}],{duration:620,easing:"ease-in-out",fill:"forwards"});
      // dziura w zasłonie: koło z ogromnym cieniem w kolorze zasłony
      setTimeout(()=>{
        const r=prog(root.innerWidth/2,root.innerHeight/2),o=d.createElement("div");
        o.style.cssText="position:absolute;left:50%;top:50%;border-radius:50%;width:0;height:0;transform:translate(-50%,-50%);box-shadow:0 0 0 "+(2*r)+"px "+s.kolor;
        t.remove();z.style.pointerEvents="none";z.insertBefore(o,k);
        const a=o.animate([{width:"0px",height:"0px"},{width:2*r+"px",height:2*r+"px"}],{duration:520,easing:"cubic-bezier(.6,0,.3,1)",fill:"forwards"});
        a.onfinish=koniec;
      },360);
      setTimeout(koniec,2500);
    };
    // czekamy, aż strona się narysuje, ale nie dłużej niż chwilę
    let raz=false;const start=()=>{if(raz)return;raz=true;root.requestAnimationFrame(()=>root.requestAnimationFrame(otworz));setTimeout(()=>{if(z.isConnected&&d.hidden)koniec();},1500);};
    if(d.readyState==="complete")start();else{root.addEventListener("load",start,{once:true});setTimeout(start,1800);}
  }
  // zwykłe odnośniki z atrybutem data-przejscie="#kolor"; Ctrl, środkowy przycisk i nowa karta działają normalnie
  d.addEventListener("click",e=>{
    const a=e.target.closest&&e.target.closest("a[data-przejscie]");
    if(!a||e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||a.target==="_blank"||root.top!==root)return;
    e.preventDefault();const r=a.getBoundingClientRect(),klaw=!e.clientX&&!e.clientY;
    idz(a.href,{x:klaw?r.left+r.width/2:e.clientX,y:klaw?r.top+r.height/2:e.clientY,kolor:a.dataset.przejscie||undefined,ruch:api.ruch()});
  });
  odslon();
  root.Przejscie=api;
})(window);
