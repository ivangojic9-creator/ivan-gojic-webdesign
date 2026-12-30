/* Thalvering Gärten, Musterseite. Planer, Fahrt und Anfrage. Es wird nichts übertragen. */
(function () {
  "use strict";
  var d = document, html = d.documentElement, q = new URLSearchParams(location.search);
  var ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function neu(t, k, x) { var e = d.createElement(t); if (k) e.className = k; if (x != null) e.textContent = x; return e; }
  function id(x) { return d.getElementById(x); }

  var FRAGEN = [
    { k: "stein", kurz: "Stein", f: "Welcher Stein für Terrasse und Wege?", o: [
      ["muschelkalk", "Muschelkalk", "hell und lebendig", "#dccfb1"], ["sandstein", "Sandstein", "warm und weich", "#d3b17e"],
      ["basalt", "Basalt", "dunkel und ruhig", "#55575c"], ["klinker", "Klinker", "rot und kleinteilig", "#a65a42"]] },
    { k: "mauer", kurz: "Mauer", f: "Womit fangen wir den Hang?", o: [
      ["trocken", "Trockenmauer", "Naturstein, von Hand gesetzt", "#c9bea6"], ["beton", "Sichtbeton", "glatt, mit Abdeckung aus Holz", "#b9b9b5"],
      ["corten", "Cortenstahl", "schmal und rostrot", "#8f4d2c"]] },
    { k: "wasser", kurz: "Wasser", f: "Wasser im unteren Garten?", o: [
      ["becken", "Wasserbecken", "lang, mit Rand zum Sitzen", "#3f8f93"], ["teich", "Naturteich", "mit Schilf und Seerosen", "#2f6f68"],
      ["rinne", "Wasserlauf", "von der Mauer ins Becken", "#62a9b0"], ["feuer", "Feuerstelle", "statt Wasser", "#d9772b"]] },
    { k: "pflanzen", kurz: "Pflanzen", f: "Wie soll es wachsen?", o: [
      ["graeser", "Gräser und Stauden", "bewegt, blüht lange", "#b9a45c"], ["obst", "Obst und Kräuter", "Apfelbäume, Hochbeete, Wiese", "#b8402f"],
      ["form", "Immergrün in Form", "Hecken, Kugeln, Säulen", "#2f5a30"]] }
  ];
  var BLICK = [
    { az: .5, el: .58, r: 7.8, z: [-.5, .7, -.3] },
    { az: .15, el: .45, r: 7, z: [-.5, .6, -.4] },
    { az: .85, el: .54, r: 6.6, z: [2.4, .6, 1] },
    { az: -.55, el: .62, r: 9.3, z: [0, .8, 0] }
  ];
  var GANZ = { az: .62, el: .58, r: 9.4, z: [0, .9, 0] };
  /* Beispielsätze in Euro, jeweils von und bis. Belag je m² verlegt, Mauer je laufendem Meter bei 0,9 m Höhe,
     Wasser je m² (Feuerstelle pauschal), Pflanzen je m² Pflanzfläche, dazu ein fester Posten. */
  var SATZ = {
    stein: { muschelkalk: [210, 260], sandstein: [185, 235], basalt: [235, 295], klinker: [160, 205] },
    mauer: { trocken: [520, 680], beton: [430, 560], corten: [340, 450] },
    wasser: { becken: [1400, 1800], teich: [450, 600], rinne: [1900, 2500], feuer: [3200, 4400] },
    pflanzen: { graeser: [85, 115], obst: [110, 145], form: [150, 200] },
    fest: [11000, 13500]
  };
  var WANN = ["Im Frühjahr", "Im Sommer", "Im Herbst", "Noch offen"];
  var wahl = { stein: "muschelkalk", mauer: "trocken", wasser: "becken", pflanzen: "graeser" }, reiter = 0, abend = 0, wann = "";
  if (q.has("p")) q.get("p").split(",").forEach(function (v, i) { if (FRAGEN[i] && v) wahl[FRAGEN[i].k] = v; });
  if (q.has("tab")) reiter = Math.max(0, Math.min(3, +q.get("tab") || 0));
  if (q.has("abend")) abend = 1;
  if (q.has("still")) html.classList.add("nur-bild");
  var pruef = q.has("p") || q.has("tab") || q.has("abend") || q.has("fahrt") || q.has("still") || q.has("bau");
  function name(i) { var f = FRAGEN[i]; for (var j = 0; j < f.o.length; j++) if (f.o[j][0] === wahl[f.k]) return f.o[j][1]; return ""; }

  /* ---------- Das Modell: eine Leinwand, die von Bühne zu Bühne wandert ---------- */
  var orte = [["b-held", "held"], ["b-planer", "planer"], ["b-fahrt", "fahrt"]].map(function (o) { var e = id(o[0]); return { el: e, m: o[1], frost: e.querySelector(".frost") }; });
  if (ruhig) orte = [orte[1]];
  var leinwand = neu("canvas", "g-bild"), g = null, aktiv = 0;
  leinwand.setAttribute("role", "img"); leinwand.setAttribute("aria-label", "Gartenmodell in 3D. Es ändert sich mit Ihrer Auswahl.");
  orte[0].el.appendChild(leinwand);
  try { g = window.Garten(leinwand); } catch (e) { g = null; }
  if (!g) { leinwand.remove(); html.classList.add("ohne-3d"); }
  else {
    html.classList.add(ruhig ? "ruhig" : "film");
    orte[0].el.classList.add("live");
    g.baue(wahl, true);
    id("bau").hidden = false;
    g.beiVerlust(function () { html.classList.remove("film"); html.classList.add("ohne-3d"); leinwand.remove(); orte.forEach(function (o) { o.el.classList.remove("live", "frost-da"); }); g = null; });
    g.beiZug(function () { id("dreh").classList.add("weg"); });
    id("licht").hidden = false; id("dreh").hidden = false;
  }

  /* ---------- Fahrt ---------- */
  var fahrt = id("fahrt"), karten = [].slice.call(d.querySelectorAll(".f-karte")), strich = id("f-strich"), station = 0;
  /* Der Garten bleibt ganz im Bild (den Abstand rechnet das Modell selbst, r ist nur ein Faktor). Die Stationen unterscheiden sich durch Drehwinkel und Höhe: Der jeweilige Bereich kommt nach vorn. */
  var WEG = [
    { az: -.45, el: .62, r: 1, z: [0, 1, 0] },
    { az: -.06, el: .48, r: 1, z: [0, 1.2, 0] },
    { az: .34, el: .58, r: 1, z: [0, 1, 0] },
    { az: .86, el: .64, r: 1, z: [0, 1, 0] },
    { az: .5, el: .46, r: 1, z: [0, 1.2, 0] }
  ];
  function stufe(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function anteil() { var r = fahrt.getBoundingClientRect(); return Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight))); }
  function fahrtBlick(p) {
    var t = p * 4, i = Math.min(3, Math.floor(t)), u = stufe(0, 1, t - i), a = WEG[i], b = WEG[i + 1];
    function m(x) { return a[x] + (b[x] - a[x]) * u; }
    return { az: m("az"), el: m("el"), r: m("r"), fov: .3, ab: stufe(3.2, 3.85, t), z: [a.z[0] + (b.z[0] - a.z[0]) * u, a.z[1] + (b.z[1] - a.z[1]) * u, a.z[2] + (b.z[2] - a.z[2]) * u], halte: true };
  }
  function fahre(sofort, p) {
    if (p == null) p = anteil();
    if (g && orte[aktiv].m === "fahrt") g.blick(fahrtBlick(p), sofort);
    var t = p * 4, s = t < .5 ? 0 : Math.min(4, Math.round(t));
    if (s !== station) { station = s; karten.forEach(function (k, j) { k.classList.toggle("da", j === s); }); }
    strich.style.transform = "scaleX(" + p.toFixed(4) + ")";
  }

  /* ---------- Welche Bühne hat das Modell? ---------- */
  function hoehe(el) { var r = el.getBoundingClientRect(); return Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top)); }
  /* Die Ansicht, die eine Bühne zeigen soll */
  function ansicht(m) {
    if (m === "held") return { az: GANZ.az, el: GANZ.el, r: GANZ.r, z: GANZ.z, fov: .3, ab: 0 };
    if (m === "fahrt") return fahrtBlick(anteil());
    var b = BLICK[reiter];
    if (bauOffen || bauWartet) return { az: b.az - .55, el: .66, r: 9.6, z: [0, .8, 0], fov: .3, ab: 0 };
    return { az: b.az, el: b.el, r: b.r, z: b.z, fov: .3, ab: abend };
  }
  function stelle(sofort, halte) {
    var m = orte[aktiv].m, b = ansicht(m);
    if (m === "fahrt") { fahre(sofort); return; }
    if (halte) b.halte = true;
    g.blick(b, sofort);
  }
  /* Die Bühnen ohne Modell bekommen ein frisch gerechnetes Standbild in genau der Ansicht, mit der das Modell dort ankommt */
  var frischZeit = 0;
  function frische() {
    if (!g || orte.length < 2) return;
    clearTimeout(frischZeit); frischOffen = false;
    if (bauWartet) { spaeter(900); return; }
    orte.forEach(function (o, i) {
      if (i === aktiv) return;
      g.probe(o.el, o.m, o.frost, ansicht(o.m), o.m === "planer" && bauOffen, true);
      o.el.classList.add("frost-da");
    });
  }
  var frischOffen = false;
  function spaeter(ms) { clearTimeout(frischZeit); frischOffen = true; frischZeit = setTimeout(frische, ms); }
  function andereDa() { return orte.some(function (o, i) { return i !== aktiv && hoehe(o.el) > 0; }); }
  function waehle() {
    if (!g) return;
    var best = aktiv, bh = hoehe(orte[aktiv].el) * 1.25 + 2;
    orte.forEach(function (o, i) { var h = hoehe(o.el); if (h > bh) { bh = h; best = i; } });
    if (best === aktiv) return;
    var alt = orte[aktiv], neuer = orte[best];
    if (alt.m === "planer" && bauLaeuft) bauFertig(true);
    g.zieh(neuer.el, neuer.m, alt.frost);
    if (alt.m === "planer" && bauWartet) { bauWartet = false; bauOffen = true; g.entstehe(null); }
    aktiv = best;
    alt.el.classList.remove("live"); alt.el.classList.add("frost-da"); neuer.el.classList.add("live"); neuer.el.classList.remove("frost-da");
    if (neuer.m === "planer" && bauOffen) { bauOffen = false; bauWartet = true; g.entstehe(0, true); }
    stelle(true, true); g.zeichne();
  }
  /* Zusehen, wie er entsteht: einmal von selbst, wenn der Planer gut im Bild ist, sonst über den Knopf */
  var bauOffen = false, bauWartet = false, bauLaeuft = false, bauKnopf = id("bau");
  function bauFertig(gleich) {
    if (!bauLaeuft) return; bauLaeuft = false; bauKnopf.classList.remove("laeuft");
    if (gleich) { g.entstehe(null); zeigePreis(0); }
    if (orte[aktiv].m === "planer") stelle(!!gleich, true);
  }
  function baueAuf() {
    if (!g || orte[aktiv].m !== "planer") return;
    bauOffen = false; bauWartet = true; g.blick(ansicht("planer"), true); bauWartet = false;
    bauLaeuft = true; bauKnopf.classList.add("laeuft"); sage("");
    g.entstehe(0, false, function () { bauFertig(false); });
    var b = BLICK[reiter]; g.blick({ az: b.az, el: b.el, r: b.r, z: b.z, ab: abend, halte: true });
    zeigePreis(5200, true);
  }
  bauKnopf.addEventListener("click", baueAuf);
  var wartet = false;
  function rolle() { if (wartet) return; wartet = true; requestAnimationFrame(function () {
    wartet = false; if (frischOffen && andereDa()) frische(); waehle(); if (html.classList.contains("film")) fahre(false);
    if (bauWartet) { var e = orte[aktiv].el; if (hoehe(e) > .62 * e.clientHeight) baueAuf(); }
  }); }
  addEventListener("scroll", rolle, { passive: true }); var breiteAlt = innerWidth;
  /* Am Handy ändert sich beim Scrollen nur die Höhe (Adressleiste). Neu gerechnet wird nur bei neuer Breite. */
  addEventListener("resize", function () { rolle(); if (innerWidth !== breiteAlt) { breiteAlt = innerWidth; spaeter(400); } });

  /* ---------- Planer ---------- */
  var tafel = id("tafel"), zeile = id("zeile"), zeit = 0;
  function sage(x) { clearTimeout(zeit); zeile.textContent = x; zeile.classList.toggle("da", !!x); if (x) zeit = setTimeout(function () { zeile.classList.remove("da"); }, 2400); }
  function masse() { return g ? g.groessen(wahl) : { belag: 43, mauer: 11, wasser: { becken: 6, teich: 11, rinne: 3, feuer: 0 }[wahl.wasser] || 0, beete: 24 }; }
  function tsd(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, "."); }
  function von(s) { return tsd(s[0]) + " bis " + tsd(s[1]) + " €"; }
  /* Beispielrechnung: Menge aus dem Modell mal Beispielsatz, auf 500 Euro gerundet */
  function rechne() {
    var gz = masse(), u = SATZ.fest[0], o = SATZ.fest[1], zeilen = [];
    function dazu(was, menge, s, einheit) { u += menge * s[0]; o += menge * s[1]; zeilen.push([was, von(s) + einheit]); }
    dazu("Belag: " + gz.belag + " m² " + name(0), gz.belag, SATZ.stein[wahl.stein] || SATZ.stein.muschelkalk, " je m²");
    dazu("Mauer: " + gz.mauer + " m " + name(1), gz.mauer, SATZ.mauer[wahl.mauer] || SATZ.mauer.trocken, " je Meter");
    if (gz.wasser) dazu("Wasser: " + gz.wasser + " m² " + name(2), gz.wasser, SATZ.wasser[wahl.wasser] || SATZ.wasser.becken, " je m²");
    else dazu("Feuerstelle", 1, SATZ.wasser.feuer, " pauschal");
    dazu("Pflanzen: " + gz.beete + " m² " + name(3), gz.beete, SATZ.pflanzen[wahl.pflanzen] || SATZ.pflanzen.graeser, " je m²");
    zeilen.push(["Pergola, Licht, Rasen, Erdarbeiten", von(SATZ.fest) + " pauschal"]);
    return { u: Math.round(u / 500) * 500, o: Math.round(o / 500) * 500, zeilen: zeilen };
  }
  function spanne(p) { return "etwa " + tsd(p.u) + " bis " + tsd(p.o) + " €"; }
  var pzahl = id("pzahl"), pohr = id("pohr"), pist = null, plauf = 0, rechnungOffen = false;
  /* Zeigt die Spanne. Mit Dauer zählt sie vom alten Stand hoch oder herunter, beim Aufbau von null. */
  function zeigePreis(dauer, vonNull) {
    var ziel = rechne(), start = vonNull ? { u: 0, o: 0 } : pist || ziel, t0 = 0;
    cancelAnimationFrame(plauf); pohr.textContent = "Richtpreis " + spanne(ziel);
    if (ruhig || !dauer || (start.u === ziel.u && start.o === ziel.o)) { pist = ziel; pzahl.textContent = spanne(ziel); return; }
    (function schritt(z) {
      if (!t0) t0 = z; var x = Math.min(1, (z - t0) / dauer), e = vonNull ? .5 * (x + x * x * (3 - 2 * x)) : 1 - Math.pow(1 - x, 3);
      pist = { u: Math.round((start.u + (ziel.u - start.u) * e) / 100) * 100, o: Math.round((start.o + (ziel.o - start.o) * e) / 100) * 100 };
      pzahl.textContent = spanne(pist);
      if (x < 1) plauf = requestAnimationFrame(schritt); else pist = ziel;
    })(performance.now());
  }
  function male() {
    tafel.textContent = "";
    var leiste = neu("div", "p-reiter"); leiste.setAttribute("role", "tablist");
    FRAGEN.forEach(function (f, i) {
      var b = neu("button", i === reiter ? "dran" : ""); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", i === reiter ? "true" : "false");
      b.appendChild(neu("span", "", f.kurz)); b.appendChild(neu("small", "", name(i)));
      b.addEventListener("click", function () { geh(i); }); leiste.appendChild(b);
    });
    tafel.appendChild(leiste);
    var f = FRAGEN[reiter], h = neu("h3", "p-frage", f.f); h.id = "p-frage"; tafel.appendChild(h);
    var gr = neu("div", "p-wahl"); gr.setAttribute("role", "group"); gr.setAttribute("aria-labelledby", "p-frage");
    f.o.forEach(function (o) {
      var an = wahl[f.k] === o[0], b = neu("button", an ? "dran" : ""); b.type = "button"; b.setAttribute("aria-pressed", an ? "true" : "false");
      var pr = neu("i"); pr.style.background = o[3]; b.appendChild(pr);
      var tx = neu("span"); tx.appendChild(neu("b", "", o[1])); tx.appendChild(neu("small", "", o[2])); b.appendChild(tx);
      b.addEventListener("click", function () {
        if (wahl[f.k] === o[0]) return; wahl[f.k] = o[0];
        if (bauLaeuft) bauFertig(true);
        if (g) { g.baue(wahl); if (orte[aktiv].m === "planer") stelle(false); spaeter(andereDa() ? 60 : 1700); }
        sage(o[1]); male(); schreibe(); zeigePreis(650); var da = tafel.querySelector(".p-wahl .dran"); if (da) da.focus({ preventScroll: true });
      });
      gr.appendChild(b);
    });
    tafel.appendChild(gr);
    var fuss = neu("div", "p-fuss"), letzter = reiter === FRAGEN.length - 1;
    var w = neu(letzter ? "a" : "button", "knopf dunkel", letzter ? "Zur Anfrage" : "Weiter: " + FRAGEN[reiter + 1].kurz);
    if (letzter) w.href = "#anfrage"; else { w.type = "button"; w.addEventListener("click", function () { geh(reiter + 1); }); }
    fuss.appendChild(w); tafel.appendChild(fuss);
    var gz = masse(), ma = neu("dl", "p-mass");
    [[gz.belag + " m²", "Belag"], [gz.mauer + " m", "Mauer"], [gz.wasser ? gz.wasser + " m²" : "keins", "Wasser"], ["169 m²", "Grundstück"]].forEach(function (x) {
      var k = neu("div"); k.appendChild(neu("dd", "", x[0])); k.appendChild(neu("dt", "", x[1])); ma.appendChild(k); });
    tafel.appendChild(ma);
    var re = neu("details", "p-rechnung"), li = neu("ul"); re.open = rechnungOffen; re.appendChild(neu("summary", "", "So ist gerechnet"));
    rechne().zeilen.forEach(function (x) { var e = neu("li"); e.appendChild(neu("span", "", x[0])); e.appendChild(neu("b", "", x[1])); li.appendChild(e); });
    re.appendChild(li); re.appendChild(neu("p", "", "Mengen aus dem Modell, Sätze als Beispiel, Summe auf 500 € gerundet."));
    re.addEventListener("toggle", function () { rechnungOffen = re.open; }); tafel.appendChild(re);
    tafel.appendChild(neu("p", "p-klein", "Richtgrößen aus dem Modell, nicht maßstäblich. Den Preis nennt der Betrieb nach dem Aufmaß vor Ort."));
  }
  function geh(i) { reiter = i; male(); if (bauLaeuft) bauFertig(true); if (g && orte[aktiv].m === "planer") stelle(false); sage(""); tafel.querySelector(".p-reiter .dran").focus({ preventScroll: true }); }
  [].forEach.call(id("licht").children, function (b) {
    b.addEventListener("click", function () {
      abend = +b.getAttribute("data-ab");
      [].forEach.call(id("licht").children, function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      if (g && orte[aktiv].m === "planer") g.blick({ ab: abend, halte: true });
    });
    if (abend) b.setAttribute("aria-pressed", b.getAttribute("data-ab") === "1" ? "true" : "false");
  });

  /* ---------- Anfrage ---------- */
  var atext = id("atext"), wannEl = id("wann"), hinweis = id("ahinweis");
  function schreibe() {
    var gz = g ? g.groessen(wahl) : null, z = "Guten Tag,\n\nich habe auf Ihrer Website einen Garten zusammengestellt:\n\n";
    FRAGEN.forEach(function (f, i) { z += f.kurz + ": " + name(i) + "\n"; });
    if (gz) z += "Richtgrößen aus dem Modell: " + gz.belag + " m² Belag, " + gz.mauer + " m Mauer" + (gz.wasser ? ", " + gz.wasser + " m² Wasser" : "") + "\n";
    z += "Richtpreis aus der Beispielrechnung: " + spanne(rechne()) + "\n";
    z += "Beginn: " + (wann || "noch nicht gewählt") + "\n\nBitte melden Sie sich für einen Termin vor Ort.\n\nMit freundlichen Grüßen";
    atext.textContent = z; hinweis.hidden = true;
    var e = id("f-drei"); if (e) { var fe = wahl.wasser === "feuer"; e.textContent = fe ? "Am Feuer" : "Am Wasser"; id("f-drei-text").textContent = fe ? "Die Feuerstelle macht den unteren Garten zum zweiten Wohnzimmer." : "Wasser bringt Ruhe in den unteren Garten."; }
  }
  WANN.forEach(function (x) {
    var b = neu("button", "", x); b.type = "button"; b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", function () { wann = x; [].forEach.call(wannEl.children, function (y) { y.setAttribute("aria-pressed", y === b ? "true" : "false"); }); schreibe(); });
    wannEl.appendChild(b);
  });
  id("senden").addEventListener("click", function () { hinweis.hidden = false; });

  male(); schreibe(); zeigePreis(0);
  if (g) {
    if (q.has("fahrt") && html.classList.contains("film")) {
      var r = fahrt.getBoundingClientRect(), p = Math.max(0, Math.min(100, +q.get("fahrt") || 0)) / 100;
      scrollTo({ top: Math.round(r.top + scrollY + p * (r.height - innerHeight)), behavior: "instant" });
    } else if (q.has("tab") || q.has("p") || q.has("abend") || q.has("bau")) { var pr = id("planer").getBoundingClientRect(); if (!q.has("oben")) scrollTo({ top: Math.round(pr.top + scrollY + (innerWidth < 900 ? id("b-planer").getBoundingClientRect().top - pr.top : 0)), behavior: "instant" }); }
    /* Der Aufbau läuft einmal von selbst, aber nicht bei „Bewegung reduzieren“ und nicht mit Prüfschaltern */
    bauOffen = !ruhig && !pruef;
    waehle(); stelle(true); g.zeichne(); spaeter(200);
    /* Prüfschalter ?bau=Sekunden hält den Aufbau an dieser Stelle an */
    if (q.has("bau") && orte[aktiv].m === "planer") { bauWartet = true; g.blick(ansicht("planer"), true); bauWartet = false; g.entstehe(Math.max(0, +q.get("bau") || 0), true); g.zeichne(); }
  }
})();
