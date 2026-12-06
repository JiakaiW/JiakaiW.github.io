/* ============================================================
   dotmatrix.js — dot-grid rendering engine + homepage behavior
   Cell values: 0 empty · 1 filled · 2 small · 3 ring · 4 control (2x)
   Glyph thumbnails render into any element with [data-glyph].
   ============================================================ */
(function () {
  'use strict';

  var RANK = { 0: 0, 2: 1, 3: 2, 1: 3, 4: 4 };
  var FIGS = [];
  var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  /* ── engine ── */
  function DotFig(host, cols, rows, pitch, drawFn) {
    this.host = typeof host === 'string' ? document.getElementById(host) : host;
    this.cols = cols; this.rows = rows; this.pitch = pitch;
    this.drawFn = drawFn;
    this.cells = new Uint8Array(cols * rows);
    this.canvas = document.createElement('canvas');
    this.host.insertBefore(this.canvas, this.host.firstChild);
    this.progress = 0;
    this.queued = false;
    FIGS.push(this);
    this.build();
    this.layout();
  }
  DotFig.prototype.set = function (x, y, v) {
    v = v || 1;
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
    var i = y * this.cols + x;
    if (RANK[v] > RANK[this.cells[i]]) this.cells[i] = v;
  };
  DotFig.prototype.hline = function (x0, x1, y, v) {
    for (var x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, v);
  };
  DotFig.prototype.vline = function (x, y0, y1, v) {
    for (var y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) this.set(x, y, v);
  };
  DotFig.prototype.rect = function (x0, y0, x1, y1, v) {
    this.hline(x0, x1, y0, v); this.hline(x0, x1, y1, v);
    this.vline(x0, y0, y1, v); this.vline(x1, y0, y1, v);
  };
  DotFig.prototype.line = function (x0, y0, x1, y1, v) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (var i = 0; i <= n; i++) this.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, v);
  };
  DotFig.prototype.curve = function (fn, x0, x1, v, dx) {
    dx = dx || 0.2;
    for (var x = x0; x <= x1; x += dx) this.set(x, fn(x), v);
  };
  DotFig.prototype.build = function () {
    this.cells.fill(0);
    this.drawFn(this);
  };
  /* Size the backing store for the current devicePixelRatio. Browser zoom changes the ratio
     after load; drawing at the new ratio into the old-size buffer enlarged and clipped the
     figures, so every render checks the ratio and resizes the buffer when it has changed. */
  DotFig.prototype.sizeBuffer = function () {
    var dpr = window.devicePixelRatio || 1;
    var w = this.cols * this.pitch, h = this.rows * this.pitch;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.dpr = dpr;
  };
  DotFig.prototype.layout = function () {
    this.sizeBuffer();
    this.render();
  };
  DotFig.prototype.render = function () {
    if ((window.devicePixelRatio || 1) !== this.dpr) this.sizeBuffer();
    var ctx = this.canvas.getContext('2d');
    var dpr = this.dpr;
    var p = this.pitch;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.cols * p, this.rows * p);
    if (this.fixedPaper) {               /* figures with fixed colours keep their light look in any theme */
      ctx.fillStyle = this.fixedPaper;
      ctx.fillRect(0, 0, this.cols * p, this.rows * p);
    }
    /* Dots are painted white and composited with mix-blend-mode: difference, so each dot takes the
       inverse of whatever is behind it: near-black on light paper, near-white on dark paper. The
       blend happens after the browser paints the page, so the dots follow the site's theme and any
       forced recolouring (Samsung Internet's dark mode, Chrome auto-dark, Dark Reader), none of
       which can recolour a canvas directly. Figures with fixed colours keep their own ink. */
    var ink = this.fixedInk;
    if (!ink) {
      ink = '#ffffff';
      if (this.canvas.style.mixBlendMode !== 'difference') this.canvas.style.mixBlendMode = 'difference';
    }
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1, p * 0.14);
    var lim = this.progress;
    for (var y = 0; y < this.rows; y++) {
      for (var x = 0; x < this.cols; x++) {
        if (x > lim) continue;
        var v = this.cells[y * this.cols + x];
        if (!v) continue;
        var cx = x * p + p / 2, cy = y * p + p / 2;
        ctx.beginPath();
        if (v === 1)      { ctx.arc(cx, cy, p * 0.34, 0, 6.2832); ctx.fill(); }
        else if (v === 2) { ctx.arc(cx, cy, p * 0.17, 0, 6.2832); ctx.fill(); }
        else if (v === 3) { ctx.arc(cx, cy, p * 0.30, 0, 6.2832); ctx.stroke(); }
        else if (v === 4) { ctx.arc(cx, cy, p * 0.68, 0, 6.2832); ctx.fill(); }
      }
    }
    if (lim < this.cols) {
      ctx.globalAlpha = 0.35;
      ctx.fillRect(lim * p + p / 2, 0, 1, this.rows * p);
      ctx.globalAlpha = 1;
    }
  };
  DotFig.prototype.print = function () {
    var self = this;
    if (reduceMotion) { self.progress = self.cols; self.render(); return; }
    var dur = Math.min(1200, self.cols * 9);
    var t0 = performance.now();
    function tick(t) {
      var k = Math.min(1, (t - t0) / dur);
      self.progress = Math.floor(self.cols * (1 - Math.pow(1 - k, 2)));
      self.render();
      if (k < 1) requestAnimationFrame(tick);
      else { self.progress = self.cols; self.render(); }
    }
    requestAnimationFrame(tick);
  };

  /* ── circuit primitives ── */
  function ground(f, x, y) {
    f.vline(x, y + 1, y + 2);
    f.hline(x - 4, x + 4, y + 3);
    f.hline(x - 2, x + 2, y + 4);
    f.set(x, y + 5, 1);
  }
  function jjBoxed(f, cx, cy, half) {
    half = half || 4;
    f.rect(cx - half, cy - half, cx + half, cy + half);
    for (var i = 1; i < 2 * half; i++) {
      f.set(cx - half + i, cy - half + i);
      f.set(cx + half - i, cy - half + i);
    }
  }
  function capV(f, x, y) { f.hline(x - 4, x + 4, y - 1); f.hline(x - 4, x + 4, y + 1); }
  function capH(f, x, y) { f.vline(x - 1, y - 3, y + 3); f.vline(x + 1, y - 3, y + 3); }
  function coil(f, x, y0, y1) {
    var off = [-1, 0, 1, 0];
    var i = 0;
    for (var y = y0; y <= y1; y++, i++) f.set(x + off[i % 4], y, 1);
    f.set(x, y0, 1); f.set(x, y1, 1);
  }
  function circleDots(f, cx, cy, r, v) {
    var steps = Math.max(16, Math.round(r * 8));
    for (var i = 0; i < steps; i++) {
      var a = i / steps * 6.2832;
      f.set(cx + r * Math.cos(a), cy + r * Math.sin(a) * 0.96, v || 1);
    }
  }

  /* ── 5×7 dot font (subset for the hero name) ── */
  var FONT = {
    'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
    'I': ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
    'J': ['....#', '....#', '....#', '....#', '....#', '#...#', '.###.'],
    'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    'N': ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
    'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
    'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    ' ': ['...', '...', '...', '...', '...', '...', '...']
  };
  function drawText(f, x0, y0, text) {
    var x = x0;
    for (var i = 0; i < text.length; i++) {
      var g = FONT[text[i]];
      if (!g) continue;
      for (var r = 0; r < 7; r++)
        for (var c = 0; c < g[r].length; c++)
          if (g[r][c] === '#') f.set(x + c, y0 + r, 1);
      x += g[0].length + 1;
    }
  }
  function textCols(text) {
    var w = 0;
    for (var i = 0; i < text.length; i++) { var g = FONT[text[i]]; if (g) w += g[0].length + 1; }
    return w - 1;
  }

  /* ── fluxonium–transmon schematic, shared by the showpiece figure and a card glyph ── */
  function drawCircuit(f) {
    f.hline(10, 48, 8);
    f.hline(10, 36, 30);
    coil(f, 10, 9, 29);
    f.vline(23, 8, 14); jjBoxed(f, 23, 19, 4); f.vline(23, 24, 30);
    f.vline(36, 8, 16); capV(f, 36, 18); f.vline(36, 20, 30);
    ground(f, 23, 30);
    capH(f, 51, 8);
    f.hline(54, 90, 8);
    f.hline(73, 90, 30);
    f.vline(73, 8, 14); jjBoxed(f, 73, 19, 4); f.vline(73, 24, 30);
    f.vline(90, 8, 16); capV(f, 90, 18); f.vline(90, 20, 30);
    ground(f, 81, 30);
  }

  /* ── fluxonium–transmon–fluxonium schematic (FTF card) ── */
  function drawFTF(f) {
    // left fluxonium: inductor, junction, shunt capacitor
    f.hline(8, 40, 8); f.hline(8, 30, 30);
    coil(f, 8, 9, 29);
    f.vline(19, 8, 14); jjBoxed(f, 19, 19, 4); f.vline(19, 24, 30);
    f.vline(30, 8, 16); capV(f, 30, 18); f.vline(30, 20, 30);
    ground(f, 19, 30);
    capH(f, 43, 8);
    // transmon coupler: junction and shunt capacitor
    f.hline(46, 77, 8); f.hline(54, 66, 30);
    f.vline(54, 8, 14); jjBoxed(f, 54, 19, 4); f.vline(54, 24, 30);
    f.vline(66, 8, 16); capV(f, 66, 18); f.vline(66, 20, 30);
    ground(f, 60, 30);
    capH(f, 80, 8);
    // right fluxonium (mirror image)
    f.hline(83, 115, 8); f.hline(93, 115, 30);
    f.vline(93, 8, 16); capV(f, 93, 18); f.vline(93, 20, 30);
    f.vline(104, 8, 14); jjBoxed(f, 104, 19, 4); f.vline(104, 24, 30);
    coil(f, 115, 9, 29);
    ground(f, 104, 30);
  }

  /* ── two fluxonium circuits joined through a filled box with a "?" ── */
  var QMARK = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'];
  function drawGFGate(f) {
    // left fluxonium
    f.hline(8, 43, 8); f.hline(8, 30, 30);
    coil(f, 8, 9, 29);
    f.vline(19, 8, 14); jjBoxed(f, 19, 19, 4); f.vline(19, 24, 30);
    f.vline(30, 8, 16); capV(f, 30, 18); f.vline(30, 20, 30);
    ground(f, 19, 30);
    // black box, with the question mark left empty (2x-scaled 5x7 glyph)
    var bx0 = 44, bx1 = 68, by0 = 2, by1 = 34, qx = 51, qy = 11;
    for (var y = by0; y <= by1; y++)
      for (var x = bx0; x <= bx1; x++) {
        var r = Math.floor((y - qy) / 2), c = Math.floor((x - qx) / 2);
        var hole = r >= 0 && r < 7 && c >= 0 && c < 5 && QMARK[r][c] === '#';
        if (!hole) f.set(x, y, 1);
      }
    // right fluxonium (mirror image)
    f.hline(69, 104, 8); f.hline(82, 104, 30);
    f.vline(82, 8, 16); capV(f, 82, 18); f.vline(82, 20, 30);
    f.vline(93, 8, 14); jjBoxed(f, 93, 19, 4); f.vline(93, 24, 30);
    coil(f, 104, 9, 29);
    ground(f, 93, 30);
  }

  /* ── integer-fluxonium potential with its levels (erasure card) ──
     U(phi) = phi^2/2 - EJ cos(phi): a deep central well and two side wells. The qubit levels are
     drawn solid (ground state in the central well, the upper side-well level), the erasure level
     as rings, and an arrow marks the decay from the upper qubit level into the erasure level. */
  function drawFluxErasure(f) {
    var C = f.cols, R = f.rows;
    var PM = 3 * Math.PI, EJ = 12, UMIN = -12.8, UMAX = 21;
    var EG = -8.6, EE = 9.4, EF = 14.4;
    function X(p) { return 1 + (p + PM) / (2 * PM) * (C - 3); }
    function Y(u) { return 7 + (UMAX - u) / (UMAX - UMIN) * (R - 9); }
    function U(p) { return 0.5 * p * p - EJ * Math.cos(p); }
    var p;
    for (p = -PM; p <= PM; p += 0.01) { var u = U(p); if (u <= UMAX) f.set(X(p), Y(u), 2); }
    function level(E, a, b, v) { for (var q = a; q <= b; q += 0.01) if (U(q) < E) f.set(X(q), Y(E), v); }
    level(EG, -Math.PI, Math.PI, 1);                                    /* qubit: central well */
    level(EE, Math.PI, PM, 3); level(EE, -PM, -Math.PI, 3);             /* erasure level (rings) */
    level(EF, Math.PI, PM, 1); level(EF, -PM, -Math.PI, 1);             /* qubit: side wells */
    /* decay arrow, just outside the right well's levels */
    var pe = 2 * Math.PI; while (pe < PM && U(pe) < EF) pe += 0.01;
    var ax = Math.round(X(pe)) + 2, y0 = Math.round(Y(EF)), y1 = Math.round(Y(EE));
    f.vline(ax, y0, y1, 1);
    f.set(ax - 1, y1 - 1, 1); f.set(ax + 1, y1 - 1, 1);          /* V-shaped head */
    f.set(ax - 2, y1 - 2, 1); f.set(ax + 2, y1 - 2, 1);
  }

  /* ── Docker + HTCondor card: a whale carrying container boxes, "CHTC" beneath ── */
  function drawDockerCHTC(f) {
    var x, y, i;
    /* containers: 5 / 3 / 1 boxes, each 4x4 with a 1-dot gap */
    var rows = [[16, [8, 13, 18, 23, 28]], [11, [13, 18, 23]], [6, [23]]];
    for (i = 0; i < rows.length; i++)
      rows[i][1].forEach(function (bx) {
        for (y = rows[i][0]; y < rows[i][0] + 4; y++)
          for (x = bx; x < bx + 4; x++) f.set(x, y, 1);
      });
    /* body: flat deck, rounded head on the left, belly curve, raised tail on the right */
    f.hline(5, 44, 21, 1);
    for (x = 4; x <= 46; x += 0.25) f.set(x, 21 + 11 * Math.sin(Math.PI * (x - 4) / 42), 1);
    f.vline(4, 21, 23, 1);
    for (i = 0; i <= 10; i++) f.set(44 + i * 0.8, 21 - i * 0.9, 1);
    f.hline(49, 56, 11, 1); f.set(48, 12, 1); f.set(57, 12, 1);
    f.set(11, 25, 4);                                              /* eye */
    /* wordmark */
    drawText(f, Math.round((f.cols - textCols('CHTC')) / 2), 38, 'CHTC');
  }

  /* ── JJ chain card: the Blender render, dithered to dots (scripts/dither_render.py) ── */
  function drawJJRender(f) {
    /* two frames so the picture stays a positive in either theme (Dark Reader's dark counts as dark) */
    var html = document.documentElement;
    var dark = cssVar('--scheme') === 'dark' || html.getAttribute('data-darkreader-scheme') === 'dark';
    var fr = (dark ? window.__JJ_RENDER_DARK__ : window.__JJ_RENDER__) || [];
    for (var y = 0; y < fr.length && y < f.rows; y++)
      for (var x = 0; x < fr[y].length && x < f.cols; x++) {
        var c = fr[y][x];
        if (c === '0') f.set(x, y, 1);
        else if (c === '1') f.set(x, y, 2);
      }
  }

  /* ── glyph registry: card thumbnails ──
     Entry is either a draw function (default 40×40 grid, pitch 5)
     or {cols, rows, pitch, draw} for custom geometry. */
  var GLYPHS = {
    'fluxonium-transmon': { cols: 104, rows: 42, pitch: 2.3, draw: drawCircuit },
    'ftf-circuit': { cols: 124, rows: 42, pitch: 1.95, draw: drawFTF },
    'gf-gate-blackbox': { cols: 112, rows: 42, pitch: 2.15, draw: drawGFGate },
    'flux-erasure': { cols: 56, rows: 48, pitch: 4.3, draw: drawFluxErasure },
    'docker-chtc': { cols: 62, rows: 48, pitch: 3.9, draw: drawDockerCHTC },
    'toffoli-cnot': function (f) {
      f.hline(4, 36, 10); f.hline(4, 36, 20); f.hline(4, 36, 30);
      f.vline(14, 10, 33);
      f.set(14, 10, 4); f.set(14, 20, 4);
      circleDots(f, 14, 30, 3.2);
      f.hline(11, 17, 30);
      f.vline(26, 16, 30);
      f.set(26, 30, 4);
      circleDots(f, 26, 20, 3.2);
      f.hline(23, 29, 20);
    },
    'mini-fluxonium': function (f) {
      f.hline(8, 28, 10); f.hline(8, 28, 30);
      coil(f, 8, 11, 29);
      f.vline(19, 10, 14); jjBoxed(f, 19, 18, 3); f.vline(19, 22, 30);
      f.vline(28, 10, 16); capV(f, 28, 18); f.vline(28, 20, 30);
      ground(f, 14, 30);
    },
    'coupled-circuit': function (f) {
      jjBoxed(f, 8, 20, 3);
      f.hline(12, 18, 20);
      capH(f, 20, 20);
      f.hline(22, 28, 20);
      jjBoxed(f, 32, 20, 3);
    },
    'avoided-crossing': function (f) {
      for (var x = 3; x <= 37; x += 2) { f.set(x, 3, 2); f.set(x, 37, 2); }
      for (var y = 3; y <= 37; y += 2) { f.set(3, y, 2); f.set(37, y, 2); }
      function u(x) { var d = 0.45 * (x - 20); return 20 + d - Math.sqrt(d * d + 6.25); }
      function l(x) { var d = 0.45 * (x - 20); return 20 + d + Math.sqrt(d * d + 6.25); }
      f.curve(u, 6, 34, 1, 0.15);
      f.curve(l, 6, 34, 1, 0.15);
    },
    'bloch-static': function (f) {
      var i;
      for (i = 0; i < 72; i++) {
        var a = i / 72 * 6.2832;
        f.set(20 + 13 * Math.cos(a), 22 + 13 * Math.sin(a), 2);
        if (i % 2 === 0) f.set(20 + 13 * Math.cos(a), 22 + 3.6 * Math.sin(a), 2);
      }
      f.vline(20, 5, 22);                    /* z axis */
      f.set(19, 6, 1); f.set(21, 6, 1);
      f.line(20, 22, 10, 13);                /* state vector */
      f.set(11, 15, 1); f.set(12, 13, 1);
    },
    'jj-chain': { cols: 120, rows: 120, pitch: 2.4, draw: drawJJRender },  /* square, larger than the tile: scales down to fill it */
    'node-grid': function (f) {
      var cs = [10, 20, 30], i, j;
      for (i = 0; i < 3; i++)
        for (j = 0; j < 3; j++)
          f.rect(cs[i] - 3, cs[j] - 3, cs[i] + 3, cs[j] + 3, 1);
      for (i = 0; i < 3; i++) {              /* links */
        f.hline(14, 16, cs[i], 2); f.hline(24, 26, cs[i], 2);
        f.vline(cs[i], 14, 16, 2); f.vline(cs[i], 24, 26, 2);
      }
      for (i = -2; i <= 2; i++)              /* one running job: filled node */
        f.hline(18, 22, 20 + i, 1);
    },
    'dot-graph': function (f) {
      var nodes = [[8, 12], [16, 6], [27, 9], [34, 16], [12, 25], [22, 20], [31, 28], [9, 33], [24, 33]];
      var edges = [[0, 1], [1, 2], [2, 3], [2, 5], [0, 4], [4, 5], [5, 6], [4, 7], [5, 8]];
      var i;
      for (i = 0; i < edges.length; i++) {
        var a = nodes[edges[i][0]], b = nodes[edges[i][1]];
        f.line(a[0], a[1], b[0], b[1], 2);
      }
      for (i = 0; i < nodes.length; i++) f.set(nodes[i][0], nodes[i][1], 4);
    },
    'conv-grid': function (f) {
      for (var i = 0; i < 7; i++)
        for (var j = 0; j < 7; j++)
          f.set(5 + i * 5, 5 + j * 5, (i * 3 + j * 5) % 4 === 0 ? 1 : 2);
      f.rect(13, 13, 27, 27, 1);             /* kernel window */
    },
    'bloch-anim': null /* handled specially below */
  };

  /* ── page init ── */
  function init() {
    /* hero name */
    var nameHost = document.getElementById('fig-name');
    if (nameHost) {
      var NAME = nameHost.getAttribute('data-name') || 'JIAKAI WANG';
      new DotFig(nameHost, textCols(NAME) + 2, 7, 8, function (f) { drawText(f, 1, 0, NAME); });
    }

    /* glyph thumbnails (bloch-anim may appear on multiple cards; one shared clock) */
    var BF = window.__BLOCH_FRAMES__ || [];
    var blochFigs = [];
    var blochIdx = reduceMotion ? Math.floor(BF.length / 2) : 0;
    function drawBlochFrame(f) {
      var fr = BF[blochIdx];
      if (!fr) return;
      for (var y = 0; y < 72; y++)
        for (var x = 0; x < 72; x++) {
          var c = fr[y][x];
          if (c === '0') f.set(x, y, 1);
          else if (c === '1') f.set(x, y, 2);
        }
    }
    document.querySelectorAll('[data-glyph]').forEach(function (el) {
      var name = el.getAttribute('data-glyph');
      if (name === 'bloch-anim') {
        blochFigs.push(new DotFig(el, 72, 72, 3.4, drawBlochFrame));
      } else if (typeof GLYPHS[name] === 'function') {
        new DotFig(el, 40, 40, 5, GLYPHS[name]);
      } else if (GLYPHS[name]) {
        var g = GLYPHS[name];
        var fig = new DotFig(el, g.cols, g.rows, g.pitch, g.draw);
        if (g.ink) { fig.fixedInk = g.ink; fig.fixedPaper = g.paper; fig.render(); }
      }
    });
    if (!reduceMotion && BF.length > 1 && blochFigs.length) {
      setInterval(function () {
        blochIdx = (blochIdx + 1) % BF.length;
        blochFigs.forEach(function (f) { f.build(); f.render(); });
      }, 140);
    }

    /* card filter chips: click to filter, click again to clear (all visible) */
    var chips = document.querySelectorAll('.chips button');
    chips.forEach(function (b) {
      b.addEventListener('click', function () {
        var wasPressed = b.getAttribute('aria-pressed') === 'true';
        chips.forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
        if (!wasPressed) b.setAttribute('aria-pressed', 'true');
        var want = wasPressed ? null : b.dataset.filter;
        document.querySelectorAll('.pcard').forEach(function (c) {
          c.hidden = want !== null && c.dataset.tag !== want;
        });
      });
    });

    /* theme toggle (pre-paint init lives in the layout head) */
    var toggle = document.getElementById('theme-toggle');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var root = document.documentElement;
        var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
        var sys = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        /* choosing the system's own setting clears the override, so the page follows the system again */
        try { if (next === sys) localStorage.removeItem('jw-theme'); else localStorage.setItem('jw-theme', next); } catch (e) {}
        root.dataset.theme = next;
      });
    }

    /* touch screens: the first tap on a thumbnail with details shows them instead of opening the
       link; a tap on an empty part of the list hides it again; links in the list work as usual */
    var noHover = window.matchMedia && window.matchMedia('(hover: none)').matches;
    if (noHover) {
      document.querySelectorAll('.pcard').forEach(function (cardEl) {
        var over = cardEl.querySelector('.p-details-over');
        var thumb = cardEl.querySelector('.thumb');
        if (!over || !thumb) return;
        thumb.addEventListener('click', function (e) {
          e.preventDefault();
          document.querySelectorAll('.pcard.show-details').forEach(function (o) {
            if (o !== cardEl) o.classList.remove('show-details');
          });
          cardEl.classList.toggle('show-details');
        });
        over.addEventListener('click', function (e) {
          if (!e.target.closest('a')) cardEl.classList.remove('show-details');
        });
      });
    }

    /* hover: card thumbnails re-print */
    document.querySelectorAll('.pcard').forEach(function (cardEl) {
      cardEl.addEventListener('mouseenter', function () {
        if (reduceMotion) return;
        FIGS.forEach(function (f) {
          if (cardEl.contains(f.canvas) && f.progress >= f.cols) { f.progress = 0; f.print(); }
        });
      });
    });

    /* print-in on scroll */
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        FIGS.forEach(function (f) {
          if (f.host === e.target && !f.queued) { f.queued = true; f.print(); }
        });
        io.unobserve(e.target);
      });
    }, { threshold: 0.25 });
    FIGS.forEach(function (f) { io.observe(f.host); });

    /* re-layout on resize and zoom (zoom changes devicePixelRatio and fires resize) */
    var resizeQueued = false;
    window.addEventListener('resize', function () {
      if (resizeQueued) return;
      resizeQueued = true;
      requestAnimationFrame(function () {
        resizeQueued = false;
        FIGS.forEach(function (f) { f.layout(); });
      });
    });

    /* re-render on theme change (system setting or Invert_) */
    function rerenderAll() { FIGS.forEach(function (f) { f.build(); f.render(); }); }
    var rerenderQueued = false;
    function queueRerender() {
      if (rerenderQueued) return;
      rerenderQueued = true;
      requestAnimationFrame(function () { rerenderQueued = false; rerenderAll(); });
    }
    /* theme toggle, and extensions that mark <html> (Dark Reader sets data-darkreader-*) */
    new MutationObserver(queueRerender)
      .observe(document.documentElement, { attributes: true });
    /* extensions that inject or remove style sheets (Dark Reader's dynamic mode) */
    new MutationObserver(queueRerender)
      .observe(document.head, { childList: true });

    /* uptime since Sept 2021 */
    var up = document.getElementById('uptime');
    if (up) {
      var months = (new Date().getFullYear() - 2021) * 12 + new Date().getMonth() - 8;
      up.textContent = Math.floor(months / 12) + 'y ' + (months % 12) + 'mo';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
