/* Ulmbrecht Schreinerei (Muster): Einbauschrank als 3D-Modell.
   Eigener kleiner WebGL-Renderer, keine Bibliothek, kein fremder Server. */
(function () {
  "use strict";

  /* ---------- Maße in Metern ---------- */
  var RH = 2.5, ZF = 2.7, D = .62, KD = .596, H = 2.4, T = .019, SO = .08, FUG = .004, WD = .2, KN = 1.05, TAN = 1, FREI = 1.3;

  /* Aufteilung des Schranks. Wird auch ohne 3D für Preis und Anfrage gebraucht. */
  function plan(w) {
    var W = w.b / 100, RW = W + FREI + .025, XR = RW / 2, XL = -RW / 2, c1 = XR - .025, c0 = c1 - W;
    var schraeg = w.raum !== "gerade";
    function top(x) { return schraeg ? Math.min(H, KN - .04 + (XR - x) * TAN) : H; }
    var xs = schraeg ? XR - (H - KN + .04) / TAN : c1 + 1;
    var n = Math.ceil(W / .6 - 1e-6), fw = W / n, i, felder = [];
    for (i = 0; i < n; i++) felder.push([c0 + i * fw, c0 + (i + 1) * fw]);
    var regal = w.front === "regal" ? felder.shift() : null;
    var tueren = felder.map(function (f, j) { return { a: f[0], b: f[1], band: top(f[1]) < top(f[0]) - .001 || (j % 2 === 0 && j < felder.length - 1) ? 1 : -1 }; });
    var module = [], j = 0, schub = 0, stangen = 0, boeden = 0, k = 0;
    while (j < felder.length) {
      var paar = j + 1 < felder.length; if (paar && top(felder[j + 1][1]) < 2.06 && top(felder[j][1]) >= 2.06) paar = false;
      var m = { a: felder[j][0], b: felder[paar ? j + 1 : j][1], paar: paar };
      var hb = top(m.b);
      if (hb < 2.06) { m.art = "niedrig"; m.zahl = Math.max(1, Math.floor((hb - .28) / .4)); boeden += m.zahl; }
      else if (!paar) { m.art = "faecher"; schub += 2; boeden += 4; }
      else if (k % 2 === 0) { m.art = "haengen"; schub += 2; stangen += 1; boeden += 2; }
      else { m.art = "faecher"; schub += 4; boeden += 8; }
      module.push(m); j += paar ? 2 : 1; k++;
    }
    if (regal) boeden += 5;
    var fl = 0, st = 240;
    for (i = 0; i < st; i++) fl += top(c0 + (i + .5) * W / st) * W / st;
    return { W: W, RW: RW, XL: XL, XR: XR, c0: c0, c1: c1, top: top, xs: xs, schraeg: schraeg, spiegel: w.raum === "links", n: n, fw: fw,
      regal: regal, tueren: tueren, module: module, schub: schub, stangen: stangen, boeden: boeden, flaeche: fl, hMin: top(c1) };
  }
  window.SchrankPlan = plan;

  window.Schrank = function (leinwand) {
    var gl;
    try { gl = leinwand.getContext("webgl", { antialias: true, alpha: true }) || leinwand.getContext("experimental-webgl"); } catch (e) { gl = null; }
    if (!gl) return null;
    var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var hoch = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision > 0 ? "highp" : "mediump";

    /* ---------- Rechnen ---------- */
    function mal(a, b) { var o = new Float32Array(16); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
    function sicht(f, a, n, w, vx, vy) { var t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[8] = -(vx || 0); o[9] = -(vy || 0); o[0] = t / a; o[5] = t; o[10] = (w + n) / (n - w); o[11] = -1; o[14] = 2 * w * n / (n - w); return o; }
    function flach(l, r, u, ob, n, w) { var o = new Float32Array(16); o[0] = 2 / (r - l); o[5] = 2 / (ob - u); o[10] = -2 / (w - n); o[12] = -(r + l) / (r - l); o[13] = -(ob + u) / (ob - u); o[14] = -(w + n) / (w - n); o[15] = 1; return o; }
    function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    function kreuz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function punkt(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function schau(e, z, ob) {
      var f = norm([z[0] - e[0], z[1] - e[1], z[2] - e[2]]), s = norm(kreuz(f, ob)), u = kreuz(s, f);
      return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -punkt(s, e), -punkt(u, e), punkt(f, e), 1]);
    }
    function zufall(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function weich(t) { t = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - t, 3); }
    function sanft(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }

    /* ---------- Netz: 15 Zahlen je Ecke (Ort, Richtung, Farbe, Material, Flächenmaß, Zufallszahl) ---------- */
    function Netz() { this.a = []; }
    var N = Netz.prototype, EINS = [0, 0, 9, 9];
    N.e = function (p, n, c, m, u, s) { this.a.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m, u[0], u[1], u[2], u[3], s); };
    N.vier = function (p, n, c, m, u, s) { var o = [0, 1, 2, 0, 2, 3]; for (var i = 0; i < 6; i++) this.e(p[o[i]], n, c, m, u ? u[o[i]] : EINS, s || 0); };
    /* Quader. Oben und unten darf er schräg sein (yl, yr, ul, ur). faser: Laufrichtung des Holzes. */
    N.kiste = function (x0, y0, z0, x1, y1, z1, c, m, o) {
      o = o || {};
      var s = o.s || 0, fa = o.faser || "y", nur = o.nur, ohne = o.ohne || "", mm = o.mat || {}, self = this;
      var tl = o.yl != null ? o.yl : y1, tr = o.yr != null ? o.yr : y1, bl = o.ul != null ? o.ul : y0, br = o.ur != null ? o.ur : y0;
      var u0 = o.u0 || 0, dx = x1 - x0, wg = o.wg || dx, dz = z1 - z0, hl = tl - bl, hr = tr - br;
      function fl(name, P, n, U, dreh) {
        if ((nur && nur.indexOf(name) < 0) || ohne.indexOf(name) >= 0) return;
        if (dreh) U = U.map(function (q) { return [q[1], q[0], q[3], q[2]]; });
        var f = mm[name]; self.vier(P, n, f ? f[0] : c, f ? f[1] : m, U, s);
      }
      var UV = [[u0, 0, wg, hl], [u0 + dx, 0, wg, hr], [u0 + dx, hr, wg, hr], [u0, hl, wg, hl]];
      fl("v", [[x0, bl, z1], [x1, br, z1], [x1, tr, z1], [x0, tl, z1]], [0, 0, 1], UV, fa === "x");
      fl("h", [[x0, bl, z0], [x1, br, z0], [x1, tr, z0], [x0, tl, z0]], [0, 0, -1], UV, fa === "x");
      fl("l", [[x0, bl, z0], [x0, bl, z1], [x0, tl, z1], [x0, tl, z0]], [-1, 0, 0], [[0, 0, dz, hl], [dz, 0, dz, hl], [dz, hl, dz, hl], [0, hl, dz, hl]], fa === "z");
      fl("r", [[x1, br, z0], [x1, br, z1], [x1, tr, z1], [x1, tr, z0]], [1, 0, 0], [[0, 0, dz, hr], [dz, 0, dz, hr], [dz, hr, dz, hr], [0, hr, dz, hr]], fa === "z");
      var UO = [[u0, 0, wg, dz], [u0, dz, wg, dz], [u0 + dx, dz, wg, dz], [u0 + dx, 0, wg, dz]];
      fl("o", [[x0, tl, z0], [x0, tl, z1], [x1, tr, z1], [x1, tr, z0]], norm([-(tr - tl), dx, 0]), UO, fa === "x");
      fl("u", [[x0, bl, z0], [x0, bl, z1], [x1, br, z1], [x1, br, z0]], norm([br - bl, -dx, 0]), UO, fa === "x");
    };
    /* Rundstab zwischen zwei Punkten */
    N.stab = function (a, b, r, n, c, m) {
      var ax = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), h = Math.abs(ax[1]) > .9 ? [1, 0, 0] : [0, 1, 0], u = norm(kreuz(ax, h)), v = kreuz(ax, u), i;
      function p(q, w) { var cs = Math.cos(w) * r, sn = Math.sin(w) * r; return [q[0] + u[0] * cs + v[0] * sn, q[1] + u[1] * cs + v[1] * sn, q[2] + u[2] * cs + v[2] * sn]; }
      function nn(w) { var cs = Math.cos(w), sn = Math.sin(w); return [u[0] * cs + v[0] * sn, u[1] * cs + v[1] * sn, u[2] * cs + v[2] * sn]; }
      for (i = 0; i < n; i++) {
        var w0 = i / n * 6.2832, w1 = (i + 1) / n * 6.2832, n0 = nn(w0), n1 = nn(w1);
        this.e(p(a, w0), n0, c, m, EINS, 0); this.e(p(b, w0), n0, c, m, EINS, 0); this.e(p(b, w1), n1, c, m, EINS, 0);
        this.e(p(a, w0), n0, c, m, EINS, 0); this.e(p(b, w1), n1, c, m, EINS, 0); this.e(p(a, w1), n1, c, m, EINS, 0);
        this.e(a, [-ax[0], -ax[1], -ax[2]], c, m, EINS, 0); this.e(p(a, w1), [-ax[0], -ax[1], -ax[2]], c, m, EINS, 0); this.e(p(a, w0), [-ax[0], -ax[1], -ax[2]], c, m, EINS, 0);
        this.e(b, ax, c, m, EINS, 0); this.e(p(b, w0), ax, c, m, EINS, 0); this.e(p(b, w1), ax, c, m, EINS, 0);
      }
    };
    /* Drehkörper um die senkrechte Achse, Profil als [Radius, Höhe] */
    N.dreh = function (cx, cz, prof, n, c, m) {
      for (var k = 0; k < prof.length - 1; k++) {
        var a = prof[k], b = prof[k + 1], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1, ny = -dr / l, nr = dy / l;
        for (var i = 0; i < n; i++) {
          var w0 = i / n * 6.2832, w1 = (i + 1) / n * 6.2832, c0 = Math.cos(w0), s0 = Math.sin(w0), c1 = Math.cos(w1), s1 = Math.sin(w1);
          var P = [[cx + a[0] * c0, a[1], cz + a[0] * s0], [cx + b[0] * c0, b[1], cz + b[0] * s0], [cx + b[0] * c1, b[1], cz + b[0] * s1], [cx + a[0] * c1, a[1], cz + a[0] * s1]];
          var n0 = [nr * c0, ny, nr * s0], n1 = [nr * c1, ny, nr * s1];
          this.e(P[0], n0, c, m, EINS, 0); this.e(P[1], n0, c, m, EINS, 0); this.e(P[2], n1, c, m, EINS, 0);
          this.e(P[0], n0, c, m, EINS, 0); this.e(P[2], n1, c, m, EINS, 0); this.e(P[3], n1, c, m, EINS, 0);
        }
      }
    };

    /* ---------- Farben ---------- */
    var HOLZ = { eiche: [[.75, .615, .45], 0], nuss: [[.43, .285, .195], 1], esche: [[.88, .83, .73], 2], lack: [[.6, .645, .57], 3] };
    var WAND = [.955, .935, .895], SCHNITT = [.865, .835, .785], DIELE = [.8, .715, .6], WEISS = [.965, .955, .93], INNEN = [.87, .815, .715];
    var DUNKEL = [.15, .14, .13], METALL = [.2, .175, .15];
    var STOFF = [[.86, .83, .76], [.3, .36, .45], [.62, .66, .58], [.72, .5, .38], [.2, .22, .25], [.9, .89, .86], [.55, .5, .44], [.77, .7, .58]];
    var FZ0 = .72, FZ1 = 2.02, FY0 = .92, FY1 = 2.12;

    /* ---------- Szene: Raum und Schrank als Gruppen ---------- */
    function szene(w, pl) {
      var G = [], XL = pl.XL, XR = pl.XR, c0 = pl.c0, c1 = pl.c1, top = pl.top, r = zufall(7 + Math.round(pl.W * 10));
      var holz = HOLZ[w.holz][0], n, i;
      function gruppe(name, st, da, von, mehr) { var g = { name: name, n: new Netz(), st: st, da: da, von: von || [0, 0, 0], schatten: true }; if (mehr) for (var k in mehr) g[k] = mehr[k]; G.push(g); return g.n; }

      /* Raum */
      n = gruppe("raum", -1, 0);
      n.kiste(XL - WD, -.14, -WD, XR + WD, 0, ZF, SCHNITT, 9, { mat: { o: [DIELE, 2] } });
      var cut = { o: [SCHNITT, 9], l: [SCHNITT, 9], r: [SCHNITT, 9], h: [SCHNITT, 9] };
      if (!pl.schraeg) {
        n.kiste(XL - WD, 0, -WD, XR + WD, RH, 0, WAND, 1, { mat: cut });
        n.kiste(XR, 0, 0, XR + WD, RH, ZF, WAND, 1, { mat: { o: [SCHNITT, 9], v: [SCHNITT, 9], r: [SCHNITT, 9] } });
      } else {
        var dy = RH - KN, xk = XR - dy / TAN, ob = WD * 1.25, xk2 = xk + ob;
        n.kiste(XL - WD, 0, -WD, xk2, RH, 0, WAND, 1, { mat: cut, ohne: "r" });
        n.kiste(xk2, 0, -WD, XR + ob, RH, 0, WAND, 1, { mat: cut, yl: RH, yr: KN, ohne: "l" });
        n.kiste(XR, 0, 0, XR + ob, KN, ZF, WAND, 1, { mat: { v: [SCHNITT, 9], r: [SCHNITT, 9], o: [SCHNITT, 9] } });
        var nu = norm([-dy, -(XR - xk), 0]);
        n.vier([[xk, RH, 0], [XR, KN, 0], [XR, KN, ZF], [xk, RH, ZF]], nu, WAND, 1);
        n.vier([[XR, KN, ZF], [XR + ob, KN, ZF], [xk2, RH, ZF], [xk, RH, ZF]], [0, 0, 1], SCHNITT, 9);
        n.vier([[xk, RH, 0], [xk, RH, ZF], [xk2, RH, ZF], [xk2, RH, 0]], [0, 1, 0], SCHNITT, 9);
        n.vier([[XR + ob, KN, 0], [XR + ob, KN, ZF], [xk2, RH, ZF], [xk2, RH, 0]], norm([dy, XR - xk, 0]), SCHNITT, 9);
      }
      /* Fensterwand links, aus vier Teilen rund um die Öffnung */
      var fw = { l: [SCHNITT, 9], v: [SCHNITT, 9] };
      n.kiste(XL - WD, 0, 0, XL, FY0, ZF, WAND, 1, { mat: fw });
      n.kiste(XL - WD, FY1, 0, XL, RH, ZF, WAND, 1, { mat: { l: [SCHNITT, 9], v: [SCHNITT, 9], o: [SCHNITT, 9] } });
      n.kiste(XL - WD, FY0, 0, XL, FY1, FZ0, WAND, 1, { mat: { l: [SCHNITT, 9] }, ohne: "ou" });
      n.kiste(XL - WD, FY0, FZ1, XL, FY1, ZF, WAND, 1, { mat: fw, ohne: "ou" });
      /* Fensterrahmen, Sprosse, Fensterbank */
      var fx0 = XL - .17, fx1 = XL - .11, ra = .055;
      n.kiste(fx0, FY0, FZ0, fx1, FY0 + ra, FZ1, WEISS, 11); n.kiste(fx0, FY1 - ra, FZ0, fx1, FY1, FZ1, WEISS, 11);
      n.kiste(fx0, FY0, FZ0, fx1, FY1, FZ0 + ra, WEISS, 11); n.kiste(fx0, FY0, FZ1 - ra, fx1, FY1, FZ1, WEISS, 11);
      n.kiste(fx0, FY0, (FZ0 + FZ1) / 2 - .04, fx1, FY1, (FZ0 + FZ1) / 2 + .04, WEISS, 11);
      n.kiste(XL - .11, FY0, FZ0 - .04, XL + .04, FY0 + .028, FZ1 + .04, WEISS, 11);
      /* Sockelleisten */
      n.kiste(XL, 0, 0, XR, .07, .013, WEISS, 11);
      n.kiste(XL, 0, 0, XL + .013, .07, ZF, WEISS, 11);
      n.kiste(XR - .013, 0, D + .002, XR, .07, ZF, WEISS, 11);

      n = gruppe("glas", -1, 0, null, { schatten: false });
      n.vier([[XL - .14, FY0, FZ0], [XL - .14, FY0, FZ1], [XL - .14, FY1, FZ1], [XL - .14, FY1, FZ0]], [1, 0, 0], [1, 1, 1], 6);

      /* Nur für den Schatten: Decke und verlängerte Fensterwand, damit Licht nur durchs Fenster fällt */
      n = gruppe("huelle", -1, 0, null, { nurSchatten: true });
      n.kiste(XL - WD, RH + .02, -WD, XR + 2, RH + .08, ZF + 9, WAND, 0);
      n.kiste(XL - WD, 0, ZF, XL, RH + .05, ZF + 9, WAND, 0);

      /* Schrank: Sockel, Boden, Rückwand */
      n = gruppe("sockel", 0, .55, [0, 0, 1.3]);
      n.kiste(c0 + .002, 0, .02, c1, SO, KD - .035, DUNKEL, 8);
      n = gruppe("boden", .12, .6, [0, 1.1, 0]);
      n.kiste(c0, SO, 0, c1, SO + T, KD, INNEN, 4, { faser: "x", s: 3 });
      n = gruppe("rueck", .25, .7, [0, 2.6, 0]);
      if (pl.xs < c1) {
        var xm = Math.max(c0, pl.xs);
        if (xm > c0) n.kiste(c0, SO + T, 0, xm, H, .008, INNEN, 4, { s: 5, wg: pl.W, ohne: "r" });
        n.kiste(xm, SO + T, 0, c1, H, .008, INNEN, 4, { s: 5, u0: xm - c0, wg: pl.W, yl: top(xm), yr: top(c1), ohne: "l" });
      } else n.kiste(c0, SO + T, 0, c1, H, .008, INNEN, 4, { s: 5 });

      /* Seiten und Mittelwände, jede fällt einzeln von oben ein */
      var zaehler = 0;
      function wange(x0, x1, mat, farbe, sd) {
        var nn = gruppe("wand" + zaehler, .5 + zaehler * .13, .6, [0, 1.6, 0]); zaehler++;
        nn.kiste(x0, SO + T, .008, x1, H, KD, farbe, mat, { s: sd, yl: top(x0) - T, yr: top(x1) - T });
      }
      wange(c0, c0 + T, 3, holz, 11);
      var grenzen = [];
      if (pl.regal) grenzen.push([pl.regal[1], true]);
      pl.module.forEach(function (m, k) { if (k < pl.module.length - 1) grenzen.push([m.b, false]); });
      grenzen.forEach(function (g, k) { wange(g[0] - T / 2, g[0] + T / 2, g[1] ? 3 : 4, g[1] ? holz : INNEN, 13 + k); });
      wange(c1 - T, c1, 4, INNEN, 12);

      /* Deckel, folgt der Schräge */
      n = gruppe("deckel", .55 + zaehler * .13, .6, [0, .9, 0]);
      var xe = Math.min(c1, Math.max(c0, pl.xs));
      if (xe > c0) n.kiste(c0, H - T, 0, xe, H, KD, INNEN, 4, { faser: "x", s: 8, mat: { o: [holz, 3], v: [holz, 3] } });
      if (xe < c1) n.kiste(xe, 0, 0, c1, 0, KD, INNEN, 4, { faser: "x", s: 9, ul: top(xe) - T, ur: top(c1) - T, yl: top(xe), yr: top(c1) });
      /* Passleiste zur Wand */
      n.kiste(c1, SO, KD - .02, XR, top(c1) - FUG, KD + .021, holz, 3, { s: 17 });
      var tInnen = .75 + zaehler * .13;

      /* Offenes Regalfeld mit ein paar Dingen */
      if (pl.regal) {
        n = gruppe("regal", tInnen, .6, [0, 0, 1]);
        var ra0 = pl.regal[0] + T, ra1 = pl.regal[1] - T / 2;
        n.kiste(ra0, SO + T, .008, ra1, H - T, .016, holz, 13, { s: 21 });
        n.kiste(c0 + T, SO + T, .008, c0 + T + .002, H - T, KD, holz, 13, { s: 22, nur: "r" });
        var hoehen = [.5, .88, 1.26, 1.64, 2.02];
        hoehen.forEach(function (y, k) { n.kiste(ra0, y, .016, ra1, y + T, KD - .004, holz, 13, { faser: "x", s: 23 + k }); });
        n.kiste(ra0, SO + T, .016, ra1, SO + T + .002, KD, holz, 13, { faser: "x", s: 29, nur: "o" });
        var rb = ra1 - ra0, mx = (ra0 + ra1) / 2;
        function buecher(y, x, zahl, liegend) {
          for (var q = 0; q < zahl; q++) {
            var d = .022 + r() * .022, hh = .19 + r() * .07, f = STOFF[Math.floor(r() * STOFF.length)];
            if (liegend) { n.kiste(x, y + q * .034, .14, x + .2 + r() * .04, y + q * .034 + .03, .14 + .15 + r() * .02, f, 12); }
            else { n.kiste(x, y, .17 + r() * .03, x + d, y + hh, .34, f, 12); x += d + .002; }
          }
        }
        buecher(1.64 + T, ra0 + .04, Math.min(7, Math.floor((rb - .2) / .034)), false);
        buecher(.88 + T, ra0 + .05, 3, true);
        n.dreh(ra1 - .13, .3, [[.001, 1.26 + T], [.05, 1.26 + T], [.075, 1.34], [.07, 1.42], [.035, 1.5], [.028, 1.56], [.036, 1.575]], 20, [.83, .78, .7], 12);
        n.dreh(mx, .3, [[.001, .5 + T], [.06, .5 + T], [.125, .565], [.128, .575], [.118, .575], [.055, .525]], 22, [.34, .36, .37], 12);
        buecher(2.02 + T, ra1 - .26, 2, true);
        n.dreh(ra0 + .11, .28, [[.001, 2.02 + T], [.04, 2.02 + T], [.058, 2.1], [.05, 2.19], [.03, 2.24], [.034, 2.25]], 18, [.72, .5, .38], 12);
      }

      /* Innenleben je Modul */
      pl.module.forEach(function (m, k) {
        var nn = gruppe("innen" + k, tInnen + .15 + k * .14, .6, [0, 0, 1.1]);
        var a = m.a + (k === 0 && !pl.regal ? T : T / 2), b = m.b - (k === pl.module.length - 1 ? T : T / 2), hb = top(m.b) - T, br = b - a;
        function brett(x0, x1, y) { nn.kiste(x0, y, .008, x1, y + T, KD - .03, INNEN, 4, { faser: "x", s: 31 + k + y }); }
        function schub(x0, x1, y0, y1) {
          nn.kiste(x0 + .004, y0 + .004, KD - .05, x1 - .004, y1 - .003, KD - .028, INNEN, 4, { faser: "x", s: 41 + k + y0 });
          nn.kiste((x0 + x1) / 2 - .07, y1 - .045, KD - .0285, (x0 + x1) / 2 + .07, y1 - .022, KD - .0275, DUNKEL, 8, { nur: "v" });
          nn.kiste(x0 + .004, y0 + .004, .05, x1 - .004, y1 - .003, KD - .05, [.8, .75, .66], 0, { nur: "o" });
        }
        function stapel(x, y, zahl) { for (var q = 0; q < zahl; q++) { var f = STOFF[Math.floor(r() * STOFF.length)], v = (r() - .5) * .02; nn.kiste(x + v, y + q * .052, .1, x + v + .27 + r() * .03, y + q * .052 + .048, .46, f, 7); } }
        function spalte(x0, x1, zahlSchub) {
          var y = SO + T, q;
          for (q = 0; q < zahlSchub; q++) { schub(x0, x1, y, y + .21); y += .21; }
          if (zahlSchub) { brett(x0, x1, y); }
          [.9, 1.26, 1.62, 1.98].forEach(function (yy) { if (yy < hb - .15) { brett(x0, x1, yy); if (r() > .25) stapel(x0 + .05 + r() * .04, yy + T, 1 + Math.floor(r() * 3)); if (x1 - x0 > .75 && r() > .3) stapel(x0 + .42 + r() * .05, yy + T, 1 + Math.floor(r() * 3)); } });
          if (zahlSchub && r() > .2) stapel(x0 + .06, y + T, 2);
        }
        if (m.art === "niedrig") {
          for (var q = 1; q <= m.zahl; q++) { var yy = SO + T + q * .4 - .1; if (yy < hb - .12) { brett(a, b, yy); if (yy < top(m.b) - .3 && r() > .3) stapel(a + .06, yy + T, 1 + Math.floor(r() * 2)); } }
          stapel(a + .08, SO + T, 2);
        } else if (m.art === "haengen") {
          schub(a, b, SO + T, SO + T + .21); schub(a, b, SO + T + .21, SO + T + .42); brett(a, b, SO + T + .42);
          brett(a, b, 2.02);
          var ys = 1.93; nn.stab([a, ys, KD / 2], [b, ys, KD / 2], .011, 10, [.62, .6, .56], 5);
          var x = a + .07 + r() * .05;
          while (x < b - .09) {
            var f = STOFF[Math.floor(r() * STOFF.length)], lang = .62 + r() * .42, dick = .028 + r() * .02;
            nn.kiste(x, ys - .1 - lang, KD / 2 - .2, x + dick, ys - .05, KD / 2 + .2, f, 7, { yl: ys - .06, yr: ys - .06 });
            nn.kiste(x + dick / 2 - .003, ys - .05, KD / 2 - .004, x + dick / 2 + .003, ys + .02, KD / 2 + .004, [.3, .28, .26], 0);
            x += dick + .028 + r() * .03; if (r() > .8) x += .09;
          }
          stapel(a + .08, 2.02 + T, 2); if (br > .8) stapel(b - .4, 2.02 + T, 1);
        } else if (m.paar) {
          var mi = (a + b) / 2;
          nn.kiste(mi - T / 2, SO + T, .008, mi + T / 2, hb, KD - .03, INNEN, 4, { s: 51 + k });
          spalte(a, mi - T / 2, 2); spalte(mi + T / 2, b, 2);
        } else spalte(a, b, 2);
        /* Lichtleiste innen, vorn an der Seite */
        nn.kiste(a + .001, SO + T + .02, KD - .02, a + .007, Math.min(hb, top(a + .01) - T) - .02, KD - .008, [.93, .9, .82], 10);
      });

      /* Türen und Griffe. Jede Tür ist eine eigene Gruppe mit ihrem Band (Drehachse). */
      var tT = tInnen + .5 + pl.module.length * .14;
      pl.tueren.forEach(function (t, k) {
        var band = { x: t.band > 0 ? t.a + FUG / 2 : t.b - FUG / 2, s: t.band, k: k }, st = tT + k * .13;
        var nn = gruppe("tuer" + k, st, .7, [0, 0, .75], { band: band });
        var a = t.a + FUG / 2, b = t.b - FUG / 2, y0 = SO + .003, z0 = KD + .002, z1 = KD + .021, tb = b - a, sd = 61 + k * 1.37;
        if (pl.xs > a + .001 && pl.xs < b - .001) {
          nn.kiste(a, y0, z0, pl.xs, H - FUG, z1, holz, 3, { s: sd, wg: tb, ohne: "r" });
          nn.kiste(pl.xs, y0, z0, b, H, z1, holz, 3, { s: sd, u0: pl.xs - a, wg: tb, yl: H - FUG, yr: top(b) - FUG, ohne: "l" });
        } else nn.kiste(a, y0, z0, b, H, z1, holz, 3, { s: sd, yl: top(a) - FUG, yr: top(b) - FUG });
        if (w.front !== "grifflos") {
          var ng = gruppe("griff" + k, st + .55, .45, [0, 0, .3], { band: band });
          var gx = t.band > 0 ? b - .05 : a + .05, hk = Math.min(top(a), top(b)), gy = hk > 1.6 ? 1.06 : hk * .62, gl2 = .17, gz = z1 + .028;
          ng.stab([gx, gy - gl2, gz], [gx, gy + gl2, gz], .0075, 10, METALL, 5);
          ng.stab([gx, gy - gl2 + .04, z1], [gx, gy - gl2 + .04, gz], .005, 8, METALL, 5);
          ng.stab([gx, gy + gl2 - .04, z1], [gx, gy + gl2 - .04, gz], .005, 8, METALL, 5);
        }
      });
      var ende = 0; G.forEach(function (g) { ende = Math.max(ende, g.st + g.da); });
      G.ende = ende; return G;
    }

    /* ---------- Schattierer ---------- */
    var KOPF = "precision " + hoch + " float;\n";
    var VS = "attribute vec3 aP,aN,aC;attribute float aM,aZ;attribute vec4 aU;uniform mat4 uVP,uLi,uM;uniform float uSp;varying vec3 vP,vN,vC;varying float vM,vZ;varying vec4 vU,vS;" +
      "void main(){vec4 p=uM*vec4(aP,1.);vP=p.xyz;vN=(uM*vec4(aN,0.)).xyz;vC=aC;vM=aM;vZ=aZ;vU=aU;vS=uLi*p;vec4 g=uVP*p;g.x*=uSp;gl_Position=g;}";
    var VT = "attribute vec3 aP;uniform mat4 uLi,uM;void main(){gl_Position=uLi*(uM*vec4(aP,1.));}";
    var FT = KOPF + "void main(){vec4 e=fract(gl_FragCoord.z*vec4(1.,255.,65025.,16581375.));e-=e.yzww*vec4(1./255.,1./255.,1./255.,0.);gl_FragColor=e;}";
    var FS = KOPF + [
      "varying vec3 vP,vN,vC;varying float vM,vZ;varying vec4 vU,vS;",
      "uniform sampler2D uSch;uniform vec3 uL,uAuge;uniform vec4 uR,uK,uSl;uniform float uPx,uArt,uInnen,uBias,uWeich,uDa;",
      "float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
      "float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}",
      "float fein(float px,float f){return clamp(2.-px*f*3.,0.,1.);}",
      /* Holzmaserung: q.x quer, q.y längs der Faser, in Metern */
      "vec3 holz(vec3 c,vec2 q,float sd,float art,float px){",
      " vec2 p=q+vec2(sd*3.71,sd*11.3);float lang=ns(vec2(p.x*2.1,p.y*.3))+.5*ns(vec2(p.x*5.,p.y*.7));",
      " float k=art<.5?24.:art<1.5?13.:art<2.5?18.:16.;float zug=art>.5&&art<1.5?3.4:art>1.5&&art<2.5?2.2:1.3;",
      " float r=fract(p.x*k+lang*zug);float band=smoothstep(0.,.6,r)*smoothstep(1.,.75,r);band=mix(.6,band,fein(px,k));",
      " float g1=ns(vec2(p.x*15.,p.y*.22));float g2=mix(.5,ns(vec2(p.x*58.,p.y*.5)),fein(px,58.));float g3=mix(.5,ns(vec2(p.x*230.,p.y*1.6)),fein(px,230.));",
      " if(art<.5){c*=.91+.05*band+.1*g1;c*=.94+.12*g2;c*=1.04-.09*g3;c=mix(c,c*vec3(1.04,.98,.9),.5*lang/1.5);}",
      " else if(art<1.5){c*=.76+.2*band+.22*g1;float st=smoothstep(.5,.9,ns(vec2(p.x*6.5,p.y*.42)+3.));c=mix(c,c*vec3(.62,.56,.52),st*.6);c*=.92+.15*g2;c*=1.03-.07*g3;c=mix(c,c*vec3(1.12,.96,.8),.4*lang/1.5);}",
      " else if(art<2.5){c*=.93+.07*band+.05*g1;c=mix(c,c*vec3(.94,.88,.78),.45*(1.-band)*fein(px,k));c*=.96+.07*g2;c*=1.02-.04*g3;}",
      " else if(art<3.5){c*=.985+.03*ns(q*2.5+sd);}",
      " else if(art<4.5){c*=.94+.04*band+.05*g1;c*=.97+.05*g2;}",
      " else{c*=.92+.05*band+.08*g1;c*=.95+.09*g2;c*=1.03-.07*g3;c=mix(c,c*vec3(1.05,.98,.88),.4*lang/1.5);}",
      " return c;}",
      "float tief(vec2 o){vec4 c=texture2D(uSch,o);return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}",
      "float schatten(float nl){vec3 s=vS.xyz/vS.w*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.)return 0.;float b=uBias*(1.+3.*(1.-nl)),t=0.;",
      " float w=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;float cs=cos(w),sn=sin(w);",
      " for(int i=0;i<16;i++){float fi=float(i);float rr=sqrt((fi+.5)/16.)*uWeich;float an=fi*2.39996;vec2 o=vec2(cos(an),sin(an))*rr;t+=step(s.z-b,tief(s.xy+vec2(o.x*cs-o.y*sn,o.x*sn+o.y*cs)));}return t/16.;}",
      "float hk(float x){return uSl.x>.5?min(uK.w,uSl.y-.04+(uR.y-x)*uSl.z):uK.w;}",
      "float eb(vec3 n,vec3 np,float d,float r){return clamp(.5-.5*dot(n,np),0.,1.)*exp(-max(d,0.)/r);}",
      "void main(){",
      " vec3 n=normalize(vN),c=vC;vec3 V=normalize(uAuge-vP);float px=length(uAuge-vP)*uPx;float m=vM;",
      " if(m>5.5&&m<6.5){gl_FragColor=vec4(mix(vec3(1.,.985,.94),vec3(.9,.95,1.),smoothstep(.9,2.3,vP.y)),1.);return;}",
      " if(m>8.5&&m<9.5){gl_FragColor=vec4(c*(.93+.07*n.y+.04*n.z),1.);return;}",
      " if(m>9.5&&m<10.5){gl_FragColor=vec4(mix(c*.55,vec3(1.,.95,.84),uInnen),1.);return;}",
      " bool innen=(m>3.5&&m<4.5)||(m>6.5&&m<7.5)||(m>-.5&&m<.5)||(m>4.5&&m<5.5&&vP.z<uK.z-.03);",
      " float glanz=0.;",
      " if((m>2.5&&m<4.5)||m>12.5){",
      "  float e=min(min(vU.x,vU.z-vU.x),min(vU.y,vU.w-vU.y));float bb=min(max(.0035,px*1.15),min(vU.z,vU.w)*.3);float art=m>3.5&&m<4.5?4.:uArt;",
      "  c*=.955+.09*h1(vec2(vZ,7.));c=holz(c,vU.xy,vZ,art,px);c*=mix(m>3.5&&m<4.5?.8:.56,1.,smoothstep(0.,bb,e));glanz=art>2.5&&art<3.5?.05:.035;}",
      " else if(m>1.5&&m<2.5){float bw=.15;float id=floor(vP.x/bw);float zz=vP.z+h1(vec2(id,1.))*2.;float sg=floor(zz/1.9);float tn=h1(vec2(id,sg));",
      "  c*=.93+.11*tn;c=holz(c,vec2(vP.x,vP.z),tn*9.,5.,px);float ex=bw*.5-abs(fract(vP.x/bw)-.5)*bw;float ez=.95-abs(fract(zz/1.9)-.5)*1.9;",
      "  float fu=smoothstep(.0006,.0006+max(.0012,px*.9),min(ex,ez));c*=mix(1.,mix(.6,1.,fu),clamp(2.2-px/.004,.3,1.));glanz=.1;}",
      " else if(m>.5&&m<1.5){c*=.985+.03*ns(vP.xy*4.+vP.z*3.);}",
      " else if(m>6.5&&m<7.5){c*=.92+.12*ns(vec2(vP.x*60.+vP.z*50.,vP.y*70.))*fein(px,60.);}",
      /* Umgebung: weiche Verschattung an Boden, Wänden, Schräge und am Schrank, aus den Maßen gerechnet */
      " float ao=1.;ao-=.36*eb(n,vec3(0.,1.,0.),vP.y,.34);ao-=.32*eb(n,vec3(0.,0.,1.),vP.z,.4);ao-=.32*eb(n,vec3(1.,0.,0.),vP.x-uR.x,.4);",
      " if(uSl.x<.5||vP.y<uSl.y)ao-=.32*eb(n,vec3(-1.,0.,0.),uR.y-vP.x,.4);",
      " if(uSl.x>.5){float q=inversesqrt(1.+uSl.z*uSl.z);ao-=.3*eb(n,vec3(-uSl.z,-1.,0.)*q,(uSl.y+(uR.y-vP.x)*uSl.z-vP.y)*q,.3);}",
      " if(m>.5&&m<2.5||m>10.5&&m<11.5){float cx=clamp(vP.x,uK.x,uK.y);vec3 dd=vec3(max(uK.x-vP.x,0.),max(vP.y-hk(cx),0.),max(vP.z-uK.z,0.));ao-=.42*uDa*exp(-length(dd)/.2);}",
      " if(innen||m>11.5){ao*=mix(.74,1.,smoothstep(0.,.6,vP.z));}",
      " if(m>12.5){ao*=mix(.74,1.,smoothstep(0.,.55,vP.z));}",
      " ao=max(ao,.2);",
      " float nl=max(dot(n,uL),0.);float s=schatten(nl);",
      " vec3 fm=vec3(uR.x-.1,1.55,1.37)-vP;float fq=dot(fm,fm);float fk=max((dot(n,fm)*inversesqrt(fq)+.25)/1.25,0.)/(1.+fq*.16);if(innen)fk*=.35;",
      " vec3 hell=mix(vec3(.74,.705,.66),vec3(.95,.94,.93),n.y*.5+.5)*ao;hell+=vec3(.86,.9,.96)*fk*.5*(.4+.6*ao);",
      " vec3 sonne=vec3(1.08,.95,.76)*nl*s*.8;",
      " if(innen||m>11.5&&m<12.5)hell+=vec3(1.,.84,.62)*uInnen*.3;",
      " vec3 f=c*(hell+sonne);",
      " vec3 hv=normalize(V+uL);f+=vec3(1.,.95,.85)*pow(max(dot(n,hv),0.),50.)*glanz*4.*s;",
      " if(m>1.5&&m<2.5){f+=vec3(1.,.98,.93)*pow(1.-max(dot(n,V),0.),3.)*.1*ao;}",
      " if(m>4.5&&m<5.5){vec3 hf=normalize(V+normalize(fm));f=c*(hell+sonne)*.8+vec3(1.,.96,.9)*(pow(max(dot(n,hf),0.),24.)*.5+pow(max(dot(n,hv),0.),40.)*s*.8);}",
      " f=mix(f,vec3(.78)+.22*(1.-exp(-(f-.78)/.22)),step(.78,f));",
      " gl_FragColor=vec4(f,1.);}"
    ].join("\n");

    function teil(art, q) { var s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    function programm(v, f, namen) {
      var p = gl.createProgram(); gl.attachShader(p, teil(gl.VERTEX_SHADER, v)); gl.attachShader(p, teil(gl.FRAGMENT_SHADER, f));
      ["aP", "aN", "aC", "aM", "aU", "aZ"].forEach(function (a, i) { gl.bindAttribLocation(p, i, a); });
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      var o = { p: p }; namen.forEach(function (x) { o[x] = gl.getUniformLocation(p, x); }); return o;
    }
    var pb, pt;
    try {
      pb = programm(VS, FS, ["uVP", "uLi", "uM", "uSp", "uSch", "uL", "uAuge", "uR", "uK", "uSl", "uPx", "uArt", "uInnen", "uBias", "uWeich", "uDa"]);
      pt = programm(VT, FT, ["uLi", "uM"]);
    } catch (e) { if (window.console) console.warn(String(e)); return null; }

    var gross = Math.max(screen.width, screen.height) > 1000 && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 2048, SG = gross ? 2048 : 1024;
    var karte = (function (g) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, g, g, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      var d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, g, g);
      var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t: t, f: f };
    })(SG);

    /* Sonne von links vorn oben, durchs Fenster */
    var L = norm([-.72, .47, .42]), licht = null, bias = .001, weite = .004;
    function lichtFuer(pl) {
      var m = [0, 1.2, 1.2], V = schau([m[0] + L[0] * 14, m[1] + L[1] * 14, m[2] + L[2] * 14], m, [0, 1, 0]);
      var a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], i, k;
      for (i = 0; i < 8; i++) {
        var p = [i & 1 ? pl.XR + .3 : pl.XL - .3, i & 2 ? RH + .1 : -.15, i & 4 ? ZF + .3 : -.25];
        for (k = 0; k < 3; k++) { var v = V[k] * p[0] + V[4 + k] * p[1] + V[8 + k] * p[2] + V[12 + k]; a[k] = Math.min(a[k], v); b[k] = Math.max(b[k], v); }
      }
      var nah = -b[2] - 9, fern = -a[2] + .3;
      licht = mal(flach(a[0], b[0], a[1], b[1], nah, fern), V);
      bias = .011 / (fern - nah); weite = .03 / Math.max(b[0] - a[0], b[1] - a[1]);
    }

    /* ---------- Zustand ---------- */
    var gruppen = [], plAkt = null, wAkt = null, schattenAlt = true, artNr = 0;
    var bau = 1e9, bauEnde = 0, bauFest = -1, auf = 0, aufZiel = 0, innenLicht = 0;
    function baue(w) {
      var pl = plan(w), G = szene(w, pl), i;
      for (i = 0; i < gruppen.length; i++) gl.deleteBuffer(gruppen[i].buf);
      gruppen = G.map(function (g) {
        var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.n.a), gl.STATIC_DRAW);
        return { buf: buf, zahl: g.n.a.length / 15, st: g.st, da: g.da, von: g.von, band: g.band, schatten: g.schatten, nurSchatten: g.nurSchatten };
      });
      bauEnde = G.ende; plAkt = pl; wAkt = w; artNr = HOLZ[w.holz][1]; lichtFuer(pl); schattenAlt = true; wecke();
    }

    /* ---------- Kamera ---------- */
    var kam = { az: .5, el: .12, fov: .42, eng: 1, unten: 0 }, soll = { az: .5, el: .12, fov: .42, eng: 1, unten: 0 }, ZAHLEN = ["az", "el", "fov", "eng", "unten"];
    var hand = 0, handEl = 0, rwWeich = 0;
    function blick(b, sofort) {
      ZAHLEN.forEach(function (x) { if (b[x] != null) soll[x] = b[x]; });
      if (!b.halte) { hand = 0; handEl = 0; }
      if (sofort) ZAHLEN.forEach(function (x) { kam[x] = soll[x]; });
      wecke();
    }

    /* ---------- Größe ---------- */
    var buehne = leinwand.parentNode, B = 0, HH = 0, guete = 1, mZeit = 0, mZahl = -20;
    function mass() {
      var q = Math.min(devicePixelRatio || 1, buehne.clientWidth < 700 ? 2 : 1.5) * guete, b = Math.round(buehne.clientWidth * q), h = Math.round(buehne.clientHeight * q);
      if (!b || !h || (b === B && h === HH)) return false; B = leinwand.width = b; HH = leinwand.height = h; wecke(); return true;
    }
    var ro = "ResizeObserver" in window ? new ResizeObserver(function () { if (mass()) zeichne(); }) : null;
    if (ro) ro.observe(buehne); else addEventListener("resize", mass);

    function binde(g, nurOrt) {
      gl.bindBuffer(gl.ARRAY_BUFFER, g.buf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 60, 0);
      if (nurOrt) { for (var i = 1; i < 6; i++) gl.disableVertexAttribArray(i); return; }
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 60, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 60, 24);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 60, 36);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 60, 40);
      gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.FLOAT, false, 60, 56);
    }
    /* Lage einer Gruppe: Aufbau (kommt von wo) und Tür (dreht um ihr Band) */
    var MM = new Float32Array(16);
    function lage(g) {
      var t = g.st < 0 ? 1 : (bau - g.st) / g.da; if (t <= 0) return false;
      var e = 1 - weich(t), ox = g.von[0] * e, oy = g.von[1] * e, oz = g.von[2] * e, w = 0, hx = 0, hz = KD + .002;
      if (g.band) {
        var n = Math.max(1, plAkt.tueren.length), a0 = g.band.k / n * .35, lok = sanft((auf - a0) / .65);
        w = -g.band.s * (lok * (g.band.s < 0 && plAkt.XR - g.band.x < .08 ? 1.5 : 1.62) + e * .8); hx = g.band.x;
      }
      var c = Math.cos(w), s = Math.sin(w);
      MM[0] = c; MM[1] = 0; MM[2] = -s; MM[3] = 0; MM[4] = 0; MM[5] = 1; MM[6] = 0; MM[7] = 0; MM[8] = s; MM[9] = 0; MM[10] = c; MM[11] = 0;
      MM[12] = hx + ox - (c * hx + s * hz); MM[13] = oy; MM[14] = hz + oz - (-s * hx + c * hz); MM[15] = 1;
      return true;
    }

    var auge = [0, 0, 0];
    function sichtMatrix(az, el, fov, a, d, ziel, vx, vy) {
      auge = [ziel[0] + d * Math.sin(az) * Math.cos(el), ziel[1] + d * Math.sin(el), ziel[2] + d * Math.cos(az) * Math.cos(el)];
      return mal(sicht(fov, a, Math.max(.5, d - 8), d + 12, vx, vy), schau(auge, ziel, [0, 1, 0]));
    }
    function zeichne() {
      if (!B || !plAkt) return;
      var i, g, pl = plAkt;
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      if (schattenAlt) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, karte.f); gl.viewport(0, 0, SG, SG); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(pt.p); gl.uniformMatrix4fv(pt.uLi, false, licht);
        for (i = 0; i < gruppen.length; i++) { g = gruppen[i]; if (!g.schatten || !lage(g)) continue; gl.uniformMatrix4fv(pt.uM, false, MM); binde(g, true); gl.drawArrays(gl.TRIANGLES, 0, g.zahl); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      /* Abstand so wählen, dass der ganze Raum ins Bild passt */
      var a = B / HH, rw = rwWeich || pl.RW, halbX = rw / 2 + WD + .04, ziel = [0, 1.17, .95];
      var d0 = 4, d1 = 60, d, vp, k, ok, az, el = Math.max(.02, Math.min(.5, kam.el + handEl)), rand = a < 1.25 ? .975 : .94, vx = 0;
      var seite = Math.max(-.94, Math.min(.94, kam.az + hand));
      function probe(dd) {
        az = Math.asin(Math.min(.7, Math.abs(seite) * (rw / 2 - .1) / dd)) * (seite < 0 ? -1 : 1);
        vp = sichtMatrix(az, el, kam.fov, a, dd, ziel, 0, kam.unten);
        var lo = 9, hi = -9, gut = true;
        for (var q = 0; q < 8; q++) {
          var px = q & 1 ? halbX : -halbX, py = q & 2 ? RH + .03 : -.16, pz = q & 4 ? ZF : -WD;
          var cw = vp[3] * px + vp[7] * py + vp[11] * pz + vp[15], cx = (vp[0] * px + vp[4] * py + vp[8] * pz + vp[12]) / cw, cy = (vp[1] * px + vp[5] * py + vp[9] * pz + vp[13]) / cw;
          if (cw <= 0 || cy > .95 || cy < -.95 + 2 * kam.unten) gut = false;
          lo = Math.min(lo, cx); hi = Math.max(hi, cx);
        }
        vx = -(lo + hi) / 2; return gut && (hi - lo) / 2 <= rand;
      }
      for (k = 0; k < 18; k++) { d = (d0 + d1) / 2; if (probe(d)) d1 = d; else d0 = d; }
      d = d1 * kam.eng; probe(d);
      vp = sichtMatrix(az, el, kam.fov, a, d, ziel, vx, kam.unten);
      gl.viewport(0, 0, B, HH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(pb.p); gl.uniformMatrix4fv(pb.uVP, false, vp); gl.uniformMatrix4fv(pb.uLi, false, licht);
      gl.uniform1f(pb.uSp, pl.spiegel ? -1 : 1); gl.uniform3fv(pb.uL, L); gl.uniform3fv(pb.uAuge, auge);
      gl.uniform4f(pb.uR, pl.XL, pl.XR, ZF, RH); gl.uniform4f(pb.uK, pl.c0, pl.c1, D, H); gl.uniform4f(pb.uSl, pl.schraeg ? 1 : 0, KN, TAN, 0);
      gl.uniform1f(pb.uPx, 2 * Math.tan(kam.fov / 2) / HH); gl.uniform1f(pb.uArt, artNr); gl.uniform1f(pb.uInnen, innenLicht);
      gl.uniform1f(pb.uDa, bau >= bauEnde ? 1 : weich((bau - .1) / 1.5)); gl.uniform1f(pb.uBias, bias); gl.uniform1f(pb.uWeich, weite);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, karte.t); gl.uniform1i(pb.uSch, 0);
      for (i = 0; i < gruppen.length; i++) { g = gruppen[i]; if (g.nurSchatten || !lage(g)) continue; gl.uniformMatrix4fv(pb.uM, false, MM); binde(g); gl.drawArrays(gl.TRIANGLES, 0, g.zahl); }
    }

    /* ---------- Lauf: es wird nur gerechnet, wenn die Bühne sichtbar ist und sich etwas ändert ---------- */
    var lauf = 0, vorher = 0, sichtbar = true, griff = null, tot = false, beiFertig = null;
    function bild(z) {
      lauf = 0; if (tot) return;
      var roh = (z - vorher) / 1000 || .016, dt = Math.min(.05, roh); vorher = z;
      if (roh < .3 && ++mZahl > 0) { mZeit += roh; if (mZahl >= 30) { leinwand.setAttribute("data-ms", Math.round(mZeit / mZahl * 1000)); if (mZeit / mZahl > .028 && guete > .5) { guete *= .82; mass(); } mZeit = 0; mZahl = 0; } }
      var bewegt = false;
      if (bauFest >= 0) { bau = bauFest * bauEnde; }
      else if (bau < bauEnde) { bau += dt; bewegt = true; schattenAlt = true; if (bau >= bauEnde) { bau = 1e9; if (beiFertig) beiFertig(); } }
      if (Math.abs(aufZiel - auf) > .001) { var schritt = dt / 1.25; auf = aufZiel > auf ? Math.min(aufZiel, auf + schritt) : Math.max(aufZiel, auf - schritt); bewegt = true; schattenAlt = true; } else auf = aufZiel;
      var il = sanft((auf - .25) / .6); if (il !== innenLicht) { innenLicht = il; bewegt = true; }
      var f = 1 - Math.exp(-dt * 3.4);
      ZAHLEN.forEach(function (x) { if (Math.abs(soll[x] - kam[x]) > .0004) { kam[x] += (soll[x] - kam[x]) * f; bewegt = true; } else kam[x] = soll[x]; });
      if (plAkt) { if (!rwWeich) rwWeich = plAkt.RW; if (Math.abs(plAkt.RW - rwWeich) > .002) { rwWeich += (plAkt.RW - rwWeich) * (1 - Math.exp(-dt * 7)); bewegt = true; } else rwWeich = plAkt.RW; }
      zeichne(); if (!bewegt) schattenAlt = false;
      if ((bewegt || griff) && sichtbar && !document.hidden) lauf = requestAnimationFrame(bild);
    }
    function wecke() { if (!lauf && sichtbar && !tot) { vorher = performance.now(); lauf = requestAnimationFrame(bild); } }
    var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) { sichtbar = es[es.length - 1].isIntersecting; if (sichtbar) wecke(); }, { rootMargin: "80px" }) : null;
    if (io) io.observe(leinwand);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) wecke(); });

    /* ---------- Drehen mit Finger oder Maus ---------- */
    var beiZug = null;
    function los() { griff = null; leinwand.classList.remove("zieht"); }
    leinwand.addEventListener("pointerdown", function (e) { griff = { x: e.clientX, y: e.clientY, h: hand, e: handEl, id: e.pointerId, maus: e.pointerType === "mouse" }; if (griff.maus) leinwand.setPointerCapture(e.pointerId); leinwand.classList.add("zieht"); wecke(); });
    leinwand.addEventListener("pointermove", function (e) {
      if (!griff || e.pointerId !== griff.id) return;
      var sp = plAkt && plAkt.spiegel ? -1 : 1;
      hand = Math.max(-1.5, Math.min(1.5, griff.h - sp * (e.clientX - griff.x) / buehne.clientWidth * 3));
      if (griff.maus) handEl = Math.max(-.1, Math.min(.3, griff.e + (e.clientY - griff.y) / buehne.clientHeight * .7));
      if (Math.abs(e.clientX - griff.x) > 12 && beiZug) { beiZug(); beiZug = null; }
      wecke();
    });
    leinwand.addEventListener("pointerup", los); leinwand.addEventListener("pointercancel", los); leinwand.addEventListener("lostpointercapture", los);
    var beiVerlust = null;
    leinwand.addEventListener("webglcontextlost", function (e) { e.preventDefault(); tot = true; if (beiVerlust) beiVerlust(); });

    mass();
    return {
      baue: baue, blick: blick, zeichne: zeichne, still: still,
      /* Aufbau Stück für Stück. fest: Anteil 0 bis 1 als Standbild (nur zum Prüfen) */
      aufbau: function (fest) { if (fest != null) { bauFest = fest; } else { bauFest = -1; bau = -.25; } schattenAlt = true; wecke(); },
      fertig: function () { bauFest = -1; bau = 1e9; schattenAlt = true; wecke(); },
      tueren: function (offen, sofort) { aufZiel = offen ? 1 : 0; if (sofort || still) { auf = aufZiel; innenLicht = aufZiel; } schattenAlt = true; wecke(); },
      /* Leinwand in eine andere Bühne setzen. Vorher bekommt die alte Bühne ein Standbild. */
      zieh: function (neu, frost) {
        if (frost && B) { schattenAlt = true; zeichne(); frost.width = B; frost.height = HH; frost.getContext("2d").drawImage(leinwand, 0, 0); }
        if (ro) ro.unobserve(buehne);
        buehne = neu; hand = 0; handEl = 0; neu.appendChild(leinwand);
        if (ro) ro.observe(buehne); mass(); schattenAlt = true; wecke();
      },
      beiZug: function (f) { beiZug = f; }, beiVerlust: function (f) { beiVerlust = f; }, beiFertig: function (f) { beiFertig = f; }
    };
  };
})();
