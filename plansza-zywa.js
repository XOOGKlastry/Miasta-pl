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
  // Pozycje dobrane po obejrzeniu oryginalnych ilustracji. Każdy panel ma
  // własny charakter; tło nadal jest statyczną ilustracją, a nie mapą przebiegu tras.
  // Pociąg jest miniaturową scenką na namalowanym dalekim moście, nie geometrią kolei.
  const MOTYWY={
    "zachodniopomorskie":[["latarnia",45.7,3.8],["fala",19,38],["fala",15,50],["mewa",10,5],["oblok",17,1.8]],
    "pomorskie":[["latarnia",30,1.4],["fala",15,36],["fala",23,48],["mewa",10,4],["oblok",60,1.3]],
    "warminsko-mazurskie":[["woda",20,31],["woda",15,52],["woda",27,63],["ptaki",21,3.2]],
    "podlaskie":[["woda",18,42],["woda",20,81],["mota",16,59],["ptaki",22,2.4]],
    "mazowieckie":[["woda",28,13],["woda",23,36],["mota",15,71],["pociag",25,6.6],["oblok",45,1.3]],
    "kujawsko-pomorskie":[["woda",20,43],["woda",21,15],["mota",13,72],["oblok",12,1.3]],
    "wielkopolskie":[["woda",12,24],["woda",22,35],["mota",15,78],["oblok",20,2]],
    "lubuskie":[["woda",22,36],["mota",15,70],["platki",84,78],["ptaki",28,2.6]],
    "dolnoslaskie":[["woda",17,63],["woda",13,76],["mota",86,88],["oblok",29,1.6],["ptaki",17,4]],
    "opolskie":[["woda",33,21],["mota",16,56],["platki",84,84],["dym",13.6,34.1],["oblok",26,1.4]],
    "slaskie":[["mota",14,78],["mota",85,93],["oblok",53,1.5],["ptaki",75,3.3]],
    "lodzkie":[["platki",15,78],["mota",82,68],["woda",86,43],["oblok",18,1.1]],
    "swietokrzyskie":[["mota",19,60],["platki",85,80],["mota",14,27],["oblok",19,1.6],["ptaki",29,4]],
    "lubelskie":[["platki",87,14],["pszczola",21,75],["pszczola",38,74],["mota",16,86],["oblok",21,1.2]],
    "podkarpackie":[["woda",17,25],["woda",11,30],["mota",14,85],["oblok",26,1.8],["ptaki",30,4.5]],
    "malopolskie":[["mota",14,81],["platki",18,92],["mota",84,69],["oblok",27,1.8],["ptaki",14,4.2]]
  };
  const KSZTALT={
    latarnia:'<span class="pz-swiatlo"></span>',woda:'<span></span><span></span><span></span>',
    mota:'<span></span><span></span><span></span>',dym:'<span></span><span></span><span></span>',
    platki:'<span></span><span></span><span></span>',
    fala:'<svg viewBox="0 0 90 44" aria-hidden="true"><path d="M4 13Q18 7 28 11T50 12 82 8M9 29Q23 22 38 25T62 25 86 21" stroke="#fffdf0" stroke-width="2.1" stroke-linecap="round" fill="none"/><path d="M22 18Q38 14 54 18" stroke="#c6eeea" stroke-width="1.2" stroke-linecap="round" fill="none"/></svg>',
    oblok:'<svg viewBox="0 0 110 38" aria-hidden="true"><path d="M7 25C8 18 18 15 26 18 30 5 54 2 65 15 73 9 91 13 96 23 111 21 112 32 99 34H13C1 34 0 28 7 25Z" fill="#fffdf0"/></svg>',
    pociag:'<svg viewBox="0 0 96 17" aria-hidden="true"><g stroke="#344b53" stroke-width=".7"><rect x="3" y="4" width="26" height="10" rx="1.6" fill="#b5c5c6"/><rect x="31" y="4" width="27" height="10" rx="1.6" fill="#b5c5c6"/><path d="M60 4h23q6 0 10 7v3H60Z" fill="#d5dedb"/><path d="M4 11h88" stroke="#a74c42" stroke-width="2"/><g fill="#526e7c" stroke="none"><path d="M7 6h5v3H7zm8 0h5v3h-5zm8 0h4v3h-4zm12 0h5v3h-5zm8 0h5v3h-5zm8 0h5v3h-5zm13 0h6v3h-6zm9 0h7v3h-7zm9 0 5 3h-5z"/></g><path d="M7 15h18m12 0h17m10 0h24" stroke="#26363c" stroke-width="1.8" stroke-linecap="round"/></g></svg>',
    pszczola:'<svg viewBox="0 0 24 18" aria-hidden="true"><g class="pz-skrzydelka" fill="#fff8df" stroke="#848c7d" stroke-width=".5"><ellipse cx="10" cy="4" rx="4" ry="2.8" transform="rotate(-22 10 4)"/><ellipse cx="17" cy="4" rx="4" ry="2.8" transform="rotate(22 17 4)"/></g><ellipse cx="12" cy="10" rx="7.5" ry="4.7" fill="#e6b44d" stroke="#604b30" stroke-width="1"/><path d="M9 6v8M14 6v8" stroke="#604b30" stroke-width="2.1"/><circle cx="19" cy="10" r="3" fill="#604b30"/></svg>',
    mewa:'<svg viewBox="0 0 38 14" aria-hidden="true"><path fill="none" stroke="#475c63" stroke-width="2.1" stroke-linecap="round" d="M2 4Q13 1 19 9 25 1 36 4"/></svg>',
    ptaki:'<svg viewBox="0 0 70 28" aria-hidden="true"><g fill="none" stroke="#4f5d61" stroke-width="1.8" stroke-linecap="round"><path d="M2 16q6-6 13 2 5-7 12-4M23 3q5-4 9 2 5-6 10-3M48 13q5-5 10 2 4-6 10-3"/></g></svg>'
  };
  function dekoracje(region){
    const m=Object.hasOwn(MOTYWY,region)?MOTYWY[region]:[];
    return '<div class="pz-zywa" aria-hidden="true">'+m.map(([typ,x,y],i)=>'<span class="pz-ruch pz-'+typ+'" style="left:'+x+'%;top:'+y+'%;--pz-delay:-'+(i*2.35).toFixed(2)+'s">'+KSZTALT[typ]+'</span>').join("")+'</div>';
  }
  function stanStrony(){if(root.document?.body)root.document.body.classList.toggle("pz-board-hidden",!!root.document.hidden);}
  if(root.document){root.document.addEventListener("visibilitychange",stanStrony);stanStrony();}
  root.PlanszaZywa={ikona,dekoracje,MOTYWY};
})(typeof window!=="undefined"?window:globalThis);
