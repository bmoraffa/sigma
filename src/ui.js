/* SIGMA interface */
(() => {
'use strict';
const E = Engine, fmt = E.fmt, $ = s => document.querySelector(s);
function el(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  if (typeof attrs === 'string') n.className = attrs;
  else if (attrs) for (const k in attrs) { if (k === 'class') n.className = attrs[k]; else if (k.startsWith('on')) n.addEventListener(k.slice(2), attrs[k]); else if (attrs[k] != null) n.setAttribute(k, attrs[k]); }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(k));
  return n;
}
const PAL = {
  dark: { grid: 'rgba(228,216,190,.07)', axis: 'rgba(228,216,190,.26)', tick: '#868a8c', ivory: '#ece6d7', brass: '#c6a76d', brass2: '#e6cf9a', teal: '#86c5b8', violet: '#ab9cdc', sky: '#8fb5e0', rose: '#de918a', bg: '#0b111b' },
  light: { grid: 'rgba(20,30,50,.08)', axis: 'rgba(20,30,50,.32)', tick: '#6c7078', ivory: '#141b29', brass: '#9a7430', brass2: '#86621f', teal: '#2f8576', violet: '#6b56b8', sky: '#3f73ad', rose: '#b8534a', bg: '#fbfbf9' },
};
const C = Object.assign({}, PAL.dark), HI = '#ece6d7';
const KIND = { param: 'parameter', value: 'value', rv: 'random variable', data: 'data', matrix: 'matrix', func1: 'function', func2: 'landscape', func: 'function', posterior: 'posterior', scatter: 'joint sample', error: 'needs attention', empty: '' };
const KCOL = k => ({ param: C.brass, value: C.brass, sweep: C.brass, rv: C.teal, posterior: C.teal, scatter: C.teal, sde: C.teal, data: C.sky, matrix: C.sky, dataset: C.sky, pca: C.sky, func1: C.violet, func2: C.violet, func: C.violet, flow: C.violet, net: C.violet, attn: C.violet, error: C.rose })[k] || C.tick;
const SIGMA_PATH = 'M20 10H80V27H77C76 19 73 14.5 64 14.5H38L60 49 27 85.5H66C74 85.5 77 81 78 72H81V90H20V87L50 53 20 13Z';
const sigmaSvg = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '14 6 72 88'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="${SIGMA_PATH}"/>`; return s; };

const TEMPLATES = [
  { title: 'Uncorrelated, yet dependent', note: 'Zero covariance does not mean independence.', area: 'Probability', cells: ['X ~ Normal(0, 1)', 'Y = X^2', 'Cov(X, Y)', 'scatter(X, Y)', 'P(X > 0 | Y > 2)', 'E(Y | X > 1)'] },
  { title: 'Inferring a mean', note: 'Prior, likelihood and posterior for Gaussian data.', area: 'Bayesian statistics', cells: ['theta ~ Normal(0, 2)', 'sigma = 1 in [0.2, 4]', 'data = [1.2, 2.1, 1.8, 3.2, 2.5]', 'data ~ Normal(theta, sigma)'] },
  { title: 'A posterior with two answers', note: 'Observe θ² and the sign of θ is lost.', area: 'Bayesian statistics', cells: ['theta ~ Normal(0, 3)', 'noise = 1 in [0.2, 3]', 'data = [3.6, 4.4, 4.1, 3.2, 4.9]', 'data ~ Normal(theta^2, noise)'] },
  { title: 'Learning a coin’s bias', note: 'A Beta prior updated by Bernoulli flips.', area: 'Bayesian statistics', cells: ['a = 2 in [0.5, 20]', 'b = 2 in [0.5, 20]', 'p ~ Beta(a, b)', 'flips = [1, 0, 1, 1, 0, 1, 1, 1]', 'flips ~ Bernoulli(p)'] },
  { title: 'Bayesian linear regression', note: 'A joint posterior over slope and intercept.', area: 'Machine learning', cells: ['x = [-2, -1, 0, 1, 2, 3]', 'y = [-3.1, -0.8, 1.2, 2.9, 5.1, 7.0]', 'w ~ Normal(0, 5)', 'b ~ Normal(0, 5)', 's = 0.5 in [0.1, 3]', 'y ~ Normal(w*x + b, s)'] },
  { title: 'Optimizers and samplers on one landscape', note: 'Gradient descent, Newton, Metropolis, Langevin and HMC on the same energy.', area: 'Optimization', cells: ['c = 0.5 in [-2, 2]', 'U(x, y) = (x^2 - 1)^2 + (y^2 - 1)^2 + c*x*y'] },
  { title: 'A hierarchical mixture', note: 'A hidden coin chooses which Gaussian to draw from.', area: 'Probability', cells: ['w = 0.5 in [0, 1]', 'B ~ Bernoulli(w)', 'X ~ Normal(6*B - 3, 0.8)', 'Var(X)', 'P(X > 0)'] },
  { title: 'The geometry of a linear map', note: 'Rotate and stretch the plane; watch what the map preserves.', area: 'Linear algebra', cells: ['t = 0.5 in [-3.14, 3.14]', 'k = 1.5 in [0.2, 3]', 'R = [[cos(t), -sin(t)], [sin(t), cos(t)]]', 'S = [[k, 0], [0, 1/k]]', 'A = R*S', 'det(A)', "C = A*A'"] },
  { title: 'A function and its derivative', note: 'Roots, critical points and integrals of a damped wave.', area: 'Calculus', cells: ['a = 2 in [0.2, 6]', 'f(x) = sin(a*x) * exp(-x^2 / 8)', 'integral(f, 0, 3)', 'D(f, 1)'] },
];
const OBJECTS = [
  ['Random variable', 'X ~ Normal(0, 1)'], ['Transformed variable', 'Y = X^2'], ['Parameter with a slider', 'a = 1 in [0, 5]'], ['Function', 'f(x) = x^2 * exp(-x)'],
  ['Landscape', 'U(x, y) = x^2 + 3*y^2'], ['Matrix', 'A = [[2, 1], [1, 3]]'], ['Data', 'data = [1.2, 2.1, 1.8, 3.2, 2.5]'], ['Likelihood', 'data ~ Normal(theta, 1)'], ['Probability query', 'P(X > 1)'],
];
const SYNTAX = [
  ['Random variables', 'Write a tilde to draw from a distribution. Parameters can be numbers or other random variables, so hierarchies work.', ['X ~ Normal(0, 1)', 'Y ~ Poisson(exp(X))'], 'Normal(μ, σ) takes a standard deviation. Also: Uniform, Exponential, Gamma(k, rate), Beta, LogNormal, Laplace, Cauchy, StudentT, Bernoulli, Binomial, Poisson, DiscreteUniform.'],
  ['Questions about them', 'Every answer is a Monte Carlo estimate from 20,000 draws. A bar means “given”.', ['E(X)   Var(X)   Std(X)', 'P(X > 1 | Y < 0)', 'Cov(X, Y)   Corr(X, Y)', 'Quantile(X, 0.9)   scatter(X, Y)']],
  ['Bayesian inference', 'Give an unknown a prior, define data, then put the data on the left of a tilde. SIGMA computes the posterior on a grid for one or two unknowns.', ['theta ~ Normal(0, 2)', 'data = [1.2, 2.1, 1.8]', 'data ~ Normal(theta, 1)']],
  ['Functions and calculus', 'One-variable functions are plotted; two-variable functions become a landscape with optimizers and samplers.', ['f(x) = sin(x) / x', 'D(f, 1)   integral(f, 0, 3)', 'root(f, 2, 4)', 'U(x, y) = x^2 + 3y^2']],
  ['Vectors and matrices', 'Square brackets build vectors and matrices. An apostrophe transposes.', ['A = [[2, 1], [1, 3]]', "A*A'   A^2   inv(A)   det(A)", 'eig(A)   svd(A)   rank(A)', 'solve(A, [1, 2])']],
  ['Parameters', 'A plain number gets a slider. Add a range to control it. Everything downstream follows as you drag.', ['sigma = 1 in [0.1, 5]']],
];

/* ───────── state ───────── */
let uid = 1;
const S = { title: 'Untitled workspace', cells: [], seed: 20261, sel: null, mode: 'notebook' };
let EV = null, version = 0, pending = [];
const mk = src => ({ id: uid++, src, ui: {} });
const pack = () => ({ t: S.title, s: S.seed, c: S.cells.map(c => c.src) });
const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
function save() { try { localStorage.setItem('sigma.workspace', JSON.stringify(pack())); } catch (e) { /* storage unavailable */ } }
function saved() { try { const j = JSON.parse(localStorage.getItem('sigma.workspace')); return j && Array.isArray(j.c) && j.c.length ? j : null; } catch (e) { return null; } }
function load(j) { S.title = j.t || 'Untitled workspace'; S.seed = j.s || 20261; S.cells = j.c.map(mk); S.sel = null; $('#title').value = S.title; renderCells(); refresh(); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 1900); }

/* ───────── canvas helpers ───────── */
function canvas(parent, h, draw) {
  const cv = el('canvas'); parent.append(cv);
  const paint = () => {
    const w = cv.parentElement ? cv.parentElement.clientWidth : 0; if (!w) return;
    const dpr = window.devicePixelRatio || 1, hh = Math.round(h * (document.body.classList.contains('present') ? 1.4 : 1)); cv.style.height = hh + 'px';
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hh); draw(g, w, hh);
  };
  pending.push(paint); cv.paint = paint; return cv;
}
function ticks(a, b, n) {
  const span = b - a; if (!(span > 0)) return [a];
  const s0 = span / n, mag = 10 ** Math.floor(Math.log10(s0)), f = s0 / mag, step = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * mag, out = [];
  for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + 1e-9 * span; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}
const tk = v => { const a = Math.abs(v); return (a !== 0 && (a >= 1e5 || a < 1e-3) ? v.toExponential(0).replace('e+', 'e') : String(+v.toPrecision(6))).replace('-', '−'); };
function frame(g, w, h, x0, x1, y0, y1, o = {}) {
  const L = o.L == null ? 46 : o.L, R = 12, T = 10, B = 26;
  const X = v => L + (v - x0) / (x1 - x0) * (w - L - R), Y = v => h - B - (v - y0) / (y1 - y0) * (h - T - B);
  g.font = '11px "Instrument Sans", system-ui, sans-serif'; g.lineWidth = 1;
  const f = { X, Y, L, R, T, B, pw: w - L - R, ph: h - T - B, ix: px => x0 + (px - L) / (w - L - R) * (x1 - x0), iy: py => y0 + (h - B - py) / (h - T - B) * (y1 - y0),
    clip() { g.save(); g.beginPath(); g.rect(L, T, w - L - R, h - T - B); g.clip(); },
    labels() {
      g.textAlign = 'center'; g.textBaseline = 'top';
      for (const t of ticks(x0, x1, Math.max(3, Math.floor(w / 95)))) { const x = Math.round(X(t)) + .5; if (!o.noGrid) { g.strokeStyle = t === 0 ? C.axis : C.grid; g.beginPath(); g.moveTo(x, T); g.lineTo(x, h - B); g.stroke(); } g.fillStyle = C.tick; g.fillText(tk(t), x, h - B + 8); }
      if (o.noY) return;
      g.textAlign = 'right'; g.textBaseline = 'middle';
      for (const t of ticks(y0, y1, Math.max(2, Math.floor(h / 52)))) { const y = Math.round(Y(t)) + .5; if (!o.noGrid) { g.strokeStyle = t === 0 ? C.axis : C.grid; g.beginPath(); g.moveTo(L, y); g.lineTo(w - R, y); g.stroke(); } g.fillStyle = C.tick; g.fillText(tk(t), L - 8, y); }
    } };
  f.labels(); return f;
}
function line(g, f, xs, ys, col, lw = 1.6, dash) {
  g.beginPath(); let pen = false;
  for (let i = 0; i < xs.length; i++) { const y = ys[i]; if (!isFinite(y)) { pen = false; continue; } const px = f.X(xs[i]), py = Math.max(-1e4, Math.min(1e4, f.Y(y))); if (pen) g.lineTo(px, py); else g.moveTo(px, py); pen = true; }
  g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.lineJoin = 'round'; g.stroke(); g.setLineDash([]);
}
function area(g, f, xs, ys, col, base = 0) {
  g.beginPath(); g.moveTo(f.X(xs[0]), f.Y(base)); for (let i = 0; i < xs.length; i++) g.lineTo(f.X(xs[i]), f.Y(isFinite(ys[i]) ? ys[i] : base)); g.lineTo(f.X(xs[xs.length - 1]), f.Y(base)); g.closePath();
  const gr = g.createLinearGradient(0, f.T, 0, f.T + f.ph); gr.addColorStop(0, col + '55'); gr.addColorStop(1, col + '05'); g.fillStyle = gr; g.fill();
}
const STOPS = ['#0a101a', '#11283b', '#1d4957', '#4c7d77', '#a6986a', '#ecd9a6'].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
function cmap(t) { t = Math.max(0, Math.min(1, t)) * (STOPS.length - 1); const i = Math.min(STOPS.length - 2, Math.floor(t)), u = t - i, a = STOPS[i], b = STOPS[i + 1]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
function heat(T, nx, ny) {       // T: values in [0,1], row 0 at the top
  const oc = document.createElement('canvas'); oc.width = nx; oc.height = ny; const g = oc.getContext('2d'), im = g.createImageData(nx, ny);
  for (let m = 0; m < nx * ny; m++) { const c = cmap(T[m]); im.data[4 * m] = c[0]; im.data[4 * m + 1] = c[1]; im.data[4 * m + 2] = c[2]; im.data[4 * m + 3] = 255; }
  g.putImageData(im, 0, 0); return oc;
}
function contours(g, V, nx, ny, levels, px, py) {
  for (const lv of levels) {
    g.beginPath();
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = V[j * nx + i], b = V[j * nx + i + 1], c = V[(j + 1) * nx + i + 1], d = V[(j + 1) * nx + i];
      const k = (a > lv) | ((b > lv) << 1) | ((c > lv) << 2) | ((d > lv) << 3); if (k === 0 || k === 15 || !isFinite(a + b + c + d)) continue;
      const Tp = [i + (lv - a) / (b - a), j], Rp = [i + 1, j + (lv - b) / (c - b)], Bp = [i + (lv - d) / (c - d), j + 1], Lp = [i, j + (lv - a) / (d - a)];
      const seg = (p, q) => { g.moveTo(px(p[0]), py(p[1])); g.lineTo(px(q[0]), py(q[1])); };
      switch (k) { case 1: case 14: seg(Lp, Tp); break; case 2: case 13: seg(Tp, Rp); break; case 3: case 12: seg(Lp, Rp); break; case 4: case 11: seg(Rp, Bp); break; case 6: case 9: seg(Tp, Bp); break; case 7: case 8: seg(Lp, Bp); break; case 5: seg(Lp, Tp); seg(Rp, Bp); break; case 10: seg(Tp, Rp); seg(Lp, Bp); break; }
    }
    g.stroke();
  }
}
const stats = rows => el('dl', 'stats', rows.filter(Boolean).map(([k, v]) => el('div', null, el('dt', null, k), el('dd', null, typeof v === 'number' ? fmt(v) : v))));
const legend = items => el('div', 'legend', items.map(([col, label, dash]) => { const i = el('i', dash ? 'dash' : null); i.style.borderColor = col; return el('span', null, i, label); }));
const ctx = () => ({ env: EV.env, scope: null, out: {}, seed: S.seed, name: 'ui' });
const sumOf = r => r._sum || (r._sum = E.summary(r.value));

/* ───────── outputs, one per kind ───────── */
function outParam(c, box) {
  const r = c.r, v = r.value;
  let rg = r.range || c.ui.range;
  if (!rg) rg = v === 0 ? [-1, 1] : v > 0 ? [0, 2 * v] : [2 * v, 0];
  if (v < rg[0] || v > rg[1]) rg = [Math.min(rg[0], v), Math.max(rg[1], v)];
  c.ui.range = rg;
  const ints = r.range && [rg[0], rg[1], v].every(Number.isInteger) && rg[1] - rg[0] <= 400, step = ints ? 1 : (rg[1] - rg[0]) / 400;
  if (box._p && box._p.name === r.name && box._p.lo === rg[0] && box._p.hi === rg[1]) { box._p.val.textContent = fmt(v); if (document.activeElement !== box._p.sl) box._p.sl.value = v; return; }
  box.replaceChildren();
  const val = el('span', 'val', fmt(v));
  const sl = el('input', { type: 'range', min: rg[0], max: rg[1], step, 'aria-label': r.name });
  sl.value = v;
  sl.addEventListener('input', () => {
    const nv = +(+sl.value).toPrecision(6);
    c.src = `${r.name} = ${nv}${c.r.range ? ` in [${c.r.range[0]}, ${c.r.range[1]}]` : ''}`; c.inp.value = c.src; val.textContent = fmt(nv); schedule();
  });
  box._p = { name: r.name, lo: rg[0], hi: rg[1], val, sl };
  box.append(el('div', 'slide', val, el('span', 'lim', fmt(rg[0])), sl, el('span', 'lim', fmt(rg[1]))));
}
function outValue(c, box) {
  const r = c.r;
  box.append(el('div', 'big', r.name ? el('small', null, r.name + ' =') : null, fmt(r.value, 5)));
  if (r.se != null) box.append(el('div', 'cap', `± ${fmt(r.se, 2)} standard error, from ${E.N.toLocaleString()} draws`));
  else if (r.stoch) box.append(el('div', 'cap', `estimated from ${E.N.toLocaleString()} draws`));
}
function outRV(c, box) {
  const r = c.r, s = sumOf(r), x = r.value, p = el('div', 'panel'); box.append(p);
  if (!isFinite(s.mean) && !isFinite(s.median)) { p.append(el('div', 'err', 'Every draw is undefined. Check the expression for divisions by zero or logs of negative numbers.')); return; }
  let discrete = true, lo = Infinity, hi = -Infinity; for (let i = 0; i < x.length; i++) { const v = x[i]; if (!Number.isInteger(v)) { discrete = false; break; } if (v < lo) lo = v; if (v > hi) hi = v; }
  discrete = discrete && hi - lo <= 80;
  const exact = r.prior ? E.DIST[r.prior.dist] : null;
  let cvr; const cdfBtn = el('button', { class: 'chip plain', 'aria-pressed': !!c.ui.cdf, onclick: () => { c.ui.cdf = !c.ui.cdf; cdfBtn.setAttribute('aria-pressed', !!c.ui.cdf); cvr.paint(); } }, 'cumulative');
  p.append(el('div', 'tools', exact ? legend([[C.teal, `${E.N.toLocaleString()} draws`], [C.brass2, discrete ? 'exact probabilities' : 'exact density']]) : el('span', 'cap', `${E.N.toLocaleString()} draws`), el('span', 'sp'), cdfBtn));
  cvr = canvas(p, 190, (g, w, h) => {
    if (c.ui.cdf) {
      let a = E.qs(s.sorted, .004), b = E.qs(s.sorted, .996); if (!(b > a)) { a -= .5; b += .5; } const pad = (b - a) * .06, f = frame(g, w, h, a - pad, b + pad, 0, 1.04), n = s.sorted.length, st = Math.max(1, Math.floor(n / 600)); f.clip();
      g.beginPath(); g.moveTo(f.X(a - pad), f.Y(0)); for (let i = 0; i < n; i += st) { const X = f.X(s.sorted[i]); g.lineTo(X, f.Y(i / n)); g.lineTo(X, f.Y(Math.min(n, i + st) / n)); } g.lineTo(f.X(b + pad), f.Y(1)); g.strokeStyle = C.teal; g.lineWidth = 1.8; g.stroke();
      g.setLineDash([3, 4]); g.strokeStyle = C.axis; g.lineWidth = 1; g.beginPath(); g.moveTo(f.L, f.Y(.5)); g.lineTo(f.X(s.median), f.Y(.5)); g.lineTo(f.X(s.median), f.Y(0)); g.stroke(); g.setLineDash([]); g.restore(); return;
    }
    if (discrete) {
      const cnt = new Float64Array(hi - lo + 1); for (let i = 0; i < x.length; i++) cnt[x[i] - lo]++;
      let mx = 0; for (let k = 0; k < cnt.length; k++) { cnt[k] /= x.length; if (cnt[k] > mx) mx = cnt[k]; }
      const f = frame(g, w, h, lo - .7, hi + .7, 0, mx * 1.15), bw = Math.min(34, f.pw / (hi - lo + 1.4) * .62);
      for (let k = 0; k < cnt.length; k++) { const X = f.X(lo + k), Y = f.Y(cnt[k]); g.fillStyle = C.teal + '99'; g.fillRect(X - bw / 2, Y, bw, f.Y(0) - Y); if (exact) { const e = Math.exp(E.logpdf(exact, lo + k, r.prior.params)); g.fillStyle = C.brass2; g.beginPath(); g.arc(X, f.Y(e), 3, 0, 7); g.fill(); } }
      return;
    }
    let a = E.qs(s.sorted, .004), b = E.qs(s.sorted, .996); if (!(b > a)) { a -= .5; b += .5; } const pad = (b - a) * .06; a -= pad; b += pad;
    const nb = Math.max(24, Math.min(90, Math.floor(w / 9))), bw = (b - a) / nb, cnt = new Float64Array(nb);
    for (let i = 0; i < x.length; i++) { const k = Math.floor((x[i] - a) / bw); if (k >= 0 && k < nb) cnt[k]++; }
    let mx = 0; for (let k = 0; k < nb; k++) { cnt[k] /= x.length * bw; if (cnt[k] > mx) mx = cnt[k]; }
    let xs, ys; if (exact) { xs = new Float64Array(400); ys = new Float64Array(400); for (let i = 0; i < 400; i++) { xs[i] = a + (b - a) * i / 399; ys[i] = Math.exp(E.logpdf(exact, xs[i], r.prior.params)); if (isFinite(ys[i]) && ys[i] > mx && ys[i] < mx * 3) mx = ys[i]; } }
    const f = frame(g, w, h, a, b, 0, mx * 1.12); f.clip();
    const gr = g.createLinearGradient(0, f.T, 0, f.T + f.ph); gr.addColorStop(0, C.teal + 'cc'); gr.addColorStop(1, C.teal + '33'); g.fillStyle = gr;
    for (let k = 0; k < nb; k++) { const X0 = f.X(a + k * bw), Y = f.Y(cnt[k]); g.fillRect(X0 + .5, Y, f.X(a + (k + 1) * bw) - X0 - 1, f.Y(0) - Y); }
    if (exact) line(g, f, xs, ys, C.brass2, 1.6);
    g.restore();
  });
  p.append(stats([['mean', s.mean], ['sd', s.sd], ['median', s.median], ['central 95%', `${fmt(s.q025)} to ${fmt(s.q975)}`]]));
}
function outData(c, box) {
  const r = c.r, x = r.value, s = sumOf(r), p = el('div', 'panel'); box.append(p);
  canvas(p, 96, (g, w, h) => {
    const pad = (s.max - s.min) * .08 || 1, f = frame(g, w, h, s.min - pad, s.max + pad, 0, 1, { noY: 1, L: 12 }), y = f.T + f.ph * .55;
    g.strokeStyle = C.axis; g.beginPath(); g.moveTo(f.L, y + .5); g.lineTo(w - f.R, y + .5); g.stroke();
    for (let i = 0; i < Math.min(x.length, 3000); i++) { g.beginPath(); g.arc(f.X(x[i]), y, 4.5, 0, 7); g.fillStyle = C.sky + '55'; g.fill(); g.strokeStyle = C.sky; g.lineWidth = 1; g.stroke(); }
    g.strokeStyle = C.brass2; g.lineWidth = 1.5; g.beginPath(); g.moveTo(f.X(s.mean), y - 20); g.lineTo(f.X(s.mean), y + 20); g.stroke();
  });
  p.append(stats([['n', s.n], ['mean', s.mean], ['sd', s.sd], ['min', s.min], ['max', s.max]]));
}
function outScatter(c, box) {
  const { x, y } = c.r.value, p = el('div', 'panel'); box.append(p);
  const sx = E.sorted(x), sy = E.sorted(y);
  canvas(p, 300, (g, w, h) => {
    let a = E.qs(sx, .003), b = E.qs(sx, .997), lo = E.qs(sy, .003), hi = E.qs(sy, .997); if (!(b > a)) { a--; b++; } if (!(hi > lo)) { lo--; hi++; }
    const px = (b - a) * .06, py = (hi - lo) * .06, f = frame(g, w, h, a - px, b + px, lo - py, hi + py); f.clip(); g.fillStyle = C.teal + '59';
    const n = Math.min(x.length, 5000); for (let i = 0; i < n; i++) { g.beginPath(); g.arc(f.X(x[i]), f.Y(y[i]), 1.3, 0, 7); g.fill(); }
    g.restore();
  });
  const cv = E.cov(x, y), cr = cv / Math.sqrt(E.variance(x) * E.variance(y));
  p.append(stats([['correlation', cr], ['covariance', cv], ['points shown', Math.min(x.length, 5000).toLocaleString()]]));
}
function fnSample(fn, a, b, n) {
  const xs = new Float64Array(n); for (let i = 0; i < n; i++) xs[i] = a + (b - a) * i / (n - 1);
  let ys = E.callFn(fn, [xs], ctx()); if (typeof ys === 'number') ys = new Float64Array(n).fill(ys);
  if (!E.isArr(ys) || ys.length !== n) throw new Error('This function does not return a number for each x');
  return { xs, ys };
}
function analyse(fn, a, b) {       // roots and critical points inside [a, b]
  const n = 1600, { xs, ys } = fnSample(fn, a, b, n), c = ctx(), F = x => E.callFn(fn, [x], c), h = 1e-5, dF = x => (F(x + h) - F(x - h)) / (2 * h);
  const bis = (G, l, r) => { let gl = G(l); for (let i = 0; i < 60; i++) { const m = (l + r) / 2, gm = G(m); if (gl * gm <= 0) r = m; else { l = m; gl = gm; } } return (l + r) / 2; };
  const roots = [], crit = []; const d = new Float64Array(n); for (let i = 1; i < n - 1; i++) d[i] = ys[i + 1] - ys[i - 1]; d[0] = d[1]; d[n - 1] = d[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (isFinite(ys[i]) && isFinite(ys[i + 1]) && ys[i] * ys[i + 1] < 0 && Math.abs(ys[i] - ys[i + 1]) < 1e3 * (1 + Math.abs(ys[i])) && roots.length < 12) roots.push(bis(F, xs[i], xs[i + 1]));
    else if (ys[i] === 0 && roots.length < 12) roots.push(xs[i]);
    if (i > 0 && isFinite(d[i]) && isFinite(d[i + 1]) && d[i] * d[i + 1] < 0 && crit.length < 12) { const x = bis(dF, xs[i], xs[i + 1]), y = F(x); if (isFinite(y)) crit.push({ x, y, type: d[i] > 0 ? 'maximum' : 'minimum' }); }
  }
  return { roots, crit, integral: E.integrate(fn, a, b, c) };
}
function outFunc1(c, box) {
  const fn = c.r.value, p = el('div', 'panel'), u = c.ui; box.append(p);
  if (!u.view) u.view = [-6, 6];
  let hover = null, cv;
  const zoom = k => { const m = (u.view[0] + u.view[1]) / 2, hw = (u.view[1] - u.view[0]) / 2 * k; u.view = [m - hw, m + hw]; cv.paint(); if (S.sel === c.id) renderInspector(); };
  const dBtn = el('button', { class: 'chip', 'aria-pressed': !!u.d1, style: `--c:${C.teal}`, onclick: () => { u.d1 = !u.d1; dBtn.setAttribute('aria-pressed', u.d1); cv.paint(); } }, 'derivative');
  const read = el('span', 'cap'); read.style.margin = '0';
  p.append(el('div', 'tools', el('span', { class: 'chip', 'aria-pressed': 'true', style: `--c:${C.brass2}` }, `${fn.name}(${fn.params[0]})`), dBtn, read, el('span', 'sp'),
    el('button', { class: 'btn sm', onclick: () => zoom(1.5), 'aria-label': 'Zoom out' }, '−'), el('button', { class: 'btn sm', onclick: () => zoom(1 / 1.5), 'aria-label': 'Zoom in' }, '+'), el('button', { class: 'btn sm', onclick: () => { u.view = [-6, 6]; zoom(1); } }, 'Reset')));
  let fr = null;
  cv = canvas(p, 260, (g, w, h) => {
    let d; try { d = fnSample(fn, u.view[0], u.view[1], Math.max(300, Math.floor(w * 1.5))); } catch (e) { g.fillStyle = C.rose; g.font = '13px "Instrument Sans", sans-serif'; g.fillText(e.message, 12, 24); return; }
    const fin = Array.from(d.ys).filter(isFinite).sort((a, b) => a - b); if (!fin.length) { g.fillStyle = C.tick; g.fillText('Undefined on this interval', 12, 24); return; }
    const q = t => fin[Math.min(fin.length - 1, Math.floor(t * fin.length))]; let lo = q(.02), hi = q(.98); const pad = (hi - lo) * .3 || 1; lo = Math.max(fin[0], lo - pad) - pad * .15; hi = Math.min(fin[fin.length - 1], hi + pad) + pad * .15;
    let dy = null; if (u.d1) { const hh = 1e-5, a = E.callFn(fn, [d.xs.map(x => x + hh)], ctx()), b = E.callFn(fn, [d.xs.map(x => x - hh)], ctx()); dy = d.xs.map((_, i) => ((a[i] ?? a) - (b[i] ?? b)) / (2 * hh)); }
    const f = fr = frame(g, w, h, u.view[0], u.view[1], lo, hi); f.clip();
    if (dy) line(g, f, d.xs, dy, C.teal, 1.3);
    line(g, f, d.xs, d.ys, C.brass2, 1.9);
    if (hover != null) { const x = f.ix(hover), y = E.callFn(fn, [x], ctx()); if (isFinite(y)) { g.strokeStyle = C.axis; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(hover, f.T); g.lineTo(hover, h - f.B); g.stroke(); g.setLineDash([]); g.fillStyle = C.bg; g.beginPath(); g.arc(hover, f.Y(y), 4.5, 0, 7); g.fill(); g.strokeStyle = C.brass2; g.lineWidth = 1.6; g.stroke(); read.textContent = `${fn.params[0]} = ${fmt(x, 4)}, ${fn.name} = ${fmt(y, 4)}`; } }
    else read.textContent = '';
    g.restore();
  });
  let drag = null;
  cv.style.cursor = 'crosshair';
  cv.addEventListener('pointerdown', e => { if (!fr) return; drag = { x: e.offsetX, v: u.view.slice() }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!fr) return; if (drag) { const dx = (e.offsetX - drag.x) / fr.pw * (drag.v[1] - drag.v[0]); u.view = [drag.v[0] - dx, drag.v[1] - dx]; hover = null; } else hover = e.offsetX > fr.L && e.offsetX < fr.L + fr.pw ? e.offsetX : null; cv.paint(); });
  cv.addEventListener('pointerup', () => { if (drag) { drag = null; if (S.sel === c.id) renderInspector(); } });
  cv.addEventListener('pointerleave', () => { hover = null; cv.paint(); });
  p.append(el('div', 'cap', 'Drag to pan. Select this line to see roots, critical points and the integral over the visible interval.'));
}

/* ── landscape: optimizers and samplers ── */
const ALGS = [
  { id: 'gd', name: 'Gradient descent', col: '#f3ecdc' }, { id: 'mom', name: 'Momentum', col: '#e8a76a' }, { id: 'newton', name: 'Newton', col: '#ea8f8a' },
  { id: 'mh', name: 'Metropolis–Hastings', col: '#7fd6c5', mc: 1 }, { id: 'lang', name: 'Langevin', col: '#b9a6f0', mc: 1 }, { id: 'hmc', name: 'Hamiltonian Monte Carlo', col: '#8fc0f2', mc: 1 }, { id: 'sa', name: 'Simulated annealing', col: '#bfd68a', mc: 1 },
];
function runAlg(id, U, start, o, seed) {
  const r = E.rng(seed), pts = [start.slice()], h = 1e-4; let [x, y] = start, acc = 0, tot = 0, vx = 0, vy = 0;
  const grad = (x, y) => [(U(x + h, y) - U(x - h, y)) / (2 * h), (U(x, y + h) - U(x, y - h)) / (2 * h)];
  const eta = o.eta, T = o.T;
  for (let k = 0; k < o.steps; k++) {
    if (id === 'gd') { const g = grad(x, y); x -= eta * g[0]; y -= eta * g[1]; }
    else if (id === 'mom') { const g = grad(x, y); vx = .9 * vx - eta * g[0]; vy = .9 * vy - eta * g[1]; x += vx; y += vy; }
    else if (id === 'newton') {
      const g = grad(x, y), q = 1e-3, u0 = U(x, y), hxx = (U(x + q, y) - 2 * u0 + U(x - q, y)) / (q * q), hyy = (U(x, y + q) - 2 * u0 + U(x, y - q)) / (q * q), hxy = (U(x + q, y + q) - U(x + q, y - q) - U(x - q, y + q) + U(x - q, y - q)) / (4 * q * q), det = hxx * hyy - hxy * hxy;
      let dx, dy; if (Math.abs(det) < 1e-9) { dx = eta * g[0]; dy = eta * g[1]; } else { dx = (hyy * g[0] - hxy * g[1]) / det; dy = (hxx * g[1] - hxy * g[0]) / det; }
      const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } x -= dx; y -= dy;
    } else if (id === 'mh' || id === 'sa') {
      const Tk = id === 'sa' ? Math.max(1e-3, 2 * T * (1 - k / o.steps) ** 2) : T, sd = 4 * Math.sqrt(eta), nx = x + sd * r.n(), ny = y + sd * r.n(), dU = U(nx, ny) - U(x, y);
      tot++; if (dU <= 0 || r.u() < Math.exp(-dU / Tk)) { x = nx; y = ny; acc++; }
    } else if (id === 'lang') { const g = grad(x, y), s = Math.sqrt(2 * eta * T); x += -eta * g[0] + s * r.n(); y += -eta * g[1] + s * r.n(); }
    else if (id === 'hmc') {
      const eps = .5 * Math.sqrt(eta), Ln = 14; let qx = x, qy = y, px = r.n(), py = r.n(); const H0 = U(x, y) / T + .5 * (px * px + py * py);
      let g = grad(qx, qy); px -= .5 * eps * g[0] / T; py -= .5 * eps * g[1] / T;
      for (let l = 0; l < Ln; l++) { qx += eps * px; qy += eps * py; g = grad(qx, qy); const f = l === Ln - 1 ? .5 : 1; px -= f * eps * g[0] / T; py -= f * eps * g[1] / T; }
      const H1 = U(qx, qy) / T + .5 * (px * px + py * py); tot++; if (isFinite(H1) && r.u() < Math.exp(H0 - H1)) { x = qx; y = qy; acc++; }
    }
    if (!isFinite(x) || !isFinite(y) || Math.abs(x) > 1e6 || Math.abs(y) > 1e6) return { pts, diverged: true, acc: tot ? acc / tot : null };
    pts.push([x, y]);
  }
  return { pts, acc: tot ? acc / tot : null };
}
function outLand(c, box) {
  const fn = c.r.value, p = el('div', 'panel'); box.append(p);
  const L = c.ui.land || (c.ui.land = { cx: 0, cy: 0, half: 2.3, start: [-0.3, 1.9], on: { gd: 1, mh: 1, hmc: 1 }, eta: 0.02, T: 0.5, steps: 400, mode: 'energy', prog: 1e9, seed: 11 });
  const cc = ctx(), U = (x, y) => { const v = E.callFn(fn, [x, y], cc); return typeof v === 'number' ? v : NaN; };
  const compute = () => { L.runs = ALGS.filter(a => L.on[a.id]).map((a, i) => ({ a, ...runAlg(a.id, U, L.start, L, L.seed + 97 * i) })); };
  let cv, fr = null, tbl = el('div');
  const table = () => {
    tbl.replaceChildren(el('table', 't', el('tr', null, ['method', 'ends at', `${fn.name} there`, 'accepted'].map(t => el('th', null, t))),
      L.runs.map(r => { const e = r.pts[r.pts.length - 1], d = el('i'); d.style.background = r.a.col; return el('tr', null, el('td', null, d, r.a.name), el('td', null, r.diverged ? 'diverged' : `(${fmt(e[0], 3)}, ${fmt(e[1], 3)})`), el('td', null, r.diverged ? '' : fmt(U(e[0], e[1]), 4)), el('td', null, r.acc == null ? '' : Math.round(r.acc * 100) + '%')); })));
  };
  const animate = () => { compute(); table(); L.prog = 0; const tok = L.tok = (L.tok || 0) + 1, t0 = performance.now(); const step = t => { if (L.tok !== tok) return; L.prog = Math.max(0, Math.ceil((t - t0) / 2600 * L.steps)); if (c._land) c._land(); if (L.prog < L.steps) requestAnimationFrame(step); }; requestAnimationFrame(step); };
  const still = () => { L.tok = (L.tok || 0) + 1; L.prog = 1e9; compute(); table(); cv.paint(); };
  p.append(el('div', 'tools', ALGS.map(a => { const b = el('button', { class: 'chip', 'aria-pressed': !!L.on[a.id], style: `--c:${a.col}`, onclick: () => { L.on[a.id] = !L.on[a.id]; b.setAttribute('aria-pressed', !!L.on[a.id]); still(); } }, a.name); return b; })));
  cv = canvas(p, 420, (g, w, h) => {
    if (L.d3) { fr = null; surface(g, w, h, L, fn, U); return; }
    const f0 = { L: 46, R: 12, T: 10, B: 26 }, pw = w - f0.L - f0.R, ph = h - f0.T - f0.B, xh = L.half * pw / ph;
    const x0 = L.cx - xh, x1 = L.cx + xh, y0 = L.cy - L.half, y1 = L.cy + L.half;
    const key = [version, w, h, L.cx, L.cy, L.half, L.mode, L.T].join();
    if (!L.heat || L.heat.key !== key) {
      const ny = 120, nx = Math.max(40, Math.round(ny * pw / ph)), M = nx * ny, xs = new Float64Array(M), ys = new Float64Array(M);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { xs[j * nx + i] = x0 + (x1 - x0) * i / (nx - 1); ys[j * nx + i] = y1 - (y1 - y0) * j / (ny - 1); }
      let V; try { V = E.callFn(fn, [xs, ys], ctx()); if (typeof V === 'number') V = new Float64Array(M).fill(V); if (!E.isArr(V) || V.length !== M) throw new Error('This landscape does not return a number at each point'); } catch (e) { L.heat = { key, err: e.message }; V = null; }
      if (V) {
        const Tn = new Float64Array(M); let mn = Infinity; for (let m = 0; m < M; m++) if (V[m] < mn) mn = V[m];
        if (L.mode === 'energy') { const idx = Array.from({ length: M }, (_, m) => m).filter(m => isFinite(V[m])).sort((a, b) => V[a] - V[b]); Tn.fill(1); idx.forEach((m, r) => { Tn[m] = Math.pow(r / (idx.length - 1 || 1), 1.7); }); }
        else for (let m = 0; m < M; m++) Tn[m] = isFinite(V[m]) ? Math.exp(-(V[m] - mn) / L.T) : 0;
        L.heat = { key, img: heat(Tn, nx, ny), Tn, nx, ny };
      }
    }
    const f = fr = frame(g, w, h, x0, x1, y0, y1, { noGrid: 1 });
    if (L.heat.err) { g.fillStyle = C.rose; g.textAlign = 'left'; g.fillText(L.heat.err, f.L + 10, f.T + 20); return; }
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(L.heat.img, f.L, f.T, f.pw, f.ph);
    f.clip();
    g.strokeStyle = 'rgba(236,230,215,.16)'; g.lineWidth = .8;
    contours(g, L.heat.Tn, L.heat.nx, L.heat.ny, L.mode === 'energy' ? [.04, .1, .18, .28, .4, .52, .64, .76, .88] : [.05, .2, .4, .6, .8], i => f.L + i / (L.heat.nx - 1) * f.pw, j => f.T + j / (L.heat.ny - 1) * f.ph);
    for (const r of L.runs || []) {
      const n = Math.max(1, Math.min(r.pts.length, L.prog + 1)); g.lineJoin = 'round';
      g.beginPath(); for (let i = 0; i < n; i++) { const X = f.X(r.pts[i][0]), Y = f.Y(r.pts[i][1]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
      g.strokeStyle = r.a.col + (r.a.mc ? '55' : 'ee'); g.lineWidth = r.a.mc ? .8 : 1.8; g.stroke();
      if (r.a.mc) { g.fillStyle = r.a.col + 'cc'; for (let i = 1; i < n; i++) { g.beginPath(); g.arc(f.X(r.pts[i][0]), f.Y(r.pts[i][1]), 1.5, 0, 7); g.fill(); } }
      const e = r.pts[n - 1]; g.beginPath(); g.arc(f.X(e[0]), f.Y(e[1]), 4.5, 0, 7); g.fillStyle = r.a.col; g.fill(); g.strokeStyle = '#0b111b'; g.lineWidth = 1.5; g.stroke();
    }
    const sx = f.X(L.start[0]), sy = f.Y(L.start[1]); g.beginPath(); g.arc(sx, sy, 8, 0, 7); g.strokeStyle = HI; g.lineWidth = 1.4; g.stroke(); g.beginPath(); g.arc(sx, sy, 2, 0, 7); g.fillStyle = HI; g.fill();
    g.restore();
  });
  c._land = cv.paint; cv.style.cursor = L.d3 ? 'grab' : 'crosshair';
  let rot = null;
  cv.addEventListener('pointerdown', e => { if (L.d3) { rot = { x: e.clientX, yaw: L.yaw == null ? .65 : L.yaw }; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', e => { if (rot) { L.yaw = rot.yaw + (e.clientX - rot.x) * .01; cv.paint(); } });
  cv.addEventListener('pointerup', () => { rot = null; });
  const d3Btn = el('button', { class: 'btn sm', onclick: () => { L.d3 = !L.d3; d3Btn.textContent = L.d3 ? 'Show map' : 'Show 3D surface'; cv.style.cursor = L.d3 ? 'grab' : 'crosshair'; hintEl.textContent = hint(); cv.paint(); } }, L.d3 ? 'Show map' : 'Show 3D surface');
  const hint = () => (L.d3 ? 'Drag the surface to rotate it.' : 'Click the map to move the starting point.') + ` Samplers target the density exp(−${fn.name} / temperature).`, hintEl = el('div', 'cap', hint());
  cv.addEventListener('click', e => { if (!fr || e.offsetX < fr.L || e.offsetY > fr.T + fr.ph) return; L.start = [fr.ix(e.offsetX), fr.iy(e.offsetY)]; animate(); if (S.sel === c.id) renderInspector(); });
  const knob = (label, get, set, lo, hi, show) => { const b = el('b', null, show(get())), s = el('input', { type: 'range', min: 0, max: 1, step: .002, 'aria-label': label }); s.value = Math.log(get() / lo) / Math.log(hi / lo); s.addEventListener('input', () => { set(lo * Math.pow(hi / lo, +s.value)); b.textContent = show(get()); still(); }); return el('div', null, el('label', null, label, b), s); };
  p.append(el('div', 'knobs', knob('step size', () => L.eta, v => { L.eta = v; }, .001, .5, v => fmt(v, 2)), knob('temperature', () => L.T, v => { L.T = v; }, .05, 5, v => fmt(v, 2)), knob('steps', () => L.steps, v => { L.steps = Math.round(v); }, 50, 3000, v => String(Math.round(v)))));
  const modeBtn = el('button', { class: 'btn sm', onclick: () => { L.mode = L.mode === 'energy' ? 'density' : 'energy'; modeBtn.textContent = L.mode === 'energy' ? 'Show density' : 'Show energy'; cv.paint(); } }, L.mode === 'energy' ? 'Show density' : 'Show energy');
  const zoom = k => { L.half *= k; cv.paint(); };
  p.append(el('div', 'tools', el('button', { class: 'btn sm gold', onclick: animate }, 'Run again'), el('button', { class: 'btn sm', onclick: () => { L.seed += 1; animate(); } }, 'New random seed'), modeBtn, d3Btn, el('span', 'sp'), el('button', { class: 'btn sm', onclick: () => zoom(1.4), 'aria-label': 'Zoom out' }, '−'), el('button', { class: 'btn sm', onclick: () => zoom(1 / 1.4), 'aria-label': 'Zoom in' }, '+')));
  p.lastChild.style.margin = '14px 0 0';
  p.append(tbl, hintEl);
  L.tok = (L.tok || 0) + 1; L.prog = 1e9; try { compute(); table(); } catch (e) { L.runs = []; }
}
function outMatrix(c, box) {
  const A = c.r.value, p = el('div', 'panel'), wrap = el('div', 'mx'); box.append(p); p.append(wrap);
  if (A.labels || A.r * A.c > 30) { const hv = el('div', 'view'); wrap.append(hv); heatGrid(hv, A.d, A.labels || null, A.colLabels || null, true); }
  else { const grid = el('div', 'grid'); grid.style.gridTemplateColumns = `repeat(${A.c}, auto)`; A.d.forEach(r => r.forEach(v => grid.append(el('span', null, fmt(v, 3))))); wrap.append(grid); }
  const rows = [['shape', `${A.r} × ${A.c}`], ['rank', E.rank(A)]];
  if (A.r === A.c) rows.push(['determinant', E.lu(A)], ['trace', A.d.reduce((s, r, i) => s + r[i], 0)]);
  if (A.r === 2 && A.c === 2) {
    const view = el('div', 'view'); wrap.append(view);
    canvas(view, 250, (g, w, h) => {
      const [a, b] = A.d[0], [cc, d] = A.d[1], sv = E.singular(A), R = Math.max(1.7, 1.25 * (sv[0] || 1)), s = Math.min(w, h) / (2 * R), X = x => w / 2 + x * s, Y = y => h / 2 - y * s, K = Math.ceil(R * w / h) + 1;
      const ap = (x, y) => [a * x + b * y, cc * x + d * y], seg = (p, q) => { g.beginPath(); g.moveTo(X(p[0]), Y(p[1])); g.lineTo(X(q[0]), Y(q[1])); g.stroke(); };
      g.lineWidth = 1; g.strokeStyle = C.grid; for (let k = -K; k <= K; k++) { seg([k, -K], [k, K]); seg([-K, k], [K, k]); }
      g.strokeStyle = C.brass + '38'; for (let k = -K; k <= K; k++) { seg(ap(k, -K), ap(k, K)); seg(ap(-K, k), ap(K, k)); }
      const e = E.eigen(A); if (e && e.vectors && e.im.every(v => v === 0)) { g.setLineDash([2, 5]); g.strokeStyle = C.ivory + '80'; e.vectors.forEach(v => seg([-v[0] * 2 * K, -v[1] * 2 * K], [v[0] * 2 * K, v[1] * 2 * K])); g.setLineDash([]); }
      g.strokeStyle = C.axis; g.setLineDash([3, 4]); g.beginPath(); g.arc(X(0), Y(0), s, 0, 7); g.stroke(); g.setLineDash([]);
      g.strokeStyle = C.brass2; g.lineWidth = 1.7; g.beginPath(); for (let i = 0; i <= 120; i++) { const t = i / 120 * 2 * Math.PI, q = ap(Math.cos(t), Math.sin(t)); i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1])); } g.stroke();
      const arrow = (q, col) => { g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2; seg([0, 0], q); const an = Math.atan2(-(q[1]), q[0]), px = X(q[0]), py = Y(q[1]); g.beginPath(); g.moveTo(px, py); g.lineTo(px - 9 * Math.cos(an - .4), py - 9 * Math.sin(an - .4)); g.lineTo(px - 9 * Math.cos(an + .4), py - 9 * Math.sin(an + .4)); g.closePath(); g.fill(); };
      arrow(ap(1, 0), C.teal); arrow(ap(0, 1), C.violet);
    });
    p.append(legend([[C.brass2, 'image of the unit circle'], [C.teal, 'where (1, 0) lands'], [C.violet, 'where (0, 1) lands'], [C.ivory + '80', 'eigenvector directions', 1]]));
    p.lastChild.style.margin = '10px 0 0';
  }
  p.append(stats(rows));
}
function renderOut(c) {
  const r = c.r, box = c.outEl, k = r.kind;
  c.kindEl.textContent = KIND[k] || ''; c.kindEl.dataset.k = k;
  c.rowEl.classList.toggle('note', k === 'note');
  if (k === 'param') { outParam(c, box); warnLine(c, box); return; }
  box._p = null; box.replaceChildren(); c._land = null;
  try {
    if (k === 'error') errBox(c, box);
    else if (k === 'value') outValue(c, box);
    else if (k === 'rv') outRV(c, box);
    else if (k === 'data') outData(c, box);
    else if (k === 'scatter') outScatter(c, box);
    else if (k === 'func1') outFunc1(c, box);
    else if (k === 'func2') { if (c.r.users.length && !c.ui.showLand) compactFn(c, box); else outLand(c, box); }
    else if (EXTRA[k]) EXTRA[k](c, box);
    else if (k === 'func') box.append(el('div', 'cap', `A function of ${r.value.params.length} variables. Call it with numbers, for example ${r.value.name}(${r.value.params.map((_, i) => i + 1).join(', ')}).`));
    else if (k === 'matrix') outMatrix(c, box);
    else if (k === 'posterior') outPost(c, box);
  } catch (e) { box.replaceChildren(el('div', 'err', e.message)); }
  warnLine(c, box);
}

/* ───────── notebook ───────── */
let raf = 0, timer = 0;
function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; refresh(); }); }
function refresh() {
  EV = E.evaluate(S.cells, S.seed); version++;
  S.cells.forEach((c, i) => { c.r = EV.results[i]; if (c.outEl) renderOut(c); });
  flush(); renderInspector(); if (S.mode === 'graph') renderGraph(); save();
}
function flush() { const p = pending; pending = []; p.forEach(f => f()); }
function select(id) { if (S.sel === id) return; S.sel = id; S.cells.forEach(c => c.rowEl && c.rowEl.classList.toggle('sel', c.id === id)); renderInspector(); if (S.mode === 'graph') renderGraph(); if (S.mode === 'present') { repaint(); presentNav(); } }
function repaint() { S.cells.forEach(c => c.outEl && c.outEl.querySelectorAll('canvas').forEach(cv => cv.paint && cv.paint())); }
function removeCell(c) { S.cells = S.cells.filter(x => x !== c); if (S.sel === c.id) S.sel = null; renderCells(); refresh(); }
function cellRow(c) {
  const inp = el('input', { class: 'src', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'Definition' }); inp.value = c.src;
  inp.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { c.src = inp.value; c.ui.range = null; refresh(); }, 220); });
  inp.addEventListener('focus', () => select(c.id)); attachAssist(inp);
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') { clearTimeout(timer); c.src = inp.value; c.ui.range = null; if (!c.src.trim()) { removeCell(c); $('#new').focus(); return; } refresh(); const i = S.cells.indexOf(c); (S.cells[i + 1] ? S.cells[i + 1].inp : $('#new')).focus(); }
    if (e.key === 'Backspace' && !inp.value && S.cells.length > 1) { e.preventDefault(); const i = S.cells.indexOf(c); removeCell(c); (S.cells[Math.max(0, i - 1)] || {}).inp?.focus(); }
  });
  c.inp = inp; c.kindEl = el('span', 'kind'); c.outEl = el('div', 'out');
  c.rowEl = el('div', { class: 'cell' + (S.sel === c.id ? ' sel' : ''), onpointerdown: () => select(c.id) }, el('div', 'row', inp, c.kindEl, el('button', { class: 'del', 'aria-label': 'Remove this line', onclick: e => { e.stopPropagation(); removeCell(c); } }, '×')), c.outEl);
  return c.rowEl;
}
function renderCells() { $('#cells').replaceChildren(...S.cells.map(cellRow)); $('#empty').hidden = S.cells.length > 0; }
function addCell(src, focus) { const c = mk(src); S.cells.push(c); $('#cells').append(cellRow(c)); $('#empty').hidden = true; refresh(); select(c.id); c.rowEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); if (focus) c.inp.focus(); }

/* ───────── inspector ───────── */
function renderInspector() {
  const box = $('#inspector'), c = S.cells.find(x => x.id === S.sel);
  if (!c || !c.r) { box.replaceChildren(el('div', 'ins', el('div', 'empty', 'Select any line to inspect its properties and what depends on it.'))); return; }
  const r = c.r, k = r.kind, rows = [], notes = [];
  const R = (a, b) => rows.push([a, typeof b === 'number' ? fmt(b, 5) : b]);
  try {
    if (k === 'rv') {
      const s = sumOf(r);
      if (r.prior) { const d = E.DIST[r.prior.dist]; notes.push(`${r.prior.dist}(${d.p.map((n, i) => `${n} = ${fmt(r.prior.params[i])}`).join(', ')}). The exact moments below come from the formula; the rest are estimates from ${E.N.toLocaleString()} draws.`); R('exact mean', d.m(r.prior.params)); R('exact variance', d.v(r.prior.params)); if (d.h) R('differential entropy', d.h(r.prior.params)); }
      else notes.push(`A derived random variable. All properties are estimates from ${E.N.toLocaleString()} draws.`);
      R('sample mean', s.mean); R('sample variance', s.var); R('standard deviation', s.sd); R('skewness', s.skew); R('excess kurtosis', s.kurt); R('minimum', s.min); R('lower quartile', s.q25); R('median', s.median); R('upper quartile', s.q75); R('maximum', s.max);
    } else if (k === 'data') { const s = sumOf(r); R('length', s.n); R('mean', s.mean); R('variance', s.var); R('standard deviation', s.sd); R('minimum', s.min); R('median', s.median); R('maximum', s.max); R('sum', s.mean * s.n); }
    else if (k === 'param') { R('value', r.value); R('slider range', `${fmt(c.ui.range[0])} to ${fmt(c.ui.range[1])}`); notes.push('Drag the slider, or add “in [low, high]” after the number to set its range. Everything that depends on this parameter updates as it moves.'); }
    else if (k === 'value') { R('value', +r.value.toPrecision(10)); if (r.se != null) { R('standard error', r.se); R('95% interval', `${fmt(r.value - 1.96 * r.se)} to ${fmt(r.value + 1.96 * r.se)}`); } if (r.stoch) notes.push('A Monte Carlo estimate. Press Resample to draw a fresh sample and see how much it moves.'); }
    else if (k === 'matrix') {
      const A = r.value; R('shape', `${A.r} × ${A.c}`); R('rank', E.rank(A));
      if (A.r === A.c) { R('determinant', E.lu(A)); R('trace', A.d.reduce((s, x, i) => s + x[i], 0)); R('symmetric', E.isSym(A) ? 'yes' : 'no'); const e = E.eigen(A); if (e) R('eigenvalues', e.re.map((v, i) => e.im[i] ? `${fmt(v, 4)} ${e.im[i] > 0 ? '+' : '−'} ${fmt(Math.abs(e.im[i]), 4)}i` : fmt(v, 4)).join(',  ')); else notes.push('The eigenvalue iteration did not converge for this matrix.'); if (e && E.isSym(A)) R('definiteness', e.re.every(v => v > 1e-12) ? 'positive definite' : e.re.every(v => v > -1e-12) ? 'positive semidefinite' : e.re.every(v => v < -1e-12) ? 'negative definite' : 'indefinite'); }
      const sv = E.singular(A); R('singular values', sv.map(v => fmt(v, 4)).join(',  ')); R('condition number', sv[sv.length - 1] > 1e-14 ? sv[0] / sv[sv.length - 1] : '∞'); R('Frobenius norm', Math.sqrt(A.d.reduce((s, x) => s + x.reduce((q, v) => q + v * v, 0), 0)));
    } else if (k === 'func1') {
      const v = c.ui.view || [-6, 6], a = analyse(r.value, v[0], v[1]);
      notes.push(`Computed numerically on the visible interval, ${fmt(v[0], 3)} to ${fmt(v[1], 3)}.`);
      R('integral', a.integral); R('roots', a.roots.length ? a.roots.map(x => fmt(x, 4)).join(',  ') : 'none found');
      a.crit.forEach(p => R(p.type, `${r.value.name}(${fmt(p.x, 4)}) = ${fmt(p.y, 4)}`)); if (!a.crit.length) R('critical points', 'none found');
    } else if (k === 'func2') {
      const L = c.ui.land, cc = ctx(), U = (x, y) => E.callFn(r.value, [x, y], cc), [x, y] = L.start, h = 1e-4, q = 1e-3, u0 = U(x, y);
      const gx = (U(x + h, y) - U(x - h, y)) / (2 * h), gy = (U(x, y + h) - U(x, y - h)) / (2 * h), hxx = (U(x + q, y) - 2 * u0 + U(x - q, y)) / (q * q), hyy = (U(x, y + q) - 2 * u0 + U(x, y - q)) / (q * q), hxy = (U(x + q, y + q) - U(x + q, y - q) - U(x - q, y + q) + U(x - q, y - q)) / (4 * q * q);
      const tr = hxx + hyy, ds = Math.sqrt(Math.max(0, tr * tr / 4 - (hxx * hyy - hxy * hxy))), l1 = tr / 2 + ds, l2 = tr / 2 - ds;
      notes.push('Local geometry at the starting point (the ring on the map).');
      R('starting point', `(${fmt(x, 3)}, ${fmt(y, 3)})`); R('value', u0); R('gradient', `(${fmt(gx, 3)}, ${fmt(gy, 3)})`); R('gradient norm', Math.hypot(gx, gy)); R('Hessian eigenvalues', `${fmt(l1, 3)},  ${fmt(l2, 3)}`); R('local curvature', l2 > 0 ? 'convex (bowl)' : l1 < 0 ? 'concave (dome)' : 'saddle-like');
    } else if (INS[k]) { INS[k](c, r, R, notes);
    } else if (k === 'scatter') { const { x, y } = r.value; R('correlation', E.cov(x, y) / Math.sqrt(E.variance(x) * E.variance(y))); R('covariance', E.cov(x, y)); R('draws', x.length); }
    else if (k === 'error') notes.push(r.error);
  } catch (e) { notes.push(e.message); }
  const link = d => el('button', { onclick: () => { select(d.id); const t = S.cells.find(x => x.id === d.id); if (t && S.mode === 'notebook') t.rowEl.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, d.name || d.src.trim());
  box.replaceChildren(el('div', 'ins',
    el('div', 'name', r.name || (k === 'posterior' ? `${r.post.names.join(', ')} | ${r.post.obs}` : c.src.trim() || 'Empty line')), el('div', 'sub', KIND[k] || ''),
    notes.map(n => el('p', null, n)),
    rows.length ? [el('h3', null, 'Properties'), el('dl', null, rows.flatMap(([a, b]) => [el('dt', null, a), el('dd', null, String(b))]))] : null,
    el('h3', null, 'Depends on'), r.deps.length ? el('div', 'links', r.deps.map(link)) : el('div', 'none', 'Nothing. This is a root of the graph.'),
    el('h3', null, 'Used by'), r.users.length ? el('div', 'links', r.users.map(link)) : el('div', 'none', 'Nothing yet.')));
}

/* ───────── dependency graph ───────── */
function renderGraph() {
  const box = $('#graph'), rs = EV.results.filter(r => r.kind !== 'empty' && r.kind !== 'note');
  if (!rs.length) { box.replaceChildren(el('div', 'gcap', 'Define a few objects and their dependencies appear here.')); return; }
  const cols = []; rs.forEach(r => { (cols[r.depth] = cols[r.depth] || []).push(r); });
  const label = r => { const s = r.name || r.src.trim(); return s.length > 22 ? s.slice(0, 21) + '…' : s; };
  const W = 190, H = 54, GX = 70, GY = 18, rowsMax = Math.max(...cols.map(c => c.length)), width = cols.length * W + (cols.length - 1) * GX + 4, height = rowsMax * H + (rowsMax - 1) * GY + 4, pos = new Map();
  cols.forEach((col, i) => { const off = (height - (col.length * H + (col.length - 1) * GY)) / 2; col.forEach((r, j) => pos.set(r, [2 + i * (W + GX), off + j * (H + GY)])); });
  const sel = EV.results.find(r => r.id === S.sel);
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let h = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  rs.forEach(r => r.deps.forEach(d => { const a = pos.get(d), b = pos.get(r); if (!a || !b) return; const x1 = a[0] + W, y1 = a[1] + H / 2, x2 = b[0], y2 = b[1] + H / 2, m = (x1 + x2) / 2; h += `<path class="e${sel && (r === sel || d === sel) ? ' hot' : ''}" d="M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}"/>`; }));
  rs.forEach(r => { const [x, y] = pos.get(r); h += `<g class="node${r === sel ? ' sel' : ''}" data-id="${r.id}" style="--k:${KCOL(r.kind)}" tabindex="0"><rect x="${x}" y="${y}" width="${W}" height="${H}" rx="12"/><text class="n" x="${x + 16}" y="${y + 23}">${esc(label(r))}</text><text class="k" x="${x + 16}" y="${y + 41}">${KIND[r.kind]}</text></g>`; });
  const wrap = el('div'); wrap.style.overflow = 'auto'; wrap.innerHTML = h + '</svg>';
  wrap.addEventListener('click', e => { const n = e.target.closest('.node'); if (n) select(+n.dataset.id); });
  wrap.addEventListener('dblclick', e => { const n = e.target.closest('.node'); if (n) { setMode('notebook'); const c = S.cells.find(x => x.id === +n.dataset.id); if (c) { c.rowEl.scrollIntoView({ block: 'center' }); c.inp.focus(); } } });
  box.replaceChildren(el('div', 'gcap', 'Change anything on the left and everything to its right follows. Double-click an object to edit it.'), wrap);
}

/* ───────── dialogs ───────── */
function sheet(title, text, body, actions) {
  const m = $('#modal'); m.hidden = false;
  m.replaceChildren(el('div', { class: 'sheet', role: 'dialog', 'aria-label': title }, el('h2', null, title), el('p', null, text), body, el('div', 'foot', actions, el('button', { class: 'btn', onclick: () => { m.hidden = true; } }, 'Close'))));
}
async function copy(text, done) { try { await navigator.clipboard.writeText(text); toast(done); } catch (e) { toast('Copying is blocked here. Select the text and copy it by hand.'); } }
function showPython() {
  const code = E.toPython(EV, S.title, S.seed), slug = S.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'sigma';
  sheet('Python', 'The same experiment in NumPy and SciPy, ready for Jupyter or Colab.', el('pre', null, code), [
    el('button', { class: 'btn', onclick: () => copy(code, 'Python copied') }, 'Copy code'),
    el('button', { class: 'btn gold', onclick: () => { const a = el('a', { href: URL.createObjectURL(new Blob([code], { type: 'text/x-python' })), download: slug + '.py' }); document.body.append(a); a.click(); a.remove(); } }, 'Download .py')]);
}
function showShare() {
  const base = siteUrl(), url = base + '#w=' + b64(JSON.stringify(pack()));
  const ta = el('textarea', { readonly: '', rows: 4 }); ta.value = url; ta.style.whiteSpace = 'pre-wrap'; ta.style.wordBreak = 'break-all';
  sheet('Share this workspace', 'The whole workspace is stored in the link itself. Whoever opens it gets their own copy; your version does not change.', ta, [el('button', { class: 'btn gold', onclick: () => copy(url, 'Link copied') }, 'Copy link')]);
}

