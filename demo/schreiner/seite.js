/* Ulmbrecht Schreinerei (Muster): Planer, Richtpreis, Anfrage. Es wird nichts gesendet. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var frage = new URLSearchParams(location.search);

  var NAMEN = {
    raum: { gerade: "Gerade Wand", links: "Dachschräge links", rechts: "Dachschräge rechts" },
    holz: { eiche: "Eiche, geölt", nuss: "Nussbaum, geölt", esche: "Esche, weiß geölt", lack: "Lack matt, Salbei" },
    kurz: { eiche: "Eiche geölt", nuss: "Nussbaum", esche: "Esche weiß geölt", lack: "Lack matt" }
  };
  /* Beispielsätze in Euro */
  var SATZ = { eiche: 1180, nuss: 1460, esche: 1090, lack: 990 };
  var wahl = { b: 300, raum: "gerade", holz: "eiche", front: "griff" };

  /* Prüfschalter: ?p=breite,raum,holz,front  ?auf=1  ?bau=0..100  ?still=1 */
  var p = (frage.get("p") || "").split(",");
  if (+p[0] >= 120 && +p[0] <= 360) wahl.b = Math.round(+p[0] / 10) * 10;
  if (NAMEN.raum[p[1]]) wahl.raum = p[1];
  if (SATZ[p[2]]) wahl.holz = p[2];
  if (p[3] === "griff" || p[3] === "grifflos" || p[3] === "regal") wahl.front = p[3];
  if (frage.get("still")) document.documentElement.classList.add("nur-bild");

  function euro(x) { return Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function komma(x, n) { return x.toFixed(n).replace(".", ","); }
  function mz(n, ein, mehr) { return n + " " + (n === 1 ? ein : mehr); }

  /* ---------- Richtpreis: Fläche, Material, Extras ---------- */
  function rechne(w, pl) {
    var po = [], t = pl.tueren.length, grund = pl.flaeche * SATZ[w.holz], summe = 0;
    po.push(["Schrank, " + komma(pl.flaeche, 1) + " m² Front in " + NAMEN.kurz[w.holz] + " zu " + euro(SATZ[w.holz]) + " € je m²", grund]);
    if (pl.schraeg) po.push(["Anpassung an die Dachschräge, 12 %", grund * .12]);
    if (w.front === "grifflos") po.push([mz(t, "Tür", "Türen") + " zum Öffnen auf Druck, je 64 €", t * 64]);
    else po.push([mz(t, "Griff", "Griffe") + ", je 38 €", t * 38]);
    if (w.front === "regal") po.push(["Offenes Regalfeld, innen in Echtholz", 240]);
    if (pl.schub) po.push([mz(pl.schub, "Schubkasten", "Schubkästen") + ", je 185 €", pl.schub * 185]);
    if (pl.stangen) po.push([mz(pl.stangen, "Kleiderstange", "Kleiderstangen") + ", je 45 €", pl.stangen * 45]);
    po.push(["Licht innen, " + mz(pl.module.length, "Leiste", "Leisten") + ", je 85 €", pl.module.length * 85]);
    po.push(["Aufmaß, Lieferung und Einbau", 420 + 95 * pl.W]);
    po.forEach(function (x) { summe += x[1]; });
    var wochen = 4 + Math.round(pl.flaeche / 3) + (w.holz === "nuss" || w.holz === "lack" ? 1 : 0) + (pl.schraeg ? 1 : 0);
    return { posten: po, summe: summe, von: Math.round(summe * .93 / 50) * 50, bis: Math.round(summe * 1.12 / 50) * 50, wochen: wochen, tage: pl.W > 2.4 || pl.schraeg ? 2 : 1 };
  }

  /* ---------- Anzeige ---------- */
  var zVon = 0, zBis = 0, zLauf = 0;
  function zaehle(von, bis) {
    cancelAnimationFrame(zLauf);
    if (still || !zVon) { zVon = von; zBis = bis; setze(); return; }
    var a = zVon, b = zBis, t0 = performance.now();
    (function schritt(z) {
      var t = Math.min(1, (z - t0) / 420), e = 1 - Math.pow(1 - t, 3);
      zVon = a + (von - a) * e; zBis = b + (bis - b) * e; setze();
      if (t < 1) zLauf = requestAnimationFrame(schritt); else { zVon = von; zBis = bis; setze(); }
    })(t0);
  }
  function setze() { $("von").textContent = euro(Math.round(zVon / 50) * 50); $("bis").textContent = euro(Math.round(zBis / 50) * 50); }

  function frontText(w, pl) {
    var t = pl.tueren.length, s = mz(t, "Drehtür", "Drehtüren") + (w.front === "grifflos" ? ", grifflos" : " mit Griff");
    return w.front === "regal" ? s + ", dazu ein offenes Regalfeld" : s;
  }
  function zeige() {
    var pl = window.SchrankPlan(wahl), r = rechne(wahl, pl), t = pl.tueren.length;
    var hoehe = pl.schraeg ? Math.round(pl.hMin * 100) + " bis 240" : "240";
    var masse = wahl.b + " × " + hoehe + " × 62 cm", spanne = euro(r.von) + " bis " + euro(r.bis) + " €";
    $("breite-zahl").textContent = wahl.b + " cm";
    $("tueren-zahl").textContent = mz(t, "Tür", "Türen") + (pl.regal ? " und Regal" : "");
    $("masse").textContent = masse;
    $("bauzeit").textContent = "rund " + r.wochen + " Wochen, Einbau in " + (r.tage === 1 ? "1 Tag" : "2 Tagen");
    $("leiste-preis").textContent = spanne;
    zaehle(r.von, r.bis);
    var ul = $("posten"); ul.textContent = "";
    r.posten.forEach(function (x) { var li = document.createElement("li"), a = document.createElement("span"), b = document.createElement("b"); a.textContent = x[0]; b.textContent = euro(x[1]) + " €"; li.appendChild(a); li.appendChild(b); ul.appendChild(li); });
    var su = document.createElement("li"); su.className = "summe"; su.innerHTML = "<span>Summe</span><b>" + euro(r.summe) + " €</b>"; ul.appendChild(su);
    var innen = [];
    if (pl.stangen) innen.push(mz(pl.stangen, "Kleiderstange", "Kleiderstangen"));
    if (pl.schub) innen.push(mz(pl.schub, "Schubkasten", "Schubkästen"));
    innen.push(mz(pl.boeden, "Boden", "Böden"));
    var zeilen = [["Maße", masse], ["Raum", NAMEN.raum[wahl.raum]], ["Oberfläche", NAMEN.holz[wahl.holz]], ["Front", frontText(wahl, pl)], ["Innen", innen.join(", ")], ["Richtpreis", spanne]];
    var al = $("aliste"); al.textContent = "";
    zeilen.forEach(function (z) { var li = document.createElement("li"), a = document.createElement("span"), b = document.createElement("b"); a.textContent = z[0]; b.textContent = z[1]; li.appendChild(a); li.appendChild(b); al.appendChild(li); });
    $("ahinweis").hidden = true;
    return pl;
  }

  /* ---------- Bedienung ---------- */
  var S = null, offen = false;
  function neu() { zeige(); if (S) S.baue(wahl); }
  var regler = $("breite");
  regler.value = wahl.b;
  function fuell() { regler.style.setProperty("--f", ((regler.value - 120) / 240 * 100).toFixed(1) + "%"); }
  regler.addEventListener("input", function () { wahl.b = +regler.value; fuell(); neu(); });
  fuell();
  ["raum", "holz", "front"].forEach(function (name) {
    Array.prototype.forEach.call(document.querySelectorAll('input[name="' + name + '"]'), function (el) {
      el.checked = el.value === wahl[name];
      el.addEventListener("change", function () { if (!el.checked) return; wahl[name] = el.value; neu(); if (S && name === "front" && el.value === "regal" && offen) tuerenSetzen(false); });
    });
  });
  function tuerenSetzen(an) {
    offen = an; var k = $("tueren"); k.setAttribute("aria-pressed", an ? "true" : "false"); k.textContent = an ? "Türen schließen" : "Türen öffnen";
    if (S) { S.tueren(an); S.blick({ az: an ? .2 : .5, el: an ? .1 : .12, halte: true }); }
  }
  $("tueren").addEventListener("click", function () { tuerenSetzen(!offen); });
  $("aufbau").addEventListener("click", function () { if (!S) return; if (offen) tuerenSetzen(false); S.aufbau(); });

  $("senden").addEventListener("click", function () { var h = $("ahinweis"); h.hidden = false; h.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" }); });

  /* ---------- Feste Leiste unten (Handy) ---------- */
  var leiste = $("leiste");
  if ("IntersectionObserver" in window) {
    var zustand = { planer: false, ablauf: false, tat: false };
    var lo = new IntersectionObserver(function (es) {
      es.forEach(function (e) { zustand[e.target.getAttribute("data-l")] = e.isIntersecting; });
      var an = zustand.planer || zustand.ablauf || zustand.tat;
      leiste.hidden = false; leiste.classList.toggle("da", an);
    }, { rootMargin: "-25% 0px -12% 0px" });
    [["planer", ".planer"], ["ablauf", ".ablauf"], ["tat", ".tatsachen"]].forEach(function (x) { var el = document.querySelector(x[1]); el.setAttribute("data-l", x[0]); lo.observe(el); });
  }

  /* ---------- 3D ---------- */
  var bHeld = $("b-held"), bPlan = $("b-planer"), leinwand = document.createElement("canvas");
  leinwand.className = "s-bild"; leinwand.setAttribute("role", "img"); leinwand.setAttribute("aria-label", "3D-Modell des Einbauschranks im Raum");
  var start = still ? bPlan : bHeld, ort = start;
  start.appendChild(leinwand);
  try { S = window.Schrank ? window.Schrank(leinwand) : null; } catch (e) { S = null; }
  zeige();
  if (!S) { leinwand.remove(); document.documentElement.classList.add("kein-3d"); return; }
  window.__S = S;
  S.baue(wahl);
  $("bknoepfe").hidden = false;
  var fest = frage.get("bau");
  if (fest != null) { S.aufbau(Math.max(0, Math.min(100, +fest)) / 100); S.blick({ az: .5 }, true); }
  else if (!still && !frage.get("auf") && !frage.get("still")) { S.blick({ az: .1, el: .15 }, true); S.aufbau(); S.blick({ az: .5, el: .12 }); }
  else S.blick({ az: .5, el: .12 }, true);
  if (frage.get("auf")) { tuerenSetzen(true); S.tueren(true, true); S.blick({ az: .2, el: .1 }, true); }
  if (start === bPlan) S.blick({ unten: .17, halte: true }, true);
  S.zeichne();
  start.classList.add("live");
  if (!still) { $("dreh").hidden = false; S.beiZug(function () { $("dreh").classList.add("weg"); }); }
  S.beiVerlust(function () { leinwand.remove(); bHeld.classList.remove("live", "frost-da"); bPlan.classList.remove("live", "frost-da"); document.documentElement.classList.add("kein-3d"); $("bknoepfe").hidden = true; });

  /* Eine Leinwand für beide Bühnen: sie zieht dorthin, wo der Besucher gerade ist */
  if (!still && "IntersectionObserver" in window) {
    var anteil = new Map();
    var zo = new IntersectionObserver(function (es) {
      es.forEach(function (e) { anteil.set(e.target, e.isIntersecting ? e.intersectionRatio : 0); });
      var ziel = (anteil.get(bPlan) || 0) > .12 ? bPlan : (anteil.get(bHeld) || 0) > .05 ? bHeld : ort;
      if (ziel === ort) return;
      var alt = ort; ort = ziel;
      S.zieh(ziel, alt.querySelector(".frost")); S.blick({ unten: ziel === bPlan ? .17 : 0, halte: true }, true);
      alt.classList.remove("live"); alt.classList.add("frost-da"); ziel.classList.add("live"); ziel.classList.remove("frost-da");
    }, { threshold: [0, .05, .12, .3, .6, 1] });
    zo.observe(bHeld); zo.observe(bPlan);
  }
})();
