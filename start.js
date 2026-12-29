/* Startseite v3: kein Framework. Jahr, Linie unter der Kopfzeile, Vorher/Nachher. */
(function () {
  'use strict';

  var y = document.getElementById('year');
  if (y) y.textContent = String(new Date().getFullYear());

  var nav = document.getElementById('nav');
  var onScroll = function () { nav.classList.toggle('is-scrolled', window.scrollY > 8); };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* Vorher/Nachher: 100 = nur Vorher, 0 = nur Nachher */
  var stage = document.getElementById('baStage');
  var bVor = document.getElementById('baVor');
  var bNach = document.getElementById('baNach');
  if (!stage || !bVor || !bNach) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var noanim = /[?&]noanim/.test(location.search); /* fuer Screenshots und Tests */
  var pos = 100, raf = 0, touched = false;

  var set = function (v) {
    pos = Math.max(0, Math.min(100, v));
    stage.style.setProperty('--pos', pos + '%');
    /* Griff bleibt am Rand ganz sichtbar */
    var w = stage.clientWidth, x = w * pos / 100, m = 30;
    stage.style.setProperty('--shift', (Math.max(m, Math.min(w - m, x)) - x) + 'px');
    bVor.setAttribute('aria-pressed', String(pos >= 99));
    bNach.setAttribute('aria-pressed', String(pos <= 1));
  };
  var glide = function (to, dur) {
    cancelAnimationFrame(raf);
    if (reduce || noanim) { set(to); return; }
    var from = pos, start = 0;
    var tick = function (t) {
      if (!start) start = t;
      var p = Math.min(1, (t - start) / dur);
      var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; /* weich an, weich aus */
      set(from + (to - from) * e);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };

  bVor.addEventListener('click', function () { touched = true; glide(100, 700); });
  bNach.addEventListener('click', function () { touched = true; glide(0, 700); });

  /* Ziehen: erst ab einer klaren Bewegung zur Seite, damit Scrollen am Handy nichts verstellt */
  var down = null, dragging = false;
  var toPos = function (ev) {
    var r = stage.getBoundingClientRect();
    return (ev.clientX - r.left) / r.width * 100;
  };
  stage.addEventListener('pointerdown', function (ev) {
    if (ev.button) return;
    down = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
    dragging = ev.pointerType === 'mouse';
    if (dragging) { touched = true; cancelAnimationFrame(raf); set(toPos(ev)); }
  });
  window.addEventListener('pointermove', function (ev) {
    if (!down || ev.pointerId !== down.id) return;
    if (!dragging) {
      var dx = Math.abs(ev.clientX - down.x), dy = Math.abs(ev.clientY - down.y);
      if (dx < 8 || dx < dy) return;
      dragging = true; touched = true; cancelAnimationFrame(raf);
    }
    set(toPos(ev));
  }, { passive: true });
  var up = function () { down = null; dragging = false; };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  /* Der eine bewegte Moment: einmal von Vorher zu Nachher, sobald der Vergleich im Bild ist */
  if (reduce) { set(50); return; }
  if (noanim) { set(0); return; }
  set(100);
  var play = function () { if (!touched) glide(0, 1500); };
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      setTimeout(play, 900);
    }, { threshold: 0.6 });
    io.observe(stage);
  } else {
    setTimeout(play, 900);
  }
})();

/* Extras: Bildschirm richtet sich auf, Film spielt, solange er zu sehen ist */
(function () {
  'use strict';
  var box = document.getElementById('screen'), film = document.getElementById('screenFilm');
  if (!box || !film) return;
  var ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var sparen = navigator.connection && navigator.connection.saveData;
  if (!('IntersectionObserver' in window)) { box.classList.add('is-in'); return; }
  var geladen = false, sichtbar = false;
  film.addEventListener('playing', function () { box.classList.add('is-playing'); });
  /* Ende: kurz stehen lassen, zum Startbild ueberblenden, dann von vorn (ohne sichtbaren Sprung) */
  film.addEventListener('ended', function () {
    setTimeout(function () {
      box.classList.remove('is-playing');
      setTimeout(function () { film.currentTime = 0; if (sichtbar) film.play().catch(function () {}); }, 700);
    }, 2200);
  });
  new IntersectionObserver(function (e) {
    var da = e[0].isIntersecting; sichtbar = da;
    box.classList.toggle('is-in', da || box.classList.contains('is-in'));
    if (ruhig || sparen) return;
    if (da) {
      if (!geladen) { geladen = true; film.src = film.getAttribute('data-src'); }
      if (film.ended) { box.classList.remove('is-playing'); film.currentTime = 0; }
      film.play().catch(function () {});
    } else { film.pause(); }
  }, { threshold: 0.45 }).observe(box);
})();

/* Waehrung waehlen: Pfund, Dollar oder Euro (nur auf der englischen Seite vorhanden) */
(function () {
  'use strict';
  var box = document.getElementById('cur');
  if (!box) return;
  var felder = document.querySelectorAll('[data-cur]'), knoepfe = box.querySelectorAll('button');
  var art = '', waehrung = 'gbp', zahl = document.getElementById('zahl-en');
  var setze = function (w, merken) {
    waehrung = w;
    for (var i = 0; i < felder.length; i++) felder[i].textContent = felder[i].getAttribute('data-' + w + art) || felder[i].getAttribute('data-' + w);
    for (var k = 0; k < knoepfe.length; k++) knoepfe[k].setAttribute('aria-pressed', String(knoepfe[k].getAttribute('data-set') === w));
    if (merken) { try { localStorage.setItem('waehrung', w); } catch (e) {} }
  };
  if (zahl) {
    zahl.hidden = false;
    zahl.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'), alle = zahl.querySelectorAll('button');
      if (!b) return;
      art = b.getAttribute('data-set') === 'raten' ? '-r' : '';
      for (var k = 0; k < alle.length; k++) alle[k].setAttribute('aria-pressed', String(alle[k] === b));
      setze(waehrung, false);
    });
  }
  var start = null;
  try { start = localStorage.getItem('waehrung'); } catch (e) {}
  if (!/^(gbp|usd|eur)$/.test(start || '')) {
    var zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    start = /^America\//.test(zone) ? 'usd' : (zone === 'Europe/London' || zone === 'Europe/Belfast') ? 'gbp' : /^Europe\//.test(zone) ? 'eur' : 'gbp';
  }
  box.hidden = false;
  setze(start, false);
  box.addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (b) setze(b.getAttribute('data-set'), true);
  });
})();

/* Zahlungsart waehlen: einmal oder in 12 Raten */
(function () {
  'use strict';
  var box = document.getElementById('zahl');
  if (!box) return;
  var felder = document.querySelectorAll('[data-zahl]'), knoepfe = box.querySelectorAll('button');
  box.hidden = false;
  box.addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    var w = b.getAttribute('data-set');
    for (var i = 0; i < felder.length; i++) felder[i].textContent = felder[i].getAttribute('data-' + w);
    for (var k = 0; k < knoepfe.length; k++) knoepfe[k].setAttribute('aria-pressed', String(knoepfe[k] === b));
  });
})();
