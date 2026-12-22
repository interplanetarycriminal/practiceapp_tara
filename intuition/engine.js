/* IFilm: the small drawing engine behind TARA's stories and films. Its look is a technical plate: flat shapes,
   hairlines, one typeface, plain figures. (paper, tornRect, hand and tape are older names for a sheet, its outline, lettering and nothing.)
   No assets, no external scripts. Declare a film with IFilm.play({...}). */
(function () {
  'use strict';

  /* ------------------------------------------------------------ maths */
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var ease = {
    inOut: function (t) { t = clamp(t, 0, 1); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    out: function (t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); },
    in: function (t) { t = clamp(t, 0, 1); return t * t * t; },
    back: function (t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  };
  // smooth ramp: 0 before a, 1 after b
  var ramp = function (x, a, b) { return ease.inOut((x - a) / (b - a)); };
  function rng(seed) {
    var s = (typeof seed === 'string') ? hashStr(seed) : (seed >>> 0) || 1;
    return function () {
      s |= 0; s = s + 0x6D2B79F5 | 0;
      var t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hashStr(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  var P = {
    night: '#23211d', night2: '#3d3b34', dusk: '#2b5a70', paper: '#fbfaf6', cream: '#fbfaf6',
    pink: '#ff9d84', peach: '#ffd9cc', orange: '#ff5a36', butter: '#ffc91f', mint: '#9fe3c0',
    green: '#3fb27c', sky: '#8fcdf6', lav: '#bfaef7', ink: '#1b1a17', chalk: '#fbfaf6', red: '#ff5a36', teal: '#6fd0cb'
  };
  var HAND = "'Schibsted Grotesk',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
  var MONO = "'JetBrains Mono',ui-monospace,'SF Mono',Menlo,Consolas,monospace";

  /* ------------------------------------------------------------ paper */
  var shapeCache = {};
  // outline of a w x h sheet centred at 0,0, corners just eased (cached per size)
  function tornRect(seed, w, h) {
    var key = Math.round(w * 2) + '|' + Math.round(h * 2); if (shapeCache[key]) return shapeCache[key];
    var c = Math.min(3, w / 6, h / 6), pts = [];
    [[w / 2 - c, h / 2 - c, 0], [c - w / 2, h / 2 - c, 1], [c - w / 2, c - h / 2, 2], [w / 2 - c, c - h / 2, 3]].forEach(function (q) { for (var i = 0; i <= 4; i++) { var a = (q[2] + i / 4) * Math.PI / 2; pts.push([q[0] + Math.cos(a) * c, q[1] + Math.sin(a) * c]); } });
    return (shapeCache[key] = pts);
  }
  function tornCircle(seed, r0) {
    var key = 'c' + Math.round(r0 * 2); if (shapeCache[key]) return shapeCache[key];
    var pts = []; for (var i = 0; i < 64; i++) { var a = i / 64 * 6.2832; pts.push([Math.cos(a) * r0, Math.sin(a) * r0]); }
    return (shapeCache[key] = pts);
  }
  function pathPts(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }
  function fillPaper(ctx, pts, color, o) {
    o = o || {}; pathPts(ctx, pts); ctx.fillStyle = color; ctx.fill();
    if (o.shadow !== false) { ctx.save(); ctx.strokeStyle = 'rgba(15, 14, 12,.28)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); }
  }
  // paper rectangle centred at (x,y)
  function paper(ctx, x, y, w, h, color, o) {
    o = o || {}; ctx.save(); ctx.translate(x, y); if (Math.abs(o.rot || 0) > .1) ctx.rotate(o.rot);   // a small tilt was decoration; a big one means something
    fillPaper(ctx, tornRect(o.seed || 's', w, h), color, o); ctx.restore();
  }
  function blob(ctx, x, y, r, color, o) {
    o = o || {}; ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot);
    fillPaper(ctx, tornCircle(o.seed || 'b', r, o.jit), color, o); ctx.restore();
  }
  function tape() {}

  /* ------------------------------------------------------------ lettering */
  // lettering, with an optional left-to-right reveal
  function hand(ctx, text, x, y, size, color, o) {
    o = o || {}; text = String(text); var sp = o.spacing || 0;
    ctx.save(); ctx.font = (o.bold === false ? '' : '700 ') + size + 'px ' + (o.font || HAND); ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    var total = ctx.measureText(text).width + sp * text.length, n = Math.floor(text.length * (o.reveal == null ? 1 : o.reveal) + 1e-6), cx = o.align === 'left' ? x : o.align === 'right' ? x - total : x - total / 2;
    if (Math.abs(o.rot || 0) > .1) { ctx.translate(x, y); ctx.rotate(o.rot); ctx.translate(-x, -y); }
    var put = function (t, px) { if (o.outline) { ctx.lineWidth = o.outline; ctx.strokeStyle = o.outlineColor || 'rgba(0, 0, 0,.35)'; ctx.lineJoin = 'round'; ctx.strokeText(t, px, y); } ctx.fillText(t, px, y); };
    if (!sp) put(text.slice(0, n), cx); else for (var i = 0; i < n; i++) { put(text[i], cx); cx += ctx.measureText(text[i]).width + sp; }
    ctx.restore(); return total;
  }
  function textW(ctx, text, size, font) { ctx.save(); ctx.font = '700 ' + size + 'px ' + (font || HAND); var w = ctx.measureText(text).width; ctx.restore(); return w; }
  // a note on paper with lettering, auto-sized
  function note(ctx, text, x, y, size, o) {
    o = o || {}; var lines = text.split('\n'), w = 0;
    for (var i = 0; i < lines.length; i++) w = Math.max(w, textW(ctx, lines[i], size, o.font));
    var pw = w + size * 1.4, ph = lines.length * size * 1.3 + size * .9;
    paper(ctx, x, y, pw, ph, o.color || P.butter, { rot: o.rot || 0, seed: o.seed || text });
    ctx.save(); ctx.translate(x, y); if (Math.abs(o.rot || 0) > .1) ctx.rotate(o.rot);
    for (i = 0; i < lines.length; i++) hand(ctx, lines[i], 0, (i - (lines.length - 1) / 2) * size * 1.3, size, o.ink || P.ink, { seed: o.seed, reveal: o.reveal, font: o.font, bold: o.font !== MONO });
    ctx.restore();
    if (o.tape !== false) tape(ctx, x - pw * .3, y - ph / 2, Math.min(40, pw * .3), -.4);
    return { w: pw, h: ph };
  }

  /* ------------------------------------------------------------ motifs */
  // the field a picture sits on: a flat tone with a faint measuring grid
  function sky(ctx, W, H, top, bot) {
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top || P.night); g.addColorStop(1, bot || P.night);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var u = Math.max(28, Math.min(W, H) / 12); ctx.save(); ctx.strokeStyle = 'rgba(201, 197, 185,.075)'; ctx.lineWidth = 1; ctx.beginPath();
    for (var x = (W % u) / 2; x < W; x += u) { ctx.moveTo(Math.round(x) + .5, 0); ctx.lineTo(Math.round(x) + .5, H); } for (var y = (H % u) / 2; y < H; y += u) { ctx.moveTo(0, Math.round(y) + .5); ctx.lineTo(W, Math.round(y) + .5); }
    ctx.stroke(); ctx.restore();
  }
  function stars() {}
  function moon() {}
  function glow(ctx, x, y, r, color, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0, 0, 0,0)');
    ctx.save(); ctx.globalAlpha = a == null ? 1 : a; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.restore();
  }
  // an indicator light: a ring, and a filled centre when it is on
  function lantern(ctx, x, y, s, lit) {
    lit = lit == null ? 1 : lit; if (lit > .02) glow(ctx, x, y, s * 2.4, 'rgba(255, 90, 54,.5)', lit);
    ctx.save(); ctx.lineWidth = Math.max(1.5, s * .12); ctx.strokeStyle = lit > .5 ? P.orange : '#979387'; ctx.beginPath(); ctx.arc(x, y, s * .62, 0, 6.283); ctx.stroke();
    ctx.globalAlpha = clamp(lit, 0, 1); ctx.fillStyle = P.orange; ctx.beginPath(); ctx.arc(x, y, s * .36, 0, 6.283); ctx.fill(); ctx.restore();
  }
  /* ------------------------------------------------------------ stick figure
     IFilm.stick(ctx, x, y, s, t, o): an expressive ink stick figure (feet at y, s = height px).
     Personality lives in posture + timing: anticipation, damped-spring overshoot,
     follow-through (arms and head lag the torso), squash/stretch, arcs.
     o: pose ('walk' or {a:'walk', b:'point', k:.4}), t0 (pose start time: plays anticipation
     and overshoot from o.from, default 'idle'), color, face (1|-1), look {x,y}, walk (walking
     legs under any pose), hold(ctx,hx,hy,s,ang), lantern, lit, scarf (accent colour), squash. */
  var SK = { th: .235, sh: .235, ua: .165, fa: .16, torso: .31, hr: .082 };
  var SCH = ['lean', 'hx', 'lift', 'sq', 'hd', 'nT', 'nK', 'fT', 'fK', 'nS', 'nE', 'fS', 'fE', 'sh'];
  var SNC = SCH.length, SCI = {}; SCH.forEach(function (c, i) { SCI[c] = i; });
  // follow-through: arms and head start a beat after the torso and ring a little longer
  var DELAY = [0, 0, 0, 0, .05, 0, .02, 0, .02, .05, .09, .06, .1, .02];
  var ZETA = [.42, .45, .5, .4, .34, .45, .42, .45, .42, .33, .3, .33, .3, .4];
  var IDLE = { lean: .04, hx: 0, lift: 0, sq: 0, hd: .05, nT: .15, nK: -.08, fT: -.15, fK: -.04, nS: .2, nE: .2, fS: -.22, fE: .1, sh: 0 };
  function pv(p) { var v = new Array(SNC); for (var i = 0; i < SNC; i++) { var c = SCH[i]; v[i] = p && p[c] != null ? p[c] : IDLE[c]; } return v; }
  function spring(t, t0, freq, damp) {
    var u = t - (t0 || 0); if (u <= 0) return 0;
    var w = 6.2832 * (freq || 2.2), z = Math.min(.95, damp == null ? .38 : damp), wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * u) * (Math.cos(wd * u) + z * w / wd * Math.sin(wd * u));
  }
  // 0 before t0; dips to -depth (wind-up) over dur, then springs past 1 and settles at 1
  function anticip(t, t0, dur, depth, freq, damp) {
    dur = dur || .25; depth = depth == null ? .15 : depth; var u = t - (t0 || 0);
    if (u <= 0) return 0;
    if (u < dur) return -depth * ease.inOut(u / dur);
    return -depth + (1 + depth) * spring(t, (t0 || 0) + dur, freq || 2.4, damp);
  }
  // spring whose first crossing of 1 lands at duration d
  function springD(u, d, z) {
    if (u <= 0) return 0; var q = Math.sqrt(1 - z * z), w = (Math.PI - Math.atan(q / z)) / q / d, wd = w * q;
    return 1 - Math.exp(-z * w * u) * (Math.cos(wd * u) + z * w / wd * Math.sin(wd * u));
  }
  function segE(kind, u, d, z) {
    if (u <= 0) return 0;
    if (kind === 'spring') return springD(u, d, z);
    var x = clamp(u / d, 0, 1);
    return kind === 'in' ? x * x : kind === 'out' ? 1 - (1 - x) * (1 - x) : kind === 'lin' ? x : kind === 'snap' ? 1 : ease.inOut(x);
  }
  var TAU = 6.2832, pos0 = function (v) { return v > 0 ? v : 0; };
  function walkLegs(t, v, w, amp) {
    var ph = t * TAU * .95, s1 = Math.sin(ph), c1 = Math.cos(ph); amp = amp || 1;
    v[5] += w * .42 * amp * s1; v[7] -= w * .42 * amp * s1;
    v[6] += w * (-.9 * amp * Math.pow(pos0(c1), 2)); v[8] += w * (-.9 * amp * Math.pow(pos0(-c1), 2));
    return ph;
  }
  function simple(antic, hit, ad, hd, extra) {
    var k = []; if (antic) k.push([ad || .2, antic, 'io']); k.push([(antic ? ad || .2 : 0) + (hd || .45), hit, 'spring']);
    var d = { keys: k }; for (var e in extra || {}) d[e] = extra[e]; return d;
  }
  function crouch(extra) { var c = { lean: .45, nT: 1.05, nK: -1.95, fT: .9, fK: -1.85, nS: -.9, nE: .35, fS: -.75, fE: .3, hd: -.15, sq: .12 }; for (var e in extra || {}) c[e] = extra[e]; return c; }
  var POSES = {
    idle: { keys: [[.4, {}, 'spring']], cyc: function (t, v, w) { var b = Math.sin(t * 2.3); v[0] += .016 * b * w; v[9] += .035 * b * w; v[11] -= .035 * b * w; v[4] += .03 * Math.sin(t * 1.1 + 1) * w; v[13] += .006 * b * w; } },
    walk: { keys: [[.3, { lean: .1, hd: .02, nT: 0, fT: 0, nK: -.1, fK: -.1, nS: .05, fS: .05, nE: .35, fE: .35 }, 'spring']], legs: 1,
      cyc: function (t, v, w) { var ph = walkLegs(t, v, w), sa = Math.sin(ph - .35); v[9] -= w * .5 * sa; v[11] += w * .5 * sa; v[10] += w * .3 * pos0(-sa); v[12] += w * .3 * pos0(sa); v[4] += w * .03 * Math.sin(2 * ph - .5); } },
    run: { keys: [[.3, { lean: .32, hd: -.18, nT: .2, fT: .2, nK: -.5, fK: -.5, nS: .3, fS: .3, nE: 1.5, fE: 1.5 }, 'spring']], legs: 1,
      cyc: function (t, v, w) {
        var ph = t * TAU * 1.45, s1 = Math.sin(ph), c1 = Math.cos(ph), sa = Math.sin(ph - .3);
        v[5] += w * .8 * s1; v[7] -= w * .8 * s1; v[6] -= w * 1.5 * Math.pow(pos0(c1), 1.5); v[8] -= w * 1.5 * Math.pow(pos0(-c1), 1.5);
        v[9] -= w * .95 * sa; v[11] += w * .95 * sa; v[2] += w * .05 * pos0(Math.sin(2 * ph - .6)); v[4] += w * .05 * Math.sin(2 * ph - 1);
      } },
    jump: { loop: 2.2, keys: [
      [.28, crouch(), 'io'],
      [.42, { lean: .05, nT: .05, nK: -.05, fT: -.12, fK: -.05, nS: 2.8, nE: .15, fS: 2.6, fE: .2, sq: -.22, lift: .12, hd: -.25 }, 'out'],
      [.7, { lean: .15, lift: .55, nT: .95, nK: -1.6, fT: .65, fK: -1.35, nS: 2.3, nE: .6, fS: 2.0, fE: .6, sq: 0, hd: .1 }, 'out'],
      [.96, { lean: .1, lift: .02, nT: .35, nK: -.2, fT: .1, fK: -.15, nS: 1.8, nE: .4, fS: 1.6, fE: .4, sq: -.1, hd: 0 }, 'in'],
      [1.06, crouch({ lean: .35, sq: .38, nS: 1.0, fS: .8, nE: .5, fE: .5, hd: .1, nT: .95, nK: -1.7, fT: .75, fK: -1.55 }), 'out'],
      [1.5, {}, 'spring']] },
    land: { loop: 1.8, start: { lift: .6, nT: .45, nK: -.7, fT: .2, fK: -.5, nS: 2.1, nE: .4, fS: 1.9, fE: .4, sq: -.1, lean: .1 }, keys: [
      [.26, { lift: .02, nT: .35, nK: -.2, fT: .1, fK: -.15, nS: 1.8, nE: .4, fS: 1.6, fE: .4, sq: -.12 }, 'in'],
      [.36, crouch({ lean: .35, sq: .4, nS: 1.0, fS: .8, nE: .5, fE: .5, hd: .15, nT: 1.0, nK: -1.8, fT: .8, fK: -1.6 }), 'out'],
      [.85, {}, 'spring']] },
    point: simple({ lean: -.08, nS: -.5, nE: 1.2, hd: -.12, sq: .05 }, { lean: .08, hd: .12, nS: 1.5, nE: .03, fS: -.25, fE: .45, nT: .2, fT: -.22 }, .18, .4, { aim: 1, busy: 1,
      cyc: function (t, v, w) { v[0] += .012 * Math.sin(t * 2.3) * w; v[9] += .02 * Math.sin(t * 2.3) * w; } }),
    reach: simple({ lean: -.06, nS: .3, nE: 1.3, fS: .2, fE: 1.2, sq: .08 }, { lean: .38, hd: .15, nS: 1.45, nE: 0, fS: 1.2, fE: .12, nT: -.02, nK: -.05, fT: -.55, fK: -.1 }, .2, .5, { aim: 1, busy: 1,
      cyc: function (t, v, w) { v[9] += .05 * Math.sin(t * 5) * w; v[0] += .02 * Math.sin(t * 2.5) * w; } }),
    think: simple({ hd: -.1, nS: .2, nE: .6 }, { lean: -.03, hd: .3, nS: .52, nE: 2.45, fS: .08, fE: 1.45, nT: .1, fT: -.1 }, .15, .5, { busy: 1,
      cyc: function (t, v, w) { v[4] += .06 * Math.sin(t * 1.3) * w; v[10] += .06 * pos0(Math.sin(t * 7)) * w * (Math.sin(t * .9) > 0 ? 1 : 0); } }),
    shrug: simple({ sq: .1, sh: -.01, nS: .1, fS: -.1, nE: .3, fE: -.3 }, { lean: -.05, hd: -.14, sq: -.05, sh: .045, nS: .78, nE: 1.25, fS: -.78, fE: -1.25 }, .15, .35),
    cheer: simple(crouch({ lean: .15, nT: .5, nK: -.9, fT: .35, fK: -.8, nS: .3, fS: -.3, nE: .8, fE: -.8, sq: .12 }), { lean: -.05, hd: -.2, nS: 2.3, nE: -.3, fS: -2.3, fE: .3 }, .2, .35, {
      cyc: function (t, v, w) { var b = Math.sin(t * 8); v[9] += .18 * b * w; v[11] -= .18 * b * w; v[2] += .05 * pos0(b) * w; v[3] += .12 * pos0(-b) * w; } }),
    recoil: simple({ sq: .12, hd: .05 }, { lean: -.36, hd: -.32, hx: -.06, nS: .9, nE: 1.35, fS: .72, fE: 1.4, nT: .5, nK: -.25, fT: -.3, fK: -.05, sq: -.08 }, .07, .3, {
      cyc: function (t, v, w) { v[4] += .015 * Math.sin(t * 23) * w; } }),
    'lean-in': simple({ lean: -.08, sq: .06, hd: -.05 }, { lean: .42, hd: .3, hx: .03, nS: -.35, nE: -.9, fS: -.5, fE: -.8, nT: .05, fT: -.38 }, .2, .5, {
      cyc: function (t, v, w) { v[4] += .05 * Math.sin(t * 1.7) * w; v[0] += .02 * Math.sin(t * 1.7 - .5) * w; } }),
    push: simple({ lean: -.1, nS: .4, nE: 1.9, fS: .35, fE: 1.95, sq: .1 }, { lean: .48, hd: -.12, nS: 1.45, nE: .15, fS: 1.35, fE: .2, nT: .32, nK: -.5, fT: -.62, fK: -.05 }, .22, .35, { busy: 1,
      cyc: function (t, v, w) { var e = Math.sin(t * 3.2); v[0] += .03 * e * w; v[5] += .03 * e * w; } }),
    pull: simple({ lean: .25, nS: 1.4, nE: .1, fS: 1.35, fE: .1, sq: .05 }, { lean: -.42, hd: .06, hx: -.02, nS: 1.4, nE: .25, fS: 1.32, fE: .3, nT: .58, nK: -.35, fT: -.05, fK: -.45 }, .2, .4, { busy: 1,
      cyc: function (t, v, w) { var e = pos0(Math.sin(t * 4)); v[0] -= .05 * e * w; v[9] += .04 * e * w; v[11] += .04 * e * w; } }),
    carry: simple({ sq: .1, lean: .15 }, { lean: -.08, hd: .05, nS: .45, nE: 1.15, fS: .4, fE: 1.2, nT: .1, fT: -.1 }, .15, .4, { busy: 1,
      cyc: function (t, v, w) { v[0] += .012 * Math.sin(t * 2.3) * w; } }),
    sit: simple({ lean: .35, nT: .6, nK: -.8, fT: .5, fK: -.7, nS: .5, fS: .45 }, { lean: .02, hd: .05, nT: 1.5, nK: -1.5, fT: 1.38, fK: -1.33, nS: .6, nE: .5, fS: .5, fE: .55 }, .3, .4, {
      cyc: function (t, v, w) { v[0] += .015 * Math.sin(t * 2.1) * w; } }),
    type: simple(null, { lean: .15, hd: .15, nT: 1.5, nK: -1.5, fT: 1.38, fK: -1.33, nS: 1.0, nE: .5, fS: .95, fE: .55 }, 0, .45, { busy: 1,
      cyc: function (t, v, w) { v[10] += .14 * pos0(Math.sin(t * 17)) * w; v[12] += .14 * pos0(Math.sin(t * 17 + 3.1)) * w; v[4] += .03 * Math.sin(t * 2.3) * w; } }),
    write: simple({ nS: .6, nE: .9 }, { lean: .1, hd: .22, nS: 1.7, nE: .3, fS: .2, fE: .6, nT: .1, fT: -.15 }, .15, .4, { busy: 1,
      cyc: function (t, v, w) { var p = t * 8; v[9] += .07 * Math.sin(p) * w; v[10] += .12 * Math.sin(p + 1.3) * w; v[4] += .03 * Math.sin(p * .25) * w; } }),
    wave: simple({ nS: .6, nE: 1.1, sq: .04 }, { lean: -.04, hd: .06, nS: 1.75, nE: .9, fS: -.15, fE: .25 }, .15, .35, { busy: 1,
      cyc: function (t, v, w) { v[10] += .45 * Math.sin(t * 10) * w; v[9] += .06 * Math.sin(t * 10 - .6) * w; v[0] += .03 * Math.sin(t * 5) * w; } }),
    fall: { loop: 2.6, keys: [
      [.15, { lean: .12, nT: 1.0, nK: -.3, fT: -.35, nS: 1.8, nE: .3, fS: -1.5, fE: -.3, lift: .04, sq: -.12, hd: -.3 }, 'out'],
      [.45, { lean: -1.15, nT: 1.95, nK: -.3, fT: 1.55, fK: -.6, nS: 2.4, nE: .3, fS: 2.0, fE: .4, lift: .12, hd: -.3 }, 'io'],
      [.6, { lean: -1.52, nT: 1.75, nK: -.5, fT: 1.35, fK: -.9, nS: -1.9, nE: -.3, fS: -2.3, fE: .3, lift: 0, sq: .28, hd: -.1 }, 'in'],
      [1.1, { lean: -1.5, nT: 1.5, nK: -.15, fT: 1.36, fK: -.5, nS: -1.85, nE: -.25, fS: -2.3, fE: .3, sq: 0, hd: -.05 }, 'spring']],
      cyc: function (t, v, w) { v[4] += .05 * Math.sin(t * 3) * w; } },
    celebrate: { keys: [[.35, { lean: -.02, hd: -.15, nS: 2.0, nE: .95, fS: -2.0, fE: .35 }, 'spring']],
      cyc: function (t, v, w) {
        var ph = t * TAU * 1.1, a = pos0(Math.sin(ph)), g = pos0(-Math.sin(ph));
        v[2] += .13 * a * w; v[3] += (.22 * Math.pow(g, 3) - .08 * a) * w; v[5] += .45 * a * w; v[6] -= .8 * a * w; v[7] += .25 * a * w; v[8] -= .8 * a * w;
        v[9] += .22 * Math.sin(ph * 2) * w; v[10] += .25 * Math.sin(ph * 2 + .6) * w; v[11] -= .15 * Math.sin(ph * 2 + .3) * w; v[4] += .08 * Math.sin(ph - .6) * w;
      } },
    slump: simple({ sq: -.04, hd: -.1 }, { lean: .35, hd: .5, sq: .07, sh: -.02, nT: .2, nK: -.35, fT: -.05, fK: -.28, nS: .06, nE: .1, fS: -.02, fE: .1 }, .25, .9, {
      cyc: function (t, v, w) { var b = Math.sin(t * 1.3); v[0] += .03 * b * w; v[4] += .05 * Math.sin(t * 1.3 - .6) * w; v[9] += .03 * Math.sin(t * 1.3 - .9) * w; } }),
    dance: { keys: [[.3, { lean: 0, hd: 0, nS: 1.4, nE: .6, fS: -1.0, fE: -.4, nT: .1, fT: -.1 }, 'spring']],
      cyc: function (t, v, w) {
        var ph = t * TAU * 1.0, s = Math.sin(ph), s2 = Math.abs(Math.sin(ph));
        v[1] += .05 * s * w; v[0] += .14 * s * w; v[4] += .15 * Math.sin(ph - .5) * w;
        v[9] += 1.0 * s * w; v[10] -= .45 * s * w; v[11] += .7 * Math.cos(ph) * w; v[12] += .4 * Math.sin(ph + 1) * w;
        v[5] += .3 * s * w; v[6] -= .35 * pos0(s) * w; v[7] -= .25 * s * w; v[8] -= .35 * pos0(-s) * w; v[3] += .07 * (1 - s2) * w;
      } }
  };
  var POSE_NAMES = Object.keys(POSES);
  function poseEnd(d) { return d.keys[d.keys.length - 1][0]; }
  // full channel vector for one pose at time t
  function poseVec(name, t, o, look) {
    var d = POSES[name] || POSES.idle, lt, S;
    if (d.start) S = pv(d.start);
    else if (o.from && o.from !== name && POSES[o.from]) S = poseVec(o.from, t, {}, null);
    else S = pv(IDLE);
    if (o.t0 != null) lt = t - o.t0; else lt = d.loop ? ((t % d.loop) + d.loop) % d.loop : 1e3;
    var ks = d.keys, K = [S], i, c;
    for (i = 0; i < ks.length; i++) K.push(pv(ks[i][1]));
    if (d.aim && look) K[K.length - 1][9] = clamp(Math.atan2(look.x - .03, (SK.th + SK.sh + SK.torso - .035) - look.y), -.3, 3.0);
    var v = new Array(SNC);
    for (c = 0; c < SNC; c++) {
      var u = lt - DELAY[c], val = K[0][c], prevT = 0;
      for (i = 0; i < ks.length; i++) {
        var dT = Math.max(.01, ks[i][0] - prevT);
        val += (K[i + 1][c] - K[i][c]) * segE(ks[i][2], u - prevT, dT, ZETA[c]);
        prevT = ks[i][0];
      }
      v[c] = val;
    }
    if (d.cyc) d.cyc(t, v, clamp((lt - poseEnd(d) * .6) / .5, 0, 1));
    return v;
  }
  function wob() { return 0; }
  function stick(ctx, x, y, s, t, o) {
    o = o || {}; t = t || 0; var f = o.face || 1, pose = o.pose || 'idle', v;
    // look target in figure units (x forward, y up from feet)
    var look = o.look ? { x: (o.look.x - x) * f / s, y: (y - o.look.y) / s } : null;
    if (typeof pose === 'object') {
      var va = poseVec(pose.a || 'idle', t, o, look), vb = poseVec(pose.b || 'idle', t, o, look), k = clamp(pose.k == null ? .5 : pose.k, 0, 1.2);
      v = va.map(function (a, i) { return a + (vb[i] - a) * k; });
    } else v = poseVec(pose, t, o, look);
    var busy = POSES[typeof pose === 'object' ? (pose.k > .5 ? pose.b : pose.a) : pose]; busy = busy && busy.busy;
    if (o.walk && !(POSES[pose] && POSES[pose].legs)) { v[5] = v[7] = 0; v[6] = v[8] = -.1; walkLegs(t, v, 1); v[0] += .05; }
    if ((o.lantern || o.hold) && !busy) { var sw = Math.sin(t * TAU * .95 - .35) * (o.walk || pose === 'walk' ? .08 : .02); v[9] = .62 + sw; v[10] = .35; }
    if (look) { var el = Math.atan2(look.y - (SK.th + SK.sh + SK.torso + SK.hr), Math.abs(look.x) + .05); v[4] += clamp(-el * .45, -.35, .35) + (look.x < 0 ? -.08 : .04); }
    var sq = v[3] + (o.squash || 0), lean = v[0], hd = v[4];
    // skeleton in units (x forward, y down), hip at (hx, 0)
    var hip = [v[1], 0], up = [Math.sin(lean), -Math.cos(lean)];
    var neck = [hip[0] + up[0] * SK.torso, hip[1] + up[1] * SK.torso];
    var shl = [hip[0] + up[0] * (SK.torso - .035 + v[13]), hip[1] + up[1] * (SK.torso - .035 + v[13])];
    var hu = [Math.sin(lean + hd), -Math.cos(lean + hd)], hc = [neck[0] + hu[0] * (SK.hr + .012 - v[13] * .5), neck[1] + hu[1] * (SK.hr + .012 - v[13] * .5)];
    function bone(p, a, L) { return [p[0] + Math.sin(a) * L, p[1] + Math.cos(a) * L]; }
    var nk = bone(hip, v[5], SK.th), nf = bone(nk, v[5] + v[6], SK.sh), fk = bone(hip, v[7], SK.th), ff = bone(fk, v[7] + v[8], SK.sh);
    var ne = bone(shl, v[9], SK.ua), nh = bone(ne, v[9] + v[10], SK.fa), fe = bone(shl, v[11], SK.ua), fh = bone(fe, v[11] + v[12], SK.fa);
    var lw = Math.max(1.6, s * .048), lwU = lw / s, low = Math.max(nf[1], ff[1], nk[1], fk[1], nh[1], fh[1], ne[1], fe[1], hc[1] + SK.hr, hip[1]) + lwU * .5;
    var pts = [hip, neck, shl, hc, nk, nf, fk, ff, ne, nh, fe, fh], sx = 1 + .3 * sq, sy = 1 - .35 * sq, lift = v[2];
    var W = pts.map(function (p, i) {
      var px = hip[0] + (p[0] - hip[0]) * sx, py = (p[1] - low) * sy - lift;
      return [x + f * px * s + (i > 3 ? wob(i, t, s * .006) : 0), y + py * s + (i > 3 ? wob(i + 50, t, s * .006) : 0)];
    });
    var P_ = { hip: W[0], neck: W[1], sh: W[2], head: W[3], nk: W[4], nf: W[5], fk: W[6], ff: W[7], ne: W[8], nh: W[9], fe: W[10], fh: W[11] };
    var hr = SK.hr * s, col = o.color || '#ebe7db'; // light, because nearly every scene is a dark field
    function chain(a, b, c, bi) {
      var bw = wob(bi, t, s * .01);
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo((a[0] + b[0]) / 2 + bw, (a[1] + b[1]) / 2 - bw, b[0], b[1]);
      if (c) ctx.quadraticCurveTo((b[0] + c[0]) / 2 - bw, (b[1] + c[1]) / 2 + bw, c[0], c[1]);
    }
    function back() { ctx.beginPath(); chain(P_.hip, P_.fk, P_.ff, 1); chain(P_.sh, P_.fe, P_.fh, 2); }
    function front() { ctx.beginPath(); chain(P_.hip, P_.neck, null, 3); chain(P_.hip, P_.nk, P_.nf, 4); chain(P_.sh, P_.ne, P_.nh, 5); }
    function headP(extra) { ctx.beginPath(); ctx.arc(P_.head[0], P_.head[1], hr + extra, 0, TAU); }
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = lw; ctx.globalAlpha = .62; back(); ctx.stroke(); ctx.globalAlpha = 1; front(); ctx.stroke(); headP(0); ctx.fill();
    if (o.scarf) { ctx.strokeStyle = o.scarf; ctx.lineWidth = lw * 1.5; ctx.beginPath(); ctx.moveTo(P_.sh[0], P_.sh[1]); ctx.lineTo((P_.sh[0] + P_.hip[0]) / 2, (P_.sh[1] + P_.hip[1]) / 2); ctx.stroke(); }
    ctx.restore();
    var H = busy ? P_.fh : P_.nh, E = busy ? P_.fe : P_.ne, ang = Math.atan2(H[1] - E[1], H[0] - E[0]);
    if (o.lantern) { var ls = s * .14; lantern(ctx, H[0], H[1] + ls * 1.1, ls, o.lit == null ? 1 : o.lit, t); }
    if (o.hold) o.hold(ctx, H[0], H[1], s, ang);
    return { head: { x: P_.head[0], y: P_.head[1], r: hr }, hand: { x: P_.nh[0], y: P_.nh[1] }, hand2: { x: P_.fh[0], y: P_.fh[1] }, hip: { x: P_.hip[0], y: P_.hip[1] }, neck: { x: P_.neck[0], y: P_.neck[1] }, foot: { x: P_.nf[0], y: P_.nf[1] } };
  }
  // pass-1 walker, redrawn as the stick figure (feet at y, about 1.5*s tall as before)
  function person(ctx, x, y, s, t, o) {
    o = o || {};
    return stick(ctx, x, y, s * 1.5, t, { pose: o.pose || (o.walk ? 'walk' : 'idle'), face: o.face || 1, color: o.color, t0: o.t0, from: o.from, look: o.look, walk: o.pose ? o.walk : false, edge: o.edge,
      scarf: o.scarf || o.coat || P.red, lantern: o.lantern !== false, lit: o.lit, hold: o.hold, squash: o.squash });
  }
  function cat(ctx, x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = P.ink;
    ctx.beginPath(); ctx.ellipse(0, -s * .35, s * .38, s * .35, 0, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(s * .25, -s * .8, s * .24, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * .08, -s * .95); ctx.lineTo(s * .12, -s * 1.15); ctx.lineTo(s * .24, -s * 1.0); ctx.moveTo(s * .3, -s * 1.0); ctx.lineTo(s * .42, -s * 1.13); ctx.lineTo(s * .45, -s * .9); ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .08; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-s * .3, -s * .1);
    ctx.quadraticCurveTo(-s * .8, -s * .2 + Math.sin(t * 2) * s * .2, -s * .6, -s * .7); ctx.stroke();
    ctx.fillStyle = P.butter; ctx.fillRect(s * .17, -s * .84, s * .05, s * .05); ctx.fillRect(s * .32, -s * .84, s * .05, s * .05);
    ctx.restore();
  }
  function plane(ctx, x, y, s, ang, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang || 0);
    ctx.shadowColor = 'rgba(0, 0, 0,.3)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3;
    ctx.fillStyle = color || P.cream; ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * .8, -s * .6); ctx.lineTo(-s * .45, 0); ctx.lineTo(-s * .8, s * .55); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.fillStyle = 'rgba(0, 0, 0,.12)'; ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * .45, 0); ctx.lineTo(-s * .8, s * .55); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function arrow(ctx, x1, y1, x2, y2, color, width) {
    var len = Math.hypot(x2 - x1, y2 - y1); if (len < 1) return; width = Math.max(1.5, (width || 3) * .7);
    var a = Math.atan2(y2 - y1, x2 - x1), hs = Math.min(len * .4, 6 + width * 2.5);
    ctx.save(); ctx.strokeStyle = ctx.fillStyle = color || P.chalk; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - hs * .7 * Math.cos(a), y2 - hs * .7 * Math.sin(a)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - hs * Math.cos(a - .38), y2 - hs * Math.sin(a - .38)); ctx.lineTo(x2 - hs * Math.cos(a + .38), y2 - hs * Math.sin(a + .38)); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  // the model as a closed vessel you can make clear. o.clear 0..1 transparency, o.features [{x,y,c,on}] in -1..1 units
  function egg(ctx, x, y, s, t, o) {
    o = o || {}; var clear = o.clear || 0;
    ctx.save(); ctx.translate(x, y);
    var shell = function () { ctx.beginPath(); ctx.moveTo(0, -s * 1.2); ctx.bezierCurveTo(s * .95, -s * 1.15, s * 1.05, s * .9, 0, s); ctx.bezierCurveTo(-s * 1.05, s * .9, -s * .95, -s * 1.15, 0, -s * 1.2); };
    ctx.save(); ctx.shadowColor = 'rgba(0, 0, 0,.4)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6; shell();
    ctx.fillStyle = 'rgba(247, 240, 225,' + (1 - clear * .82) + ')'; ctx.fill(); ctx.restore();
    ctx.save(); shell(); ctx.clip();
    ctx.fillStyle = 'rgba(39, 37, 31,' + clear * .8 + ')'; ctx.fillRect(-s * 1.2, -s * 1.3, s * 2.4, s * 2.5);
    var feats = o.features || [];
    for (var i = 0; i < feats.length; i++) {
      var f = feats[i], on = (f.on == null ? 1 : f.on) * clear, fx = f.x * s * .7, fy = f.y * s * .8;
      if (on <= 0.01) continue;
      glow(ctx, fx, fy, s * .35, f.c || 'rgba(255, 220, 120,.9)', on * (.7 + .3 * Math.sin(t * 3 + i)));
      ctx.globalAlpha = on; ctx.fillStyle = f.core || '#fff6d0'; ctx.beginPath(); ctx.arc(fx, fy, s * .05, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (o.inner) o.inner(ctx, s, clear);
    ctx.restore();
    ctx.lineWidth = Math.max(1.5, s * .05); ctx.strokeStyle = 'rgba(42, 41, 52,.8)'; shell(); ctx.stroke();
    ctx.restore();
  }
  // Game Boy-ish screen frame; returns inner rect
  function gameboy(ctx, x, y, w, h, o) {
    o = o || {};
    paper(ctx, x + w / 2, y + h / 2, w, h, o.body || '#cfcbd8', { seed: 'gb' + Math.round(w), rot: o.rot || 0 });
    var ix = x + w * .08, iy = y + h * .1, iw = w * .84, ih = h * .7;
    ctx.fillStyle = '#656155'; ctx.fillRect(ix - 4, iy - 4, iw + 8, ih + 8);
    ctx.fillStyle = '#b7c48a'; ctx.fillRect(ix, iy, iw, ih);
    ctx.fillStyle = P.red; ctx.beginPath(); ctx.arc(ix + 6, iy + ih + h * .1, 3, 0, 6.283); ctx.fill();
    hand(ctx, o.label || 'LOSS', x + w - w * .08, y + h - h * .09, Math.max(9, h * .07), '#565246', { align: 'right', seed: 'gbl' });
    return { x: ix, y: iy, w: iw, h: ih };
  }
  function vignette(ctx, W, H, a) {
    var g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75);
    g.addColorStop(0, 'rgba(0, 0, 0,0)'); g.addColorStop(1, 'rgba(5, 6, 20,' + (a == null ? .5 : a) + ')'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // torn corner flip: progress 0..1 reveals a card in the lower-right
  function cornerFlip(ctx, W, H, p, color) {
    if (p <= 0) return; var s = Math.min(W, H) * .9 * ease.out(p);
    ctx.save(); ctx.beginPath(); ctx.moveTo(W, H - s); ctx.lineTo(W, H); ctx.lineTo(W - s, H); ctx.closePath();
    ctx.fillStyle = color || P.cream; ctx.shadowColor = 'rgba(0, 0, 0,.5)'; ctx.shadowBlur = 16; ctx.fill(); ctx.restore();
  }
  function camera(ctx, W, H, cx, cy, z) { ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-cx, -cy); }

  /* ------------------------------------------------------------ audio */
  function Audio() {
    this.ac = null; this.muted = false; this.on = false;
    try { this.muted = localStorage.getItem('tara.films.mute') === '1'; } catch (e) {}
  }
  Audio.prototype.start = function () {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    var ac = this.ac = new AC(); this.master = ac.createGain(); this.master.gain.value = this.muted ? 0 : .5;
    var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; this.master.connect(lp); lp.connect(ac.destination);
    // noise buffer
    var nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = nb.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = nb;
    this.beat = 0; this.next = ac.currentTime + .1; this.r = rng('tune'); this.on = true;
    var self = this; this.timer = setInterval(function () { self.sched(); }, 90);
  };
  var CH = [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 55, 59]]; // Cmaj7 Am7 Fmaj7 G
  var PENT = [60, 62, 64, 67, 69, 72, 74, 76];
  var mtof = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  Audio.prototype.sched = function () {
    if (!this.ac || this.ac.state !== 'running') return;
    var spb = 60 / 76 / 2; // eighth notes at 76bpm
    while (this.next < this.ac.currentTime + .35) {
      var b = this.beat, bar = Math.floor(b / 8), ch = CH[bar % 4];
      if (b % 8 === 0) for (var i = 0; i < ch.length; i++) this.pad(mtof(ch[i]), this.next, spb * 8);
      if (b % 2 === 0) this.tick(this.next, b % 4 === 0 ? .05 : .025);
      if (this.r() < (b % 2 ? .22 : .45)) {
        var n = PENT[Math.floor(this.r() * PENT.length)];
        if (ch.indexOf(n % 12 + 48) >= 0 || this.r() < .6) this.pluck(mtof(n), this.next);
      }
      this.beat++; this.next += spb;
    }
  };
  Audio.prototype.env = function (t, a, peak, rel) { var g = this.ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + rel); g.connect(this.master); return g; };
  Audio.prototype.pad = function (f, t, dur) {
    var g = this.env(t, .8, .035, dur), lp = this.ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g);
    for (var k = -1; k <= 1; k += 2) { var o = this.ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = k * 7; o.connect(lp); o.start(t); o.stop(t + dur + 1); }
  };
  Audio.prototype.pluck = function (f, t) {
    var g = this.env(t, .005, .07, .6), o = this.ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + .8);
    var g2 = this.env(t, .002, .025, .15), o2 = this.ac.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 2; o2.connect(g2); o2.start(t); o2.stop(t + .3);
  };
  Audio.prototype.noiseHit = function (t, freq, q, peak, rel, type) {
    var s = this.ac.createBufferSource(); s.buffer = this.noise; var bp = this.ac.createBiquadFilter(); bp.type = type || 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    var g = this.env(t, .003, peak, rel); s.connect(bp); bp.connect(g); s.start(t, Math.random() * .5); s.stop(t + rel + .1);
  };
  Audio.prototype.tick = function (t, v) { this.noiseHit(t, 7000, 1, v * .6, .03, 'highpass'); };
  Audio.prototype.paper = function () { if (!this.ac || this.ac.state !== 'running') return; var t = this.ac.currentTime; this.noiseHit(t, 2200, .8, .12, .18); this.noiseHit(t + .05, 1200, .7, .07, .22); };
  Audio.prototype.blip = function (f) { if (!this.ac || this.ac.state !== 'running') return; this.pluck(f || 880, this.ac.currentTime); };
  Audio.prototype.setMute = function (m) { this.muted = m; try { localStorage.setItem('tara.films.mute', m ? '1' : '0'); } catch (e) {} if (this.master) this.master.gain.value = m ? 0 : .5; };
  Audio.prototype.pause = function (p) { if (this.ac) { if (p) this.ac.suspend(); else this.ac.resume(); } };

  /* ------------------------------------------------------------ tiers */
  function getTier() {
    try { var v = localStorage.getItem('tara.tier') || localStorage.getItem('tara.resolution'); if (v === '1' || v === '2' || v === '3') return v; } catch (e) {}
    return '2';
  }
  function setTier(v) { try { localStorage.setItem('tara.tier', v); localStorage.setItem('tara.resolution', v); } catch (e) {} }

  /* ------------------------------------------------------------ the TARA bar
     shared/tara-bar.js gives every film the app's one top bar: the lockup, the five tabs, the
     tier control (Plain / Generalist / Expert, keys 1/2/3) and the 2D | 3D switch. It loads
     beside the film; until it arrives its room is held, and if it cannot load (offline on a
     first visit) the film keeps its own small top row. Inside the V2 shell's viewer there is
     no bar at all: the shell's chrome is around the film. */
  var ENGINE_SRC = '';
  try { ENGINE_SRC = (document.currentScript && document.currentScript.src) || ''; } catch (e) {}
  var SITE = ENGINE_SRC ? new URL('../', ENGINE_SRC).href : null;     // engine.js lives in intuition/
  /* the films' own handwriting, the same on every computer (SIL Open Font License, Patrick Wagesreiter) */
  if (SITE && window.FontFace && document.fonts) new FontFace('Patrick Hand', 'url(' + SITE + 'src/brand/fonts/patrick-hand-latin-400-normal.woff2)', { weight: '400 700' }).load().then(function (f) { document.fonts.add(f); }, function () {});
  function inViewer() { try { return window.top !== window.self && window.top.TARA_SHELL === 'v2'; } catch (e) { return false; } }
  var VIEWER = inViewer();
  var barReady = (function () {
    if (window.IFILM_LIB) return Promise.resolve(null);   // the idea player only wants the drawing
    if (window.TaraBar) return Promise.resolve(window.TaraBar);
    if (!SITE || !document.head || !window.Promise) return { then: function (f) { f(null); } };
    function load(tag, attrs) {
      return new Promise(function (res) {
        var n = document.createElement(tag); for (var k in attrs) n[k] = attrs[k];
        n.onload = function () { res(true); }; n.onerror = function () { res(false); };
        document.head.appendChild(n);
      });
    }
    var css = load('link', { rel: 'stylesheet', href: SITE + 'shared/tara-bar.css' });
    var js = load('script', { src: SITE + 'shared/tara-bar.js' });
    return Promise.all([css, js]).then(function () { return window.TaraBar || null; });
  })();

  /* the 3D object that holds this film's idea, if a finished one lists it in objects.json */
  function findObject() {
    var m = location.pathname.match(/films\/[^\/]+\.html$/);
    if (!m || !window.fetch) return Promise.resolve(null);
    return fetch('../../objects/objects.json').then(function (r) { return r.ok ? r.json() : []; }).then(function (reg) {
      var hit = null;
      (Array.isArray(reg) ? reg : []).forEach(function (o) {
        if (o && o.ready !== false && o.film === m[0] && (!hit || (hit.kind !== 'weekly' && o.kind === 'weekly'))) hit = o;
      });
      return hit ? { active: '2d', href: '../../objects/' + hit.path, title: 'Hold this idea in 3D: ' + hit.title } : null;
    }).catch(function () { return null; });
  }
  /* the old corner pill, for the fallback top row only */
  var DIMP_CSS = '#ifilm .dimp{display:inline-flex;gap:2px;padding:2px;background:#201e17;border:1px solid #34322c;border-radius:999px;flex:none}' +
    '#ifilm .dimp span,#ifilm .dimp a{font:600 12.5px/1 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:7px 10px;border-radius:999px;color:#a6a296;text-decoration:none}' +
    '#ifilm .dimp [aria-current]{background:#8fa8ff;color:#201e17}' +
    '@media (max-width:420px){#ifilm .dimp span,#ifilm .dimp a{padding:7px 7px}}';
  function dimPill(top, d) {
    if (!top || !d || top.querySelector('.dimp')) return;
    var st = document.createElement('style'); st.textContent = DIMP_CSS; document.head.appendChild(st);
    var p = document.createElement('div'); p.className = 'dimp';
    p.setAttribute('role', 'group'); p.setAttribute('aria-label', 'View in 2D or 3D');
    var a2 = document.createElement('span'); a2.textContent = '2D'; a2.setAttribute('aria-current', 'page');
    var a3 = document.createElement('a'); a3.textContent = '3D'; a3.href = d.href; a3.title = d.title || 'Hold this idea in 3D';
    p.appendChild(a2); p.appendChild(a3); top.appendChild(p);
  }

  /* ------------------------------------------------------------ player */
  var CSS = "html,body{margin:0;height:100%;background:#23211d;overflow:hidden;-webkit-tap-highlight-color:transparent}" +
    "#ifilm{position:fixed;inset:0;display:flex;flex-direction:column;font:15px/1.35 system-ui,-apple-system,'Segoe UI',sans-serif;color:#fbfaf6}" +
    "#ifilm .top{height:44px;flex:none;display:flex;align-items:center;gap:8px;padding:0 10px;background:#25231c}" +
    "#ifilm .top a.back{color:#ffc91f;text-decoration:none;font-size:14px;white-space:nowrap}" +
    "#ifilm .top .ttl{flex:1;min-width:0;font:700 16px " + HAND + ";white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}" +
    "#ifilm button:not(.tb-t):not(.fu-lamp){font:inherit;color:#23211d;background:#fbfaf6;border:0;border-radius:8px;min-height:32px;min-width:32px;padding:0 9px;cursor:pointer}" +
    "#ifilm button:not(.tb-t):not(.fu-lamp)[aria-pressed=true]{background:#ffc91f;font-weight:700}" +
    "#ifilm .tiers{display:flex;gap:3px}#ifilm .tiers button{min-width:30px;padding:0}" +
    "#ifilm .stage{flex:1;position:relative;min-height:0}#ifilm canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}" +
    "#ifilm .bot{flex:none;background:#25231c;padding:8px 12px calc(8px + env(safe-area-inset-bottom))}" +
    "#ifilm .cap{height:84px;max-width:760px;margin:0 auto;overflow:auto;font-size:15px;line-height:1.4;color:#fbfaf6}" +
    "#ifilm .bot{position:relative}#ifilm .need{position:absolute;top:-11px;right:max(10px,calc(50% - 370px));z-index:3;pointer-events:none;white-space:nowrap;font:700 11px/1 system-ui,-apple-system,'Segoe UI',sans-serif;color:#1b1a17;padding:4px 8px 4px;border-radius:2px;transform:rotate(-1.2deg);box-shadow:1px 2px 3px rgba(0, 0, 0,.35);display:none}" +
    "#ifilm .need.on{display:block}#ifilm .need.core{background:#ffc91f}#ifilm .need.exercise{background:#9fe3c0}#ifilm .need.library{background:#8fcdf6}#ifilm .need.contested{background:#ff9d84}#ifilm.in-coda .need{display:none}" +
    "#ifilm .cap b{color:#ffc91f}#ifilm .cap code{font-family:" + MONO + ";font-size:.92em;color:#9fe3c0}" +
    "#ifilm .ctl{max-width:760px;margin:6px auto 0;display:flex;align-items:center;gap:8px}" +
    "#ifilm .dots{display:flex;gap:4px;align-items:center;flex:none}#ifilm .dots i{width:9px;height:9px;border-radius:50%;background:#2b5a70;display:block;cursor:pointer}" +
    "#ifilm .dots i.on{background:#ffc91f}#ifilm .dots i.done{background:#9fe3c0}" +
    "#ifilm input[type=range]{flex:1;min-width:40px;accent-color:#ffc91f}" +
    "#ifilm .coda{display:none;max-width:760px;margin:0 auto}#ifilm.in-coda .coda{display:block}#ifilm.in-coda .cap,#ifilm.in-coda .ctl .scr,#ifilm.in-coda .pp,#ifilm.in-coda .skip{display:none}#ifilm .skip{white-space:nowrap}" +
    "#ifilm .links{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}#ifilm .links a{color:#23211d;background:#9fe3c0;text-decoration:none;border-radius:14px;padding:5px 10px;font-size:13px}" +
    "#ifilm .hint{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);background:rgba(30, 28, 22,.8);padding:4px 10px;border-radius:12px;font-size:13px;pointer-events:none;transition:opacity .4s}" +
    "@media (max-width:420px){#ifilm .skip .lg{display:none}#ifilm .dots{gap:3px}#ifilm .dots i{width:8px;height:8px}#ifilm .ctl{gap:6px}#ifilm .cap{height:92px;font-size:14px}#ifilm .top .ttl{font-size:14px}}" +
    /* the TARA bar takes the top row: its room is held (same heights as shared/tara-bar.css) until it
       arrives; the film's own row comes back only if the bar cannot load; none inside the shell's viewer */
    "#ifilm.tb-pending .top{visibility:hidden;padding:0;height:calc(99px + env(safe-area-inset-top,0px))}" +
    "@media (min-width:1080px){#ifilm.tb-pending .top{height:calc(67px + env(safe-area-inset-top,0px))}}" +
    "@media (max-width:1079.98px) and (max-height:500px){#ifilm.tb-pending .top{height:calc(51px + env(safe-area-inset-top,0px))}}" +
    "#ifilm.has-bar .top{display:block;height:auto;padding:0;background:none}" +
    "#ifilm.in-viewer .top{display:none}" +
    "#ifilm .ctl .mute{flex:none;padding:0}" +
    /* the film's controls are 44px targets; the scrub bar's hit area is 44px too (its track stays thin) */
    "#ifilm .ctl button:not(.tb-t):not(.fu-lamp){min-height:44px;min-width:44px}" +
    "#ifilm .ctl input[type=range]{height:44px;margin:0;background:transparent}" +
    /* a phone held upright: the chapter dots get a line of their own above the controls, so they all fit */
    "@media (max-width:560px){#ifilm .ctl{flex-wrap:wrap;row-gap:4px}#ifilm .ctl .dots{order:-1;flex:1 0 100%;justify-content:center}}" +
    /* a phone on its side: a caption box of three lines (it scrolls past them), so the stage keeps its room */
    "@media (max-height:500px){#ifilm .cap{height:4.2em}}";

  var NEED = { core: 'Core skill: for your whole career', exercise: "Needed for this week\u2019s exercise", library: 'Library call: know what it does, skip the internals', contested: 'Open research question' };
  var NEED_ALIAS = { context: 'library' };
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }

  function play(cfg) {
    var st = el('style'); st.textContent = CSS +
      /* long deep dives have 15+ chapter dots: let dots shrink so the scrub bar stays usable on a phone */
      '#ifilm .dots{flex:0 1 auto;min-width:0}#ifilm .dots i{flex:0 1 9px;min-width:4px}#ifilm input[type=range]{min-width:96px}' +
      '@media (max-width:420px){#ifilm .dots{gap:2px}#ifilm .dots i{min-width:3px}#ifilm input[type=range]{min-width:76px}}' +
      '@media (max-width:374px){#ifilm input[type=range]{min-width:56px}#ifilm .ctl{gap:5px}}'; document.head.appendChild(st);
    var root = el('div', { id: 'ifilm', 'class': VIEWER ? 'in-viewer' : 'tb-pending' });
    root.innerHTML = '<div class="top"><a class="back" href="' + (cfg.back || '../index.html') + '">&larr; films</a><div class="ttl"></div>' +
      '<div class="tiers" role="group" aria-label="Caption depth"><button data-t="1" title="Plain">1</button><button data-t="2" title="Generalist">2</button><button data-t="3" title="Expert">3</button></div></div>' +
      '<div class="stage"><canvas></canvas><div class="hint">tap to pause</div></div>' +
      '<div class="bot"><div class="need" aria-hidden="false"></div><div class="cap" aria-live="polite"></div><div class="coda"><div class="cpanel"></div><div class="links"></div></div>' +
      '<div class="ctl"><button class="pp" aria-label="Pause">&#10074;&#10074;</button><div class="dots scr"></div><input class="scr" type="range" min="0" step="0.01" aria-label="Scrub">' +
      '<button class="rep" aria-label="Replay" title="Replay">&#8634;</button><button class="mute" aria-label="Mute" title="Music (M)">&#9835;</button>' +
      '<button class="skip">Skip<span class="lg"> to play</span> &#9654;</button></div></div>';
    document.body.appendChild(root);
    var $ = function (s) { return root.querySelector(s); };
    $('.ttl').textContent = cfg.title || '';
    var cv = $('canvas'), ctx = cv.getContext('2d'), stage = $('.stage'), cap = $('.cap'), scr = $('input[type=range]'), dots = $('.dots');
    var ch = cfg.chapters, total = 0; ch.forEach(function (c) { total = Math.max(total, c.start + c.dur); });
    scr.max = total;
    ch.forEach(function (c, i) { var d = el('i', { title: c.name }); d.onclick = function () { seek(c.start + .01); }; dots.appendChild(d); });
    var links = $('.links'); (cfg.links || []).forEach(function (l) { var a = el('a', { href: l.href }); if (VIEWER && /index\.html#/.test(l.href)) a.target = '_top'; a.textContent = l.label; links.appendChild(a); });
    var audio = new Audio(), W = 0, H = 0, dpr = 1, t = 0, playing = true, mode = 'film', last = 0, cur = -1, tier = getTier(), coda = cfg.coda, codaT = 0;
    var api = { audio: audio, P: P, get W() { return W; }, get H() { return H; }, seek: seek, root: root, bar: null };
    var BAR = null;     // the TARA bar, once it has loaded: it owns the tier control and the keys 1/2/3

    /* the top: the TARA bar (up to the films hub, the film's title, the tier control, 2D | 3D) */
    var up = cfg.up || { href: cfg.back || '../index.html', label: 'Films', title: 'Back to every film' };
    var dim = cfg.dim || null;
    var dimLookup = cfg.dim === undefined ? findObject() : Promise.resolve(cfg.dim);
    barReady.then(function (TB) {
      root.classList.remove('tb-pending');
      if (!TB) {            // no bar: the film's own small top row, as before the bar existed
        if (!VIEWER) dimLookup.then(function (d) { dimPill($('.top'), d); });
        return;
      }
      BAR = TB;
      if (!VIEWER) root.classList.add('has-bar');
      api.bar = TB.mount({ host: $('.top'), tab: 'library', title: cfg.title || '', up: up, dim: dim, slim: false,
        onTier: function (n) { applyT(String(n)); } });
      if (String(TB.tier()) !== tier) applyT(String(TB.tier()));
      dimLookup.then(function (d) { if (d && api.bar && api.bar.setDim) api.bar.setDim(d); });
    });
    /* the coda offers the 3D twin too (inside the viewer it is the only way to it) */
    dimLookup.then(function (d) {
      if (!d || links.querySelector('a[href*="objects/"]')) return;
      var a = el('a', { href: d.href, title: d.title || '' }); a.textContent = 'Hold it in 3D'; links.insertBefore(a, links.firstChild);
    });

    function resize() {
      var r = stage.getBoundingClientRect(); dpr = Math.min(2.5, window.devicePixelRatio || 1);
      W = Math.max(1, r.width); H = Math.max(1, r.height); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      if (mode === 'coda' && coda && coda.resize) coda.resize(W, H);
    }
    window.addEventListener('resize', resize); resize();
    /* The bottom bar grows when the coda opens; re-measure whenever the stage changes size. */
    if (window.ResizeObserver) new ResizeObserver(function () { resize(); }).observe(stage);
    function paintTier() {
      [].forEach.call(root.querySelectorAll('.tiers button'), function (b) { b.setAttribute('aria-pressed', b.dataset.t === tier ? 'true' : 'false'); });
      var c = ch[cur]; if (c && c.cap) cap.innerHTML = c.cap[tier] || c.cap['2'] || '';
      var nk = c && NEED_ALIAS[c.need] || (c && c.need), nd = $('.need');
      if (nk && NEED[nk]) { nd.className = 'need on ' + nk; nd.textContent = NEED[nk]; } else { nd.className = 'need'; nd.textContent = ''; }
      if (mode === 'coda' && coda && coda.caption) cap.innerHTML = coda.caption[tier] || '';
    }
    function applyT(v) { tier = v; paintTier(); if (coda && coda.onTier && mode === 'coda') coda.onTier(v); }
    function setT(v) { if (BAR) { BAR.setTier(Number(v)); return; } setTier(v); applyT(v); }
    [].forEach.call(root.querySelectorAll('.tiers button'), function (b) { b.onclick = function (e) { e.stopPropagation(); setT(b.dataset.t); }; });
    function paintMute() { $('.mute').innerHTML = audio.muted ? '&#128263;' : '&#9835;'; $('.mute').setAttribute('aria-pressed', audio.muted ? 'false' : 'true'); }
    $('.mute').onclick = function () { audio.setMute(!audio.muted); paintMute(); }; paintMute();
    function setPlaying(p) { playing = p; $('.pp').innerHTML = p ? '&#10074;&#10074;' : '&#9654;'; $('.pp').setAttribute('aria-label', p ? 'Pause' : 'Play'); audio.pause(!p && mode === 'film'); }
    $('.pp').onclick = function () { if (mode === 'coda') { replay(); return; } setPlaying(!playing); };
    $('.rep').onclick = replay; $('.skip').onclick = function () { enterCoda(); };
    function replay() { root.classList.remove('in-coda'); mode = 'film'; seek(0); setPlaying(true); }
    function seek(v) { if (mode === 'coda') { root.classList.remove('in-coda'); mode = 'film'; } t = clamp(v, 0, total - .001); scr.value = t; }
    scr.oninput = function () { seek(+scr.value); };
    function enterCoda() {
      if (mode === 'coda') return; mode = 'coda'; codaT = 0; root.classList.add('in-coda'); audio.paper();
      $('.pp').innerHTML = '&#8634;'; playing = true; audio.pause(false);
      if (coda && coda.start) coda.start(api, $('.cpanel'));
      paintTier();
    }
    function gesture() { audio.start(); if (!playing && mode === 'film') audio.pause(true); }
    window.addEventListener('pointerdown', gesture, { once: false, passive: true });
    window.addEventListener('keydown', function (e) {
      gesture();
      if (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
      if (e.key === ' ') { e.preventDefault(); if (mode === 'film') setPlaying(!playing); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); seek(t + 3); } else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(t - 3); }
      else if ((e.key === '1' || e.key === '2' || e.key === '3') && !BAR && !e.ctrlKey && !e.metaKey && !e.altKey) setT(e.key);
      else if (e.key === 'm' || e.key === 'M') { audio.setMute(!audio.muted); paintMute(); }
    });
    // pointer on canvas
    var hint = $('.hint'); setTimeout(function () { hint.style.opacity = 0; }, 3500);
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    cv.addEventListener('pointerdown', function (e) {
      if (mode === 'coda') { if (coda && coda.down) { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); var p = pos(e); coda.down(p.x, p.y, api); } return; }
      setPlaying(!playing); hint.textContent = playing ? 'playing' : 'paused, tap to go on'; hint.style.opacity = 1; setTimeout(function () { hint.style.opacity = 0; }, 1200);
    });
    cv.addEventListener('pointermove', function (e) { if (mode === 'coda' && coda && coda.move) { var p = pos(e); coda.move(p.x, p.y, api, e.buttons > 0 || e.pointerType === 'touch'); } });
    cv.addEventListener('pointerup', function (e) { if (mode === 'coda' && coda && coda.up) { var p = pos(e); coda.up(p.x, p.y, api); } });

    function frame(now) {
      var dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
      if (mode === 'film') {
        if (playing) t += dt;
        if (t >= total) { enterCoda(); }
        else {
          scr.value = t; var ci = 0; for (var i = 0; i < ch.length; i++) if (t >= ch[i].start) ci = i;
          if (ci !== cur) { if (cur >= 0 && playing) audio.paper(); cur = ci; paintTier(); [].forEach.call(dots.children, function (d, k) { d.className = k === ci ? 'on' : k < ci ? 'done' : ''; }); }
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      try {
        if (mode === 'film') { var c = ch[cur] || ch[0]; ctx.save(); c.draw(ctx, t, t - c.start, W, H, api); ctx.restore(); }
        else { codaT += dt; ctx.save(); if (coda && coda.draw) coda.draw(ctx, codaT, W, H, api, dt); ctx.restore(); }
      } catch (err) { if (!frame.err) { frame.err = 1; console.error(err); } }
      requestAnimationFrame(frame);
    }
    paintTier(); requestAnimationFrame(frame);
    api.enterCoda = enterCoda; api.tier = function () { return tier; };
    window.__film = api; return api;
  }

  window.IFilm = {
    play: play, Audio: Audio, P: P, HAND: HAND, MONO: MONO, rng: rng, clamp: clamp, lerp: lerp, ease: ease, ramp: ramp,
    paper: paper, blob: blob, tape: tape, fillPaper: fillPaper, tornRect: tornRect, tornCircle: tornCircle, grain: function () { return "transparent"; },
    hand: hand, textW: textW, note: note, sky: sky, stars: stars, moon: moon, glow: glow, lantern: lantern, person: person, stick: stick, stickPoses: POSE_NAMES, spring: spring, anticip: anticip,
    cat: cat, plane: plane, arrow: arrow, egg: egg, gameboy: gameboy, vignette: vignette, cornerFlip: cornerFlip, camera: camera
  };
})();
