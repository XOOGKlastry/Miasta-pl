/* Podgląd gry: po najechaniu myszą albo wejściu klawiaturą na element z data-podglad="nazwa"
   obok pojawia się prawdziwy zrzut pytania z tej gry (podglad/<nazwa>.webp, robi je narzedzia/podglad.cjs).
   Na telefonie nic nie wyskakuje: tam kafelki mają zrzut na stałe. Podglad.przypnij(korzen) po dorysowaniu kafelków. */
window.Podglad=(function(){
 const W=248,H=458,ODSTEP=14;let okno=null,teraz=null,zegar=0;
 function styl(){
  if(document.getElementById("podglad-styl"))return;const s=document.createElement("style");s.id="podglad-styl";
  s.textContent=".podglad{position:fixed;z-index:9000;width:"+W+"px;height:"+H+"px;box-sizing:border-box;border:4px solid #3A2A14;border-radius:26px;overflow:hidden;background:#7DB36B;box-shadow:0 18px 44px rgba(30,20,5,.38);pointer-events:none;opacity:0;translate:0 8px;transition:opacity .16s,translate .2s cubic-bezier(.3,1.2,.4,1)}"
   +".podglad.jest{opacity:1;translate:0 0}.podglad img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 0}"
   +"@media (prefers-reduced-motion:reduce){.podglad{transition:none;translate:0 0}}";
  document.head.appendChild(s);
 }
 // miejsce obok kafelka: z prawej, z lewej, a gdy brak miejsca, nad albo pod nim
 function miejsce(r,w,h){
  const x=r.right+ODSTEP+W<=w-8?r.right+ODSTEP:r.left-ODSTEP-W>=8?r.left-ODSTEP-W:Math.max(8,Math.min(w-W-8,r.left+r.width/2-W/2));
  return [x,Math.max(8,Math.min(h-H-8,r.top+r.height/2-H/2))];
 }
 function pokaz(el){
  if(teraz===el)return;schowaj();teraz=el;styl();
  const img=new Image();img.alt="";img.src="podglad/"+el.dataset.podglad+".webp?v=1";
  const o=document.createElement("div");o.className="podglad";o.setAttribute("aria-hidden","true");o.appendChild(img);
  const wstaw=()=>{if(teraz!==el||!el.isConnected)return;const [x,y]=miejsce(el.getBoundingClientRect(),innerWidth,innerHeight);o.style.left=x+"px";o.style.top=y+"px";document.body.appendChild(o);okno=o;void o.offsetWidth;o.classList.add("jest");};
  img.decode?img.decode().then(wstaw,()=>{}):img.onload=wstaw;
 }
 function schowaj(){clearTimeout(zegar);teraz=null;if(okno){okno.remove();okno=null;}}
 function przypnij(korzen){
  if(!matchMedia("(hover:hover) and (pointer:fine)").matches||innerHeight<H+16)return;
  korzen.querySelectorAll("[data-podglad]:not([data-podglad-ok])").forEach(el=>{
   el.dataset.podgladOk="1";
   el.addEventListener("pointerenter",e=>{if(e.pointerType!=="mouse")return;clearTimeout(zegar);zegar=setTimeout(()=>pokaz(el),teraz?0:90);});
   el.addEventListener("pointerleave",schowaj);
   el.addEventListener("focus",()=>{if(el.matches(":focus-visible"))pokaz(el);});el.addEventListener("blur",schowaj);el.addEventListener("click",schowaj);
  });
 }
 addEventListener("scroll",schowaj,{capture:true,passive:true});addEventListener("keydown",e=>{if(e.key==="Escape")schowaj();});
 return {przypnij,schowaj,miejsce};
})();
