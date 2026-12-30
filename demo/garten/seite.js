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
  var WANN = ["Im Frühjahr", "Im Sommer", "Im Herbst", "Noch offen"];
  var wahl = { stein: "muschelkalk", mauer: "trocken", wasser: "becken", pflanzen: "graeser" }, reiter = 0, abend = 0, wann = "";
  if (q.has("p")) q.get("p").split(",").forEach(function (v, i) { if (FRAGEN[i] && v) wahl[FRAGEN[i].k] = v; });
  if (q.has("tab")) reiter = Math.max(0, Math.min(3, +q.get("tab") || 0));
  if (q.has("abend")) abend = 1;
  if (q.has("still")) html.classList.add("nur-bild");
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
    g.beiVerlust(function () { html.classList.remove("film"); html.classList.add("ohne-3d"); leinwand.remove(); orte.forEach(function (o) { o.el.classList.remove("live", "frost-da"); }); g = null; });
    g.beiZug(function () { id("dreh").classList.add("weg"); });
    id("licht").hidden = false; id("dreh").hidden = false;
  }

  /* ---------- Fahrt ---------- */
  var fahrt = id("fahrt"), karten = [].slice.call(d.querySelectorAll(".f-karte")), strich = id("f-strich"), station = 0;
  var WEG = [
    { az: .62, el: .62, r: 9.4, fov: .3, z: [0, .9, 0] },
    { az: .8, el: .36, r: 4.7, fov: .42, z: [-1.7, 1.7, -2.3] },
    { az: .32, el: .3, r: 3.9, fov: .5, z: [1.6, .8, -.6] },
    { az: 1.2, el: .3, r: 3.9, fov: .5, z: [3.9, .7, 2.7] },
    { az: -.52, el: .46, r: 8.3, fov: .34, z: [-.4, 1, .4] }
  ];
  function stufe(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function anteil() { var r = fahrt.getBoundingClientRect(); return Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight))); }
  function fahre(sofort, p) {
    if (p == null) p = anteil();
    var t = p * 4, i = Math.min(3, Math.floor(t)), u = t - i, a = WEG[i], b = WEG[i + 1];
    u = stufe(.12, .88, u); u = u * u * (3 - 2 * u);
    function m(x) { return a[x] + (b[x] - a[x]) * u; }
    if (g && orte[aktiv].m === "fahrt") g.blick({ az: m("az"), el: m("el"), r: m("r"), fov: m("fov"), ab: stufe(3.2, 3.85, t), z: [a.z[0] + (b.z[0] - a.z[0]) * u, a.z[1] + (b.z[1] - a.z[1]) * u, a.z[2] + (b.z[2] - a.z[2]) * u], halte: true }, sofort);
    var s = t < .5 ? 0 : Math.min(4, Math.round(t));
    if (s !== station) { station = s; karten.forEach(function (k, j) { k.classList.toggle("da", j === s); }); }
    strich.style.transform = "scaleX(" + p.toFixed(4) + ")";
  }

  /* ---------- Welche Bühne hat das Modell? ---------- */
  function hoehe(el) { var r = el.getBoundingClientRect(); return Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top)); }
  function stelle(sofort) {
    var m = orte[aktiv].m;
    if (m === "held") g.blick({ az: GANZ.az, el: GANZ.el, r: GANZ.r, z: GANZ.z, fov: .3, ab: 0 }, sofort);
    else if (m === "planer") g.blick({ az: BLICK[reiter].az, el: BLICK[reiter].el, r: BLICK[reiter].r, z: BLICK[reiter].z, fov: .3, ab: abend }, sofort);
    else fahre(sofort);
  }
  function waehle() {
    if (!g) return;
    var best = aktiv, bh = hoehe(orte[aktiv].el) * 1.25 + 2;
    orte.forEach(function (o, i) { var h = hoehe(o.el); if (h > bh) { bh = h; best = i; } });
    if (best === aktiv) return;
    var alt = orte[aktiv]; aktiv = best;
    g.zieh(orte[best].el, orte[best].m, alt.frost);
    alt.el.classList.remove("live"); alt.el.classList.add("frost-da"); orte[best].el.classList.add("live"); orte[best].el.classList.remove("frost-da");
    stelle(true); g.zeichne();
  }
  var wartet = false;
  function rolle() { if (wartet) return; wartet = true; requestAnimationFrame(function () { wartet = false; waehle(); if (html.classList.contains("film")) fahre(false); }); }
  addEventListener("scroll", rolle, { passive: true }); addEventListener("resize", rolle);

  /* ---------- Planer ---------- */
  var tafel = id("tafel"), zeile = id("zeile"), zeit = 0;
  function sage(x) { clearTimeout(zeit); zeile.textContent = x; zeile.classList.toggle("da", !!x); if (x) zeit = setTimeout(function () { zeile.classList.remove("da"); }, 2400); }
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
        if (g) { g.baue(wahl); if (orte[aktiv].m === "planer") stelle(false); }
        sage(o[1]); male(); schreibe(); var da = tafel.querySelector(".p-wahl .dran"); if (da) da.focus({ preventScroll: true });
      });
      gr.appendChild(b);
    });
    tafel.appendChild(gr);
    var fuss = neu("div", "p-fuss"), letzter = reiter === FRAGEN.length - 1;
    var w = neu(letzter ? "a" : "button", "knopf dunkel", letzter ? "Zur Anfrage" : "Weiter: " + FRAGEN[reiter + 1].kurz);
    if (letzter) w.href = "#anfrage"; else { w.type = "button"; w.addEventListener("click", function () { geh(reiter + 1); }); }
    fuss.appendChild(w); tafel.appendChild(fuss);
    var gz = g ? g.groessen(wahl) : { belag: 43, mauer: 11, wasser: 6, beete: 24 }, ma = neu("dl", "p-mass");
    [[gz.belag + " m²", "Belag"], [gz.mauer + " m", "Mauer"], [gz.wasser ? gz.wasser + " m²" : "keins", "Wasser"], ["169 m²", "Grundstück"]].forEach(function (x) {
      var k = neu("div"); k.appendChild(neu("dd", "", x[0])); k.appendChild(neu("dt", "", x[1])); ma.appendChild(k); });
    tafel.appendChild(ma);
    tafel.appendChild(neu("p", "p-klein", "Richtgrößen aus dem Modell, nicht maßstäblich. Preise nennt der Betrieb nach dem Aufmaß vor Ort."));
  }
  function geh(i) { reiter = i; male(); if (g && orte[aktiv].m === "planer") stelle(false); sage(""); tafel.querySelector(".p-reiter .dran").focus({ preventScroll: true }); }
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

  male(); schreibe();
  if (g) {
    if (q.has("fahrt") && html.classList.contains("film")) {
      var r = fahrt.getBoundingClientRect(), p = Math.max(0, Math.min(100, +q.get("fahrt") || 0)) / 100;
      scrollTo(0, Math.round(r.top + scrollY + p * (r.height - innerHeight)));
    } else if (q.has("tab") || q.has("p") || q.has("abend")) { var pr = id("planer").getBoundingClientRect(); if (!q.has("oben")) scrollTo(0, Math.round(pr.top + scrollY + (innerWidth < 900 ? id("b-planer").getBoundingClientRect().top - pr.top : 0))); }
    waehle(); stelle(true); g.zeichne();
  }
})();
