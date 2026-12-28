/* Osobne wydanie gry na host statyczny; oryginalny GitHub Pages zostaje bez zmian.
   node narzedzia/buduj-gre.cjs --adres <HTTPS URL> --atlas <HTTPS URL> [--preview] [--do dist/gra] */
"use strict";
const fs=require("node:fs"),path=require("node:path");
const ROOT=path.join(__dirname,".."),STARA_GRA="https://xoogklastry.github.io/Miasta-pl",STARY_ATLAS="https://xoogklastry.github.io/plots";
const KATALOGI=new Set(["fakty","grafiki","herby","kluby","mapki","miejsca","podglad"]);
const EXT=/\.(?:html|css|js|json|topojson|geojson|svg|png|jpg|jpeg|webp|ico|webmanifest|woff2?|txt)$/i;
const TEKST=/\.(?:html|css|js|svg|webmanifest|txt)$/i;
const NIE=new Set(["admin.html","przeglad.html"]);
const MAX_FILE=25*1024*1024,MAX_FILES=20000;
function adres(v){const u=new URL(v);if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash||u.pathname!=="/")throw Error("Podaj samą domenę HTTPS, bez ścieżki, loginu i parametrów.");return u.origin;}
function publiczny(f){const [p,...rest]=f.split("/");if(!EXT.test(f)||f.split("/").some(x=>x.startsWith(".")))return false;return rest.length?KATALOGI.has(p):!NIE.has(p);}
function zamien(f,t,gra,atlas,preview=false){
 // Stary portal pozostaje możliwy na preview; profil gminy ma ten sam querystring po zmianie adresu.
 t=t.split(STARA_GRA+"/").join(gra+"/").split(STARY_ATLAS+"/").join(atlas+"/");
 t=t.split(STARA_GRA).join(gra).split(STARY_ATLAS).join(atlas);
 if(f==="wspolne.js")t=t.replace('href$="/plots/"','href="'+atlas+'/"');
 if(preview&&f.endsWith(".html"))t=t.replace(/<head(?:\s[^>]*)?>/i,m=>m+'<meta name="robots" content="noindex,nofollow">');
 return t;
}
function spis(dir,p=""){return fs.readdirSync(path.join(dir,p),{withFileTypes:true}).flatMap(e=>{
 const f=p?p+"/"+e.name:e.name;
 if(e.isDirectory())return p||KATALOGI.has(e.name)?spis(dir,f):[];
 return e.isFile()&&publiczny(f)?[f]:[];
 });}
function dodatki(gra,preview){return {
 "_headers":["/*","  X-Content-Type-Options: nosniff","  Referrer-Policy: strict-origin-when-cross-origin",...(preview?["  X-Robots-Tag: noindex, nofollow"]:[]),"/sw.js","  Cache-Control: no-cache","/manifest.webmanifest","  Cache-Control: no-cache",""].join("\n"),
 "robots.txt":preview?"User-agent: *\nDisallow: /\n":"User-agent: *\nDisallow: /logowanie.html\nDisallow: /profil.html\nDisallow: /admin.html\n",
 "_redirects":"/Miasta-pl/* /:splat 301\n/Miasta-pl / 301\n",
 "404.html":'<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Nie ma takiej strony – Polski Atlas: The Game</title></head><body style="font:18px/1.6 system-ui;background:#fff6e0;color:#3a2a14;max-width:36rem;margin:10vh auto;padding:24px"><h1>Nie ma takiej strony</h1><p>Wróć do <a href="'+gra+'/">planszy gry</a> albo <a href="'+gra+'/gry.html">wybierz grę</a>.</p></body></html>\n'
 };}
function buduj({gra,atlas,cel,preview=false,root=ROOT}){
 gra=adres(gra);atlas=atlas===STARY_ATLAS?atlas:adres(atlas);
 cel=path.resolve(cel);
 // Nigdy nie usuwaj istniejących plików spoza dedykowanego katalogu wydania.
 if(fs.existsSync(cel)&&fs.readdirSync(cel).length)throw Error("Folder wydania nie jest pusty. Wskaż nowy pusty katalog.");
 const pliki=spis(root),extra=dodatki(gra,preview);const names=new Set(pliki);
 if(pliki.length+Object.keys(extra).length>MAX_FILES)throw Error("Za dużo plików na bezpłatny hosting.");
 for(const f of pliki){if(fs.statSync(path.join(root,f)).size>MAX_FILE)throw Error("Plik przekracza 25 MiB: "+f);}
 const sw=fs.readFileSync(path.join(root,"sw.js"),"utf8"),assets=sw.split("const ASSETS = [")[1].split("];")[0];
 for(const m of assets.matchAll(/"\.\/([^"?]*)(?:\?[^"]*)?"/g)){if(m[1]&&!names.has(m[1]))throw Error("Brak zasobu offline: "+m[1]);}
 fs.mkdirSync(cel,{recursive:true});
 for(const f of pliki){const a=path.join(root,f),b=path.join(cel,f);fs.mkdirSync(path.dirname(b),{recursive:true});if(TEKST.test(f))fs.writeFileSync(b,zamien(f,fs.readFileSync(a,"utf8"),gra,atlas,preview));else fs.copyFileSync(a,b);}
 for(const [f,t] of Object.entries(extra))fs.writeFileSync(path.join(cel,f),t);
 return {pliki:pliki.length+Object.keys(extra).length,preview};
}
module.exports={buduj,zamien,publiczny,dodatki,adres,STARA_GRA,STARY_ATLAS};
if(require.main===module){
 const arg=(n,d)=>{const i=process.argv.indexOf("--"+n);return i>0?process.argv[i+1]:d;};
 try{const r=buduj({gra:arg("adres"),atlas:arg("atlas",STARY_ATLAS),cel:arg("do",path.join(ROOT,"dist","gra")),preview:process.argv.includes("--preview")});console.log(JSON.stringify(r));}catch(e){console.error(e.message);process.exitCode=1;}
}
