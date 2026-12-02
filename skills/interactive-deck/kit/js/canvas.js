// Canvas helpers for interactive panels. Exposes window.DeckCanvas.
// All coordinates are stage pixels (the 1600x900 stage). obj.resize() sizes the backing store
// for the current stage scale and device pixel ratio so text stays sharp when projected;
// deck.js calls the slide's resize hook on enter and on window resize.

(function () {
  "use strict";

  // Smallest canvas text, in stage pixels, that stays legible on a projector.
  const MIN_LABEL_PX = 11;
  // Canvas colours and fonts come from the CSS tokens (css/deck.css, overridden by css/theme.css),
  // so a theme restyles canvases and HTML together.
  const css = getComputedStyle(document.documentElement);
  const tok = (name) => css.getPropertyValue(name).trim();
  const C = {
    ink: tok("--black"),
    grey: tok("--mid-grey"),
    darkGrey: tok("--dark-grey"),
    lightGrey: tok("--light-grey"),
    faint: tok("--grey-200"),
    panel: tok("--grey-100"),
    accent: tok("--accent"),
    accent2: tok("--accent-2"),
    contrast: tok("--contrast"),
    highlight: tok("--highlight"),
    mono: tok("--mono"),
    sans: tok("--sans"),
  };
  // Sequential ramp, light to dark, for ordered or magnitude data. Themes may set --ramp as a
  // comma-separated list of colours.
  const RAMP = (tok("--ramp") || "#D6E4F2,#B3CDE6,#8DB3D9,#6797C7,#4A7DB3,#2F5D8A,#1F4468,#132C45").split(",").map((x) => x.trim());

  // ---------- plumbing ----------
  function makeCanvas(canvas) {
    const w = parseFloat(canvas.getAttribute("width")) || canvas.clientWidth;
    const h = parseFloat(canvas.getAttribute("height")) || canvas.clientHeight;
    const obj = { canvas, w, h, ctx: canvas.getContext("2d") };
    obj.resize = function () {
      const k = (window.StageScale || 1) * (window.devicePixelRatio || 1);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      canvas.width = Math.round(w * k);
      canvas.height = Math.round(h * k);
      obj.ctx.setTransform(k, 0, 0, k, 0, 0);
    };
    obj.resize();
    return obj;
  }

  // requestAnimationFrame loop with start/stop, so a slide's leave() can halt its animation.
  // The next frame is scheduled before step() runs, so step() itself may call stop().
  function loop(step) {
    let id = null;
    const tick = () => { id = requestAnimationFrame(tick); step(); };
    return {
      start() { if (id === null) id = requestAnimationFrame(tick); },
      stop() { if (id !== null) cancelAnimationFrame(id); id = null; },
      get running() { return id !== null; },
    };
  }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }

  function fmt(x, d = 2) {
    if (!Number.isFinite(x)) return "-";
    return (Math.abs(x) < 0.005 && d <= 2 ? 0 : x).toFixed(d);
  }

  // mulberry32: seedable, so every reload shows the same "random" data.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randn(r) {
    let u = 0;
    while (u === 0) u = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
  }

  // ---------- drawing ----------
  // Square data window [-R, R]^2 mapped into a rect of the canvas.
  function view(rect, R) {
    const s = Math.min(rect.w, rect.h) / (2 * R);
    const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
    return { s, R, rect, X: (x) => cx + x * s, Y: (y) => cy - y * s };
  }

  function drawAxes(ctx, v) {
    const { rect } = v;
    ctx.save();
    ctx.strokeStyle = C.lightGrey;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rect.x, v.Y(0)); ctx.lineTo(rect.x + rect.w, v.Y(0));
    ctx.moveTo(v.X(0), rect.y); ctx.lineTo(v.X(0), rect.y + rect.h);
    ctx.stroke();
    ctx.restore();
  }

  // Points as a flat array [x0, y0, x1, y1, ...].
  function drawPoints(ctx, v, Z, color, r = 2.6, alpha = 0.85) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    for (let i = 0; i < Z.length / 2; i++) {
      ctx.beginPath();
      ctx.arc(v.X(Z[2 * i]), v.Y(Z[2 * i + 1]), r, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPolyline(ctx, v, Z, color, width = 2) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i < Z.length / 2; i++) {
      const x = v.X(Z[2 * i]), y = v.Y(Z[2 * i + 1]);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Mono caption in the deck's uppercase style. Only ASCII letters are uppercased, so Greek
  // survives; pass keepCase for labels with maths symbols (x, z, r ...). Text is ink, never series colour.
  function label(ctx, text, x, y, opts = {}) {
    const { color = C.darkGrey, size = MIN_LABEL_PX, align = "left", keepCase = false } = opts;
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = `${Math.max(size, MIN_LABEL_PX)}px ${C.mono}`;
    ctx.textAlign = align;
    ctx.fillText(keepCase ? text : text.replace(/[a-z]/g, (ch) => ch.toUpperCase()), x, y);
    ctx.restore();
  }

  // Legend: a colour swatch carries series identity, the text stays ink. Drawn on a panel-coloured
  // backing box so it can sit over a plot corner without data lines crossing the words.
  // items: [{ text, color, kind: "line" | "dot" | "dash" }]
  function legend(ctx, items, x, y, opts = {}) {
    const rowH = 18, width = opts.width || 220;
    ctx.save();
    ctx.fillStyle = opts.background || C.panel;
    ctx.fillRect(x - 8, y - 4, width, items.length * rowH + 6);
    items.forEach((it, i) => {
      const cy = y + 8 + i * rowH;
      ctx.strokeStyle = it.color; ctx.fillStyle = it.color; ctx.lineWidth = 2;
      if (it.kind === "dot") { ctx.beginPath(); ctx.arc(x + 8, cy, 4, 0, 2 * Math.PI); ctx.fill(); }
      else {
        ctx.setLineDash(it.kind === "dash" ? [4, 3] : []);
        ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + 16, cy); ctx.stroke();
        ctx.setLineDash([]);
      }
      label(ctx, it.text, x + 24, cy + 4, { color: C.ink, keepCase: it.keepCase });
    });
    ctx.restore();
  }

  function rampColor(t) {
    const k = Math.min(RAMP.length - 1, Math.max(0, Math.floor(t * RAMP.length)));
    return RAMP[k];
  }

  window.DeckCanvas = { C, MIN_LABEL_PX, RAMP, makeCanvas, loop, $, $$, fmt, rng, randn, view, drawAxes, drawPoints, drawPolyline, label, legend, rampColor };
})();
