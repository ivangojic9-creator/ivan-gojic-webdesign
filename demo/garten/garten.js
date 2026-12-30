/* 3D-Modell eines Hanggartens. Musterseite. Eigener Code ohne Bibliothek, es wird nichts übertragen. */
window.Garten = function (leinwand) {
  "use strict";
  var gl = leinwand.getContext("webgl", { antialias: true, alpha: true }) || leinwand.getContext("experimental-webgl");
  if (!gl) return null;
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hoch = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision > 0 ? "highp" : "mediump";

  /* ---------- Rechnen ---------- */
  function mal(a, b) { var o = new Float32Array(16); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  function sicht(f, a, n, w, vx, vy) { var t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[8] = -(vx || 0); o[9] = -(vy || 0); o[0] = t / a; o[5] = t; o[10] = (w + n) / (n - w); o[11] = -1; o[14] = 2 * w * n / (n - w); return o; }
  function flach(l, r, u, ob, n, w) { var o = new Float32Array(16); o[0] = 2 / (r - l); o[5] = 2 / (ob - u); o[10] = -2 / (w - n); o[12] = -(r + l) / (r - l); o[13] = -(ob + u) / (ob - u); o[14] = -(w + n) / (w - n); o[15] = 1; return o; }
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function kreuz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function schau(e, z, ob) {
    var f = norm([z[0] - e[0], z[1] - e[1], z[2] - e[2]]), s = norm(kreuz(f, ob)), u = kreuz(s, f), o = new Float32Array(16);
    o[0] = s[0]; o[4] = s[1]; o[8] = s[2]; o[1] = u[0]; o[5] = u[1]; o[9] = u[2]; o[2] = -f[0]; o[6] = -f[1]; o[10] = -f[2]; o[15] = 1;
    o[12] = -(s[0] * e[0] + s[1] * e[1] + s[2] * e[2]); o[13] = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]); o[14] = f[0] * e[0] + f[1] * e[1] + f[2] * e[2];
    return o;
  }
  function zufall(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function ton(c, r, j) { var f = 1 + (r() - .5) * j; return [c[0] * f, c[1] * f, c[2] * f]; }

  /* ---------- Netz ---------- */
  function Netz() { this.a = []; }
  var N = Netz.prototype;
  N.e = function (p, n, c, m) { this.a.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m); };
  N.drei = function (a, b, c, n, f, m) { this.e(a, n, f, m); this.e(b, n, f, m); this.e(c, n, f, m); };
  N.vier = function (a, b, c, e, n, f, m) { this.drei(a, b, c, n, f, m); this.drei(a, c, e, n, f, m); };
  N.heb = function (ab, dy) { for (var i = ab + 1; i < this.a.length; i += 10) this.a[i] += dy; };
  N.kiste = function (x0, y0, z0, x1, y1, z1, f, m, o) {
    o = o || {}; var tf = o.of || f, tm = o.om == null ? m : o.om;
    this.vier([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], tf, tm);
    this.vier([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], f, m);
    this.vier([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], f, m);
    this.vier([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], f, m);
    this.vier([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], f, m);
  };
  N.saeule = function (cx, cz, y0, y1, r0, r1, n, f, m, o) {
    o = o || {}; var dr = o.dreh || 0, i, a, b, p = [];
    for (i = 0; i <= n; i++) { a = dr + i / n * 6.2832; p.push([Math.sin(a), Math.cos(a)]); }
    for (i = 0; i < n; i++) {
      a = p[i]; b = p[i + 1];
      var na = o.kantig ? norm([a[0] + b[0], 0, a[1] + b[1]]) : [a[0], 0, a[1]], nb = o.kantig ? na : [b[0], 0, b[1]];
      var A = [cx + a[0] * r0, y0, cz + a[1] * r0], B = [cx + b[0] * r0, y0, cz + b[1] * r0], C = [cx + b[0] * r1, y1, cz + b[1] * r1], D = [cx + a[0] * r1, y1, cz + a[1] * r1];
      this.e(A, na, f, m); this.e(B, nb, f, m); this.e(C, nb, f, m); this.e(A, na, f, m); this.e(C, nb, f, m); this.e(D, na, f, m);
      if (r1 > 0 && !o.offen) this.drei([cx, y1, cz], D, C, [0, 1, 0], o.of || f, o.om == null ? m : o.om);
    }
  };
  N.kugel = function (cx, cy, cz, rx, ry, rz, f, m, o) {
    o = o || {}; var S = o.s || 9, R = o.r || 6, r = o.z || Math.random, w = o.wild || 0, j = o.bunt || 0, g = [], i, k;
    for (i = 0; i <= R; i++) {
      g.push([]);
      for (k = 0; k <= S; k++) {
        if (k === S) { g[i].push(g[i][0]); continue; }
        var v = i / R * 3.1416, u = k / S * 6.2832, q = 1 + (i === 0 || i === R ? 0 : (r() - .5) * w);
        var nx = Math.sin(v) * Math.sin(u), ny = Math.cos(v), nz = Math.sin(v) * Math.cos(u);
        g[i].push({ p: [cx + nx * rx * q, cy + ny * ry * q, cz + nz * rz * q], n: norm([nx / rx, ny / ry, nz / rz]), c: ton(f, r, j) });
      }
    }
    for (i = 0; i < R; i++) for (k = 0; k < S; k++) {
      var a = g[i][k], b = g[i + 1][k], c = g[i + 1][k + 1], e = g[i][k + 1];
      this.e(a.p, a.n, a.c, m); this.e(b.p, b.n, b.c, m); this.e(c.p, c.n, c.c, m);
      this.e(a.p, a.n, a.c, m); this.e(c.p, c.n, c.c, m); this.e(e.p, e.n, e.c, m);
    }
  };
  N.flaeche = function (pt, y, f, m, mitte) {
    var cx = 0, cz = 0, i; for (i = 0; i < pt.length; i++) { cx += pt[i][0]; cz += pt[i][1]; } cx /= pt.length; cz /= pt.length;
    for (i = 0; i < pt.length; i++) {
      var a = pt[i], b = pt[(i + 1) % pt.length];
      this.e([cx, y, cz], [0, 1, 0], mitte || f, m); this.e([a[0], y, a[1]], [0, 1, 0], f, m); this.e([b[0], y, b[1]], [0, 1, 0], f, m);
    }
  };
  N.rand = function (pt, y0, y1, f, m) {
    for (var i = 0; i < pt.length; i++) {
      var a = pt[i], b = pt[(i + 1) % pt.length], n = norm([b[1] - a[1], 0, a[0] - b[0]]);
      this.vier([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], n, f, m);
    }
  };
  N.bueschel = function (x, y, z, h, breit, n, f, r, fuss) {
    for (var i = 0; i < n; i++) {
      var a = r() * 6.2832, l = h * (.6 + .5 * r()), aus = breit * (.3 + r()), s = .035 + h * .02, c = ton(f, r, .35);
      var sx = Math.cos(a) * s, sz = -Math.sin(a) * s, tx = x + Math.sin(a) * aus, tz = z + Math.cos(a) * aus;
      var dunkel = fuss ? ton(fuss, r, .2) : [c[0] * .7, c[1] * .7, c[2] * .7];
      this.e([x - sx, y, z - sz], [0, 1, 0], dunkel, 0); this.e([x + sx, y, z + sz], [0, 1, 0], dunkel, 0); this.e([tx, y + l, tz], [0, 1, 0], c, 0);
    }
  };
  var G = [[.22, .38, .2], [.33, .5, .24], [.45, .6, .3], [.36, .47, .36], [.27, .44, .3]];
  N.blob = function (x, y, z, rx, ry, rz, f, r, fein) { this.kugel(x, y, z, rx, ry, rz, ton(f, r, .22), 10, { z: r, wild: .13, bunt: .16, s: fein ? 14 : 10, r: fein ? 9 : 7 }); };
  /* Bäume: 0 runde Krone, 1 Kugelbaum, 2 Säule, 3 mehrstämmig und breit */
  N.baum = function (x, z, s, r, art, gruen) {
    var braun = [.42, .32, .25], i, a, q, rr;
    if (art === 1) { this.saeule(x, z, 0, 1.9 * s, .08 * s, .06 * s, 7, braun, 0); this.blob(x, 2.5 * s, z, .9 * s, .86 * s, .9 * s, gruen || G[0], r, 1); }
    else if (art === 2) { this.saeule(x, z, 0, .4 * s, .08 * s, .07 * s, 6, braun, 0); this.kugel(x, 1.9 * s, z, .46 * s, 1.7 * s, .46 * s, gruen || G[0], 10, { z: r, wild: .1, bunt: .16, s: 11, r: 10 }); }
    else if (art === 3) {
      for (i = 0; i < 3; i++) { a = i * 2.1 + .4; this.saeule(x + Math.sin(a) * .2 * s, z + Math.cos(a) * .2 * s, 0, 1.9 * s, .06 * s, .045 * s, 6, braun, 0); }
      for (i = 0; i < 12; i++) { a = i * 2.4 + r(); q = i ? (.35 + r() * .75) * s : 0; rr = (.42 + .3 * r()) * s; this.blob(x + Math.sin(a) * q, (2 + r() * .8) * s, z + Math.cos(a) * q, rr, rr * .8, rr, gruen || G[i % 3 ? 3 : 4], r, i < 4); }
    } else {
      this.saeule(x, z, 0, 1.7 * s, .11 * s, .08 * s, 7, braun, 0);
      for (i = 0; i < 9; i++) { a = r() * 6.28; q = i ? (.45 + r() * .45) * s : 0; rr = (i ? .48 + .3 * r() : 1) * s; this.blob(x + Math.sin(a) * q, (2 + (i ? r() * 1 : .4)) * s, z + Math.cos(a) * q, rr, rr * .85, rr, gruen || G[i % 3 ? 1 : 0], r, !i); }
    }
  };
  N.strauch = function (x, z, s, r, g) {
    for (var i = 0; i < 3; i++) { var a = r() * 6.28, q = i ? .3 * s : 0, rr = (.36 + .16 * r()) * s; this.blob(x + Math.sin(a) * q, rr * .85, z + Math.cos(a) * q, rr, rr * .9, rr, G[g], r); }
  };
  N.polster = function (x, z, r, farbe, hoehe) {
    var q = .19 + r() * .08;
    this.kugel(x, q * .55, z, q, q * .7, q, [.4, .48, .36], 10, { z: r, wild: .2, bunt: .2, s: 6, r: 4 });
    this.bueschel(x, q * .5, z, (hoehe || .4) + r() * .14, q * 1.25, 10, farbe, r, [.4, .46, .42]);
  };
  N.gras = function (x, z, r, h, f) { this.bueschel(x, 0, z, h, .36 * h, 16, f || [.66, .66, .38], r); };
  N.staude = function (x, z, r, farbe) {
    var q = .2 + r() * .13;
    this.kugel(x, q * .5, z, q, q * .75, q, [.33, .5, .26], 10, { z: r, wild: .25, bunt: .25, s: 6, r: 3 });
    for (var i = 0; i < 5; i++) { var a = r() * 6.28, l = r() * q * .8; this.kugel(x + Math.sin(a) * l, q * 1.05 + r() * .14, z + Math.cos(a) * l, .07, .085, .07, farbe, 0, { z: r, bunt: .3, s: 4, r: 2 }); }
  };
  function eckig(x0, z0, x1, z1, r, n) {
    var p = [], e = [[x1 - r, z1 - r], [x0 + r, z1 - r], [x0 + r, z0 + r], [x1 - r, z0 + r]];
    e.forEach(function (c, k) { for (var i = 0; i <= n; i++) { var a = (k + i / n) * 1.5708; p.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); } });
    return p;
  }
  function rund(cx, cz, rx, rz, n, wild) {
    var p = []; for (var i = 0; i < n; i++) { var a = -i / n * 6.2832, q = 1 + (wild || 0) * (Math.sin(3 * a + 1) * .6 + Math.sin(5 * a + .4) * .4); p.push([cx + Math.sin(a) * rx * q, cz + Math.cos(a) * rz * q]); }
    return p;
  }
  /* Vieleck an der Linie z = zc abschneiden, es bleibt der hintere Teil */
  function hinten(pt, zc) {
    var o = [], i, a, b, t;
    for (i = 0; i < pt.length; i++) {
      a = pt[i]; b = pt[(i + 1) % pt.length];
      if (a[1] <= zc) o.push(a);
      if ((a[1] <= zc) !== (b[1] <= zc)) { t = (zc - a[1]) / (b[1] - a[1]); o.push([a[0] + (b[0] - a[0]) * t, zc]); }
    }
    return o;
  }

  /* ---------- Der Garten ---------- */
  var STEIN = { muschelkalk: [[.87, .82, .7], 2], sandstein: [[.84, .7, .5], 3], basalt: [[.36, .37, .39], 1], klinker: [[.66, .36, .26], 4] };
  var MAUERTON = { muschelkalk: [.82, .76, .64], sandstein: [.8, .66, .47], basalt: [.5, .5, .51], klinker: [.72, .68, .62] };
  var RASEN = [.33, .48, .24], SOCKEL = [.86, .83, .76], ERDE = [.36, .28, .22];
  var HU = .9, ZW = -1.2, ZV = -.9; /* Höhe der oberen Ebene, Hangkante, Vorderkante der Mauer */
  var PLATTE = eckig(-6.5, -6.5, 6.5, 6.5, .7, 6), OBEN = hinten(PLATTE, ZW);
  var BEETE = [[-6.1, ZV + .02, 1.1, -.15, 0], [3.7, -6, 6.1, -1.5, HU], [5.85, .2, 6.3, 6.1, 0], [-1.2, 5.5, 3.2, 6.2, 0], [-5.6, .85, -1.6, 1.45, 0]];

  function szene(w) {
    var g = {}, n, r, i, st = STEIN[w.stein], sf = st ? st[0] : [.8, .78, .73], sm = st ? st[1] : 14, mf = MAUERTON[w.stein] || [.76, .72, .66];
    var holz = [.6, .44, .3], dunkel = [.2, .21, .22], glas = [.1, .15, .2], putz = [.94, .92, .87], lichter = [];

    /* Grundstück: unten Rasen, hinten ein knapper Meter höher, darauf das Haus */
    n = new Netz(); r = zufall(11);
    n.flaeche(PLATTE, 0, RASEN, 8); n.rand(PLATTE, -.16, 0, ERDE, 9); n.rand(PLATTE, -.75, -.16, SOCKEL, 13);
    n.flaeche(OBEN, HU, RASEN, 8); n.rand(OBEN, 0, HU - .14, SOCKEL, 13); n.rand(OBEN, HU - .14, HU, ERDE, 9);
    g.grund = { n: n, sig: "g", wachs: -.75 };
    n = new Netz();
    var hx0 = -5.3, hx1 = .5, hz0 = -6.1, hz1 = -3.5, yw = HU + 2.7, zm = (hz0 + hz1) / 2, st2 = .95, yf = yw + 1.3 * st2 + .05, ye = yw - .35 * st2 + .05, dz = 1.65;
    n.kiste(hx0, HU, hz0, hx1, yw, hz1, putz, 13);
    [hx0, hx1].forEach(function (x, k) { n.drei([x, yw, hz1], [x, yw, hz0], [x, yw + 1.3 * st2, zm], [k ? 1 : -1, 0, 0], holz, 17); });
    var dach = [.25, .26, .28], dx0 = hx0 - .3, dx1 = hx1 + .3, nv = norm([0, dz, yf - ye]), nh = norm([0, dz, ye - yf]);
    n.vier([dx0, ye, zm + dz], [dx1, ye, zm + dz], [dx1, yf, zm], [dx0, yf, zm], nv, dach, 20);
    n.vier([dx1, ye, zm - dz], [dx0, ye, zm - dz], [dx0, yf, zm], [dx1, yf, zm], nh, dach, 20);
    n.vier([dx0, ye - .1, zm + dz], [dx1, ye - .1, zm + dz], [dx1, yf - .1, zm], [dx0, yf - .1, zm], [0, -1, 0], [.8, .78, .74], 0);
    n.vier([dx1, ye - .1, zm - dz], [dx0, ye - .1, zm - dz], [dx0, yf - .1, zm], [dx1, yf - .1, zm], [0, -1, 0], [.8, .78, .74], 0);
    n.vier([dx0, ye - .1, zm + dz], [dx1, ye - .1, zm + dz], [dx1, ye, zm + dz], [dx0, ye, zm + dz], [0, 0, 1], dach, 0);
    [dx0, dx1].forEach(function (x, k) { var s = k ? 1 : -1;
      n.vier([x, ye - .1, zm + dz], [x, ye, zm + dz], [x, yf, zm], [x, yf - .1, zm], [s, 0, 0], dach, 0);
      n.vier([x, ye - .1, zm - dz], [x, ye, zm - dz], [x, yf, zm], [x, yf - .1, zm], [s, 0, 0], dach, 0); });
    n.kiste(-1.5, yw + .3, -5.7, -1, yf + .35, -5.25, putz, 13, { of: dunkel, om: 0 });
    function fensterZ(x0, y0, x1, y1, z, teile) {
      var e = .02, k, x;
      n.vier([x0 - .07, y0 - .07, z + e], [x1 + .07, y0 - .07, z + e], [x1 + .07, y1 + .07, z + e], [x0 - .07, y1 + .07, z + e], [0, 0, 1], dunkel, 0);
      n.vier([x0, y0, z + 2 * e], [x1, y0, z + 2 * e], [x1, y1, z + 2 * e], [x0, y1, z + 2 * e], [0, 0, 1], glas, 12);
      for (k = 1; k < teile; k++) { x = x0 + (x1 - x0) * k / teile; n.vier([x - .03, y0, z + 3 * e], [x + .03, y0, z + 3 * e], [x + .03, y1, z + 3 * e], [x - .03, y1, z + 3 * e], [0, 0, 1], dunkel, 0); }
    }
    function fensterX(z0, y0, z1, y1, x) {
      var e = .02;
      n.vier([x + e, y0 - .07, z0 - .07], [x + e, y0 - .07, z1 + .07], [x + e, y1 + .07, z1 + .07], [x + e, y1 + .07, z0 - .07], [1, 0, 0], dunkel, 0);
      n.vier([x + 2 * e, y0, z0], [x + 2 * e, y0, z1], [x + 2 * e, y1, z1], [x + 2 * e, y1, z0], [1, 0, 0], glas, 12);
    }
    fensterZ(-4.7, HU + .08, -1.7, HU + 2.3, hz1, 3); fensterZ(-.9, HU + .95, -.1, HU + 2.2, hz1, 1); fensterX(-5.5, HU + .95, -4.2, HU + 2.2, hx1);
    g.haus = { n: n, sig: "h", wachs: HU + 6, blende: 1 };
    n = new Netz();
    i = n.a.length; n.baum(5.3, -5.4, 1, r, 0); n.strauch(-6, -2.2, .7, r, 4); n.heb(i, HU);
    n.strauch(-6, 6, .8, r, 0); n.strauch(-5.2, 6.05, .55, r, 1); n.gras(-4.5, 6, r, .6); n.gras(-6.1, 5.1, r, .7); n.gras(5.9, -.5, r, .55);
    g.gruen = { n: n, sig: "n", wachs: 0, dauer: 1.2 };

    /* Belag: Terrasse am Haus, Blockstufen, Trittplatten, Sitzplatz */
    n = new Netz();
    n.kiste(-5.6, HU, hz1, 3.4, HU + .05, ZW, sf, 14, { om: sm });
    n.kiste(-5.6, 0, 1.6, -1.6, .05, 5.4, sf, 14, { om: sm });
    g.belag = { n: n, sig: "b" + w.stein, kreis: [-1, 0, 10.5], dauer: 1.3 };
    n = new Netz();
    n.kiste(1.4, 0, ZW, 3.2, HU + .05, ZV, sf, 14);
    for (i = 1; i < 5; i++) n.kiste(1.4, 0, ZV + (i - 1) * .36, 3.2, HU - .18 * i, ZV + i * .36, [sf[0] * .97, sf[1] * .97, sf[2] * .97], 14);
    [[2.3, 1.05], [2.3, 1.8], [2.3, 2.55], [2.2, 3.35], [1.35, 3.5], [.45, 3.5], [-.45, 3.5], [-1.2, 3.5]].forEach(function (p, k) {
      var q = k > 3 ? [.28, .45] : [.45, .28]; n.kiste(p[0] - q[0], 0, p[1] - q[1], p[0] + q[0], .04, p[1] + q[1], sf, 14); });
    g.stufen = { n: n, sig: "s" + w.stein, wachs: 0, dauer: .9 };

    /* Möbel und Pergola */
    n = new Netz(); var kis = [.84, .82, .77], y = HU + .05, pz = zufall(5);
    n.kiste(-4.9, y, -3.05, -2.5, y + .34, -2.2, dunkel, 0, { of: kis, om: 0 }); n.kiste(-4.9, y + .34, -3.05, -2.5, y + .74, -2.85, kis, 0);
    n.kiste(-4.9, y + .34, -2.85, -4.7, y + .6, -2.2, kis, 0);
    n.kiste(-3.9, y, -1.95, -3, y + .3, -1.55, holz, 11);
    [[-.5, -3, 1], [-5.2, -1.7, .8], [2.9, -3.1, .9]].forEach(function (k) {
      n.saeule(k[0], k[1], y, y + .5 * k[2], .22 * k[2], .28 * k[2], 10, [.3, .31, .33], 0, { of: [.28, .22, .18] });
      n.kugel(k[0], y + .8 * k[2], k[1], .34 * k[2], .36 * k[2], .34 * k[2], G[1], 10, { z: pz, wild: .12, bunt: .25, s: 9, r: 6 }); });
    [[-5.3, 1.9], [-1.9, 1.9], [-5.3, 5.1], [-1.9, 5.1]].forEach(function (p) { n.kiste(p[0] - .06, .05, p[1] - .06, p[0] + .06, 2.35, p[1] + .06, holz, 17); });
    n.kiste(-5.55, 2.35, 1.83, -1.65, 2.5, 1.97, holz, 17); n.kiste(-5.55, 2.35, 5.03, -1.65, 2.5, 5.17, holz, 17);
    for (i = 0; i < 10; i++) n.kiste(-5.4 + i * .4, 2.5, 1.65, -5.33 + i * .4, 2.6, 5.35, holz, 17);
    n.kiste(-4.5, .78, 3.05, -2.7, .83, 3.95, holz, 11);
    [[-4.4, 3.15], [-2.8, 3.15], [-4.4, 3.85], [-2.8, 3.85]].forEach(function (p) { n.kiste(p[0] - .04, .05, p[1] - .04, p[0] + .04, .78, p[1] + .04, dunkel, 0); });
    [2.5, 4.2].forEach(function (z) { n.kiste(-4.4, .44, z, -2.8, .49, z + .32, holz, 11); n.kiste(-4.3, .05, z + .04, -4.22, .44, z + .28, dunkel, 0); n.kiste(-2.98, .05, z + .04, -2.9, .44, z + .28, dunkel, 0); });
    g.moebel = { n: n, sig: "m", wachs: 0, dauer: .9 };

    /* Mauer am Hang */
    n = new Netz();
    [[-6.48, 1.4], [3.2, 6.48]].forEach(function (s) {
      if (w.mauer === "beton") { n.kiste(s[0], 0, ZW, s[1], HU, ZV, [.74, .74, .72], 22); n.kiste(s[0], HU, ZW - .04, s[1], HU + .07, ZV + .05, holz, 11); }
      else if (w.mauer === "corten") { n.kiste(s[0], 0, ZW, s[1], HU, ZV - .08, ERDE, 9); n.kiste(s[0], 0, ZV - .08, s[1], HU + .22, ZV, [.56, .3, .17], 21); }
      else n.kiste(s[0], 0, ZW, s[1], HU + .1, ZV, mf, 5, { of: [mf[0] * 1.05, mf[1] * 1.05, mf[2] * 1.05], om: 14 });
    });
    g.mauer = { n: n, sig: "w" + w.mauer + (w.mauer === "trocken" ? w.stein : ""), wachs: 0, dauer: 1 };

    /* Wasser rechts unten, oder eine Feuerstelle */
    n = new Netz(); r = zufall(23);
    var kiesel = [.76, .73, .67], rohr = [.42, .54, .26], WX = 4.6, WZ = 3;
    if (w.wasser === "becken") {
      n.kiste(3.6, 0, .7, 5.6, .32, 5.3, sf, 14, { om: sm });
      n.kiste(3.85, .2, .95, 5.35, .325, 5.05, [.12, .16, .17], 0, { of: [.2, .5, .52], om: 7 });
      
      for (i = 0; i < 5; i++) { var lx = 4.05 + r() * 1.1, lz = 2.4 + r() * 2.3; n.flaeche(rund(lx, lz, .15, .15, 7), .333, [.34, .56, .28], 0); if (i < 2) n.kugel(lx, .36, lz, .05, .04, .05, [.97, .9, .93], 0, { z: r, s: 5, r: 3 }); }
      g.wasser = { n: n, sig: "wb" + w.stein, wachs: 0, dauer: 1.1 }; lichter.push([WX, .7, WZ, 1]);
    } else if (w.wasser === "teich") {
      var tp = rund(4.5, WZ, 1.55, 2.3, 30, .12);
      n.flaeche(rund(4.5, WZ, 1.75, 2.5, 30, .12), .03, [.58, .54, .48], 9);
      n.flaeche(tp, .05, [.22, .47, .45], 7, [.07, .28, .31]);
      tp.forEach(function (p, k) { if (k % 2 === 0 || r() > .5) { var q = .15 + r() * .2; n.kugel(p[0], .06, p[1], q, q * .6, q * (.8 + r() * .4), ton(kiesel, r, .2), 14, { z: r, wild: .25, s: 6, r: 4 }); } });
      for (i = 0; i < 12; i++) n.bueschel(5.3 + r() * .7, .05, WZ - 1.4 + r() * 2.8, .9 + r() * .6, .2, 10, rohr, r);
      n.gras(3.2, WZ + 2.2, r, .7); n.gras(3.3, WZ - 2.1, r, .6);
      for (i = 0; i < 7; i++) { var ax = 3.7 + r() * 1.3, az2 = WZ - 1.3 + r() * 2.6; n.flaeche(rund(ax, az2, .15, .15, 7), .058, [.34, .56, .28], 0); if (i < 3) n.kugel(ax, .09, az2, .05, .04, .05, [.97, .9, .93], 0, { z: r, s: 5, r: 3 }); }
      g.wasser = { n: n, sig: "wt", wachs: 0, kreis: [4.5, WZ, 3.4], dauer: 1.2 }; lichter.push([WX, .8, WZ, .8]);
    } else if (w.wasser === "rinne") {
      n.kiste(4.5, .6, ZV, 4.7, .64, ZV + .22, dunkel, 0); n.saeule(4.6, ZV + .2, .05, .61, .025, .025, 5, [.72, .86, .92], 16);
      n.kiste(4.3, 0, ZV, 4.9, .07, 3.6, sf, 14); n.kiste(4.42, .02, ZV + .04, 4.78, .075, 3.62, [.12, .16, .17], 0, { of: [.22, .52, .56], om: 7 });
      n.kiste(3.7, 0, 3.6, 5.5, .14, 5.4, sf, 14, { om: sm }); n.kiste(3.95, .05, 3.85, 5.25, .145, 5.15, [.12, .16, .17], 0, { of: [.2, .5, .52], om: 7 });
      n.gras(5.2, 1, r, .6); n.gras(5.3, 2.2, r, .5); n.gras(3.9, 1.6, r, .5);
      g.wasser = { n: n, sig: "wr" + w.stein, wachs: 0, kreis: [4.6, 1.5, 4.6], dauer: 1.2 }; lichter.push([WX, .6, 4.5, .9]);
    } else {
      n.flaeche(rund(WX, WZ, 1.7, 1.7, 28), .03, kiesel, 9);
      n.saeule(WX, WZ, .03, .34, .18, .52, 14, [.5, .28, .17], 21, { offen: true }); n.flaeche(rund(WX, WZ, .46, .46, 12), .3, [1, .55, .16], 23, [1, .86, .5]);
      [[-.95, -.75, .5], [.9, -.8, -.45], [.15, 1.25, 1.57]].forEach(function (b) { n.saeule(WX + b[0], WZ + b[1], .03, .44, .27, .25, 9, holz, 17, { of: [.7, .54, .38], om: 0 }); });
      g.wasser = { n: n, sig: "wf", wachs: 0, kreis: [WX, WZ, 2.2], dauer: 1 }; lichter.push([WX, .75, WZ, 1.5]);
    }

    /* Pflanzen */
    n = new Netz(); r = zufall(37);
    function beet(b) { n.kiste(b[0], b[4], b[1], b[2], b[4] + .04, b[3], [.3, .24, .19], 9); }
    if (w.pflanzen === "obst") {
      var apfel = function (x, z, s, yy, f) {
        var ab = n.a.length, k; n.baum(x, z, s, r, 0, [.3, .5, .22]);
        for (k = 0; k < 16; k++) { var a = r() * 6.28, v = .25 + r() * 1.3, q = 1.02 * s; n.kugel(x + Math.sin(a) * Math.sin(v) * q, 2.4 * s + Math.cos(v) * q * .85, z + Math.cos(a) * Math.sin(v) * q, .075, .075, .075, f, 0, { z: r, bunt: .2, s: 5, r: 3 }); }
        n.heb(ab, yy);
      };
      apfel(.5, 1.7, .72, 0, [.86, .2, .16]); apfel(.6, 5.1, .66, 0, [.95, .78, .2]); apfel(5, -3.6, .78, HU, [.86, .2, .16]);
      var wiese = [[.96, .93, .8], [.95, .78, .25], [.62, .5, .84], [.9, .45, .5]];
      for (i = 0; i < 150; i++) { var wx = -1.3 + r() * 4.5, wz = .5 + r() * 4.8; if (Math.abs(wz - 3.5) < .65 || (wx > 1.7 && wx < 2.9 && wz < 3.6)) continue; if (r() < .55) n.kugel(wx, .11 + r() * .07, wz, .04, .04, .04, wiese[i % 4], 0, { z: r, s: 4, r: 2 }); else n.bueschel(wx, 0, wz, .22, .08, 5, [.5, .62, .3], r); }
      [[-5.6, -3.9], [-3.4, -1.7], [-1.2, .5]].forEach(function (k, j) {
        n.kiste(k[0], 0, ZV + .08, k[1], .46, -.2, holz, 17, { of: [.28, .22, .18], om: 9 });
        for (var x = k[0] + .22; x < k[1] - .1; x += .34) for (var z = ZV + .26; z < -.3; z += .3) { var a = n.a.length; if ((j + Math.round(x * 3)) % 3) n.kugel(x, .16, z, .16, .15, .16, G[1 + j % 2], 10, { z: r, wild: .2, bunt: .3, s: 6, r: 4 }); else n.polster(x, z, r, [.56, .43, .84], .3); n.heb(a, .46); } });
      var b2 = BEETE[1]; beet(b2); i = n.a.length;
      for (var bx = b2[0] + .4; bx < b2[2]; bx += .8) for (var bz = b2[1] + .4; bz < b2[3]; bz += .9) { if (Math.hypot(bx - 5, bz + 3.6) < .7) continue; n.strauch(bx + (r() - .5) * .2, bz, .62, r, 1); for (var k2 = 0; k2 < 5; k2++) n.kugel(bx + (r() - .5) * .5, .35 + r() * .3, bz + (r() - .5) * .5, .045, .045, .045, [.6, .12, .3], 0, { z: r, s: 4, r: 2 }); }
      n.heb(i, HU);
      beet(BEETE[4]); for (bx = -5.4; bx < -1.7; bx += .36) n.polster(bx, 1.15 + (r() - .5) * .16, r, [.56, .43, .84], .38);
      g.pflanzen = { n: n, sig: "po", wachs: 0, dauer: 1.2 };
    } else if (w.pflanzen === "form") {
      var hk = [.22, .38, .18], ko = { z: r, wild: .05, bunt: .2, s: 11, r: 7 };
      n.kiste(5.85, 0, .2, 6.3, 1.5, 6.05, hk, 10); n.kiste(-1.2, 0, 5.6, 3.2, .5, 6.1, hk, 10); n.kiste(-5.6, 0, .9, -1.6, .55, 1.4, hk, 10);
      n.kiste(3.7, HU, -6.05, 6.1, HU + 1.3, -5.6, hk, 10);
      for (bx = -5.7; bx < 1; bx += .95) { var kr = bx > -3 && bx < -2 ? .42 : .3 + ((bx * 7 | 0) & 1) * .08; n.kugel(bx, kr * .92, -.5, kr, kr, kr, hk, 10, ko); }
      i = n.a.length; n.baum(4.3, -4.6, .62, r, 2, hk); n.baum(5.1, -4.6, .62, r, 2, hk); n.baum(5.9, -4.6, .62, r, 2, hk);
      [[4.2, -2.3, .42], [5, -2.9, .32], [5.7, -2.1, .5], [4.6, -3.4, .26]].forEach(function (k) { n.kugel(k[0], k[2] * .92, k[1], k[2], k[2], k[2], hk, 10, ko); }); n.heb(i, HU);
      n.baum(.4, 1.9, .7, r, 1, hk); n.baum(.4, 5, .7, r, 1, hk);
      g.pflanzen = { n: n, sig: "pf", wachs: 0, dauer: 1.2 };
    } else if (w.pflanzen === "graeser") {
      var bl = [[.86, .42, .58], [.93, .6, .3], [.98, .95, .86], [.62, .46, .8]], halm = [[.78, .68, .44], [.66, .66, .38], [.56, .62, .36]];
      BEETE.forEach(function (b, bi) {
        beet(b); var ab = n.a.length;
        for (var x = b[0] + .22; x < b[2] - .12; x += .4) for (var z = b[1] + .2; z < b[3] - .1; z += .37) {
          var px = x + (r() - .5) * .2, pz2 = z + (r() - .5) * .17, v = Math.sin(px * 1.3 + bi * 1.7) + Math.cos(pz2 * 1.6 + px * .6), a = r();
          if (bi === 1 && Math.hypot(px - 4.9, pz2 + 3.7) < .5) continue;
          if (v > .55) n.gras(px, pz2, r, .65 + r() * .5, halm[0]);
          else if (v < -.7) n.polster(px, pz2, r, [.56, .43, .84]);
          else if (a < .42) n.staude(px, pz2, r, bl[Math.floor(r() * 4)]);
          else if (a < .7) n.gras(px, pz2, r, .4 + r() * .35, halm[1 + (a > .56 ? 1 : 0)]);
          else if (a < .84) n.kugel(px, .2, pz2, .23, .22, .23, G[0], 10, { z: r, wild: .1, bunt: .2, s: 8, r: 5 });
          else n.polster(px, pz2, r, [.9, .85, .6], .5);
        }
        n.heb(ab, b[4]);
      });
      i = n.a.length; n.baum(4.9, -3.7, .74, r, 3); n.heb(i, HU); n.baum(.5, 1.8, .62, r, 3);
      g.pflanzen = { n: n, sig: "pg", wachs: 0, dauer: 1.2 };
    }

    /* Leuchten: am Tag unauffällig, am Abend hell */
    n = new Netz(); var warm = [1, .84, .56];
    for (i = 0; i < 6; i++) n.kugel(-5.1 + i * .6, 2.27, 3.5 + (i % 2 ? .5 : -.5), .05, .06, .05, warm, 19, { s: 6, r: 4 });
    [-5, -2.4, .2, 5].forEach(function (x) { n.kiste(x - .09, .6, ZV, x + .09, .66, ZV + .05, warm, 19); });
    [[1.25, .9], [3.35, .9], [1.5, 2.9]].forEach(function (p) { n.saeule(p[0], p[1], 0, .42, .035, .035, 6, dunkel, 0); n.kugel(p[0], .46, p[1], .06, .05, .06, warm, 19, { s: 6, r: 4 }); });
    g.licht = { n: n, sig: "l", kreis: [-1, 1, 11], dauer: .6 };
    lichter.push([-3.6, 2.1, 3.5, 1.7], [-3.2, HU + 1.3, -2.9, 1.3], [2.3, .8, .2, .9], [-3.7, .7, -.45, .7], [.2, .7, -.45, .5]);
    g._licht = lichter;
    return g;
  }

  /* Richtgrößen aus denselben Maßen wie das Modell */
  function groessen(w) {
    var beete = 0; BEETE.forEach(function (b) { beete += (b[2] - b[0]) * (b[3] - b[1]); });
    return {
      belag: Math.round(9 * 2.3 + 1.8 * 1.74 + 4 * 3.8 + 8 * .9 * .56),
      mauer: Math.round(12.96 - 1.8),
      wasser: w.wasser === "becken" ? Math.round(1.5 * 4.1) : w.wasser === "teich" ? Math.round(3.1416 * 1.55 * 2.3) : w.wasser === "rinne" ? Math.round(.36 * 4.5 + 1.3 * 1.3) : 0,
      beete: Math.round(beete)
    };
  }

  /* ---------- Schattierer ---------- */
  var KOPF = "precision " + hoch + " float;\n";
  var VS = "attribute vec3 aP,aN,aC;attribute float aM;uniform mat4 uVP,uLi;uniform float uG,uB;varying vec3 vP,vN,vC;varying float vM;varying vec4 vS;" +
    "void main(){vec3 p=aP;p.y=uB+(p.y-uB)*uG;vP=p;vN=aN;vC=aC;vM=aM;vS=uLi*vec4(p,1.);gl_Position=uVP*vec4(p,1.);}";
  var VT = "attribute vec3 aP;uniform mat4 uLi;uniform float uG,uB;varying vec3 vP;void main(){vec3 p=aP;p.y=uB+(p.y-uB)*uG;vP=p;gl_Position=uLi*vec4(p,1.);}";
  var RASTER = "if(uD<1.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>uD)discard;";
  var FT = KOPF + "varying vec3 vP;uniform vec3 uK;uniform float uD;void main(){" + RASTER + "if(distance(vP.xz,uK.xy)>uK.z)discard;vec4 e=fract(gl_FragCoord.z*vec4(1.,255.,65025.,16581375.));e-=e.yzww*vec4(1./255.,1./255.,1./255.,0.);gl_FragColor=e;}";
  /* Draufsicht: Farbe und Höhe von oben, für weiche Schatten in Ecken und die Spiegelung im Wasser */
  var VD = "attribute vec3 aP,aC;uniform vec4 uTA;uniform float uG,uB;varying vec3 vP,vC;void main(){vec3 p=aP;p.y=uB+(p.y-uB)*uG;vP=p;vC=aC;gl_Position=vec4((p.xz-uTA.xy)*uTA.zw*2.-1.,1.-(p.y+.8)/3.6,1.);}";
  var FD = KOPF + "varying vec3 vP,vC;uniform vec3 uK;void main(){if(distance(vP.xz,uK.xy)>uK.z)discard;gl_FragColor=vec4(vC,clamp(vP.y/6.,0.,1.));}";
  var FS = KOPF + [
    "varying vec3 vP,vN,vC;varying float vM;varying vec4 vS;",
    "uniform sampler2D uSch,uTop;uniform vec3 uL,uAuge,uK;uniform vec4 uTA;uniform vec4 uPL[6];uniform float uZeit,uPx,uAb,uD;",
    "float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}",
    "vec2 verband(vec2 uv,vec2 g,float vers,float wild,float fuge,float px){vec2 q=uv/g;float r=floor(q.y);float len=1.+wild*(h1(vec2(r,3.))-.5);",
    " q.x=q.x/len+vers*mod(r,2.)+wild*h1(vec2(r,9.))*7.;vec2 id=floor(q);vec2 f=fract(q);vec2 e=min(f,1.-f)*g*vec2(len,1.);",
    " float k=smoothstep(fuge-px,fuge+px,min(e.x,e.y));float weg=clamp(1.6-px/(g.y*.3),0.,1.);return vec2(mix(1.,k,weg),h1(id+vec2(r*.37,1.3)));}",
    "float tief(vec2 o){vec4 c=texture2D(uSch,o);return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}",
    "float schatten(float nl){vec3 s=vS.xyz/vS.w*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.)return 1.;float b=.0022+.006*(1.-nl),t=0.;",
    " float w=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;float cs=cos(w),sn=sin(w);",
    " for(int i=0;i<12;i++){float fi=float(i);float rr=sqrt((fi+.5)/12.)*.0022;float an=fi*2.39996;vec2 o=vec2(cos(an),sin(an))*rr;t+=step(s.z-b,tief(s.xy+vec2(o.x*cs-o.y*sn,o.x*sn+o.y*cs)));}return t/12.;}",
    "vec4 oben(vec2 xz){return texture2D(uTop,(xz-uTA.xy)*uTA.zw);}",
    "float eins(vec2 m,float y){float dh=oben(m).a*6.-y-.06;return clamp(dh*1.7,0.,1.)*(1.-.55*clamp((dh-1.)/2.5,0.,1.));}",
    "float umgebung(vec3 p,vec3 n){vec2 m=p.xz+n.xz*.4;float o=eins(m+vec2(.36,.0),p.y)+eins(m+vec2(-.36,.0),p.y)+eins(m+vec2(.0,.36),p.y)+eins(m+vec2(.0,-.36),p.y)+eins(m+vec2(.52,.52),p.y)+eins(m+vec2(-.52,-.52),p.y)+eins(m+vec2(.52,-.52),p.y)+eins(m+vec2(-.52,.52),p.y);return 1.-o*.1;}",
    "vec3 himmel(vec3 r){return mix(mix(vec3(.9,.92,.93),vec3(.52,.69,.9),clamp(r.y*1.3,0.,1.)),mix(vec3(.2,.16,.2),vec3(.03,.05,.1),clamp(r.y*1.6,0.,1.)),uAb);}",
    "vec3 spiegel(vec3 p,vec3 r){float t=.12;for(int i=0;i<10;i++){t*=1.45;vec3 q=p+r*t;vec4 o=oben(q.xz);if(o.a*6.>q.y+.04&&q.y<5.5)return o.rgb*(.5+.32*clamp(q.y/2.,0.,1.))*(1.-.78*uAb);}return himmel(r);}",
    "void main(){",
    " " + RASTER + "if(distance(vP.xz,uK.xy)>uK.z)discard;",
    " vec3 n=normalize(vN),c=vC;vec3 blick=normalize(uAuge-vP);float px=length(uAuge-vP)*uPx;float nah=clamp(1.5-px/.007,0.,1.);",
    " vec2 uv=abs(n.y)>.6?vP.xz:(abs(n.x)>abs(n.z)?vec2(vP.z,vP.y):vec2(vP.x,vP.y));float glanz=0.,spg=0.;vec3 sp=vec3(0.);vec2 v;",
    " if(vM<.5){}",
    " else if(vM<1.5){v=verband(uv,vec2(.9,.45),.5,0.,.011,px);c*=.88+.24*v.y;c*=1.+.14*nah*(ns(uv*90.)-.5);c=mix(c*.55,c,v.x);}",
    " else if(vM<2.5){v=verband(uv,vec2(.72,.48),.37,.55,.013,px);c*=.9+.2*v.y;c*=.95+.1*ns(uv*7.);c=mix(c*.62,c,v.x);}",
    " else if(vM<3.5){v=verband(uv,vec2(.6,.6),0.,0.,.011,px);c*=.88+.22*v.y;c*=.92+.14*ns(uv*4.+v.y*20.);c=mix(c*.62,c,v.x);}",
    " else if(vM<4.5){v=verband(uv,vec2(.24,.115),.5,0.,.008,px);c*=.8+.38*v.y;c*=.94+.12*ns(uv*30.);c=mix(vec3(.7,.68,.63),c,v.x);}",
    " else if(vM<5.5){vec2 w=uv;w.y+=.05*(ns(vec2(uv.x*1.9,uv.y*4.))-.5);w.x+=.07*(ns(uv*3.1+5.)-.5);v=verband(w,vec2(.4,.135),.5,1.3,.011,px);c*=.72+.5*v.y;c*=.9+.2*ns(uv*13.);c=mix(c*.4,c,v.x);}",
    " else if(vM<7.5){float t=uZeit;vec2 p=vP.xz;float a=ns(p*2.6+vec2(t*.35,t*.22)),b=ns(p*4.1-vec2(t*.3,t*.41));n=normalize(vec3((a-.5)*.2,1.,(b-.5)*.2));",
    "  float ka=ns(p*8.+t*.3)*ns(p*9.1-t*.26);c+=vec3(.5,.66,.66)*smoothstep(.2,.75,ka)*.13;c=mix(c,c*.35+vec3(.25,.2,.1),uAb*.8);",
    "  sp=spiegel(vP,reflect(-blick,n));spg=.3+.55*pow(1.-max(dot(blick,n),0.),3.);glanz=pow(max(dot(reflect(-uL,normalize(vec3((a-.5)*.5,1.,(b-.5)*.5))),blick),0.),120.)*1.3;}",
    " else if(vM<8.5){float g1=ns(uv*.45),g2=ns(uv*2.3+7.),g3=ns(uv*9.);c*=.86+.22*g1;c=mix(c,c*vec3(1.12,1.04,.68),.24*g2);c*=.95+.09*g3;",
    "  c*=1.+.05*smoothstep(-.25,.25,sin((uv.x+uv.y)*2.4+g1*1.4));c*=1.+.3*nah*(ns(vec2(uv.x*70.,uv.y*38.))-.5);}",
    " else if(vM<9.5){c*=.93+.14*ns(uv*3.);c*=1.+.34*nah*(ns(uv*38.)-.5);}",
    " else if(vM<10.5){float b1=ns(vP.xz*15.+vP.y*11.),b2=ns(vP.xz*19.-vP.y*13.)*clamp(1.6-px/.02,0.,1.);c*=(.8+.2*b1+.16*b2)*(.74+.34*(n.y*.5+.5));c=mix(c,c*vec3(1.2,1.14,.74),.34*smoothstep(.2,1.,n.y)*(.5+.5*b1));}",
    " else if(vM<11.5){c*=.88+.16*h1(vec2(floor(uv.y/.11),2.));c*=.95+.08*ns(vec2(uv.x*3.,uv.y*60.));}",
    " else if(vM<12.5){c=mix(c,vec3(.95,.76,.5),.22*smoothstep(2.6,1.,vP.y));sp=spiegel(vP+n*.06,reflect(-blick,n))*vec3(.82,.92,1.08);spg=.3+.5*pow(1.-max(dot(blick,n),0.),2.);glanz=.1;}",
    " else if(vM<13.5){c*=.985+.03*ns(uv*2.);}",
    " else if(vM<14.5){c*=.9+.18*ns(uv*7.);c*=1.+.1*nah*(ns(uv*60.)-.5);}",
    " else if(vM<16.5){c=mix(c,vec3(1.),.3);}",
    " else if(vM<17.5){float l=floor(uv.x/.13);c*=.84+.26*h1(vec2(l,4.));c*=.94+.09*ns(vec2(uv.x*50.,uv.y*2.5));c*=mix(1.,.5,smoothstep(.43,.5,abs(fract(uv.x/.13)-.5))*clamp(1.5-px/.03,0.,1.));}",
    " else if(vM<19.5){}",
    " else if(vM<20.5){float fr=fract(uv.x/.48);float naht=smoothstep(0.,.05,fr)*smoothstep(1.,.95,fr);c*=mix(1.,.62+.38*naht,clamp(1.6-px/.03,0.,1.));c*=.94+.1*ns(uv*4.);}",
    " else if(vM<21.5){c*=.76+.42*ns(uv*vec2(2.2,1.1));c=mix(c,c*vec3(1.3,.86,.62),.5*ns(vec2(uv.x*11.,uv.y*1.3)));c*=1.+.2*nah*(ns(uv*50.)-.5);}",
    " else if(vM<22.5){c*=.94+.08*ns(uv*2.5);c*=.97+.05*ns(uv*vec2(1.,22.));float fu=abs(fract(uv.x/1.3)-.5)*1.3;c*=mix(.8,1.,smoothstep(.006,.006+px,fu));}",
    " else{c*=.8+.4*ns(vP.xz*9.+uZeit*vec2(1.3,-2.1));}",
    " float roh=dot(n,uL),nl=max(roh,0.);float weich=vM>9.5&&vM<10.5?max((roh+.5)/1.5,0.):nl;float s=schatten(nl);float ao=umgebung(vP,vN);",
    " vec3 hell=mix(vec3(.6,.56,.46),vec3(.7,.8,.97),n.y*.5+.5)*.64*(.3+.7*ao);vec3 sonne=vec3(1.17,1.05,.86);",
    " hell=mix(hell,mix(vec3(.05,.06,.08),vec3(.1,.13,.2),n.y*.5+.5)*(.35+.65*ao),uAb);sonne=mix(sonne,vec3(.13,.17,.27),uAb);",
    " vec3 pl=vec3(0.);if(uAb>.01){for(int i=0;i<6;i++){vec3 dd=uPL[i].xyz-vP;float q=dot(dd,dd);float k=max(dot(n,dd*inversesqrt(q)),0.);if(vM>9.5&&vM<10.5)k=.45+.55*k;pl+=vec3(1.,.7,.4)*uPL[i].w*k/(1.+q*.5);}}",
    " vec3 f=c*(hell+sonne*weich*s*(.72+.28*ao)*.9+pl*uAb*1.5*(.45+.55*ao))+glanz*s*(1.-.85*uAb);",
    " if(spg>0.)f=mix(f,sp,spg)+glanz*s*.6*(1.-.85*uAb);",
    " if(vM>11.5&&vM<12.5)f=mix(f,vec3(1.,.8,.5)*(.72+.28*smoothstep(.9,3.2,vP.y)),uAb*.9);",
    " if(vM>18.5&&vM<19.5)f=mix(f,vec3(1.,.9,.68),uAb);",
    " if(vM>22.5)f=mix(c,c*1.15,uAb);",
    " f=min(f,vec3(1.));f=mix(f,f*f*(3.-2.*f),.18);",
    " gl_FragColor=vec4(f,1.);}"
  ].join("\n");

  function teil(art, q) { var s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  function programm(v, f, namen) {
    var p = gl.createProgram(); gl.attachShader(p, teil(gl.VERTEX_SHADER, v)); gl.attachShader(p, teil(gl.FRAGMENT_SHADER, f));
    ["aP", "aN", "aC", "aM"].forEach(function (a, i) { gl.bindAttribLocation(p, i, a); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var o = { p: p }; namen.forEach(function (x) { o[x] = gl.getUniformLocation(p, x); }); return o;
  }
  var pb, pd, pt;
  try {
    pb = programm(VS, FS, ["uVP", "uLi", "uG", "uB", "uSch", "uTop", "uTA", "uL", "uAuge", "uK", "uZeit", "uPx", "uAb", "uPL", "uD"]);
    pd = programm(VD, FD, ["uTA", "uG", "uB", "uK"]);
    pt = programm(VT, FT, ["uLi", "uG", "uB", "uK", "uD"]);
  } catch (e) { return null; }

  function ziel(g, filter) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, g, g, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, g, g);
    var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t: t, f: f };
  }
  var breit = Math.max(screen.width, screen.height) > 1000 && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 2048;
  var SG = breit ? 2048 : 1024, TG = breit ? 1024 : 512, TA = [-7.2, -7.2, 1 / 14.4, 1 / 14.4];
  var karte = ziel(SG, gl.NEAREST), drauf = ziel(TG, gl.LINEAR);
  var L = norm([.5, .72, .42]);
  var licht = mal(flach(-10.6, 10.6, -9.6, 9.6, 12, 48), schau([L[0] * 30, L[1] * 30, L[2] * 30], [0, 1, 0], [0, 1, 0]));

  /* ---------- Gruppen ---------- */
  var gruppen = {}, schattenAlt = true, PL = new Float32Array(24);
  /* Aufbau zum Zusehen: Beginn und Dauer je Gruppe in Sekunden */
  var BAU = { grund: [0, 1], mauer: [.6, .8], haus: [1, 1], belag: [1.6, 1.1], stufen: [2.2, .8], wasser: [2.6, 1.1], moebel: [3.1, .9], gruen: [3.6, 1.2], pflanzen: [3.8, 1.3], licht: [4.8, .6] }, BAUENDE = 5.4, bau = null, takt = 0;
  function bauzeit(t) { for (var k in gruppen) { var b = BAU[k] || [0, 1]; gruppen[k].t = Math.max(0, Math.min(1, (t - b[0]) / b[1])); } schattenAlt = true; }
  function entstehe(zeit, halt, fertig) {
    if (zeit == null) { if (bau) { bau = null; for (var k in gruppen) gruppen[k].t = 1; schattenAlt = true; } }
    else { bau = { t: zeit, halt: !!halt, fertig: fertig }; bauzeit(zeit); }
    wecke();
  }
  function baue(w, sofort) {
    var s = szene(w), k, li = s._licht; delete s._licht;
    for (k = 0; k < 24; k++) PL[k] = li[k >> 2] ? li[k >> 2][k & 3] : (k & 3) === 1 ? -50 : 0;
    for (k in gruppen) if (!s[k]) { gl.deleteBuffer(gruppen[k].buf); delete gruppen[k]; schattenAlt = true; }
    for (k in s) {
      var a = gruppen[k], b = s[k];
      if (a && a.sig === b.sig) continue;
      if (a) gl.deleteBuffer(a.buf);
      var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.n.a), gl.STATIC_DRAW);
      gruppen[k] = { buf: buf, zahl: b.n.a.length / 10, sig: b.sig, wachs: b.wachs, blende: b.blende, kreis: b.kreis, dauer: b.dauer || 1, t: sofort || still || k === "grund" || k === "haus" || k === "gruen" || k === "licht" ? 1 : 0 };
      schattenAlt = true;
    }
    wecke();
  }

  /* ---------- Kamera ---------- */
  var ZAHLEN = ["az", "el", "r", "fov", "ab", "vx"];
  var kam = { az: .6, el: .6, r: 9.4, fov: .3, ab: 0, vx: 0, z: [0, .8, 0] }, soll = { az: .6, el: .6, r: 9.4, fov: .3, ab: 0, vx: 0, z: [0, .8, 0] };
  var hand = 0, handEl = 0, uhr = 0, modus = "held", uhrM = { held: 0, planer: 0, fahrt: 0 };
  var seitlich = matchMedia("(min-width:900px)");
  /* Leichtes Wiegen. Jede Bühne hat ihre eigene Uhr, damit ihr Standbild beim Zurückkommen genau passt. */
  function wiege() { return still || griff ? 0 : modus === "held" ? Math.sin(uhrM.held * .17) * .42 : modus === "planer" ? Math.sin(uhrM.planer * .3) * .06 : Math.sin(uhrM.fahrt * .22) * .03; }
  function blick(b, sofort) {
    ZAHLEN.forEach(function (x) { if (b[x] != null) soll[x] = b[x]; }); if (b.z) soll.z = b.z.slice();
    if (!b.halte && modus === "planer") { hand = 0; handEl = 0; }
    if (sofort) { ZAHLEN.forEach(function (x) { kam[x] = soll[x]; }); kam.z = soll.z.slice(); }
    wecke();
  }

  /* ---------- Größe ---------- */
  var buehne = leinwand.parentNode, B = 0, H = 0, guete = 1, mZeit = 0, mZahl = -25;
  function mass() {
    var q = Math.min(devicePixelRatio || 1, buehne.clientWidth < 700 ? 1.75 : 1.5) * guete, b = Math.round(buehne.clientWidth * q), h = Math.round(buehne.clientHeight * q);
    if (!b || !h || (b === B && h === H)) return false; B = leinwand.width = b; H = leinwand.height = h; wecke(); return true;
  }
  var ro = "ResizeObserver" in window ? new ResizeObserver(function () { if (mass()) zeichne(); }) : null;
  if (ro) ro.observe(buehne); else addEventListener("resize", mass);

  function binde(g, nurOrt) {
    gl.bindBuffer(gl.ARRAY_BUFFER, g.buf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
    if (nurOrt) { gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3); return; }
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 40, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 40, 36);
  }
  function form(g, p) {
    var t = g.t, aus = 1 - Math.pow(1 - t, 3), feder = 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
    /* Das Haus wächst nicht, es blendet weich ein und senkt sich dabei ein Stück ab */
    if (p.uD) gl.uniform1f(p.uD, g.blende ? Math.min(1, t * 1.5) : 1);
    gl.uniform1f(p.uG, g.blende ? .9 + .1 * aus : g.wachs == null ? 1 : Math.max(.001, feder)); gl.uniform1f(p.uB, g.wachs || 0);
    if (g.kreis) gl.uniform3f(p.uK, g.kreis[0], g.kreis[1], t >= 1 ? 999 : g.kreis[2] * aus); else gl.uniform3f(p.uK, 0, 0, 999);
  }
  function da(k) { return gruppen[k].t > 0 || k === "grund"; }
  function zeichne() {
    if (!B) return;
    var k;
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    if (schattenAlt && !(bau && !bau.halt && !breit && (takt++ & 1))) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, karte.f); gl.viewport(0, 0, SG, SG); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(pt.p); gl.uniformMatrix4fv(pt.uLi, false, licht);
      for (k in gruppen) if (da(k)) { binde(gruppen[k], true); form(gruppen[k], pt); gl.drawArrays(gl.TRIANGLES, 0, gruppen[k].zahl); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, drauf.f); gl.viewport(0, 0, TG, TG); gl.clearColor(RASEN[0], RASEN[1], RASEN[2], 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(pd.p); gl.uniform4fv(pd.uTA, TA);
      for (k in gruppen) if (da(k)) { binde(gruppen[k]); form(gruppen[k], pd); gl.drawArrays(gl.TRIANGLES, 0, gruppen[k].zahl); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    var a = B / H, vx = 0, vy = 0, r = kam.r;
    if (modus === "held") { if (a > 1.15) { vx = .36; vy = .05; r = 11; } else { vy = a < .8 ? .2 : .1; r = a < .8 ? 10.2 : 9.8; if (a < .8 && buehne.clientHeight < 640) { vy = .3; r = 11; } } }

    var dreh = modus === "planer", az = kam.az + wiege() + (dreh ? hand : 0), el = Math.max(.1, Math.min(1.25, kam.el + (dreh ? handEl : 0)));
    /* Abstand so, dass der Ausschnitt auch im Hochformat passt */
    var halb = Math.min(kam.fov / 2, Math.atan(Math.tan(kam.fov / 2) * a * (a < .8 && modus !== "planer" && !(modus === "fahrt" && seitlich.matches) ? (modus === "held" ? 1.06 : 1.08) : .96))), ab = r * .8 / Math.sin(halb);
    if (modus === "fahrt") {
      /* In der Fahrt ist der ganze Garten immer im Bild: Abstand aus der Breite der Platte beim jeweiligen Drehwinkel */
      var tg = Math.tan(kam.fov / 2), se = seitlich.matches, hf = !se && a < .8;
      var wb = 5.8 * (Math.abs(Math.sin(az)) + Math.abs(Math.cos(az))) + 1.05, wh = wb * Math.sin(el) + 2.4;
      var nah = 6.5 * Math.abs(Math.abs(Math.cos(az)) - Math.abs(Math.sin(az))) * Math.cos(el); /* die breiteste Ecke liegt näher an der Kamera und wirkt größer */
      ab = (Math.max(wb / ((se ? .98 : .99) * tg * a), wh / ((se ? .94 : hf ? 1 : .6) * tg)) + nah) * kam.r;
      vx = se ? .09 : 0; vy = se ? 0 : hf ? .14 : .2;
    }
    var auge = [kam.z[0] + ab * Math.sin(az) * Math.cos(el), kam.z[1] + ab * Math.sin(el), kam.z[2] + ab * Math.cos(az) * Math.cos(el)];
    var vp = mal(sicht(kam.fov, a, Math.max(.3, ab - 14), ab + 30, vx, vy), schau(auge, kam.z, [0, 1, 0]));
    gl.viewport(0, 0, B, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(pb.p); gl.uniformMatrix4fv(pb.uVP, false, vp); gl.uniformMatrix4fv(pb.uLi, false, licht);
    gl.uniform3fv(pb.uL, L); gl.uniform3fv(pb.uAuge, auge); gl.uniform1f(pb.uZeit, uhr); gl.uniform1f(pb.uPx, 2 * Math.tan(kam.fov / 2) / H);
    gl.uniform1f(pb.uAb, kam.ab); gl.uniform4fv(pb.uPL, PL);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, karte.t); gl.uniform1i(pb.uSch, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, drauf.t); gl.uniform1i(pb.uTop, 1); gl.uniform4fv(pb.uTA, TA); gl.activeTexture(gl.TEXTURE0);
    for (k in gruppen) if (da(k)) { binde(gruppen[k]); form(gruppen[k], pb); gl.drawArrays(gl.TRIANGLES, 0, gruppen[k].zahl); }
    if (abAlt !== kam.ab) { abAlt = kam.ab; buehne.style.setProperty("--ab", kam.ab.toFixed(3)); }
  }

  /* ---------- Lauf ---------- */
  var lauf = 0, vorher = 0, sichtbar = true, griff = null, abAlt = -1, tot = false;
  function bild(z) {
    lauf = 0; if (tot) return; var roh = (z - vorher) / 1000 || .016, dt = Math.min(.05, roh); vorher = z; uhr += dt;
    /* Läuft es zu langsam, wird das Bild etwas gröber gerechnet */
    if (roh < .3 && ++mZahl > 0) { mZeit += roh; if (mZahl >= 40) { leinwand.setAttribute("data-ms", Math.round(mZeit / mZahl * 1000)); if (mZeit / mZahl > .027 && guete > .5) { guete *= .82; mass(); } mZeit = 0; mZahl = 0; } }
    var k, bewegt = false; uhrM[modus] += dt;
    if (bau) {
      if (!bau.halt) { bau.t += dt; bauzeit(bau.t); bewegt = true; if (bau.t >= BAUENDE) { var fertig = bau.fertig; bau = null; if (fertig) fertig(); } }
    } else for (k in gruppen) { var g = gruppen[k]; if (g.t < 1) { g.t = Math.min(1, g.t + dt / g.dauer); schattenAlt = true; bewegt = true; } }
    /* Beim Aufbau zieht die Kamera langsam, in der Fahrt ruhig, sonst zügig */
    var f = 1 - Math.exp(-dt * (bau && !bau.halt ? .8 : modus === "fahrt" ? 2.6 : 3.2));
    ZAHLEN.forEach(function (x) { if (Math.abs(soll[x] - kam[x]) > .0005) { kam[x] += (soll[x] - kam[x]) * f; bewegt = true; } });
    for (k = 0; k < 3; k++) if (Math.abs(soll.z[k] - kam.z[k]) > .002) { kam.z[k] += (soll.z[k] - kam.z[k]) * f; bewegt = true; }
    zeichne(); schattenAlt = bewegt && schattenAlt;
    if (sichtbar && !document.hidden && !(still && !bewegt && !griff)) lauf = requestAnimationFrame(bild);
  }
  function wecke() { if (!lauf && sichtbar && !tot) { vorher = performance.now(); lauf = requestAnimationFrame(bild); } }
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) { sichtbar = es[es.length - 1].isIntersecting; if (sichtbar) wecke(); }, { rootMargin: "60px" }) : null;
  if (io) io.observe(leinwand);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) wecke(); });

  /* ---------- Drehen mit Finger oder Maus (nur im Planer) ---------- */
  var beiZug = null;
  function los() { griff = null; leinwand.classList.remove("zieht"); }
  leinwand.addEventListener("pointerdown", function (e) { if (modus !== "planer") return; griff = { x: e.clientX, y: e.clientY, h: hand, e: handEl, id: e.pointerId, maus: e.pointerType === "mouse" }; if (beiZug) { beiZug(); beiZug = null; } if (griff.maus) leinwand.setPointerCapture(e.pointerId); leinwand.classList.add("zieht"); wecke(); });
  leinwand.addEventListener("pointermove", function (e) {
    if (!griff || e.pointerId !== griff.id) return;
    hand = griff.h - (e.clientX - griff.x) / buehne.clientWidth * 3.2;
    if (griff.maus) handEl = griff.e + (e.clientY - griff.y) / buehne.clientHeight * 1.2;
    if (Math.abs(e.clientX - griff.x) > 12 && beiZug) { beiZug(); beiZug = null; }
    wecke();
  });
  leinwand.addEventListener("pointerup", los); leinwand.addEventListener("pointercancel", los); leinwand.addEventListener("lostpointercapture", los);
  var beiVerlust = null;
  leinwand.addEventListener("webglcontextlost", function (e) { e.preventDefault(); tot = true; if (beiVerlust) beiVerlust(); });

  mass();
  return {
    baue: baue, blick: blick, groessen: groessen, zeichne: zeichne, entstehe: entstehe,
    /* Standbild einer anderen Bühne rechnen, so wie sie das Modell gleich zeigen wird. Damit springt beim Wechsel nichts. */
    probe: function (el, m, frost, b, leer, voll) {
      if (!B || !el.clientWidth || !el.clientHeight) return;
      var mb = buehne, mm = modus, mk = {}, ts = null, k;
      ZAHLEN.forEach(function (x) { mk[x] = kam[x]; if (b[x] != null) kam[x] = b[x]; }); mk.z = kam.z; if (b.z) kam.z = b.z.slice();
      if (leer || voll) { ts = {}; for (k in gruppen) { ts[k] = gruppen[k].t; gruppen[k].t = 1; } schattenAlt = true; if (leer) bauzeit(0); }
      buehne = el; modus = m; abAlt = -1; mass(); zeichne();
      frost.width = B; frost.height = H; frost.getContext("2d").drawImage(leinwand, 0, 0);
      if (ts) { for (k in ts) gruppen[k].t = ts[k]; schattenAlt = true; }
      ZAHLEN.forEach(function (x) { kam[x] = mk[x]; }); kam.z = mk.z;
      buehne = mb; modus = mm; abAlt = -1; mass(); zeichne();
    },
    /* Leinwand in eine andere Bühne setzen. Vorher bekommt die alte Bühne ein Standbild. */
    zieh: function (neu, m, frost) {
      if (frost && B) { zeichne(); frost.width = B; frost.height = H; frost.getContext("2d").drawImage(leinwand, 0, 0); }
      if (ro) ro.unobserve(buehne);
      buehne = neu; modus = m; abAlt = -1; neu.appendChild(leinwand);
      if (ro) ro.observe(buehne); mass(); wecke();
    },
    beiZug: function (f) { beiZug = f; }, beiVerlust: function (f) { beiVerlust = f; }
  };
};
