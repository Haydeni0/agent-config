// Pure numerical kernels for the example simulation: an ill-conditioned quadratic bowl and one
// step of gradient descent with optional heavy-ball momentum. No DOM access, so
// `node tests/test_model.js` can check the analytic gradient against finite differences.
// Replace this file with the real loss of whatever your deck explains, keeping that split.

(function (root) {
  "use strict";

  // f(x, y) = 0.5 * (A x^2 + B y^2); condition number A / B.
  const A = 10, B = 1;

  function loss(p) { return 0.5 * (A * p[0] * p[0] + B * p[1] * p[1]); }
  function grad(p, out) { out[0] = A * p[0]; out[1] = B * p[1]; return out; }

  // In-place step. state = { p: [x, y], v: [vx, vy] }; beta = 0 is plain gradient descent.
  function step(state, lr, beta) {
    const g = grad(state.p, [0, 0]);
    for (let k = 0; k < 2; k++) {
      state.v[k] = beta * state.v[k] - lr * g[k];
      state.p[k] += state.v[k];
    }
    return state;
  }

  // The slide's settings. slides.js and the tests both read these, so the tests check what the audience sees.
  const DEFAULTS = { start: [-2.4, 2.2], beta: 0.8, lr: 0.02, maxSteps: 200 };

  // Loss after `steps` steps from the slide's start point.
  function lossAfter(steps, lr, beta) {
    const st = { p: DEFAULTS.start.slice(), v: [0, 0] };
    for (let k = 0; k < steps; k++) step(st, lr, beta);
    return loss(st.p);
  }

  const api = { A, B, DEFAULTS, loss, grad, step, lossAfter };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DeckModel = api;
})(this);
