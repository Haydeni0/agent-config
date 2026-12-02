// Finite-difference check of every analytic gradient in js/model.js, then every claim the slides make.
// Run: node tests/test_model.js   (exit code 1 on any failure)
"use strict";
const M = require("../js/model.js");

const TOL = 1e-6;
let failures = 0;
for (const p of [[0.7, -1.3], [-2.1, 0.4], [1e-3, 3.0]]) {
  const g = M.grad(p, [0, 0]);
  for (let k = 0; k < 2; k++) {
    const h = 1e-6, pp = p.slice(), pm = p.slice();
    pp[k] += h; pm[k] -= h;
    const fd = (M.loss(pp) - M.loss(pm)) / (2 * h);
    const rel = Math.abs(fd - g[k]) / Math.max(Math.abs(g[k]), 1e-12);
    const ok = rel < TOL;
    if (!ok) failures++;
    console.log(`${ok ? "PASS" : "FAIL"} grad[${k}] at (${p}) rel.err=${rel.toExponential(2)}`);
  }
}
// Every claim the slide makes, checked at the values the slide uses.
function claim(text, ok) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} claim: ${text}`);
}
const { lr, beta } = M.DEFAULTS;
claim("at the default step size, momentum is ahead after 60 steps",
  M.lossAfter(60, lr, beta) < M.lossAfter(60, lr, 0));
claim("at step size 0.15, plain gradient descent is ahead after 60 steps",
  M.lossAfter(60, 0.15, 0) < M.lossAfter(60, 0.15, beta));
// x changes sign between steps = zig-zag across the steep direction.
function zigzags(lr) {
  const st = { p: M.DEFAULTS.start.slice(), v: [0, 0] };
  let flips = 0, prev = st.p[0];
  for (let k = 0; k < 10; k++) { M.step(st, lr, 0); if (Math.sign(st.p[0]) !== Math.sign(prev)) flips++; prev = st.p[0]; }
  return flips > 0;
}
{
  const st = { p: M.DEFAULTS.start.slice(), v: [0, 0] };
  M.step(st, lr, 0);
  claim("at the default step size, one GD step keeps 98% of the shallow-direction distance",
    Math.abs(st.p[1] / M.DEFAULTS.start[1] - 0.98) < 1e-12);
}
claim("at the default step size, plain gradient descent does not zig-zag", !zigzags(lr));
claim("above 0.1, plain gradient descent zig-zags", zigzags(0.105) && !zigzags(0.095));
claim("past 2 / A = 0.2, plain gradient descent diverges",
  M.lossAfter(100, 0.205, 0) > M.lossAfter(0, 0.205, 0));

console.log(failures ? `${failures} failures` : "all checks pass");
process.exit(failures ? 1 : 0);
