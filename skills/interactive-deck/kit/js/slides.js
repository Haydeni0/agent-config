// Slide simulations. One IIFE per interactive slide, each registering
// window.SlideHooks[slideId] = { enter, leave, resize }. Animations must be genuine computation
// (kernels in model.js), never scripted paths, and must stop in leave().
(function () {
  "use strict";
  const P = window.DeckCanvas;
  const M = window.DeckModel;
  const { C } = P;
  const H = window.SlideHooks = window.SlideHooks || {};

  // =====================================================================
  // Example: gradient descent vs momentum on an ill-conditioned bowl.
  // =====================================================================
  (function descent() {
    const slide = document.getElementById("example-sim");
    if (!slide) return;
    const cv = P.makeCanvas(P.$("canvas.plot", slide));
    const lrInput = P.$("input.lr", slide);
    const lrOut = P.$(".lr-val", slide);
    const runBtn = P.$('[data-act="run"]', slide);
    const { start: START, beta: BETA, maxSteps: MAX_STEPS } = M.DEFAULTS;
    const R = 3;
    let runs, steps;

    function reset() {
      runs = [
        { name: "GD", beta: 0, color: C.accent, st: { p: START.slice(), v: [0, 0] }, path: [...START] },
        { name: "Momentum", beta: BETA, color: C.contrast, st: { p: START.slice(), v: [0, 0] }, path: [...START] },
      ];
      steps = 0;
      draw();
    }

    function contours(ctx, v) {
      ctx.save();
      ctx.strokeStyle = C.lightGrey;
      ctx.lineWidth = 1;
      for (const level of [0.25, 1, 2.5, 5, 10, 20]) {
        // f = level is an ellipse with semi-axes sqrt(2 level / A), sqrt(2 level / B)
        ctx.beginPath();
        ctx.ellipse(v.X(0), v.Y(0), Math.sqrt(2 * level / M.A) * v.s, Math.sqrt(2 * level / M.B) * v.s, 0, 0, 2 * Math.PI);
        ctx.stroke();
      }
      ctx.restore();
    }

    function draw() {
      const { ctx, w, h } = cv;
      ctx.clearRect(0, 0, w, h);
      const v = P.view({ x: 10, y: 30, w: w - 20, h: h - 40 }, R);
      contours(ctx, v);
      P.drawAxes(ctx, v);
      for (const r of runs) {
        P.drawPolyline(ctx, v, r.path, r.color, 2);
        P.drawPoints(ctx, v, r.st.p, r.color, 5, 1);
      }
      P.label(ctx, "LOSS CONTOURS, f = ½(10x² + y²)", 10, 16, { keepCase: true });
      P.legend(ctx, runs.map((r) => ({ text: r.beta ? `Momentum β = ${BETA}` : "Gradient descent", color: r.color, kind: "line", keepCase: false })), w - 210, h - 50, { width: 210 });
      // Exponent notation: the two losses differ by orders of magnitude, which fixed decimals hide.
      P.$(".r-gd", slide).textContent = M.loss(runs[0].st.p).toExponential(1);
      P.$(".r-mom", slide).textContent = M.loss(runs[1].st.p).toExponential(1);
      P.$(".r-steps", slide).textContent = String(steps);
    }

    const anim = P.loop(() => {
      const lr = parseFloat(lrInput.value);
      for (const r of runs) { M.step(r.st, lr, r.beta); r.path.push(r.st.p[0], r.st.p[1]); }
      steps++;
      draw();
      if (steps >= MAX_STEPS) { anim.stop(); runBtn.classList.remove("on"); }
    });

    lrInput.addEventListener("input", () => { lrOut.textContent = P.fmt(parseFloat(lrInput.value), 3); reset(); });
    runBtn.addEventListener("click", () => {
      if (anim.running) { anim.stop(); runBtn.classList.remove("on"); return; }
      if (steps >= MAX_STEPS) reset();
      anim.start(); runBtn.classList.add("on");
    });
    P.$('[data-act="reset"]', slide).addEventListener("click", () => { anim.stop(); runBtn.classList.remove("on"); reset(); });

    lrInput.value = String(M.DEFAULTS.lr);
    lrOut.textContent = P.fmt(M.DEFAULTS.lr, 3);
    reset();
    H["example-sim"] = {
      enter() { draw(); },
      leave() { anim.stop(); runBtn.classList.remove("on"); },
      resize() { cv.resize(); draw(); },
    };
  })();
})();
