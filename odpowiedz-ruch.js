/* Krótka, jednorazowa oprawa odpowiedzi. Nie dotyka punktów, nagród ani losowania pytań. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  if(root)root.ZPOdpowiedzRuch=api;
})(typeof window==="object"?window:null,()=>{
  "use strict";
  function ogranicz(){
    return typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function animujSciezke(path,klasa){
    if(!path||!path.setAttribute||!path.classList)return false;
    path.setAttribute("pathLength","1");
    path.classList.add(klasa);
    return true;
  }
  function wyczyscKontur(svg){
    if(!svg)return;
    svg.querySelectorAll(".zp-kontur-wynik").forEach(e=>e.remove());
  }
  function kontur(svg,trafiony){
    if(!svg)return false;
    wyczyscKontur(svg);
    const oryginal=svg.querySelector(".obrys");
    if(!oryginal)return false;
    const d=oryginal.getAttribute("d");
    if(!d)return false;
    const p=oryginal.cloneNode(false);
    // Zachowaj dokładną geometrię (w tym wyspy i dziury), ale nie zmieniaj oryginału.
    p.setAttribute("class","zp-kontur-wynik "+(trafiony?"zp-kontur-ok":"zp-kontur-poznaj"));
    p.setAttribute("fill","none");
    p.setAttribute("aria-hidden","true");
    p.setAttribute("pointer-events","none");
    animujSciezke(p,"zp-rysowana");
    svg.appendChild(p);
    return true;
  }
  function linia(layer){
    // Leaflet SVG aktualizuje d podczas zoomu. pathLength=1 normalizuje kreskę po zmianie skali.
    return animujSciezke(layer?.getElement?.(),"zp-rysowana");
  }
  function odleglosc(km){
    if(!Number.isFinite(km)||km<0)return "–";
    if(km===0)return "0 m";
    if(km<.1)return "< 100 m";
    if(km<1)return Math.round(km*10)*100+" m";
    if(km<10)return km.toFixed(1).replace(".",",")+" km";
    return Math.round(km)+" km";
  }
  function kadr(map,bounds,opts={}){
    map.stop?.();
    if(ogranicz())map.fitBounds(bounds,{...opts,animate:false});
    else map.flyToBounds(bounds,opts);
  }
  return {ogranicz,animujSciezke,wyczyscKontur,kontur,linia,odleglosc,kadr};
});
