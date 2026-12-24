(function () {
  'use strict';
  var doc = document, html = doc.documentElement;
  var ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }

  /* Texte je Sprache. Die Seite gibt die Sprache über <html lang> vor. */
  var TEXTE = {
    de: {
      fehlt: 'Bitte tragen Sie Namen und Telefonnummer ein.',
      beispiel: 'Dies ist ein Beispiel. In der echten Website kommt Ihre Anfrage direkt beim Betrieb an.',
      fragen: [
        { f: 'Wie wollen Sie heizen?', a: [['taeglich', 'Im Winter fast jeden Tag'], ['abends', 'Eher abends und am Wochenende'], ['alt', 'Ich habe schon einen alten Kachelofen']] },
        { f: 'Wie ist der Raum?', a: [['zimmer', 'Ein Wohnzimmer für sich'], ['offen', 'Offen, Küche und Wohnen gehen ineinander']] },
        { f: 'Wie wichtig ist Ihnen der Blick ins Feuer?', a: [['feuer', 'Sehr wichtig, ich will viel Feuer sehen'], ['waerme', 'Die Wärme ist mir wichtiger']] }
      ],
      schritt: function (n) { return 'Frage ' + n + ' von 3'; },
      vorschlag: 'Unser Vorschlag für Sie', zurueck: 'Eine Frage zurück',
      kosten: 'Kosten', bauzeit: 'Bauzeit bei Ihnen', anfragen: 'Diesen Ofen anfragen', neu: 'Noch einmal von vorn',
      san: 'Ihr alter Ofen muss meist nicht raus. Die Kacheln bleiben, innen bauen wir ihn neu auf. Danach heizt er sauber und braucht weniger Holz.',
      durch: 'Ihr Raum ist offen. Dieser Kamin wärmt nach beiden Seiten, und Sie sehen das Feuer von der Küche und vom Essplatz aus.',
      durchTag: ' Mit Speichersteinen hält er die Wärme auch über Nacht.',
      kachel: 'Sie heizen oft. Der Kachelofen speichert die Wärme und hält den Raum bis zum nächsten Morgen warm.',
      kachelFeuer: ' Durch die Scheibe sehen Sie das Feuer trotzdem.',
      kachelOffen: ' Für einen offenen Raum planen wir ihn etwas größer.',
      heizFeuer: 'Sie heizen vor allem abends. Der Heizkamin wird schnell warm und zeigt mit der großen Scheibe viel Feuer.',
      heizWaerme: 'Sie heizen vor allem abends. Der Heizkamin wird schnell warm. Mit Speichersteinen hält er die Wärme auch länger.'
    },
    en: {
      fehlt: 'Please enter your name and phone number.',
      beispiel: 'This is an example. On the real website your enquiry goes straight to the business.',
      fragen: [
        { f: 'How do you want to heat?', a: [['taeglich', 'Almost every day in winter'], ['abends', 'Mostly evenings and weekends'], ['alt', 'I already have an old tiled stove']] },
        { f: 'What is the room like?', a: [['zimmer', 'A separate living room'], ['offen', 'Open plan, kitchen and living room in one']] },
        { f: 'How important is seeing the fire?', a: [['feuer', 'Very, I want to see a lot of fire'], ['waerme', 'The warmth matters more to me']] }
      ],
      schritt: function (n) { return 'Question ' + n + ' of 3'; },
      vorschlag: 'Our suggestion for you', zurueck: 'Back one question',
      kosten: 'Cost', bauzeit: 'Build time at your home', anfragen: 'Ask about this stove', neu: 'Start again',
      san: 'Your old stove can usually stay. We keep the tiles and rebuild the inside. After that it burns cleanly and needs less wood.',
      durch: 'Your room is open plan. This fireplace warms both sides, and you can see the fire from the kitchen and from the dining table.',
      durchTag: ' With heat-storage stones it stays warm through the night as well.',
      kachel: 'You heat often. A tiled stove stores the heat and keeps the room warm until the next morning.',
      kachelFeuer: ' You can still see the fire through the glass door.',
      kachelOffen: ' For an open-plan room we build it a little larger.',
      heizFeuer: 'You heat mostly in the evenings. This fireplace warms up quickly, and the large window shows a lot of fire.',
      heizWaerme: 'You heat mostly in the evenings. This fireplace warms up quickly. With heat-storage stones it holds the warmth for longer too.'
    }
  };
  var T = TEXTE[(html.lang || 'de').slice(0, 2)] || TEXTE.de;
  var skript = doc.currentScript || $('script[src$="app.js"]');
  var FILM = new URL('bilder/ofen-hero.mp4', skript.src).href;

  /* Formular: sendet nichts */
  var form = $('#formular'), knopf = $('#senden'), meldung = $('#meldung');
  if (form && knopf) {
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    knopf.addEventListener('click', function () {
      var ok = true;
      [form.elements.name, form.elements.telefon].forEach(function (f) {
        var leer = !f.value.trim();
        f.setAttribute('aria-invalid', leer ? 'true' : 'false');
        if (leer && ok) { f.focus(); ok = false; }
      });
      meldung.classList.add('zeigen');
      if (!ok) {
        meldung.classList.add('fehler');
        meldung.textContent = T.fehlt;
        return;
      }
      meldung.classList.remove('fehler');
      meldung.textContent = T.beispiel;
      form.reset();
    });
  }

  /* Feuer und Film im Hero.
     Erst steht das Standbild. Nach dem Laden der Seite kommt der Film dazu, spielt einmal
     und bleibt auf dem letzten Bild stehen. Danach liegt der Lichtschein auf der Ofenscheibe. */
  var hero = $('#hero'), bild = $('#hero-bild'), feuer = $('#feuer'), foto = $('.hero-foto');
  var START = [0.502, 0.632, 0.075], ENDE = [0.497, 0.662, 0.105]; // Scheibe im Bild: Mitte x, Mitte y, Breite (Anteil)
  var lage = START, feuerAn = false;
  function feuerLegen() {
    if (!bild || !feuer) return;
    var W = bild.clientWidth, H = bild.clientHeight;
    if (!W || !H) return;
    var s = Math.max(W / 1280, H / 720), w = 1280 * s, h = 720 * s;
    var ox = (W - w) * 0.45, oy = (H - h) * 0.80;
    feuer.style.setProperty('--fx', (ox + lage[0] * w).toFixed(1) + 'px');
    feuer.style.setProperty('--fy', (oy + lage[1] * h).toFixed(1) + 'px');
    feuer.style.setProperty('--fw', (lage[2] * w).toFixed(1) + 'px');
    feuer.classList.toggle('an', feuerAn);
  }
  function feuerZeigen(wo) { lage = wo; feuerAn = true; feuerLegen(); }
  function bildFertig(fn) { if (bild.complete) fn(); else bild.addEventListener('load', fn); }
  if (bild && feuer && foto) {
    var t, verb = navigator.connection || {};
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(feuerLegen, 120); });
    var ohneFilm = ruhig || verb.saveData || !doc.createElement('video').canPlayType;
    if (ohneFilm) {
      bildFertig(function () { feuerZeigen(START); });
    } else {
      var filmStart = function () {
        var v = doc.createElement('video'), sichtbar = false, bereit = false, fertig = false, aus = false, wache;
        v.className = 'hero-film'; v.muted = true; v.defaultMuted = true; v.playsInline = true;
        v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
        v.tabIndex = -1; v.preload = 'auto'; v.disablePictureInPicture = true;
        function aufgeben() {
          if (aus || fertig) return; aus = true; clearTimeout(wache);
          if (v.parentNode) v.parentNode.removeChild(v);
          feuerZeigen(START);
        }
        function los() {
          if (aus || fertig || !bereit || !sichtbar || doc.hidden || !v.paused) return;
          if (!wache) wache = setTimeout(function () { if (!v.classList.contains('laeuft') && !doc.hidden && sichtbar) aufgeben(); }, 8000);
          var p = v.play();
          if (p && p.catch) p.catch(function (e) { if (!e || e.name !== 'AbortError') aufgeben(); });
        }
        v.addEventListener('canplay', function () { bereit = true; los(); });
        setTimeout(function () { if (!v.classList.contains('laeuft') && !doc.hidden && sichtbar) aufgeben(); }, 12000);
        v.addEventListener('playing', function () { clearTimeout(wache); v.classList.add('laeuft'); });
        v.addEventListener('ended', function () { fertig = true; feuerZeigen(ENDE); });
        v.addEventListener('error', aufgeben);
        if ('IntersectionObserver' in window) {
          new IntersectionObserver(function (es) {
            sichtbar = es[0].isIntersecting;
            if (sichtbar) los(); else if (!fertig && !aus && !v.paused) v.pause();
          }, { threshold: 0.25 }).observe(foto);
        } else { sichtbar = true; }
        doc.addEventListener('visibilitychange', function () { if (doc.hidden) { if (!fertig && !aus) v.pause(); } else los(); });
        v.src = FILM;
        foto.insertBefore(v, feuer);
        v.load();
      };
      if (doc.readyState === 'complete') filmStart(); else window.addEventListener('load', filmStart);
    }
  }
  doc.addEventListener('visibilitychange', function () { html.classList.toggle('weg', doc.hidden); });

  /* Einblenden, Zahlen hochzählen */
  var zeigbar = $$('[data-zeig]');
  var zahlFmt = function (n, tr) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, tr); };
  function zaehlen(dd) {
    if (ruhig || dd.dataset.fertig) return;
    dd.dataset.fertig = '1';
    var ziel = dd.textContent, teile = ziel.match(/\d{1,3}(?:[.,]\d{3})+/g);
    if (!teile) return;
    var tr = teile[0].indexOf(',') > -1 ? ',' : '.';
    var werte = teile.map(function (x) { return parseInt(x.replace(/[.,]/g, ''), 10); });
    var start = null, dauer = 900;
    function schritt(ts) {
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / dauer), e = 1 - Math.pow(1 - p, 3), i = 0;
      dd.textContent = p >= 1 ? ziel : ziel.replace(/\d{1,3}(?:[.,]\d{3})+/g, function () {
        var v = werte[i++]; return zahlFmt(Math.round(v * (0.5 + 0.5 * e) / 100) * 100, tr);
      });
      if (p < 1) requestAnimationFrame(schritt);
    }
    requestAnimationFrame(schritt);
  }
  function da(el) {
    el.classList.add('da');
    if (el.classList.contains('ofen')) { var dd = $('dl div:first-child dd', el); if (dd) setTimeout(function () { zaehlen(dd); }, 250); }
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { da(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    zeigbar.forEach(function (el) { io.observe(el); });
    if (hero) new IntersectionObserver(function (es) {
      hero.classList.toggle('ruht', !es[0].isIntersecting);
    }).observe(hero);
  } else {
    zeigbar.forEach(function (el) { el.classList.add('da'); });
  }

  /* Karten kippen leicht mit dem Mauszeiger (nur mit Maus) */
  if (!ruhig && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.ofen').forEach(function (ofen) {
      var karte = $('.ofen-karte', ofen), img = $('.ofen-bild img', ofen), raf = 0, x = 0, y = 0;
      ofen.addEventListener('pointermove', function (e) {
        var r = ofen.getBoundingClientRect();
        x = (e.clientX - r.left) / r.width - 0.5; y = (e.clientY - r.top) / r.height - 0.5;
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          karte.style.transform = 'rotateX(' + (-y * 3.5).toFixed(2) + 'deg) rotateY(' + (x * 4.5).toFixed(2) + 'deg)';
          img.style.transform = 'scale(1.06) translate(' + (-x * 14).toFixed(1) + 'px,' + (-y * 10).toFixed(1) + 'px)';
        });
      });
      ofen.addEventListener('pointerleave', function () {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        karte.style.transform = ''; img.style.transform = '';
      });
    });
  }

  /* Ofen-Wahl */
  var wahl = $('#wahl'), innen = $('#wahl-innen');
  if (wahl && innen) {
    var fragen = T.fragen;
    var antw = [], daten = {};
    $$('.ofen').forEach(function (k) {
      var dds = $$('dd', k), img = $('img', k);
      daten[k.id] = { name: $('h3', k).textContent, preis: dds[0].textContent, zeit: dds[1].textContent, src: img.getAttribute('src'), alt: img.alt };
    });
    function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
    function wechseln(bauen) {
      if (ruhig || !innen.firstChild) { bauen(); return; }
      innen.classList.add('wechsel');
      setTimeout(function () { bauen(); innen.classList.remove('wechsel'); }, 180);
    }
    function kopf(text, anteil) {
      innen.appendChild(el('p', 'wahl-schritt', text));
      var b = el('div', 'wahl-balken'), i = el('i'); i.style.transform = 'scaleX(' + anteil + ')'; b.appendChild(i); innen.appendChild(b);
    }
    function frage(n, fokus) {
      innen.textContent = '';
      kopf(T.schritt(n + 1), (n + 1) / 4);
      var h = el('h3', '', fragen[n].f); h.tabIndex = -1; innen.appendChild(h);
      var box = el('div', 'wahl-antworten' + (fragen[n].a.length === 2 ? ' zwei' : ''));
      fragen[n].a.forEach(function (a) {
        var b = el('button', '', a[1]); b.type = 'button';
        b.addEventListener('click', function () {
          antw[n] = a[0]; antw.length = n + 1;
          wechseln(function () { if (a[0] === 'alt' || n === 2) ergebnis(); else frage(n + 1, true); });
        });
        box.appendChild(b);
      });
      innen.appendChild(box);
      if (n > 0) {
        var z = el('button', 'wahl-zurueck', T.zurueck); z.type = 'button';
        z.addEventListener('click', function () { wechseln(function () { frage(n - 1, true); }); });
        innen.appendChild(z);
      }
      if (fokus) h.focus({ preventScroll: true });
    }
    function waehlen() {
      if (antw[0] === 'alt') return ['ofen-san', T.san];
      var tag = antw[0] === 'taeglich', offen = antw[1] === 'offen', feuer = antw[2] === 'feuer';
      var p = { k: (tag ? 2 : 0) + (offen ? 0 : 1) + (feuer ? 0 : 1), h: (tag ? 0 : 2) + (offen ? 0 : 1) + (feuer ? 1 : 0), d: (offen ? 2 : 0) + (feuer ? 1 : 0) + (tag ? 0 : 0.5) };
      if (p.d > p.k && p.d > p.h) return ['ofen-durch', T.durch + (tag ? T.durchTag : '')];
      if (p.k >= p.h) return ['ofen-kachel', T.kachel + (feuer ? T.kachelFeuer : '') + (offen ? T.kachelOffen : '')];
      return ['ofen-heiz', feuer ? T.heizFeuer : T.heizWaerme];
    }
    function ergebnis() {
      var w = waehlen(), d0 = daten[w[0]], name = d0.name;
      innen.textContent = '';
      kopf(T.vorschlag, 1);
      var box = el('div', 'wahl-ergebnis'), foto = new Image();
      foto.src = d0.src; foto.alt = d0.alt; foto.width = 800; foto.height = 533;
      box.appendChild(foto);
      var txt = el('div'), h = el('h3', '', name); h.tabIndex = -1; txt.appendChild(h);
      txt.appendChild(el('p', '', w[1]));
      var dl = el('dl');
      [[T.kosten, d0.preis], [T.bauzeit, d0.zeit]].forEach(function (z) {
        var d = el('div'); d.appendChild(el('dt', '', z[0])); d.appendChild(el('dd', '', z[1])); dl.appendChild(d);
      });
      txt.appendChild(dl);
      var kn = el('div', 'knoepfe'), ja = el('a', 'btn btn-glut', T.anfragen); ja.href = '#anfrage';
      ja.addEventListener('click', function () {
        var sel = doc.getElementById('f-was');
        if (sel) $$('option', sel).forEach(function (o) { if (o.textContent === name) sel.value = o.value; });
      });
      var neu = el('button', 'btn btn-rand', T.neu); neu.type = 'button';
      neu.addEventListener('click', function () { antw = []; wechseln(function () { frage(0, true); }); });
      kn.appendChild(ja); kn.appendChild(neu); txt.appendChild(kn);
      box.appendChild(txt); innen.appendChild(box);
      h.focus({ preventScroll: true });
    }
    wahl.hidden = false;
    frage(0, false);
  }
})();
