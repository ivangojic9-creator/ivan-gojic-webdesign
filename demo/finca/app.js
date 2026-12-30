/* Finca Sa Miravell, Musterobjekt. Kein Fremdcode. */
(function(){
"use strict";
var $=function(id){return document.getElementById(id)};
var wurzel=document.documentElement;

/* ---------- Gäste: ein Wert für Grundriss und Anfrage ---------- */
var gaeste=6;
var WORT={2:"Zu zweit",3:"Zu dritt",4:"Zu viert",5:"Zu fünft",6:"Zu sechst",7:"Zu siebt",8:"Zu acht"};
var BELEGT={2:{1:2},3:{1:2,3:1},4:{1:2,2:2},5:{1:2,2:2,3:1},6:{1:2,2:2,3:2},7:{1:2,2:2,3:2,4:1},8:{1:2,2:2,3:2,4:2}};
function satz(n){
  var z=Object.keys(BELEGT[n]).length;
  if(n===8) return "Zu acht ist jedes der acht Betten belegt, in vier Schlafzimmern.";
  if(n===7) return "Zu siebt belegen Sie alle vier Schlafzimmer, ein Bett bleibt frei.";
  var zahl={1:"ein",2:"zwei",3:"drei"}[z], frei=4-z;
  return WORT[n]+" belegen Sie "+zahl+" Schlafzimmer, "+(frei===1?"eines bleibt frei.":({2:"zwei",3:"drei"}[frei])+" bleiben frei.");
}
function zeigeGaeste(){
  var b=BELEGT[gaeste], gez={};
  document.querySelectorAll(".raum").forEach(function(r){r.classList.toggle("an",!!b[r.dataset.z])});
  document.querySelectorAll(".bett").forEach(function(e){
    var z=e.dataset.z; gez[z]=(gez[z]||0)+1;
    e.classList.toggle("an",gez[z]<=(b[z]||0));
  });
  $("pzahl").textContent=gaeste; $("azahl").textContent=gaeste;
  $("psatz").textContent=satz(gaeste);
  $("pfrag").textContent="Mit "+gaeste+" Gästen anfragen";
  document.querySelectorAll("[data-g]").forEach(function(k){k.disabled=(k.dataset.g<0&&gaeste<=2)||(k.dataset.g>0&&gaeste>=8)});
  nachrichtNeu();
}
document.querySelectorAll("[data-g]").forEach(function(k){
  k.addEventListener("click",function(){gaeste=Math.max(2,Math.min(8,gaeste+ +k.dataset.g));zeigeGaeste()});
});

/* ---------- Kalender ---------- */
var MON=["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"];
var MKURZ=["Jan","Feb","März","Apr","Mai","Juni","Juli","Aug","Sep","Okt","Nov","Dez"];
var WT=["So","Mo","Di","Mi","Do","Fr","Sa"];
var TAG=864e5, jetzt=new Date();
var heute=Date.UTC(jetzt.getFullYear(),jetzt.getMonth(),jetzt.getDate())/TAG;
var JAHR=jetzt.getMonth()>=9?jetzt.getFullYear()+1:jetzt.getFullYear();
var NEBEN=420, HAUPT=590, MIN=5;
function tg(m,d){return Date.UTC(JAHR,m,d)/TAG}
function dat(t){return new Date(t*TAG)}
/* Beispiel-Belegung: Anreisetag und Zahl der Nächte */
var belegt={};
[[2,27,7],[4,15,7],[5,12,7],[6,3,14],[6,31,14],[7,21,7],[8,4,7],[9,9,7]].forEach(function(b){
  for(var i=0;i<b[2];i++) belegt[tg(b[0],b[1])+i]=1;
});
var sicht=5, an=null, ab=null, gesendet=false;
if(tg(sicht+1,0)<heute) sicht=jetzt.getMonth();

function frei(a,b){for(var t=a;t<b;t++) if(belegt[t]) return false; return true}
function preisNacht(t){var m=dat(t).getUTCMonth();return m>=5&&m<=8?HAUPT:NEBEN}
function euro(n){return n.toLocaleString("de-DE")+" €"}
function tagText(t,mitMonat){var d=dat(t);return WT[d.getUTCDay()]+", "+d.getUTCDate()+"."+(mitMonat?" "+MON[d.getUTCMonth()]:"")}
function zeitraum(){
  var gleich=dat(an).getUTCMonth()===dat(ab).getUTCMonth();
  return tagText(an,!gleich)+" bis "+tagText(ab,true)+" "+JAHR;
}
function rechne(){
  var n=ab-an, neben=0, haupt=0;
  for(var t=an;t<ab;t++){if(preisNacht(t)===HAUPT) haupt++; else neben++}
  return {n:n,neben:neben,haupt:haupt,summe:neben*NEBEN+haupt*HAUPT};
}

function baueMonate(){
  var h="";
  for(var m=0;m<12;m++) h+='<button type="button" data-m="'+m+'"'+(tg(m+1,0)<heute?" disabled":"")+">"+MKURZ[m]+"</button>";
  $("kmonate").innerHTML=h;
  $("kjahr").textContent=JAHR;
}
function zeichneKal(){
  var erster=tg(sicht,1), tage=new Date(Date.UTC(JAHR,sicht+1,0)).getUTCDate();
  var leer=(dat(erster).getUTCDay()+6)%7, h="";
  for(var i=0;i<leer;i++) h+="<span></span>";
  for(var d=1;d<=tage;d++){
    var t=erster+d-1, k=[];
    if(t<heute) k.push("aus");
    else if(belegt[t]&&t!==ab) k.push("belegt");
    if(t===an) k.push("an");
    if(t===ab) k.push("ab");
    if(an!==null&&ab!==null&&t>an&&t<ab) k.push("zw");
    h+='<button type="button" data-t="'+t+'" class="'+k.join(" ")+'"'+(t<heute?' tabindex="-1"':"")+' aria-label="'+d+". "+MON[sicht]+(belegt[t]?", belegt":"")+'">'+d+"</button>";
  }
  $("ktage").innerHTML=h;
  $("kmonat").textContent=MON[sicht]+" "+JAHR;
  $("kzur").disabled=sicht<=0||tg(sicht,0)<heute;
  $("kvor").disabled=sicht>=11;
  $("kmonate").querySelectorAll("button").forEach(function(b){b.classList.toggle("an",+b.dataset.m===sicht)});
}
function zeigeAuswahl(hinweis){
  var z=$("kzeile"), p=$("kpreis");
  if(an===null){
    z.textContent=hinweis||"Tippen Sie im Kalender auf den Anreisetag.";
    p.textContent="Beispielpreise je Nacht: "+euro(NEBEN)+", von Juni bis September "+euro(HAUPT)+". Mindestens "+MIN+" Nächte.";
  }else if(ab===null){
    z.textContent="Anreise "+tagText(an,true)+". Jetzt den Abreisetag antippen.";
    p.textContent=hinweis||"Beispielpreise je Nacht: "+euro(NEBEN)+", von Juni bis September "+euro(HAUPT)+". Mindestens "+MIN+" Nächte.";
  }else{
    var r=rechne();
    z.textContent=zeitraum()+", "+r.n+" "+(r.n===1?"Nacht":"Nächte");
    if(r.n<MIN) p.textContent="Der Mindestaufenthalt sind "+MIN+" Nächte. Bitte wählen Sie eine spätere Abreise.";
    else{
      var teile=[]; if(r.neben) teile.push(r.neben+" × "+euro(NEBEN)); if(r.haupt) teile.push(r.haupt+" × "+euro(HAUPT));
      p.innerHTML="<b>"+euro(r.summe)+"</b> als Beispielpreis ("+teile.join(" + ")+").";
    }
  }
  nachrichtNeu();
}
function nachrichtText(){
  var r=rechne();
  return "Guten Tag,\n\nwir möchten gern in der Finca Sa Miravell Urlaub machen.\n\nZeitraum: "+zeitraum()+" ("+r.n+" Nächte)\nGäste: "+gaeste+"\nBeispielpreis: "+euro(r.summe)+"\n\nIst das Haus in dieser Zeit frei?\n\nViele Grüße";
}
function gueltig(){return an!==null&&ab!==null&&ab-an>=MIN}
function nachrichtNeu(){
  if(!$("nachricht")) return;
  if(gesendet&&gueltig()) $("ntext").textContent=nachrichtText();
  else{$("nachricht").hidden=true;gesendet=false}
}
if($("ktage")){
  baueMonate(); zeichneKal();
  $("kmonate").addEventListener("click",function(e){var b=e.target.closest("button");if(!b||b.disabled)return;sicht=+b.dataset.m;zeichneKal()});
  $("kzur").addEventListener("click",function(){if(sicht>0){sicht--;zeichneKal()}});
  $("kvor").addEventListener("click",function(){if(sicht<11){sicht++;zeichneKal()}});
  $("ktage").addEventListener("click",function(e){
    var b=e.target.closest("button"); if(!b) return;
    var t=+b.dataset.t, hinweis=""; if(t<heute) return;
    if(an===null||ab!==null){
      if(belegt[t]){an=null;ab=null;hinweis="Dieser Tag ist belegt. Bitte wählen Sie einen anderen Anreisetag."}
      else{an=t;ab=null}
    }else if(t<=an){
      if(!belegt[t]) an=t;
    }else if(frei(an,t)) ab=t;
    else{
      hinweis="Dazwischen ist das Haus belegt. Bitte wählen Sie eine frühere Abreise.";
    }
    zeichneKal(); zeigeAuswahl(hinweis);
  });
  $("senden").addEventListener("click",function(){
    if(!gueltig()){
      var z=$("kzeile");
      if(an===null||ab===null) z.textContent="Bitte wählen Sie zuerst Anreise und Abreise im Kalender.";
      z.classList.remove("ruf"); void z.offsetWidth; z.classList.add("ruf");
      if(window.innerWidth<=900) $("kal").scrollIntoView({behavior:"smooth",block:"start"});
      return;
    }
    gesendet=true; $("ntext").textContent=nachrichtText(); $("nachricht").hidden=false;
    $("nachricht").scrollIntoView({behavior:"smooth",block:"nearest"});
  });
}
zeigeGaeste();

/* ---------- Der Rundgang als Film ---------- */
var buehne=$("fbuehne"), leinwand=$("fbild"), film=document.querySelector(".film");
var ruhig=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
var sparen=navigator.connection&&navigator.connection.saveData;
if(!buehne||!leinwand.getContext||ruhig||sparen) return;
var ctx=leinwand.getContext("2d",{alpha:false});
if(!ctx) return;
wurzel.classList.add("kino");

var UEBER=0.13;            /* Anteil einer Station für den weichen Übergang */
var punkte=[].slice.call(document.querySelectorAll(".f-s"));
var striche=[].slice.call(document.querySelectorAll("#fstriche i"));
var ST=punkte.map(function(li){return {n:li.dataset.n,b:+li.dataset.b,w:+li.dataset.w,li:li,bild:[],da:[],geladen:false}});
var summe=0; ST.forEach(function(s){s.von=summe;summe+=s.w});
var satzArt="", bw=0, bh=0, ziel=0, lage=0, raf=0, zuletzt=0, gemalt="", aktiv=-1;

function art(){return buehne.clientWidth/buehne.clientHeight<0.8?"m":"d"}
function pfad(s,i){return "film/"+satzArt+"/"+s.n+"/"+(i<10?"0":"")+i+".webp"}

/* Laden: erst jedes achte Bild, dann die Lücken. So ist früh etwas da. */
var schlange=[], laeuft=0;
function reihenfolge(b){
  var r=[], drin={};
  [8,4,2,1].forEach(function(schritt){for(var i=0;i<b;i+=schritt) if(!drin[i]){drin[i]=1;r.push(i)}});
  if(!drin[b-1]) r.splice(1,0,b-1);
  return r;
}
function hole(s,i,vorn){
  if(s.bild[i]) return;
  var im=new Image(); im.decoding="async"; s.bild[i]=im;
  var auftrag={s:s,i:i,im:im};
  if(vorn) schlange.unshift(auftrag); else schlange.push(auftrag);
  pumpe();
}
function pumpe(){
  while(laeuft<6&&schlange.length){
    (function(a){
      laeuft++;
      a.im.onload=function(){a.s.da[a.i]=true;laeuft--;pumpe();anstoss()};
      a.im.onerror=function(){laeuft--;pumpe()};
      a.im.src=pfad(a.s,a.i);
    })(schlange.shift());
  }
}
function ladeStation(k){
  var s=ST[k]; if(!s||s.geladen) return; s.geladen=true;
  reihenfolge(s.b).forEach(function(i){hole(s,i)});
}
function naechstes(s,i){
  if(s.da[i]) return s.bild[i];
  for(var d=1;d<s.b;d++){
    if(i-d>=0&&s.da[i-d]) return s.bild[i-d];
    if(i+d<s.b&&s.da[i+d]) return s.bild[i+d];
  }
  return null;
}

function groesse(){
  var neu=art();
  if(neu!==satzArt){
    satzArt=neu; schlange.length=0;
    ST.forEach(function(s){s.bild=[];s.da=[];s.geladen=false;hole(s,0,true)});
    if(aktiv>=0){ladeStation(0);ladeNah()}
  }
  var dpr=Math.min(window.devicePixelRatio||1,2), w=buehne.clientWidth, h=buehne.clientHeight;
  var grenze=satzArt==="m"?900:1920, f=Math.min(dpr,grenze/w);
  bw=Math.round(w*f); bh=Math.round(h*f);
  if(leinwand.width!==bw||leinwand.height!==bh){leinwand.width=bw;leinwand.height=bh;gemalt=""}
  ctx.imageSmoothingQuality="high";
}
function mal(im,alpha,zoom){
  var iw=im.naturalWidth, ih=im.naturalHeight; if(!iw) return;
  var m=Math.max(bw/iw,bh/ih)*zoom, sw=bw/m, sh=bh/m;
  ctx.globalAlpha=alpha;
  ctx.drawImage(im,(iw-sw)/2,(ih-sh)/2,sw,sh,0,0,bw,bh);
}
function weich(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}

function zeichne(){
  var g=lage*summe, k=ST.length-1;
  for(var i=0;i<ST.length;i++) if(g<ST[i].von+ST[i].w){k=i;break}
  var s=ST[k], u=Math.max(0,Math.min(1,(g-s.von)/s.w));
  var letzte=k===ST.length-1;
  var lauf=Math.min(1,u/(1-UEBER));
  var blende=letzte?0:weich((u-(1-UEBER))/UEBER);
  var bildNr=Math.round(lauf*(s.b-1));
  var a=naechstes(s,bildNr), b=blende>0?naechstes(ST[k+1],0):null;
  var marke=k+":"+bildNr+":"+Math.round(blende*200)+":"+(a?a.src:"")+(b?1:0);
  if(marke!==gemalt&&a){
    gemalt=marke;
    mal(a,1,1+0.035*blende);
    if(b&&blende>0) mal(b,blende,1.035-0.035*blende);
    ctx.globalAlpha=1;
  }
  var jetztAktiv=blende>0.5?k+1:k;
  if(jetztAktiv!==aktiv){
    aktiv=jetztAktiv;
    punkte.forEach(function(li,i){li.classList.toggle("an",i===aktiv)});
    ladeNah();
  }
  for(var j=0;j<striche.length;j++){
    var f=j<k?1:(j===k?lauf:0);
    striche[j].style.transform="scaleX("+f.toFixed(3)+")";
  }
}
/* Je Station erst laden, wenn sie näher kommt: die laufende und die zwei danach */
var nah=false;
function ladeNah(){
  if(!nah||aktiv<0) return;
  ladeStation(aktiv); ladeStation(aktiv+1); ladeStation(aktiv+2); ladeStation(aktiv-1);
}
function messe(){
  var r=film.getBoundingClientRect(), weg=r.height-buehne.clientHeight;
  if(!nah&&r.top<window.innerHeight*0.75&&r.bottom>-window.innerHeight){nah=true;ladeNah()}
  ziel=weg>0?Math.max(0,Math.min(1,-r.top/weg)):0;
  $("ftipp").classList.toggle("weg",ziel>0.012);
}
function schritt(t){
  var dt=Math.min(64,t-zuletzt||16); zuletzt=t;
  lage+=(ziel-lage)*(1-Math.exp(-dt/115));
  if(Math.abs(ziel-lage)<0.00025) lage=ziel;
  zeichne();
  raf=lage!==ziel?requestAnimationFrame(schritt):0;
}
function anstoss(){if(!raf){zuletzt=performance.now();raf=requestAnimationFrame(schritt)}}

groesse(); messe(); lage=ziel; zeichne();
window.addEventListener("scroll",function(){messe();anstoss()},{passive:true});
window.addEventListener("resize",function(){groesse();messe();anstoss()});
if(window.ResizeObserver) new ResizeObserver(function(){groesse();gemalt="";messe();anstoss()}).observe(buehne);

/* Die erste Fahrt gleich nach dem Laden der Seite holen, die nächsten, wenn sie näher kommen */
function vorab(){ladeStation(0)}
if(document.readyState==="complete") vorab(); else window.addEventListener("load",vorab);

/* Striche: zur Station springen */
[].forEach.call(document.querySelectorAll("#fstriche button"),function(kn,i){
  kn.addEventListener("click",function(){
    var r=film.getBoundingClientRect(), weg=r.height-buehne.clientHeight;
    window.scrollTo({top:window.pageYOffset+r.top+weg*(ST[i].von+ST[i].w*0.02)/summe+2,behavior:"smooth"});
  });
});

/* Für Prüfbilder: ?fahrt=0..100 springt ohne Nachlauf an die Stelle */
var m=/[?&]fahrt=(\d+(\.\d+)?)/.exec(location.search);
if(m) window.addEventListener("load",function(){
  wurzel.style.scrollBehavior="auto";
  var r=film.getBoundingClientRect(), weg=r.height-buehne.clientHeight;
  window.scrollTo(0,window.pageYOffset+r.top+weg*Math.min(100,+m[1])/100);
  messe(); lage=ziel; zeichne();
});
})();
