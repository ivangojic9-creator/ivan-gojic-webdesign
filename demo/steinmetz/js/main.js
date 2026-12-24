// Steinwerk Lechrain (Konzept). Es werden keine Daten gesendet oder gespeichert.
// Nothing is sent or stored. Shared by the German and the English page.
(function () {
  var d = document, root = d.documentElement;
  var bewegt = root.classList.contains('bewegt');
  function $(id) { return d.getElementById(id); }
  /* Texte je Sprache. Die deutsche Seite ist der Standard. */
  var TX = root.lang === 'en' ? {
    punkt: ',',
    spanne: function (a, b) { return '€' + a + ' to €' + b; },
    meter: function (m) { return m + (m === 1 ? ' metre' : ' metres'); },
    faktor: { 'granite': 1, 'Jura limestone': 0.9, 'marble': 1.25, 'quartzite': 1.4 },
    nachricht: function (m, stein, aus, spanne) {
      return 'Worktop, about ' + m + ', ' + stein + ', ' + (aus === 1 ? '1 cut-out' : aus + ' cut-outs') +
        '. Estimate from the website: ' + spanne + '.';
    },
    platte: function (name) { return 'Sample slab in ' + (name.indexOf('Jura') === 0 ? name : name.charAt(0).toLowerCase() + name.slice(1)) + '. Turn it with a finger, the mouse or the arrow keys.'; }
  } : {
    punkt: '.',
    spanne: function (a, b) { return a + ' bis ' + b + ' €'; },
    meter: function (m) { return String(m).replace('.', ',') + ' Meter'; },
    faktor: { 'Granit': 1, 'Jura-Kalkstein': 0.9, 'Marmor': 1.25, 'Quarzit': 1.4 },
    nachricht: function (m, stein, aus, spanne) {
      return 'Arbeitsplatte, etwa ' + m + ', ' + stein + ', ' + (aus === 1 ? '1 Ausschnitt' : aus + ' Ausschnitte') +
        '. Überschlag von der Website: ' + spanne + '.';
    },
    platte: function (name) { return 'Musterplatte aus ' + name + '. Mit Finger, Maus oder den Pfeiltasten drehen.'; }
  };
  function euro(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, TX.punkt); }

  /* 1 · Beispiel-Formular */
  var form = $('formular'), ok = $('bestaetigung'), fehler = $('fehler');
  if (form && ok) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = form.elements.name, kontakt = form.elements.kontakt;
      var leer = !name.value.trim() ? name : (!kontakt.value.trim() ? kontakt : null);
      if (leer) { fehler.hidden = false; leer.focus(); return; }
      fehler.hidden = true;
      form.reset();
      form.hidden = true;
      if ($('uebernommen')) $('uebernommen').hidden = true;
      ok.hidden = false;
      ok.focus();
    });
  }

  /* 2 · Überschlag Arbeitsplatte (Beispielwerte, passend zur Tabelle) */
  var laenge = $('r-laenge');
  if (laenge) {
    var FAKTOR = TX.faktor;
    var aus = 2, ergebnis = $('r-ergebnis'), text = '';
    var rechne = function () {
      var m = parseFloat(laenge.value);
      var stein = d.querySelector('input[name="r-stein"]:checked').value;
      var f = FAKTOR[stein];
      var von = Math.round((m * 550 * f + aus * 300) / 50) * 50;
      var bis = Math.round((m * 1050 * f + aus * 650) / 50) * 50;
      var mText = TX.meter(m), spanne = TX.spanne(euro(von), euro(bis));
      $('r-laenge-wert').textContent = mText;
      $('r-aus').textContent = aus;
      $('r-minus').disabled = aus <= 0;
      $('r-plus').disabled = aus >= 4;
      ergebnis.textContent = spanne;
      text = TX.nachricht(mText, stein, aus, spanne);
    };
    laenge.addEventListener('input', rechne);
    [].forEach.call(d.querySelectorAll('input[name="r-stein"]'), function (r) { r.addEventListener('change', rechne); });
    $('r-minus').addEventListener('click', function () { if (aus > 0) { aus--; rechne(); } });
    $('r-plus').addEventListener('click', function () { if (aus < 4) { aus++; rechne(); } });
    $('r-weiter').addEventListener('click', function () {
      if (!form) return;
      form.hidden = false; ok.hidden = true;
      form.elements.thema.selectedIndex = 0;
      form.elements.nachricht.value = text;
      $('uebernommen').hidden = false;
    });
    rechne();
  }

  /* 3 · Musterplatte in 3D (nur CSS-Transforms) */
  var buehne = $('buehne'), platte = $('platte');
  if (buehne && platte) {
    var glanz = platte.querySelector('.glanz');
    var seiten = [
      [platte.querySelector('.f-vorn .schirm'), 0, 0, 1],
      [platte.querySelector('.f-hinten .schirm'), 0, 0, -1],
      [platte.querySelector('.f-rechts .schirm'), 1, 0, 0],
      [platte.querySelector('.f-links .schirm'), -1, 0, 0]
    ];
    var L = [-0.42, -0.66, 0.62];
    var kx = -34, ky = -28, benutzt = false, sichtbar = false, laeuft = false, wartet = false, t0 = 0;
    var zeichne = function () {
      wartet = false;
      var a = ky * Math.PI / 180, b = kx * Math.PI / 180;
      var ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      platte.style.transform = 'rotateX(' + kx.toFixed(2) + 'deg) rotateY(' + ky.toFixed(2) + 'deg)';
      for (var i = 0; i < seiten.length; i++) {
        var n = seiten[i], x = n[1] * ca + n[3] * sa, z0 = -n[1] * sa + n[3] * ca;
        var y = -z0 * sb, z = z0 * cb;
        var hell = Math.max(0, x * L[0] + y * L[1] + z * L[2]);
        n[0].style.opacity = Math.min(0.62, Math.max(0.06, 0.6 - hell * 0.75)).toFixed(3);
      }
      glanz.style.transform = 'translate(' + (Math.sin(a * 2 + 0.6) * 24).toFixed(2) + '%,' + ((kx + 34) * 0.25).toFixed(2) + '%)';
    };
    var plane = function () { if (!wartet) { wartet = true; requestAnimationFrame(zeichne); } };
    var schwung = function (t) {
      if (!laeuft) return;
      if (!t0) t0 = t;
      ky = -28 + 16 * Math.sin((t - t0) / 2400);
      zeichne();
      requestAnimationFrame(schwung);
    };
    var pruefe = function () {
      var soll = bewegt && sichtbar && !benutzt && !d.hidden;
      if (soll && !laeuft) { laeuft = true; requestAnimationFrame(schwung); }
      if (!soll) laeuft = false;
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { sichtbar = e[0].isIntersecting; pruefe(); }, { threshold: 0.3 }).observe(buehne);
    }
    d.addEventListener('visibilitychange', pruefe);

    var zug = null;
    buehne.addEventListener('pointerdown', function (e) {
      benutzt = true; pruefe();
      zug = { x: e.clientX, y: e.clientY, kx: kx, ky: ky, maus: e.pointerType === 'mouse' };
      if (buehne.setPointerCapture) { try { buehne.setPointerCapture(e.pointerId); } catch (err) {} }
    });
    buehne.addEventListener('pointermove', function (e) {
      if (!zug) return;
      ky = zug.ky + (e.clientX - zug.x) * 0.6;
      if (zug.maus) kx = Math.max(-72, Math.min(-12, zug.kx - (e.clientY - zug.y) * 0.4));
      plane();
    });
    var ende = function () { zug = null; };
    buehne.addEventListener('pointerup', ende);
    buehne.addEventListener('pointercancel', ende);
    buehne.addEventListener('keydown', function (e) {
      var k = e.key, schritt = 0;
      if (k === 'ArrowLeft') schritt = -15; else if (k === 'ArrowRight') schritt = 15; else return;
      e.preventDefault(); benutzt = true; pruefe(); ky += schritt; plane();
    });

    var knoepfe = d.querySelectorAll('.stein-knopf'), karten = d.querySelectorAll('.stein[data-stein]');
    var waehle = function (stein) {
      var karte = null;
      [].forEach.call(karten, function (k) { var an = k.getAttribute('data-stein') === stein; k.classList.toggle('aktiv', an); if (an) karte = k; });
      [].forEach.call(knoepfe, function (k) { k.setAttribute('aria-pressed', k.getAttribute('data-stein') === stein ? 'true' : 'false'); });
      if (!karte) return;
      var setze = function () {
        platte.setAttribute('data-stein', stein);
        platte.style.setProperty('--glanz', karte.getAttribute('data-glanz'));
        buehne.classList.remove('wechsel');
      };
      var name = karte.getAttribute('data-name');
      $('flaeche').textContent = name + ', ' + karte.getAttribute('data-flaeche');
      buehne.setAttribute('aria-label', TX.platte(name));
      if (bewegt) { buehne.classList.add('wechsel'); setTimeout(setze, 200); } else { setze(); }
    };
    [].forEach.call(knoepfe, function (k) { k.addEventListener('click', function () { waehle(k.getAttribute('data-stein')); }); });
    zeichne();
  }

  /* 4 · Ruhiger Auftritt beim Scrollen, Zahlen zählen einmal hoch */
  if (bewegt) {
    [].forEach.call(d.querySelectorAll('.schritte li'), function (li) { li.classList.add('zeig'); });
    var zaehle = function (el) {
      var ziel = el.textContent, zahlen = ziel.match(/\d[\d.,]*/g);
      if (!zahlen) return;
      zahlen = zahlen.map(function (z) { return parseInt(z.replace(/\D/g, ''), 10); });
      var start = 0, dauer = 750;
      var schritt = function (t) {
        if (!start) start = t;
        var p = Math.min(1, (t - start) / dauer), q = 1 - Math.pow(1 - p, 3), i = 0;
        el.textContent = p === 1 ? ziel : ziel.replace(/\d[\d.,]*/g, function () { return euro(zahlen[i++] * q); });
        if (p < 1) requestAnimationFrame(schritt);
      };
      requestAnimationFrame(schritt);
    };
    var io = new IntersectionObserver(function (eintraege) {
      var n = 0;
      eintraege.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        el.style.setProperty('--warte', (n++ * 0.08) + 's');
        el.classList.add('da');
        var wert = el.querySelector && el.querySelector('.preis-wert');
        if (wert) zaehle(wert);
        io.unobserve(el);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    [].forEach.call(d.querySelectorAll('.zeig'), function (el) { io.observe(el); });

  }

  /* 5 · Kurzer Film im Kopfbild: erst nach dem Laden, einmal, dann Standbild */
  var kopf = $('start-bild');
  var sparen = navigator.connection && navigator.connection.saveData;
  if (kopf && bewegt && !sparen && kopf.getAttribute('data-film')) {
    var starteFilm = function () {
      var v = d.createElement('video'), zuSehen = false, fertig = false, bereit = false;
      v.muted = true; v.defaultMuted = true; v.playsInline = true;
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.setAttribute('aria-hidden', 'true'); v.setAttribute('tabindex', '-1');
      v.setAttribute('disablepictureinpicture', '');
      v.preload = 'auto';
      var weg = function () { fertig = true; if (v.parentNode) v.parentNode.removeChild(v); };
      var spiele = function () {
        if (fertig || !bereit) return;
        if (zuSehen && !d.hidden) {
          var p = v.play();
          if (p && p.catch) p.catch(weg);
        } else if (!v.paused) { v.pause(); }
      };
      v.addEventListener('canplaythrough', function () { bereit = true; spiele(); });
      v.addEventListener('playing', function () { v.classList.add('laeuft'); });
      v.addEventListener('ended', function () { fertig = true; });
      v.addEventListener('error', weg);
      new IntersectionObserver(function (e) { zuSehen = e[0].isIntersecting; spiele(); }, { threshold: 0.25 }).observe(kopf);
      d.addEventListener('visibilitychange', spiele);
      v.src = kopf.getAttribute('data-film');
      kopf.insertBefore(v, kopf.querySelector('.etikett'));
      v.load();
    };
    if (d.readyState === 'complete') starteFilm(); else window.addEventListener('load', starteFilm);
  }
})();
