/* Drobne animowane akcenty na istniejących malowanych planszach.
   Pozycje procentowe odnoszą się do rzeczywistych ilustracji w grafiki/plansza.
   Nie przysłaniają ścieżki, nie zmieniają położenia pól ani reguł gry. */
(function(root){
  const WSPOLNE={lancuch:"chain",ciemno:"cards",flame:"flame",star:"star",lock:"lock",check:"check"};
  const WLASNE={ksztalt:"puzzle",mapa:"pin","star-empty":"star-empty",passport:"passport",boss:"crown"};
  function ikona(id){
    const obj=Object.hasOwn(WSPOLNE,id)?["stat-icons.svg?v=1",WSPOLNE[id]]:Object.hasOwn(WLASNE,id)?["plansza-ikony.svg?v=1",WLASNE[id]]:null;
    return obj?'<svg class="pz-board-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="'+obj.join("#")+'"/></svg>':"";
  }
  // Lampy, blaski wody, motywy wiatru na łąkach i dym nad namalowanym kominem.
  // Koordynaty zostały dobrane na 16 oryginalnych planszach, niezależnie od rozdzielczości.
  const MOTYWY={
    "zachodniopomorskie":[["latarnia",45.7,3.8],["woda",21,36],["woda",15,50],["zagiel",10,12]],
    "pomorskie":[["latarnia",30,1.4],["woda",15,36],["woda",23,48],["mewa",10,5]],
    "warminsko-mazurskie":[["woda",20,31],["woda",15,52],["woda",27,63]],
    "podlaskie":[["woda",18,42],["woda",20,81],["mota",16,59]],
    "mazowieckie":[["woda",18,25],["woda",12,38],["mota",15,71]],
    "kujawsko-pomorskie":[["woda",20,43],["woda",21,15],["mota",13,72]],
    "wielkopolskie":[["woda",12,24],["woda",22,35],["mota",15,78]],
    "lubuskie":[["woda",22,36],["mota",15,70],["mota",84,78]],
    "dolnoslaskie":[["woda",17,63],["woda",13,76],["mota",86,88]],
    "opolskie":[["woda",33,21],["mota",16,56],["mota",84,84]],
    "slaskie":[["dym",8,1.5],["mota",14,78],["mota",85,93]],
    "lodzkie":[["mota",15,78],["mota",82,68],["woda",86,43]],
    "swietokrzyskie":[["mota",19,60],["mota",85,80],["mota",14,27]],
    "lubelskie":[["mota",12,38],["mota",84,60],["mota",16,86]],
    "podkarpackie":[["woda",17,25],["woda",11,30],["mota",14,85]],
    "malopolskie":[["woda",17,28],["mota",14,81],["mota",84,69]]
  };
  const KSZTALT={
    latarnia:'<span class="pz-swiatlo"></span>',woda:'<span></span><span></span><span></span>',
    mota:'<span></span><span></span><span></span>',dym:'<span></span><span></span><span></span>',
    zagiel:'<svg viewBox="0 0 36 42" aria-hidden="true"><path d="M17 3 3 31h14Zm3 6 13 22H20Z" fill="#fff9e6" stroke="#b2bdc1" stroke-width=".6"/><path d="M2 32h32l-7 6H8Z" fill="#986744" stroke="#705745" stroke-width=".7"/><path d="M19 3v30" stroke="#836346" stroke-width="1.1"/></svg>',
    mewa:'<svg viewBox="0 0 38 14" aria-hidden="true"><path fill="none" stroke="#475c63" stroke-width="2.1" stroke-linecap="round" d="M2 4Q13 1 19 9 25 1 36 4"/></svg>'
  };
  function dekoracje(region){
    const m=Object.hasOwn(MOTYWY,region)?MOTYWY[region]:[];
    return '<div class="pz-zywa" aria-hidden="true">'+m.map(([typ,x,y],i)=>'<span class="pz-ruch pz-'+typ+'" style="left:'+x+'%;top:'+y+'%;--pz-delay:-'+(i*2.35).toFixed(2)+'s">'+KSZTALT[typ]+'</span>').join("")+'</div>';
  }
  function stanStrony(){if(root.document?.body)root.document.body.classList.toggle("pz-board-hidden",!!root.document.hidden);}
  if(root.document){root.document.addEventListener("visibilitychange",stanStrony);stanStrony();}
  root.PlanszaZywa={ikona,dekoracje,MOTYWY};
})(typeof window!=="undefined"?window:globalThis);
