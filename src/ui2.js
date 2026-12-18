/* SIGMA interface, part two: new engines, views, themes, pages. Concatenated into the same scope as ui.js. */

/* ───────── site details: edit these for your own deployment ───────── */
const SITE = {
  title: 'SIGMA: Statistical Inference, Geometry, and Mathematical Analysis',
  authors: [['Bahman', 'Moraffah']],
  year: 2026,
  url: 'https://bmoraffa.github.io/sigma/',
  repo: 'https://github.com/bmoraffa/sigma',
  contact: 'https://github.com/bmoraffa/sigma/issues',
  manifold: 'https://bmoraffa.github.io/manifold/',
};
const siteUrl = () => /^https?:/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname) ? location.origin + location.pathname : SITE.url;

Object.assign(KIND, { note: '', dataset: 'dataset', net: 'neural network', attn: 'attention', pca: 'projection', sde: 'stochastic process', flow: 'phase portrait', sweep: 'sweep' });
TEMPLATES[6].cells.push('sweep(Var(X), w)');
TEMPLATES.push(
  { title: 'Regression with unknown noise', note: 'Three unknowns, sampled with adaptive Metropolis.', area: 'Bayesian statistics', cells: ['x = [-2, -1, 0, 1, 2, 3, 4, 5]', 'y = [-3.1, -0.8, 1.2, 2.9, 5.1, 7.0, 9.2, 10.8]', 'w ~ Normal(0, 5)', 'b ~ Normal(0, 5)', 's ~ HalfNormal(2)', 'y ~ Normal(w*x + b, s)'] },
  { title: 'A hierarchical model', note: 'A prior on a prior, inferred jointly.', area: 'Bayesian statistics', cells: ['mu ~ Normal(0, 3)', 'theta ~ Normal(mu, 1)', 'data = [2.0, 2.4, 1.6, 2.2]', 'data ~ Normal(theta, 1)'] },
  { title: 'A neural network learns a boundary', note: 'Train a small network and watch its decision surface form.', area: 'Deep learning', cells: ['D = moons(200)', 'net = mlp(D, [8, 8], tanh)'] },
  { title: 'Self-attention, step by step', note: 'Embeddings, similarity scores and attention weights for one sentence.', area: 'Language models', cells: ['W = embed("the cat sat on the mat", 8)', 'X = W + 0.5*pos(6, 8)', 'attention(X)', 'pca(X)'] },
  { title: 'Diffusion: destroy a distribution, then rebuild it', note: 'A forward noising SDE and its reverse-time process, with the exact score.', area: 'Generative AI', cells: ['beta = 2 in [0.5, 4]', 'T = 2', 'B ~ Bernoulli(0.5)', 'X0 ~ Normal(6*B - 3, 0.5)', 'f(x, t) = -0.5*beta*x', 'XT = sde(X0, f, sqrt(beta), T)', 'a(t) = exp(-0.5*beta*t)', 'v(t) = 0.25*a(t)^2 + 1 - a(t)^2', 'score(x, t) = (-x + 3*a(t)*tanh(3*a(t)*x / v(t))) / v(t)', 'r(y, s) = 0.5*beta*y + beta*score(y, T - s)', 'Z ~ Normal(0, 1)', 'Y = sde(Z, r, sqrt(beta), T, 400)'] },
  { title: 'A damped pendulum in phase space', note: 'A vector field, its trajectories and its fixed points.', area: 'Dynamics', cells: ['c = 0.3 in [0, 2]', 'u(x, y) = y', 'w(x, y) = -sin(x) - c*y', 'flow(u, w)'] },
  { title: 'A Markov chain settles down', note: 'Transition matrices, their powers and the stationary distribution.', area: 'Dynamics', cells: ['p = 0.3 in [0, 1]', 'q = 0.6 in [0, 1]', 'M = [[1 - p, p], [q, 1 - q]]', 'stationary(M)', 'M^20', 'eig(M)'] },
);
OBJECTS.push(['Dataset', 'D = moons(200)'], ['Neural network', 'net = mlp(D, [8, 8], tanh)'], ['Stochastic process', 'Xt = sde(0, 0, 1, 1)'], ['Sweep a parameter', 'sweep(Var(X), a)']);
SYNTAX.push(
  ['Joint and hierarchical models', 'Likelihood lines that share unknowns are combined into one posterior. Priors can depend on other unknowns. One or two unknowns are solved exactly on a grid; three or more are sampled with adaptive Metropolis (four chains, with R-hat).', ['mu ~ Normal(0, 3)', 'theta ~ Normal(mu, 1)', 'data ~ Normal(theta, s)']],
  ['Stochastic processes', 'sde(start, drift, diffusion, T) simulates dX = f dt + g dW with Euler–Maruyama. The drift is a number or f(x, t); the diffusion is a number, g(t) or g(x, t). The result is a random variable you can keep using.', ['f(x, t) = -x', 'Xt = sde(3, f, 1, 2)', 'Var(Xt)']],
  ['Neural networks', 'Build a two-class dataset, then a network on it. Train it from its card. Datasets: moons, circles, spiral, blobs, xor.', ['D = spiral(300)', 'net = mlp(D, [16, 16], relu)']],
  ['Attention and embeddings', 'embed turns a sentence into one vector per word; pos adds sinusoidal positions. attention(X) uses X as queries, keys and values, or pass your own projection matrices.', ['W = embed("time flies like an arrow", 8)', 'attention(W)', 'attention(W, randn(8, 4), randn(8, 4), randn(8, 4))', 'pca(W)   cosine(W)   softmax(W*W\')']],
  ['Dynamical systems', 'flow(u, v) draws the vector field dx/dt = u(x, y), dy/dt = v(x, y). Click to launch trajectories. stationary(M) gives the long-run distribution of a Markov chain.', ['u(x, y) = y', 'v(x, y) = -sin(x)', 'flow(u, v)']],
  ['Sweeps', 'Plot any single number as a slider parameter moves across its range. SIGMA re-runs the relevant part of the workspace at 25 values.', ['sweep(Var(X), w)', 'sweep(det(A), k)']],
);

/* ───────── small shared pieces ───────── */
function mkKnob(label, o) {
  const b = el('b', null, o.show(o.get())), s = el('input', { type: 'range', min: o.log ? 0 : o.lo, max: o.log ? 1 : o.hi, step: o.log ? .002 : (o.step || (o.hi - o.lo) / 400), 'aria-label': label });
  s.value = o.log ? Math.log(o.get() / o.lo) / Math.log(o.hi / o.lo) : o.get();
  s.addEventListener('input', () => { o.set(o.log ? o.lo * Math.pow(o.hi / o.lo, +s.value) : +s.value); b.textContent = o.show(o.get()); });
  return el('div', null, el('label', null, label, b), s);
}
function eqFrame(g, w, h, cx, cy, half, o) { const xh = half * (w - 58) / (h - 36); return frame(g, w, h, cx - xh, cx + xh, cy - half, cy + half, o); }
function redo(c) { renderOut(c); flush(); if (S.sel === c.id) renderInspector(); }
function compactFn(c, box) {
  const fn = c.r.value; c.kindEl.textContent = 'function';
  box.append(el('div', 'cap', `A function of ${fn.params.join(' and ')}, used by ${c.r.users.map(u => u.name || u.src.trim()).join(', ')}. `, el('button', { class: 'btn sm', onclick: () => { c.ui.showLand = true; redo(c); } }, 'Open as a landscape')));
}
function bounds2(X, n, padf) { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (let i = 0; i < n; i++) { x0 = Math.min(x0, X[2 * i]); x1 = Math.max(x1, X[2 * i]); y0 = Math.min(y0, X[2 * i + 1]); y1 = Math.max(y1, X[2 * i + 1]); } return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, half: Math.max(y1 - y0, (x1 - x0) * .6, 1e-6) / 2 * (1 + (padf || .2)) }; }
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const DARK = [10, 16, 26], GOLD = [236, 217, 166], BLUE = [143, 181, 224], TEAL = [127, 214, 197], ROSE = [234, 143, 138];
function miniHist(g, w, h, x, col, label) {
  const s = E.sorted(x); let a = E.qs(s, .003), b = E.qs(s, .997); if (!(b > a)) { a -= .5; b += .5; } const pad = (b - a) * .05; a -= pad; b += pad;
  const nb = Math.max(18, Math.min(60, Math.floor(w / 8))), bw = (b - a) / nb, cnt = new Float64Array(nb); for (let i = 0; i < x.length; i++) { const k = Math.floor((x[i] - a) / bw); if (k >= 0 && k < nb) cnt[k]++; }
  let mx = 0; for (let k = 0; k < nb; k++) { cnt[k] /= x.length * bw; if (cnt[k] > mx) mx = cnt[k]; }
  const f = frame(g, w, h, a, b, 0, mx * 1.14, { noY: 1, L: 10 }), gr = g.createLinearGradient(0, f.T, 0, f.T + f.ph); gr.addColorStop(0, col + 'cc'); gr.addColorStop(1, col + '33'); g.fillStyle = gr;
  for (let k = 0; k < nb; k++) { const X0 = f.X(a + k * bw), Y = f.Y(cnt[k]); g.fillRect(X0 + .5, Y, f.X(a + (k + 1) * bw) - X0 - 1, f.Y(0) - Y); }
  if (label) { g.fillStyle = C.ivory; g.textAlign = 'left'; g.textBaseline = 'top'; g.font = 'italic 500 17px "Cormorant Garamond", serif'; g.fillText(label, f.L + 6, f.T + 2); }
  return f;
}
/* a grid of coloured cells with row and column labels; signed → diverging colours */
function heatGrid(parent, rows, rl, cl, signed) {
  const nr = rows.length, nc = rows[0].length, lab = rl ? Math.min(90, 14 + 7.2 * Math.max(...rl.map(s => s.length))) : 8, bot = cl ? 26 : 6, H = Math.min(440, Math.max(90, nr * 44 + bot + 8));
  return canvas(parent, H, (g, w, h) => {
    const cell = Math.min((w - lab - 8) / nc, (h - bot - 8) / nr, 46), x0 = lab, y0 = 4; let mx = 1e-12; rows.forEach(r => r.forEach(v => { if (Math.abs(v) > mx) mx = Math.abs(v); }));
    g.font = '12px "Instrument Sans", system-ui, sans-serif';
    for (let i = 0; i < nr; i++) {
      if (rl) { g.fillStyle = C.tick; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(rl[i], x0 - 8, y0 + (i + .5) * cell); }
      for (let j = 0; j < nc; j++) {
        const v = rows[i][j], t = v / mx, col = signed ? mixc(DARK, t >= 0 ? GOLD : TEAL, Math.pow(Math.abs(t), .7)) : cmap(Math.pow(Math.max(0, t), .6));
        g.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`; const pad = cell > 14 ? 1.5 : .5; g.beginPath(); if (g.roundRect) g.roundRect(x0 + j * cell + pad, y0 + i * cell + pad, cell - 2 * pad, cell - 2 * pad, Math.min(5, cell / 6)); else g.rect(x0 + j * cell + pad, y0 + i * cell + pad, cell - 2 * pad, cell - 2 * pad); g.fill();
        if (cell >= 34 && nc <= 12) { g.fillStyle = Math.abs(t) > .55 ? '#0b111b' : 'rgba(236,230,215,.8)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '11px "Instrument Sans", system-ui, sans-serif'; g.fillText(Math.abs(v) < 10 ? v.toFixed(2).replace('-', '−') : fmt(v, 2), x0 + (j + .5) * cell, y0 + (i + .5) * cell + .5); g.font = '12px "Instrument Sans", system-ui, sans-serif'; }
      }
    }
    if (cl) { g.fillStyle = C.tick; g.textBaseline = 'top'; g.textAlign = 'center'; for (let j = 0; j < nc; j++) { const tx = cl[j]; if (cell >= 7.2 * tx.length * .8 || nc <= 8) g.fillText(tx.length * 6.6 > cell + 6 ? tx.slice(0, Math.max(1, Math.floor(cell / 6.6))) : tx, x0 + (j + .5) * cell, y0 + nr * cell + 6); } }
  });
}

/* ───────── 3D surface for landscapes ───────── */
function surface(g, w, h, L, fn, U) {
  const n = 46, M = n * n, key = [version, L.cx, L.cy, L.half].join();
  if (!L.surf || L.surf.key !== key) {
    const xs = new Float64Array(M), ys = new Float64Array(M);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { xs[j * n + i] = L.cx - L.half + 2 * L.half * i / (n - 1); ys[j * n + i] = L.cy - L.half + 2 * L.half * j / (n - 1); }
    let V; try { V = E.callFn(fn, [xs, ys], ctx()); if (typeof V === 'number') V = new Float64Array(M).fill(V); } catch (e) { V = null; }
    if (!V || !E.isArr(V)) { g.fillStyle = C.rose; g.fillText('This surface could not be evaluated', 14, 24); return; }
    const fin = Array.from(V).filter(isFinite).sort((a, b) => a - b), mn = fin[0], top = fin[Math.floor(.86 * (fin.length - 1))], span = (top - mn) || 1, Z = new Float64Array(M), T = new Float64Array(M);
    const idx = Array.from({ length: M }, (_, m) => m).filter(m => isFinite(V[m])).sort((a, b) => V[a] - V[b]); T.fill(1); idx.forEach((m, r) => { T[m] = Math.pow(r / (idx.length - 1 || 1), 1.5); });
    for (let m = 0; m < M; m++) Z[m] = isFinite(V[m]) ? Math.min(1, (V[m] - mn) / span) : 1;
    L.surf = { key, Z, T, mn, span };
  }
  const { Z, T, mn, span } = L.surf, yaw = L.yaw == null ? .65 : L.yaw, cs = Math.cos(yaw), sn = Math.sin(yaw), Sc = Math.min(w * .34, h * .58), cx = w / 2, cy = h * .6;
  const pr = (u, v, z) => { const xr = u * cs - v * sn, yr = u * sn + v * cs; return [cx + xr * Sc, cy + yr * Sc * .46 - (z - .3) * Sc * .78, yr]; };
  const P = new Array(M); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P[j * n + i] = pr(2 * i / (n - 1) - 1, 1 - 2 * j / (n - 1), Z[j * n + i]);
  const quads = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; quads.push([a, (P[a][2] + P[a + 1][2] + P[a + n][2] + P[a + n + 1][2]) / 4]); }
  quads.sort((p, q) => p[1] - q[1]); g.lineWidth = .5; g.lineJoin = 'round';
  g.fillStyle = '#0a101a'; g.beginPath(); if (g.roundRect) g.roundRect(0, 0, w, h, 10); else g.rect(0, 0, w, h); g.fill();
  for (const [a] of quads) {
    const p0 = P[a], p1 = P[a + 1], p2 = P[a + n + 1], p3 = P[a + n], t = (T[a] + T[a + 1] + T[a + n] + T[a + n + 1]) / 4, sh = Math.max(.62, Math.min(1.18, .92 + 5 * (Z[a] - Z[a + n + 1]))), c = cmap(t);
    g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.lineTo(p3[0], p3[1]); g.closePath();
    g.fillStyle = `rgb(${Math.min(255, c[0] * sh) | 0},${Math.min(255, c[1] * sh) | 0},${Math.min(255, c[2] * sh) | 0})`; g.fill(); g.strokeStyle = 'rgba(236,230,215,.07)'; g.stroke();
  }
  const at = (x, y) => { const u = (x - L.cx) / L.half, v = (y - L.cy) / L.half; if (Math.abs(u) > 1 || Math.abs(v) > 1) return null; return pr(u, v, Math.min(1, Math.max(0, (U(x, y) - mn) / span)) + .012); };
  for (const r of L.runs || []) {
    const m = Math.max(1, Math.min(r.pts.length, L.prog + 1)); g.beginPath(); let pen = false, last = null;
    for (let i = 0; i < m; i++) { const q = at(r.pts[i][0], r.pts[i][1]); if (!q) { pen = false; continue; } pen ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); pen = true; last = q; }
    g.strokeStyle = r.a.col + (r.a.mc ? '66' : 'ee'); g.lineWidth = r.a.mc ? .8 : 1.8; g.stroke();
    if (last) { g.beginPath(); g.arc(last[0], last[1], 4, 0, 7); g.fillStyle = r.a.col; g.fill(); }
  }
  const s0 = at(L.start[0], L.start[1]); if (s0) { g.beginPath(); g.arc(s0[0], s0[1], 7, 0, 7); g.strokeStyle = HI; g.lineWidth = 1.4; g.stroke(); }
}

/* ───────── posterior cards ───────── */
function outPost(c, box) {
  const r = c.r, P0 = r.post;
  if (r.primary && r.primary !== r) { box.append(el('div', 'cap', `Combined with “${r.primary.src.trim()}” into one joint posterior, shown at that line.`)); return; }
  if (P0.dim === 'mcmc') { outMCMC(c, box, P0); return; }
  const p = el('div', 'panel'); box.append(p);
  if (P0.dim === 1) {
    const tm = P0.single && P0.n > 1, at = k => { try { return E.posteriorAt(EV, r, k); } catch (e) { return P0; } };
    let P = tm && c.ui.k != null && c.ui.k < P0.n ? at(c.ui.k) : P0; const info = el('div');
    const wide = () => { if (!c.ui.tm || c.ui.tm.v !== version) { const a = at(1).axes[0]; c.ui.tm = { v: version, lo: a[0], hi: a[a.length - 1] }; } return c.ui.tm; };
    p.append(legend([[C.tick, 'prior', 1], [C.sky, 'likelihood (rescaled)'], [C.brass2, 'posterior']]));
    const cv = canvas(p, 260, (g, w, h) => {
      const xs = P.axes[0], s = P.stats[0], scrub = tm && P !== P0, lo = scrub ? Math.min(wide().lo, xs[0]) : xs[0], hi = scrub ? Math.max(wide().hi, xs[xs.length - 1]) : xs[xs.length - 1];
      let mx = 0; for (let i = 0; i < xs.length; i++) mx = Math.max(mx, P.post[i], P.n ? P.lik[i] : 0);
      const f = frame(g, w, h, lo, hi, 0, mx * 1.1); f.clip();
      const pr = EV.def.get(P.names[0]).prior; if (pr) { const px = new Float64Array(300), py = new Float64Array(300), d = E.DIST[pr.dist]; for (let i = 0; i < 300; i++) { px[i] = lo + (hi - lo) * i / 299; py[i] = Math.exp(E.logpdf(d, px[i], pr.params)); } line(g, f, px, py, C.tick, 1.3, [5, 4]); } else line(g, f, xs, P.prior, C.tick, 1.3, [5, 4]);
      if (P.n) line(g, f, xs, P.lik, C.sky, 1.3); area(g, f, xs, P.post, C.brass); line(g, f, xs, P.post, C.brass2, 2);
      g.strokeStyle = C.brass2; g.lineWidth = 2; g.beginPath(); g.moveTo(f.X(s.lo), f.Y(0) - 1); g.lineTo(f.X(s.hi), f.Y(0) - 1); g.stroke(); g.restore();
    });
    const fill = () => { const s = P.stats[0]; info.replaceChildren(stats([['posterior mean', s.mean], ['sd', s.sd], ['mode (MAP)', s.map], P.n ? ['maximum likelihood', P.mle[0]] : null, ['95% credible interval', `${fmt(s.lo)} to ${fmt(s.hi)}`], ['log evidence', P.logEvidence]]), el('div', 'cap', `Posterior of ${P.names[0]} given ${P.n} observation${P.n === 1 ? '' : 's'} of ${P.obs}.`)); };
    if (tm) { p.append(el('div', 'knobs one', mkKnob('observations used', { lo: 0, hi: P0.n, step: 1, get: () => c.ui.k == null ? P0.n : Math.min(c.ui.k, P0.n), set: v => { c.ui.k = v >= P0.n ? null : v; P = v >= P0.n ? P0 : at(v); cv.paint(); fill(); }, show: v => `${v} of ${P0.n}` }))); }
    p.append(info); fill(); return;
  }
  const P = P0, G = P.axes[0].length, [sx, sy] = P.stats;
  canvas(p, 340, (g, w, h) => {
    let mx = 0; for (let m = 0; m < P.post.length; m++) if (P.post[m] > mx) mx = P.post[m];
    const Tn = new Float64Array(G * G); for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) Tn[(G - 1 - i) * G + j] = P.post[i * G + j] / mx;
    const ax = P.axes[0], ay = P.axes[1], win = (s, a) => [Math.max(a[0], s.mean - 4.5 * s.sd), Math.min(a[G - 1], s.mean + 4.5 * s.sd)], [x0, x1] = win(sx, ax), [y0, y1] = win(sy, ay);
    const f = frame(g, w, h, x0, x1, y0, y1, { noGrid: 1 }); g.fillStyle = '#0a101a'; g.fillRect(f.L, f.T, f.pw, f.ph); f.clip();
    const X0 = f.X(ax[0]), X1 = f.X(ax[G - 1]), Y1 = f.Y(ay[G - 1]), Y0 = f.Y(ay[0]);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(heat(Tn.map(t => Math.pow(t, .7)), G, G), X0, Y1, X1 - X0, Y0 - Y1);
    g.strokeStyle = 'rgba(236,230,215,.3)'; g.lineWidth = .9; contours(g, Tn, G, G, [.05, .25, .5, .75], i => X0 + i / (G - 1) * (X1 - X0), j => Y1 + j / (G - 1) * (Y0 - Y1));
    const mxp = f.X(sx.mean), myp = f.Y(sy.mean); g.strokeStyle = HI; g.lineWidth = 1.4; g.beginPath(); g.moveTo(mxp - 6, myp); g.lineTo(mxp + 6, myp); g.moveTo(mxp, myp - 6); g.lineTo(mxp, myp + 6); g.stroke();
    g.restore(); g.fillStyle = '#9a9a92'; g.textAlign = 'right'; g.textBaseline = 'bottom'; g.font = 'italic 500 16px "Cormorant Garamond", serif'; g.fillText(P.names[0], w - f.R - 8, h - f.B - 6); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(P.names[1], f.L + 8, f.T + 6);
  });
  p.append(el('table', 't', el('tr', null, ['', 'mean', 'sd', 'mode (MAP)', 'max. likelihood', '95% credible interval'].map(t => el('th', null, t))),
    P.names.map((nm, k) => el('tr', null, [nm, fmt(P.stats[k].mean), fmt(P.stats[k].sd), fmt(P.stats[k].map), fmt(P.mle[k]), `${fmt(P.stats[k].lo)} to ${fmt(P.stats[k].hi)}`].map(t => el('td', null, t))))));
  p.append(stats([['posterior correlation', P.corr], ['log evidence', P.logEvidence], ['observations', P.n]]));
}
function outMCMC(c, box, P) {
  const p = el('div', 'panel'), grid = el('div', 'minis'); box.append(p); p.append(grid);
  P.names.forEach((nm, k) => { const d = el('div'); grid.append(d); canvas(d, 130, (g, w, h) => { miniHist(g, w, h, P.draws[k], C.teal, nm); }); });
  p.append(el('table', 't', el('tr', null, ['', 'mean', 'sd', '95% credible interval', 'R-hat', 'effective draws'].map(t => el('th', null, t))),
    P.names.map((nm, k) => el('tr', null, [nm, fmt(P.stats[k].mean), fmt(P.stats[k].sd), `${fmt(P.stats[k].lo)} to ${fmt(P.stats[k].hi)}`, P.rhat[k].toFixed(3), Math.round(P.ess[k]).toLocaleString()].map(t => el('td', null, t))))));
  const worst = Math.max(...P.rhat);
  p.append(stats([['acceptance', Math.round(P.accept * 100) + '%'], ['chains', `${P.chains} × ${P.perChain.toLocaleString()} draws`], ['observations', P.n]]));
  p.append(el('div', 'cap', `Joint posterior of ${P.names.length} unknowns, sampled with adaptive Metropolis after ${P.warmup.toLocaleString()} warm-up steps per chain. ` + (worst < 1.05 ? 'R-hat is close to 1, so the chains agree.' : 'R-hat is above 1.05 for at least one unknown: the chains have not fully mixed, so treat these numbers with care.')));
}

/* ───────── datasets, networks, attention, projections ───────── */
function drawPts(g, f, D, rad) { for (let i = 0; i < D.n; i++) { g.beginPath(); g.arc(f.X(D.X[2 * i]), f.Y(D.X[2 * i + 1]), rad, 0, 7); g.fillStyle = D.y[i] ? '#e6cf9a' : '#8fb5e0'; g.fill(); g.strokeStyle = '#0b111b'; g.lineWidth = 1; g.stroke(); } }
function outDataset(c, box) {
  const D = c.r.value, p = el('div', 'panel'), b = bounds2(D.X, D.n); box.append(p);
  p.append(legend([['#8fb5e0', 'class 0'], ['#e6cf9a', 'class 1']]));
  canvas(p, 280, (g, w, h) => { const f = eqFrame(g, w, h, b.cx, b.cy, b.half, { noGrid: 1 }); g.fillStyle = '#0a101a'; g.fillRect(f.L, f.T, f.pw, f.ph); f.clip(); drawPts(g, f, D, 3.2); g.restore(); });
  p.append(stats([['points', D.n], ['generator', D.name], ['noise', D.noise]]));
}
function outNet(c, box) {
  const v = c.r.value, D = v.data, sizes = [2, ...v.hidden, 1], sig = [D.name, D.n, D.noise, S.seed, v.hidden.join(), v.act].join('|'), old = c.ui.net;
  const st = old && old.sig === sig ? old : (c.ui.net = { sig, net: E.NN.init(sizes, v.act, E.hash(sig)), hist: [], last: null, lr: (old && old.lr) || .03, run: false, loop: false });
  const p = el('div', 'panel'), duo = el('div', 'duo'), A = el('div'), B = el('div'), info = el('div'), b = bounds2(D.X, D.n, .35); box.append(p); p.append(duo); duo.append(A, B);
  const nPar = sizes.slice(1).reduce((s, n, i) => s + n * sizes[i] + n, 0);
  const map = canvas(A, 330, (g, w, h) => {
    const f = eqFrame(g, w, h, b.cx, b.cy, b.half, { noGrid: 1 }), n = 64, Pm = new Float64Array(n * n), oc = document.createElement('canvas'); oc.width = oc.height = n; const og = oc.getContext('2d'), im = og.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const pv = E.NN.forward(st.net, f.ix(f.L + (i + .5) / n * f.pw), f.iy(f.T + (j + .5) / n * f.ph)), m = j * n + i, col = mixc(DARK, pv > .5 ? GOLD : BLUE, .1 + .5 * Math.abs(pv - .5) * 2); Pm[m] = pv; im.data[4 * m] = col[0]; im.data[4 * m + 1] = col[1]; im.data[4 * m + 2] = col[2]; im.data[4 * m + 3] = 255; }
    og.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(oc, f.L, f.T, f.pw, f.ph); f.clip();
    g.strokeStyle = HI; g.lineWidth = 1.3; contours(g, Pm, n, n, [.5], i => f.L + (i + .5) / n * f.pw, j => f.T + (j + .5) / n * f.ph); drawPts(g, f, D, 3); g.restore();
  });
  const loss = canvas(B, 150, (g, w, h) => {
    const H = st.hist, n = Math.max(60, H.length), mx = Math.max(.75, ...H.slice(0, 5)), f = frame(g, w, h, 0, n, 0, mx); f.clip(); if (H.length > 1) { const st2 = Math.max(1, Math.floor(H.length / 500)), xs = [], ys = []; for (let i = 0; i < H.length; i += st2) { xs.push(i); ys.push(H[i]); } xs.push(H.length - 1); ys.push(H[H.length - 1]); line(g, f, xs, ys, C.brass2, 1.7); } g.restore();
    g.fillStyle = C.tick; g.textAlign = 'right'; g.textBaseline = 'top'; g.font = 'italic 500 16px "Cormorant Garamond", serif'; g.fillText('training loss by epoch', w - 16, 12);
  });
  const arch = canvas(B, 172, (g, w, h) => {
    const Lr = sizes.length, cap = 12, shown = sizes.map(n => Math.min(n, cap)), X = l => 26 + l * (w - 52) / (Lr - 1), Y = (l, i) => h / 2 + (i - (shown[l] - 1) / 2) * Math.min(22, (h - 30) / shown[l]);
    for (let l = 0; l < Lr - 1; l++) { const W = st.net.W[l], fi = sizes[l]; let mx = 1e-9; for (const q of W) if (Math.abs(q) > mx) mx = Math.abs(q); for (let o = 0; o < shown[l + 1]; o++) for (let i = 0; i < shown[l]; i++) { const q = W[o * fi + i] / mx; g.strokeStyle = (q > 0 ? C.teal : C.rose) + Math.round(40 + 190 * Math.min(1, Math.abs(q))).toString(16).padStart(2, '0'); g.lineWidth = .4 + 2.2 * Math.abs(q); g.beginPath(); g.moveTo(X(l), Y(l, i)); g.lineTo(X(l + 1), Y(l + 1, o)); g.stroke(); } }
    for (let l = 0; l < Lr; l++) for (let i = 0; i < shown[l]; i++) { g.beginPath(); g.arc(X(l), Y(l, i), 5, 0, 7); g.fillStyle = C.bg; g.fill(); g.strokeStyle = C.axis; g.lineWidth = 1.2; g.stroke(); }
    g.fillStyle = C.tick; g.font = '11px "Instrument Sans", system-ui, sans-serif'; g.textBaseline = 'bottom'; g.textAlign = 'left'; g.fillText('inputs x, y', 8, h - 2); g.textAlign = 'right'; g.fillText('P(class 1)', w - 8, h - 2);
  });
  const fill = () => info.replaceChildren(stats([['epoch', st.hist.length], ['loss', st.last ? st.last.loss : '—'], ['accuracy', st.last ? Math.round(st.last.acc * 100) + '%' : '—'], ['parameters', nPar], ['activation', v.act]]));
  const paint = () => { map.paint(); loss.paint(); arch.paint(); fill(); if (S.sel === c.id) renderInspector(); };
  const train = k => { for (let i = 0; i < k; i++) { st.last = E.NN.step(st.net, D, st.lr); st.hist.push(st.last.loss); } };
  c._net = () => { paint(); runBtn.textContent = st.run ? 'Pause' : 'Train'; };
  const loop = () => { if (!st.run || !S.cells.includes(c) || c.ui.net !== st || st.hist.length >= 20000) { st.run = false; st.loop = false; if (c._net) c._net(); return; } train(6); if (c._net) c._net(); requestAnimationFrame(loop); };
  const runBtn = el('button', { class: 'btn sm gold', onclick: () => { st.run = !st.run; runBtn.textContent = st.run ? 'Pause' : 'Train'; if (st.run && !st.loop) { st.loop = true; requestAnimationFrame(loop); } } }, st.run ? 'Pause' : 'Train');
  p.append(el('div', 'knobs one', mkKnob('learning rate', { log: 1, lo: .001, hi: .3, get: () => st.lr, set: x => { st.lr = x; }, show: x => fmt(x, 2) })));
  p.append(el('div', 'tools', runBtn, el('button', { class: 'btn sm', onclick: () => { train(1); paint(); } }, 'One epoch'), el('button', { class: 'btn sm', onclick: () => { st.run = false; c.ui.net = { sig: '', lr: st.lr }; redo(c); } }, 'Start over'), el('span', 'sp'), legend([[C.teal, 'positive weight'], [C.rose, 'negative weight']])));
  p.lastChild.style.margin = '14px 0 0'; p.append(info); fill();
}
function attnWeights(v, u) {
  const n = v.scores.r, W = [], O = [];
  for (let i = 0; i < n; i++) { const row = Array.from(v.scores.d[i], (s, j) => u.mask && j > i ? -Infinity : s / u.temp), mx = Math.max(...row), e = row.map(x => Math.exp(x - mx)), z = e.reduce((a, b) => a + b, 0); W.push(e.map(x => x / z)); O.push(Array.from({ length: v.V.c }, (_, k) => W[i].reduce((s, wt, j) => s + wt * v.V.d[j][k], 0))); }
  return { W, O };
}
function outAttn(c, box) {
  const v = c.r.value, u = c.ui.attn || (c.ui.attn = { mask: false, temp: 1, view: 'weights' }), p = el('div', 'panel'), host = el('div'), cap = el('div', 'cap'); box.append(p);
  const draw = () => {
    const { W, O } = attnWeights(v, u); host.replaceChildren();
    if (u.view === 'weights') heatGrid(host, W, v.labels, v.labels, false); else if (u.view === 'scores') heatGrid(host, v.scores.d.map(r => Array.from(r)), v.labels, v.labels, true); else heatGrid(host, O, v.labels, null, true);
    cap.textContent = u.view === 'weights' ? `Each row shows how one word (left) divides its attention over all the words (bottom). Rows sum to 1.` : u.view === 'scores' ? `Similarity scores: query · key / √${v.dk}, before the softmax.` : `The output: each word's new vector, a weighted average of the value vectors.`;
    flush();
  };
  const views = [['weights', 'attention weights'], ['scores', 'raw scores'], ['output', 'output vectors']].map(([id, name]) => { const b = el('button', { class: 'chip plain', 'aria-pressed': u.view === id, onclick: () => { u.view = id; views.forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); } }, name); return b; });
  const mask = el('button', { class: 'chip', 'aria-pressed': u.mask, style: `--c:${C.rose}`, onclick: () => { u.mask = !u.mask; mask.setAttribute('aria-pressed', u.mask); draw(); if (S.sel === c.id) renderInspector(); } }, 'causal mask');
  p.append(el('div', 'tools', views, el('span', 'sp'), mask), host, el('div', 'knobs one', mkKnob('temperature', { log: 1, lo: .1, hi: 5, get: () => u.temp, set: x => { u.temp = x; draw(); }, show: x => fmt(x, 2) })), cap);
  draw();
}
function outPCA(c, box) {
  const v = c.r.value, p = el('div', 'panel'), X = new Float64Array(2 * v.n); v.pts.forEach((q, i) => { X[2 * i] = q[0]; X[2 * i + 1] = q[1]; }); const b = bounds2(X, v.n, .35); box.append(p);
  canvas(p, 300, (g, w, h) => {
    const f = eqFrame(g, w, h, b.cx, b.cy, b.half); f.clip();
    v.pts.forEach((q, i) => { g.beginPath(); g.arc(f.X(q[0]), f.Y(q[1]), v.labels ? 4.5 : 3, 0, 7); g.fillStyle = v.cls ? (v.cls[i] ? C.brass2 : C.sky) : C.sky; g.fill(); g.strokeStyle = C.bg; g.lineWidth = 1; g.stroke(); });
    if (v.labels && v.n <= 40) { g.fillStyle = C.ivory; g.font = '12.5px "Instrument Sans", system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; v.pts.forEach((q, i) => g.fillText(v.labels[i], f.X(q[0]) + 8, f.Y(q[1]) - 1)); }
    g.restore();
  });
  p.append(stats([['first component', Math.round(v.explained[0] * 1000) / 10 + '% of variance'], ['second component', Math.round(v.explained[1] * 1000) / 10 + '%'], ['original dimension', v.d], ['points', v.n]]));
}

/* ───────── stochastic processes ───────── */
function outSDE(c, box) {
  const x = c.r.value, sd = x.sde, p = el('div', 'panel'), u = c.ui.sde || (c.ui.sde = { ti: null }), info = el('div'); box.append(p);
  if (!sd.rng) { let lo = Infinity, hi = -Infinity; sd.snaps.forEach(sn => { const s = E.sorted(sn); lo = Math.min(lo, E.qs(s, .004)); hi = Math.max(hi, E.qs(s, .996)); }); if (!(hi > lo)) { lo -= 1; hi += 1; } const pad = (hi - lo) * .06; sd.rng = [lo - pad, hi + pad]; }
  const [lo, hi] = sd.rng, ns = sd.snaps.length, ti = () => u.ti == null ? ns - 1 : Math.min(u.ti, ns - 1);
  p.append(legend([[HI + '99', `${sd.paths.length} sample paths`], [C.brass2, 'density over time (brighter is denser)']]));
  const top = canvas(p, 300, (g, w, h) => {
    const f = frame(g, w, h, 0, sd.T, lo, hi, { noGrid: 1 }), ny = 96, Tn = new Float64Array(ns * ny);
    for (let k = 0; k < ns; k++) { const cnt = new Float64Array(ny), sn = sd.snaps[k]; let mx = 0; for (let i = 0; i < sn.length; i++) { const b = Math.floor((hi - sn[i]) / (hi - lo) * ny); if (b >= 0 && b < ny) cnt[b]++; } for (let b = 0; b < ny; b++) if (cnt[b] > mx) mx = cnt[b]; for (let b = 0; b < ny; b++) Tn[b * ns + k] = Math.pow(cnt[b] / (mx || 1), .6); }
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(heat(Tn, ns, ny), f.L, f.T, f.pw, f.ph); f.clip();
    g.strokeStyle = 'rgba(236,230,215,.26)'; g.lineWidth = .7; const st = Math.max(1, Math.floor(sd.steps / 300));
    for (const pa of sd.paths) { g.beginPath(); for (let k = 0; k <= sd.steps; k += st) { const X = f.X(k / sd.steps * sd.T), Y = f.Y(pa[k]); k ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); }
    const X = f.X(sd.times[ti()]); g.strokeStyle = '#e6cf9a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(X, f.T); g.lineTo(X, f.T + f.ph); g.stroke(); g.restore();
  });
  const bot = canvas(p, 140, (g, w, h) => { miniHistFixed(g, w, h, sd.snaps[ti()], lo, hi); });
  const fill = () => { const sn = sd.snaps[ti()], s = E.summary(x); info.replaceChildren(stats([[`mean at t = ${fmt(sd.times[ti()], 3)}`, E.mean(sn)], ['sd', Math.sqrt(E.variance(sn))], [`mean at the end, t = ${fmt(sd.T, 3)}`, s.mean], ['sd', s.sd]]), el('div', 'cap', `Euler–Maruyama with ${sd.steps} steps and ${E.N.toLocaleString()} particles. Move the time slider to travel through the process.`)); };
  p.append(el('div', 'knobs one', mkKnob('time', { lo: 0, hi: ns - 1, step: 1, get: ti, set: k => { u.ti = k >= ns - 1 ? null : k; top.paint(); bot.paint(); fill(); }, show: k => 't = ' + fmt(sd.times[k], 3) })), info); fill();
}
function miniHistFixed(g, w, h, x, a, b) {
  const nb = Math.max(24, Math.min(90, Math.floor(w / 9))), bw = (b - a) / nb, cnt = new Float64Array(nb); for (let i = 0; i < x.length; i++) { const k = Math.floor((x[i] - a) / bw); if (k >= 0 && k < nb) cnt[k]++; }
  let mx = 0; for (let k = 0; k < nb; k++) { cnt[k] /= x.length * bw; if (cnt[k] > mx) mx = cnt[k]; }
  const f = frame(g, w, h, a, b, 0, mx * 1.14), gr = g.createLinearGradient(0, f.T, 0, f.T + f.ph); gr.addColorStop(0, C.teal + 'cc'); gr.addColorStop(1, C.teal + '33'); g.fillStyle = gr;
  for (let k = 0; k < nb; k++) { const X0 = f.X(a + k * bw), Y = f.Y(cnt[k]); g.fillRect(X0 + .5, Y, f.X(a + (k + 1) * bw) - X0 - 1, f.Y(0) - Y); }
}

/* ───────── phase portraits ───────── */
function flowTools(v) {
  const cc = ctx(), F = (x, y) => [E.callFn(v.fx, [x, y], cc), E.callFn(v.fy, [x, y], cc)];
  const traj = (x, y, n, dt) => { const pts = [[x, y]]; for (let k = 0; k < n; k++) { const k1 = F(x, y), k2 = F(x + dt / 2 * k1[0], y + dt / 2 * k1[1]), k3 = F(x + dt / 2 * k2[0], y + dt / 2 * k2[1]), k4 = F(x + dt * k3[0], y + dt * k3[1]); x += dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); y += dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]); if (!isFinite(x) || !isFinite(y) || Math.abs(x) > 1e3 || Math.abs(y) > 1e3) break; pts.push([x, y]); } return pts; };
  const jac = (x, y) => { const h = 1e-5, a = F(x + h, y), b = F(x - h, y), cU = F(x, y + h), d = F(x, y - h); return [[(a[0] - b[0]) / (2 * h), (cU[0] - d[0]) / (2 * h)], [(a[1] - b[1]) / (2 * h), (cU[1] - d[1]) / (2 * h)]]; };
  const fixed = (x, y) => { for (let i = 0; i < 60; i++) { const f = F(x, y), J = jac(x, y), det = J[0][0] * J[1][1] - J[0][1] * J[1][0]; if (Math.abs(det) < 1e-12) return null; const dx = (J[1][1] * f[0] - J[0][1] * f[1]) / det, dy = (J[0][0] * f[1] - J[1][0] * f[0]) / det; x -= dx; y -= dy; if (!isFinite(x + y)) return null; if (Math.hypot(dx, dy) < 1e-11) return [x, y]; } return Math.hypot(...F(x, y)) < 1e-7 ? [x, y] : null; };
  return { F, traj, jac, fixed };
}
function outFlow(c, box) {
  const v = c.r.value, p = el('div', 'panel'); box.append(p);
  const u = c.ui.flow || (c.ui.flow = { cx: 0, cy: 0, half: 3.2, starts: [[2.6, 0], [1.4, 1.6], [-2.2, 1.2], [-1, -2.4], [.6, -1.2], [-3.4, 2.6], [3.6, -2.4], [0, 2.9]] });
  let fr = null;
  const cv = canvas(p, 400, (g, w, h) => {
    const f = fr = eqFrame(g, w, h, u.cx, u.cy, u.half), T = flowTools(v), nx = Math.max(8, Math.floor(f.pw / 34)), ny = Math.max(6, Math.floor(f.ph / 34)), M = nx * ny, xs = new Float64Array(M), ys = new Float64Array(M);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { xs[j * nx + i] = f.ix(f.L + (i + .5) / nx * f.pw); ys[j * nx + i] = f.iy(f.T + (j + .5) / ny * f.ph); }
    let U, V; try { const cc = ctx(), bro = q => typeof q === 'number' ? new Float64Array(M).fill(q) : q; U = bro(E.callFn(v.fx, [xs, ys], cc)); V = bro(E.callFn(v.fy, [xs, ys], cc)); } catch (e) { g.fillStyle = C.rose; g.fillText(e.message, f.L + 10, f.T + 20); return; }
    let mx = 1e-12; for (let m = 0; m < M; m++) { const sp = Math.hypot(U[m], V[m]); if (isFinite(sp) && sp > mx) mx = sp; }
    f.clip(); g.lineCap = 'round';
    for (let m = 0; m < M; m++) { const sp = Math.hypot(U[m], V[m]); if (!isFinite(sp) || sp === 0) continue; const X = f.X(xs[m]), Y = f.Y(ys[m]), dx = U[m] / sp * 9, dy = -V[m] / sp * 9; g.strokeStyle = C.violet + Math.round(50 + 200 * Math.pow(sp / mx, .45)).toString(16).padStart(2, '0'); g.lineWidth = 1.2; g.beginPath(); g.moveTo(X - dx, Y - dy); g.lineTo(X + dx, Y + dy); g.stroke(); g.beginPath(); g.arc(X + dx, Y + dy, 1.7, 0, 7); g.fillStyle = g.strokeStyle; g.fill(); }
    for (const s0 of u.starts) { const pts = T.traj(s0[0], s0[1], 1500, .03); g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(f.X(q[0]), f.Y(q[1])) : g.moveTo(f.X(q[0]), f.Y(q[1]))); g.strokeStyle = C.brass2; g.lineWidth = 1.4; g.lineJoin = 'round'; g.stroke(); g.beginPath(); g.arc(f.X(s0[0]), f.Y(s0[1]), 3.5, 0, 7); g.fillStyle = C.bg; g.fill(); g.stroke(); }
    g.restore();
  });
  cv.style.cursor = 'crosshair';
  cv.addEventListener('click', e => { if (!fr || e.offsetX < fr.L || e.offsetY > fr.T + fr.ph) return; u.starts.push([fr.ix(e.offsetX), fr.iy(e.offsetY)]); if (u.starts.length > 24) u.starts.shift(); u.last = u.starts[u.starts.length - 1]; cv.paint(); if (S.sel === c.id) renderInspector(); });
  const zoom = k => { u.half *= k; cv.paint(); };
  p.append(el('div', 'tools', el('button', { class: 'btn sm', onclick: () => { u.starts = []; cv.paint(); } }, 'Clear trajectories'), el('span', 'sp'), el('button', { class: 'btn sm', onclick: () => zoom(1.4), 'aria-label': 'Zoom out' }, '−'), el('button', { class: 'btn sm', onclick: () => zoom(1 / 1.4), 'aria-label': 'Zoom in' }, '+')));
  p.lastChild.style.margin = '12px 0 0';
  p.append(el('div', 'cap', `dx/dt = ${v.fx.name}(x, y), dy/dt = ${v.fy.name}(x, y). Click anywhere to launch a trajectory; select this line to classify the nearest fixed point.`));
}

/* ───────── sweeps ───────── */
function outSweep(c, box) {
  const r = c.r, pc = S.cells.find(x => x.r && x.r.name === r.sweep.param), range = (pc && pc.ui.range) || [0, 1], anc = new Set();
  const walk = x => x.deps.forEach(d => { if (!anc.has(d)) { anc.add(d); walk(d); } }); walk(r);
  const sig = [r.src, S.seed, range.join(), ...[...anc].filter(d => d.name !== r.sweep.param).map(d => d.src)].join('\n'), p = el('div', 'panel'); box.append(p);
  if (!c.ui.sweep || c.ui.sweep.sig !== sig) {
    p.append(el('div', 'cap', 'Running the workspace at 25 values of ' + r.sweep.param + '…'));
    clearTimeout(c.ui.sweepT); c.ui.sweepT = setTimeout(() => { if (!S.cells.includes(c) || c.r !== r) return; try { c.ui.sweep = { sig, res: E.runSweep(S.cells, EV, r, range, 25) }; } catch (e) { c.ui.sweep = { sig, res: { error: e.message, xs: [], ys: [] } }; } redo(c); }, 60);
    return;
  }
  const R = c.ui.sweep.res; if (R.error) { p.append(el('div', 'err', R.error)); return; }
  canvas(p, 240, (g, w, h) => {
    const fin = R.ys.filter(isFinite); let lo = Math.min(...fin), hi = Math.max(...fin); const pad = (hi - lo) * .12 || Math.abs(hi) * .1 || 1; lo -= pad; hi += pad;
    const f = frame(g, w, h, R.xs[0], R.xs[R.xs.length - 1], lo, hi); f.clip(); line(g, f, R.xs, R.ys, C.brass2, 1.8);
    R.xs.forEach((x, i) => { if (isFinite(R.ys[i])) { g.beginPath(); g.arc(f.X(x), f.Y(R.ys[i]), 2.6, 0, 7); g.fillStyle = C.brass2; g.fill(); } });
    if (pc) { const X = f.X(pc.r.value); g.setLineDash([3, 4]); g.strokeStyle = C.axis; g.lineWidth = 1; g.beginPath(); g.moveTo(X, f.T); g.lineTo(X, f.T + f.ph); g.stroke(); g.setLineDash([]); }
    g.restore();
  });
  p.append(el('div', 'cap', `${R.expr} as ${R.param} moves from ${fmt(range[0])} to ${fmt(range[1])}. The dashed line marks the slider's current value.`));
}
const EXTRA = { note(c, box) { box.append(el('div', { class: 'notetext', onclick: () => c.inp.focus() }, c.r.st.text)); }, dataset: outDataset, net: outNet, attn: outAttn, pca: outPCA, sde: outSDE, flow: outFlow, sweep: outSweep };

/* ───────── inspector additions ───────── */
const INS = {
  posterior(c, r, R, notes) {
    const P = r.post;
    if (P.dim === 'mcmc') { notes.push(`Three or more unknowns are sampled rather than gridded: adaptive Metropolis, ${P.chains} chains of ${P.perChain.toLocaleString()} draws after warm-up. R-hat near 1 means the chains agree.`); P.names.forEach((nm, i) => { const s = P.stats[i]; R(nm + ': mean', s.mean); R(nm + ': sd', s.sd); R(nm + ': 95% interval', `${fmt(s.lo)} to ${fmt(s.hi)}`); R(nm + ': R-hat', P.rhat[i].toFixed(3)); }); for (let i = 0; i < P.names.length; i++) for (let j = i + 1; j < P.names.length; j++) R(`corr(${P.names[i]}, ${P.names[j]})`, P.corr[i][j]); R('acceptance rate', Math.round(P.accept * 100) + '%'); R('observations', P.n); return; }
    notes.push(`Computed exactly on a ${P.dim === 1 ? '1,200-point' : '120 × 120'} grid: prior × likelihood, normalised. No sampling is involved.`);
    P.names.forEach((nm, i) => { const s = P.stats[i], pre = P.dim === 2 ? nm + ': ' : ''; R(pre + 'mean', s.mean); R(pre + 'median', s.median); R(pre + 'sd', s.sd); R(pre + 'mode (MAP)', s.map); R(pre + 'max. likelihood', P.mle[i]); R(pre + '95% interval', `${fmt(s.lo)} to ${fmt(s.hi)}`); });
    if (P.dim === 2) R('correlation', P.corr); R('log evidence', P.logEvidence); R('observations', P.n); if (P.covs.length) R('covariates', P.covs.join(', '));
    if (r.group && r.group.length > 1) notes.push(`${r.group.length} likelihood lines share these unknowns and are combined here.`);
  },
  dataset(c, r, R) { const D = r.value; let n1 = 0; for (const t of D.y) n1 += t; R('points', D.n); R('class 0', D.n - n1); R('class 1', n1); R('noise', D.noise); },
  net(c, r, R, notes) {
    const v = r.value, st = c.ui.net; notes.push('A fully connected network trained with Adam on the binary cross-entropy. The map shows P(class 1); the line is the decision boundary.');
    R('layers', [2, ...v.hidden, 1].join(' → ')); R('activation', v.act); if (!st || !st.net) return; R('epochs', st.hist.length); if (st.last) { R('loss', st.last.loss); R('accuracy', Math.round(st.last.acc * 1000) / 10 + '%'); }
    st.net.W.forEach((W, l) => { R(`layer ${l + 1} weight norm`, Math.sqrt(W.reduce((s, q) => s + q * q, 0))); if (st.last) R(`layer ${l + 1} gradient norm`, st.last.gnorm[l]); });
  },
  attn(c, r, R, notes) {
    const v = r.value, u = c.ui.attn || { mask: false, temp: 1 }, { W } = attnWeights(v, u); notes.push('Scaled dot-product attention: softmax(Q Kᵀ / √d) V. Entropy measures how spread out each word\'s attention is (0 means it looks at a single word).');
    R('tokens', v.labels.length); R('key dimension', v.dk); R('value dimension', v.V.c); W.forEach((row, i) => R(`entropy of “${v.labels[i]}”`, -row.reduce((s, q) => s + (q > 0 ? q * Math.log(q) : 0), 0)));
  },
  pca(c, r, R, notes) { const v = r.value; notes.push('Points projected onto the two directions of greatest variance.'); v.explained.slice(0, 6).forEach((e, i) => R(`component ${i + 1}`, Math.round(e * 1000) / 10 + '% of variance')); R('original dimension', v.d); R('points', v.n); },
  sde(c, r, R, notes) { const s = sumOf(r), sd = r.value.sde; notes.push(`The process at its end time, t = ${fmt(sd.T)}, as a random variable. Use it in any expression, such as Var(${r.name || 'X'}).`); R('time steps', sd.steps); R('step size', sd.T / sd.steps); R('mean', s.mean); R('variance', s.var); R('standard deviation', s.sd); R('skewness', s.skew); R('excess kurtosis', s.kurt); R('median', s.median); R('central 95%', `${fmt(s.q025)} to ${fmt(s.q975)}`); },
  flow(c, r, R, notes) {
    const T = flowTools(r.value), u = c.ui.flow || {}, s0 = u.last || [0.1, 0.1], fp = T.fixed(s0[0], s0[1]);
    if (!fp) { notes.push('No fixed point was found near the last point you clicked.'); return; }
    const J = T.jac(fp[0], fp[1]), tr = J[0][0] + J[1][1], det = J[0][0] * J[1][1] - J[0][1] * J[1][0], disc = tr * tr / 4 - det;
    notes.push('The fixed point nearest the last point you clicked, classified by the eigenvalues of the Jacobian there.');
    const z0 = q => Math.abs(q) < 1e-9 ? 0 : q; R('fixed point', `(${fmt(z0(fp[0]), 4)}, ${fmt(z0(fp[1]), 4)})`); R('trace', tr); R('determinant', det);
    R('eigenvalues', disc < 0 ? `${fmt(tr / 2, 4)} ± ${fmt(Math.sqrt(-disc), 4)}i` : `${fmt(tr / 2 + Math.sqrt(disc), 4)},  ${fmt(tr / 2 - Math.sqrt(disc), 4)}`);
    R('type', det < -1e-9 ? 'saddle' : Math.abs(det) <= 1e-9 ? 'degenerate' : disc < 0 ? (Math.abs(tr) < 1e-7 ? 'centre' : tr < 0 ? 'stable spiral' : 'unstable spiral') : tr < 0 ? 'stable node' : 'unstable node');
  },
  sweep(c, r, R, notes) { const res = c.ui.sweep && c.ui.sweep.res; notes.push('Each point is a full re-run of the lines this quantity depends on, with the parameter fixed at that value.'); if (!res || res.error) return; const fin = res.ys.filter(isFinite); R('parameter', res.param); R('values tried', res.xs.length); R('minimum', Math.min(...fin)); R('at', res.xs[res.ys.indexOf(Math.min(...fin))]); R('maximum', Math.max(...fin)); R('at ', res.xs[res.ys.indexOf(Math.max(...fin))]); },
};


/* ───────── notes, mistakes and help while typing ───────── */
const CHK = ['numbers', 'random', 'questions', 'bayes', 'several', 'functions', 'landscapes', 'matrices', 'sde', 'flow', 'nets', 'attention', 'sweeps'];
function openManualAt(key) { go('about', 'manual'); requestAnimationFrame(() => { const h = document.getElementById('ch-' + key); if (h) h.scrollIntoView(); }); }
function showChapter(key) {
  const ch = MANUAL[CHK.indexOf(key)]; if (!ch) { openManualAt(key); return; }
  sheet(ch[0], ch[1], el('pre', null, ch[2].join('\n')), [el('button', { class: 'btn gold', onclick: () => { $('#modal').hidden = true; openManualAt(key); } }, 'Open this chapter in the manual')]);
}
const chapterLink = key => { const ch = MANUAL[CHK.indexOf(key)], b = el('button', { type: 'button', class: 'more', tabindex: '-1' }, ch ? `Read “${ch[0]}” in the manual` : 'Open the manual'); b.addEventListener('mousedown', e => { e.preventDefault(); showChapter(key); }); return b; };
/* a mistake is answered in stages: what is wrong, a hint, an example, and only then the correction */
function errBox(c, box) {
  const r = c.r, h = r.help || {}; box.append(el('div', 'err' + (r.blocked ? ' wait' : ''), r.error + (/[.?!]$/.test(r.error) ? '' : '.')));
  if (r.blocked) return;
  if (h.hint) box.append(el('div', 'hintmsg', el('b', null, 'Hint '), h.hint));
  if (h.example) box.append(el('div', 'hintmsg', el('b', null, 'Example '), el('code', null, h.example)));
  const row = el('div', 'helprow');
  if (h.fix) {
    const use = el('button', { class: 'fix', onclick: () => { c.src = h.fix; c.inp.value = h.fix; c.ui.range = null; c.ui.showFix = null; refresh(); toast('Line corrected'); } }, 'Change it to', el('code', null, h.fix));
    const show = el('button', { class: 'fix', onclick: () => { c.ui.showFix = h.fix; show.replaceWith(use); } }, 'Show me the correction');
    row.append(c.ui.showFix === h.fix ? use : show);
  }
  if (h.topic) row.append(chapterLink(h.topic));
  if (row.children.length) box.append(row);
}
function warnLine(c, box) { const old = box.querySelector(':scope > .warn'); if (old) old.remove(); if (c.r.warn) box.append(el('div', 'warn', c.r.warn)); }
let assistEl = null, assistInp = null, assistList = [];
const IDRE = /[A-Za-z_\u0370-\u03FF][\w\u0370-\u03FF]*$/;
function sigOf(name) {
  const D = E.DIST[name]; if (D) return { sig: `${name}(${D.p.join(', ')})`, desc: D.doc[0].toUpperCase() + D.doc.slice(1) + '.', ex: D.ex, ch: 'random' };
  if (E.DOCS[name]) return E.DOCS[name];
  const v = EV && EV.env.get(name); return v && v.t === 'fn' ? { sig: `${name}(${v.params.join(', ')})`, desc: 'A function you defined.' } : null;
}
function callAt(before) {
  let depth = 0, arg = 0;
  for (let i = before.length - 1; i >= 0; i--) {
    const ch = before[i];
    if (ch === ')' || ch === ']') depth++;
    else if (ch === '[') { if (depth) depth--; else arg = 0; }
    else if (ch === '(') { if (depth) depth--; else { const m = /([A-Za-z_\u0370-\u03FF][\w\u0370-\u03FF]*)\s*$/.exec(before.slice(0, i)); return m ? { name: m[1], arg } : null; } }
    else if (ch === ',' && !depth) arg++;
  }
  return null;
}
function hideAssist() { if (assistEl) assistEl.remove(); assistList = []; }
function acceptAssist(inp, item) {
  const text = inp.value, caret = inp.selectionStart == null ? text.length : inp.selectionStart, start = caret - item.word.length, callable = !!sigOf(item.n) && text[caret] !== '(';
  inp.value = text.slice(0, start) + item.n + (callable ? '(' : '') + text.slice(caret); const pos = start + item.n.length + (callable ? 1 : 0); inp.focus(); inp.setSelectionRange(pos, pos);
  inp.dispatchEvent(new Event('input', { bubbles: true })); updateAssist(inp);
}
function updateAssist(inp) {
  const text = inp.value, caret = inp.selectionStart == null ? text.length : inp.selectionStart, before = text.slice(0, caret), word = (IDRE.exec(before) || [''])[0];
  const quiet = (before.match(/"/g) || []).length % 2 === 1 || text.trim().startsWith('#'), tilde = /~\s*[A-Za-z]*$/.test(before);
  let list = [];
  if (!quiet && (tilde || word.length >= 2)) {
    const pool = tilde ? Object.keys(E.DIST) : [...new Set([...(EV ? EV.def.keys() : []), ...Object.keys(E.DOCS), ...Object.keys(E.DIST)])], lw = word.toLowerCase();
    list = pool.filter(n => n.toLowerCase().startsWith(lw) && n !== word).sort((a, b) => (a.startsWith(word) ? 0 : 1) - (b.startsWith(word) ? 0 : 1) || a.length - b.length).slice(0, 7);
  }
  const call = quiet ? null : callAt(before), doc = call && sigOf(call.name);
  if (!list.length && !doc) { hideAssist(); return; }
  assistList = list.map(n => ({ n, word })); assistInp = inp;
  if (!assistEl) assistEl = el('div', 'assist');
  const kids = [];
  if (list.length) kids.push(el('div', 'comp', assistList.map((it, i) => { const b = el('button', { type: 'button', tabindex: '-1' }, it.n, i === 0 ? el('kbd', null, 'Tab') : null); b.addEventListener('mousedown', e => { e.preventDefault(); acceptAssist(inp, it); }); return b; })));
  if (doc) {
    const m = /^([^(]*\()([^)]*)(\).*)$/.exec(doc.sig), simple = m && !/ or /.test(doc.sig), parts = simple ? m[2].split(', ') : null;
    kids.push(el('div', 'sig', el('code', null, simple ? [m[1], parts.map((pt, i) => [i ? ', ' : '', i === Math.min(call.arg, parts.length - 1) ? el('b', null, pt) : pt]), m[3]] : doc.sig), ' ', doc.desc));
    if (doc.ex) {
      const exEl = el('code', null, doc.ex), blank = inp.id === 'new';
      if (blank) { exEl.className = 'fill'; exEl.title = 'Use this example'; exEl.addEventListener('mousedown', e => { e.preventDefault(); const lhs = /^\s*([\w\u0370-\u03FF]+)\s*~/.exec(inp.value), v = lhs ? doc.ex.replace(/^X ~/, lhs[1] + ' ~') : doc.ex; inp.value = v; inp.setSelectionRange(v.length, v.length); updateAssist(inp); }); }
      kids.push(el('div', 'exline', 'Example ', exEl, doc.ch ? chapterLink(doc.ch) : null));
    }
  }
  assistEl.replaceChildren(...kids);
  const row = inp.closest('.row'); if (row) row.after(assistEl); else inp.after(assistEl);
}
function attachAssist(inp) {
  const up = () => updateAssist(inp);
  inp.addEventListener('input', up); inp.addEventListener('click', up); inp.addEventListener('focus', up);
  inp.addEventListener('keyup', e => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) up(); });
  inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp && assistInp === inp) hideAssist(); }, 120));
  inp.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.shiftKey && assistInp === inp && assistList.length && assistEl && assistEl.isConnected) { e.preventDefault(); acceptAssist(inp, assistList[0]); } if (e.key === 'Escape' || e.key === 'Enter') hideAssist(); });
}

/* ───────── the manual ───────── */
const TOUR = { title: 'Start here: a guided tour', note: 'Twelve lines that show how SIGMA is written, with notes along the way.', area: 'Start here', cells: [
  '# Welcome. Each line defines an object or asks a question. Click any line to change it.',
  '# A plain number becomes a slider. Drag it and watch everything below follow.',
  'sigma = 1 in [0.2, 3]',
  '# A tilde draws a random variable. Normal takes a mean and a standard deviation.',
  'X ~ Normal(0, sigma)',
  '# Ordinary algebra builds new objects from old ones.',
  'Y = X^2 + 1',
  '# Ask questions. Inside P and E, a bar means “given”.',
  'E(Y)',
  'P(Y > 3 | X > 0)',
  '# A function of x is plotted. Select it to see its roots and integral in the inspector.',
  'f(x) = exp(-x^2 / (2*sigma^2))',
  'integral(f, -3, 3)',
  '# Square brackets make vectors and matrices.',
  'A = [[2, 1], [1, sigma]]',
  'det(A)',
  '# Made a mistake? SIGMA says what is wrong, gives a hint and an example, and can show the correction. Try the buttons under the next line.',
  'Z = Normla(0, 1)',
  '# That is the whole language. The Manual, in the About menu, has every function, and the Experiments menu has complete examples.',
] };
TEMPLATES.unshift(TOUR);
const MANUAL = [
  ['Numbers and parameters', 'Give something a name with an equals sign. A plain number gets a slider; add “in [low, high]” to set its range. Multiplication can be written 2*x or 2x, powers with ^, and pi and e are built in.', ['a = 2', 'b = 3 in [0, 10]', 'c = a*b + sqrt(16)', '2pi']],
  ['Random variables', 'A tilde means “is drawn from”. Each random variable is held as 20,000 draws, so anything you compute from it is a random variable too. Parameters can be other random variables. Normal(μ, σ) takes a standard deviation, not a variance.', ['X ~ Normal(0, 1)', 'Y ~ Exponential(2)', 'Z = X^2 + Y', 'K ~ Poisson(exp(X))']],
  ['Asking questions', 'A line with no equals sign is a question. Comparisons such as X > 1 are events; a bar inside P or E means “given”. Answers are Monte Carlo estimates and come with a standard error.', ['X ~ Normal(0, 1)', 'Y = X^2', 'E(Y)', 'Var(Y)', 'P(X > 1)', 'P(X > 1 | X > 0)', 'Cov(X, Y)', 'Quantile(X, 0.975)', 'scatter(X, Y)']],
  ['Data and Bayesian inference', 'Square brackets hold data. Give an unknown a prior, then put the data on the left of a tilde: that line is a likelihood, and SIGMA shows the posterior. The slider under the plot replays it one observation at a time.', ['theta ~ Normal(0, 2)', 'data = [1.2, 2.1, 1.8, 3.2, 2.5]', 'mean(data)', 'data ~ Normal(theta, 1)']],
  ['Several unknowns', 'Likelihood lines that share unknowns are combined into one joint posterior, and priors may depend on other unknowns. A vector the same length as the data acts as a covariate. One or two unknowns are solved exactly on a grid; three or more are sampled.', ['x = [-2, -1, 0, 1, 2, 3, 4, 5]', 'y = [-3.1, -0.8, 1.2, 2.9, 5.1, 7.0, 9.2, 10.8]', 'w ~ Normal(0, 5)', 'b ~ Normal(0, 5)', 's ~ HalfNormal(2)', 'y ~ Normal(w*x + b, s)']],
  ['Functions and calculus', 'Name the variable on the left to define a function. Functions of one variable are plotted; drag to pan. D, integral and root work on any function you have defined.', ['f(x) = x^3 - 2x', 'D(f, 1)', 'integral(f, 0, 2)', 'root(f, 1, 2)']],
  ['Landscapes', 'A function of two variables becomes a landscape. Switch optimizers and samplers on and off, click the map to move the starting point, and change to the 3D surface to rotate it.', ['U(x, y) = (x^2 - 1)^2 + y^2']],
  ['Vectors and matrices', 'A matrix is a list of rows. The star is the matrix product and an apostrophe transposes. Select a matrix to see its eigenvalues, singular values and rank.', ['A = [[2, 1], [1, 3]]', 'v = [1, 2]', 'A*v', "A*A'", 'inv(A)', 'eig(A)', 'solve(A, v)']],
  ['Stochastic processes', 'sde simulates a stochastic differential equation and returns the process at its end time as a random variable. The card shows sample paths and how the distribution changes over time.', ['f(x, t) = -x', 'Xt = sde(3, f, 1, 2)', 'Var(Xt)']],
  ['Phase portraits', 'flow draws the vector field of two coupled differential equations. Click to launch trajectories; select the line to classify the nearest fixed point.', ['c = 0.3 in [0, 2]', 'u(x, y) = y', 'v(x, y) = -sin(x) - c*y', 'flow(u, v)']],
  ['Neural networks', 'Make a two-class dataset, then a network on it, and press Train. The hidden layer sizes go in square brackets; the activation is tanh, relu or sigmoid.', ['D = circles(300)', 'net = mlp(D, [8, 8], tanh)']],
  ['Attention and embeddings', 'embed turns a sentence into one vector per word. attention shows the scores, the weights and the output of self-attention; pca and cosine show how the vectors relate.', ['W = embed("time flies like an arrow", 8)', 'attention(W)', 'pca(W)', 'cosine(W)']],
  ['Sweeps and notes', 'sweep plots any single number as a slider parameter moves across its range. A line that begins with # is a note: use notes to explain a workspace to whoever opens it.', ['# The variance of a coin flip is largest when the coin is fair.', 'w = 0.5 in [0, 1]', 'B ~ Bernoulli(w)', 'Var(B)', 'sweep(Var(B), w)']],
];
const MISTAKES = [
  ['X = Normal(0, 1)', 'X ~ Normal(0, 1)', 'A tilde draws a random variable. An equals sign defines a fixed object.'],
  ['X ~ Normal(0, 4)  for variance 4', 'X ~ Normal(0, 2)', 'The second number is the standard deviation.'],
  ['P(X = 1)', 'P(X == 1)', 'One equals sign defines; two compare.'],
  ['f = x^2', 'f(x) = x^2', 'Name the variable on the left, or SIGMA looks for an object called x.'],
  ['sin x', 'sin(x)', 'Functions take their argument in parentheses.'],
  ['[1 2; 3 4]', '[[1, 2], [3, 4]]', 'A matrix is a list of rows, with commas throughout.'],
  ['x  when you defined X', 'X', 'Names are case-sensitive.'],
  ['E = 5  or  P = [[…]]', 'Ex = 5  or  M = [[…]]', 'E and P mean expectation and probability; choose another name.'],
  ['X + data', 'X + mean(data)', 'A random variable has 20,000 draws and cannot be added entry by entry to a shorter vector.'],
];
function buildManual(link) {
  const groups = []; Object.entries(E.DOCS).forEach(([, d]) => { if (!groups.includes(d.group)) groups.push(d.group); });
  const table = (head, rows) => el('table', 'ref', el('tr', null, head.map(t => el('th', null, t))), rows.map(r => el('tr', null, r.map((t, i) => el('td', null, i < r.code ? el('code', null, t) : t)))));
  const code = (rows, n) => rows.map(r => Object.assign(r, { code: n }));
  return [el('h1', null, 'The SIGMA manual'),
    el('p', 'lead', 'A workspace is a list of lines. Each line defines a mathematical object or asks a question about the others. Lines can be in any order: SIGMA works out what depends on what, and when you change one thing, everything that depends on it follows.'),
    el('div', 'tryrow', el('button', { class: 'btn gold', onclick: () => openTemplate(TOUR) }, 'Open the guided tour'), el('button', { class: 'btn', onclick: () => window.print() }, 'Print or save as PDF')),
    el('h3', null, 'Your first five minutes'),
    el('ol', null, ['Open the workspace and click the line at the bottom that says “Define an object or ask a question”.', 'Type X ~ Normal(0, 1) and press Enter. A histogram appears.', 'Type Y = X^2 and press Enter, then Cov(X, Y). You have just shown that two dependent variables can be uncorrelated.', 'Type s = 1 and press Enter. A slider appears. Click the first line, change the 1 inside Normal to s, and drag the slider: every line follows.', 'Click any line to see its properties, and what depends on it, in the inspector on the right.'].map(t => el('li', null, t))),
    el('h3', null, 'Help while you write'),
    el('p', null, 'As you type, SIGMA suggests names that match (press Tab to accept the first). Inside a function it shows what the function expects, with the argument you are on in bold, an example, and a link to the chapter of this manual that covers it. After a tilde it lists the distributions.'),
    el('p', null, 'If a line cannot be understood, the help comes in stages so that you can fix it yourself first: a message saying what is wrong in plain words, a hint, and an example of the correct form. If you are still stuck, “Show me the correction” reveals the corrected line and a second press applies it. A link opens the relevant chapter without leaving your workspace. Lines that depend on a broken line wait until it is fixed. A note in gold is a warning, not an error: the line works, but the answer deserves a second look.'),
    MANUAL.map(([h, t, cells], i) => [el('h3', { id: 'ch-' + CHK[i] }, h), el('p', null, t), el('pre', null, cells.join('\n')), el('div', 'tryrow', el('button', { class: 'btn sm', onclick: () => openTemplate({ title: h, cells }) }, 'Try these lines'))]),
    el('h3', null, 'Common mistakes'), table(['You wrote', 'Write instead', 'Why'], code(MISTAKES.map(r => r.slice()), 2)),
    el('h2', null, 'Reference'),
    el('h3', null, 'Distributions'), el('p', null, 'Used after a tilde, as in X ~ Gamma(2, 1).'), table(['Distribution', 'Parameters'], code(Object.entries(E.DIST).map(([n, d]) => [`${n}(${d.p.join(', ')})`, d.doc[0].toUpperCase() + d.doc.slice(1)]), 1)),
    groups.map(g => [el('h3', null, g), table(['Write', 'Meaning'], code(Object.values(E.DOCS).filter(d => d.group === g).map(d => [d.sig, d.desc]), 1))]),
    el('h3', null, 'Operators and constants'), table(['Write', 'Meaning'], code([['+  -  *  /  ^', 'Arithmetic. 2x means 2*x. With matrices, * is the matrix product and ^ a matrix power.'], ['<  >  <=  >=  ==  !=', 'Comparisons, giving events for P and E. 0 < X < 1 works.'], ['and   or', 'Combine events: P(X > 0 and Y > 0).'], ['|', 'Given, inside P and E: P(A | B).'], ["A'", 'Transpose.'], ['pi   e   inf', 'Constants.'], ['name = value in [low, high]', 'A slider with a chosen range.'], ['# text', 'A note.']], 1)),
    el('h3', null, 'Four ways to look at a workspace'), el('p', null, 'Notebook is for writing. Laboratory lays the same objects out side by side so several plots stay in view while you drag a slider. Graph shows the dependencies. Present fills the screen with one object at a time; the arrow keys move and Esc leaves.'),
    el('h3', null, 'Saving, sharing and Python'), el('p', null, 'Your workspace is kept in this browser automatically. Share makes a link that contains the whole workspace; whoever opens it gets their own copy. The Workspace menu can also save to a file, open one, and export the workspace as a Python script that runs in Jupyter or Colab, including the networks, attention, phase portraits and sweeps.'),
    el('h3', null, 'How the numbers are computed'), el('ul', null, ['Probabilities, expectations and covariances are Monte Carlo estimates from 20,000 draws. Resample, in the Workspace menu, draws a fresh sample.', 'Posteriors with one or two unknowns are computed exactly on a grid. With three or more they are sampled with adaptive Metropolis: four chains, with R-hat to check that they agree.', 'Stochastic differential equations use the Euler–Maruyama method with 200 steps unless you ask for more.', 'Derivatives use central differences and integrals use Simpson\'s rule.', 'Eigenvalues use Jacobi rotations for symmetric matrices and the shifted QR algorithm otherwise.', 'Neural networks are trained on the whole dataset at each step with Adam, on the binary cross-entropy.'].map(t => el('li', null, t)))];
}

/* ───────── views, modes, theme ───────── */
function setMode(m) {
  S.mode = m; document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
  document.body.classList.toggle('lab', m === 'lab'); document.body.classList.toggle('present', m === 'present');
  $('#notebook').hidden = m === 'graph'; $('#graph').hidden = m !== 'graph';
  if (m === 'present') { if (!S.cells.some(c => c.id === S.sel) && S.cells[0]) { S.sel = S.cells[0].id; S.cells[0].rowEl.classList.add('sel'); } presentNav(); }
  if (m === 'graph') renderGraph(); else requestAnimationFrame(repaint);
}
function presentNav() { const i = S.cells.findIndex(c => c.id === S.sel); $('#pcount').textContent = S.cells.length ? `${i + 1} of ${S.cells.length}` : ''; }
function stepCell(d) { const i = S.cells.findIndex(c => c.id === S.sel), j = Math.max(0, Math.min(S.cells.length - 1, i + d)); if (S.cells[j]) select(S.cells[j].id); }
function setTheme(t, quiet) {
  document.documentElement.dataset.theme = t; Object.assign(C, PAL[t]); try { localStorage.setItem('sigma.theme', t); } catch (e) { /* storage unavailable */ }
  $('#theme').setAttribute('aria-label', t === 'dark' ? 'Switch to the light theme' : 'Switch to the dark theme'); $('#theme').innerHTML = t === 'dark'
    ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M20 14.2A8.2 8.2 0 0 1 9.8 4 8.2 8.2 0 1 0 20 14.2Z"/></svg>';
  if (!quiet && EV) refresh();
}
let view = 'home';
function go(v, sub, keepHash) {
  view = v; $('#app').dataset.view = v; document.body.classList.remove('showL', 'showR'); closeMenus();
  if (v === 'about') buildAbout(sub || 'manual'); if (v === 'home') homeFx();
  if (!keepHash) { const h = v === 'home' ? '#home' : v === 'work' ? '#workspace' : '#' + (sub || 'manual'); if (location.hash !== h) history.replaceState(null, '', h); }
  if (v === 'work') requestAnimationFrame(repaint); else if (S.mode === 'present') setMode('notebook');
  $('.center').scrollTop = 0; $('#aboutView').scrollTop = 0;
}
function openTemplate(t) { load({ t: t.title, c: t.cells, s: 20261 }); if (S.mode !== 'notebook') setMode('notebook'); go('work'); }

/* ───────── dropdown menus ───────── */
function closeMenus() { document.querySelectorAll('.dd.open').forEach(d => { d.classList.remove('open'); d.querySelector('.ddb').setAttribute('aria-expanded', 'false'); }); }
const mi = (label, fn, hint) => el('button', { class: 'mi', role: 'menuitem', onclick: () => { closeMenus(); fn(); } }, label, hint ? el('span', null, hint) : null);
function buildMenus() {
  const areas = []; TEMPLATES.forEach(t => { if (!areas.includes(t.area)) areas.push(t.area); });
  $('#m-exp').replaceChildren(...areas.map(a => el('div', 'col', el('h4', null, a), TEMPLATES.filter(t => t.area === a).map(t => mi(t.title, () => openTemplate(t))))));
  const prev = saved();
  $('#m-work').replaceChildren(
    mi('Open the workspace', () => go('work')), mi('New blank workspace', () => { load({ t: 'Untitled workspace', c: [] }); go('work'); $('#new').focus(); }),
    el('hr'), mi('Share a link…', () => { go('work'); showShare(); }), mi('Export to Python…', () => { go('work'); showPython(); }), mi('Save to a file', saveFile), mi('Open a file…', () => $('#file').click()),
    el('hr'), mi('Manual', () => go('about', 'manual'), 'how to write it'), mi('Resample', () => { S.seed = (Math.random() * 1e9) | 0; refresh(); toast('Fresh sample drawn'); }, 'new random draws'), mi('Keyboard shortcuts', showKeys));
  $('#m-about').replaceChildren(...ABOUT.map(([id, name]) => mi(name, () => go('about', id))));
}
function saveFile() { const slug = S.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'workspace', a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(Object.assign({ sigma: 2 }, pack()), null, 2)], { type: 'application/json' })), download: slug + '.sigma.json' }); document.body.append(a); a.click(); a.remove(); toast('Workspace saved to a file'); }
function showKeys() {
  const rows = [['Enter', 'Run the line and move to the next'], ['Backspace on an empty line', 'Remove the line'], ['Esc', 'Close a menu or dialog, or leave presentation mode'], ['← and → (or Page Up / Page Down)', 'Previous and next line while presenting'], ['Drag a plot', 'Pan a function, or rotate a 3D surface'], ['Click a map', 'Move a starting point or launch a trajectory']];
  sheet('Keyboard and mouse', 'Everything in SIGMA can be reached without these, but they are quicker.', el('table', 't', rows.map(([k, d]) => el('tr', null, el('td', null, k), el('td', null, d)))), []);
}

/* ───────── About pages ───────── */
const ABOUT = [['manual', 'Manual'], ['references', 'References'], ['books', 'Suggested books'], ['acknowledgements', 'Acknowledgements'], ['cite', 'How to cite'], ['contact', 'Contact']];
const REFS = [
  ['Monte Carlo and MCMC', ['N. Metropolis, A. W. Rosenbluth, M. N. Rosenbluth, A. H. Teller and E. Teller (1953). Equation of state calculations by fast computing machines. Journal of Chemical Physics 21.', 'W. K. Hastings (1970). Monte Carlo sampling methods using Markov chains and their applications. Biometrika 57.', 'H. Haario, E. Saksman and J. Tamminen (2001). An adaptive Metropolis algorithm. Bernoulli 7.', 'A. Gelman and D. B. Rubin (1992). Inference from iterative simulation using multiple sequences. Statistical Science 7.', 'R. M. Neal (2011). MCMC using Hamiltonian dynamics. In Handbook of Markov Chain Monte Carlo, Chapman & Hall/CRC.', 'G. Marsaglia and W. W. Tsang (2000). A simple method for generating gamma variables. ACM Transactions on Mathematical Software 26.']],
  ['Learning and optimization', ['D. E. Rumelhart, G. E. Hinton and R. J. Williams (1986). Learning representations by back-propagating errors. Nature 323.', 'D. P. Kingma and J. Ba (2015). Adam: a method for stochastic optimization. ICLR.', 'A. Vaswani, N. Shazeer, N. Parmar, J. Uszkoreit, L. Jones, A. N. Gomez, Ł. Kaiser and I. Polosukhin (2017). Attention is all you need. NeurIPS.']],
  ['Diffusion and stochastic differential equations', ['J. Ho, A. Jain and P. Abbeel (2020). Denoising diffusion probabilistic models. NeurIPS.', 'Y. Song, J. Sohl-Dickstein, D. P. Kingma, A. Kumar, S. Ermon and B. Poole (2021). Score-based generative modeling through stochastic differential equations. ICLR.', 'B. D. O. Anderson (1982). Reverse-time diffusion equation models. Stochastic Processes and their Applications 12.', 'P. E. Kloeden and E. Platen (1992). Numerical Solution of Stochastic Differential Equations. Springer.']],
  ['Numerical linear algebra', ['J. G. F. Francis (1961–62). The QR transformation, parts I and II. The Computer Journal 4.', 'W. H. Press, S. A. Teukolsky, W. T. Vetterling and B. P. Flannery (2007). Numerical Recipes, 3rd edition. Cambridge University Press.', 'G. H. Golub and C. F. Van Loan (2013). Matrix Computations, 4th edition. Johns Hopkins University Press.']],
];
const BOOKS = [
  ['Probability and Bayesian statistics', ['A. Gelman, J. B. Carlin, H. S. Stern, D. B. Dunson, A. Vehtari and D. B. Rubin. Bayesian Data Analysis, 3rd edition (2013).', 'D. J. C. MacKay. Information Theory, Inference, and Learning Algorithms (2003).', 'C. P. Robert and G. Casella. Monte Carlo Statistical Methods, 2nd edition (2004).']],
  ['Machine learning', ['C. M. Bishop. Pattern Recognition and Machine Learning (2006).', 'K. P. Murphy. Probabilistic Machine Learning: An Introduction (2022) and Advanced Topics (2023).', 'T. Hastie, R. Tibshirani and J. Friedman. The Elements of Statistical Learning, 2nd edition (2009).', 'I. Goodfellow, Y. Bengio and A. Courville. Deep Learning (2016).']],
  ['Mathematical foundations', ['G. Strang. Introduction to Linear Algebra.', 'S. Boyd and L. Vandenberghe. Convex Optimization (2004).', 'J. Nocedal and S. J. Wright. Numerical Optimization, 2nd edition (2006).', 'S. H. Strogatz. Nonlinear Dynamics and Chaos.', 'M. P. Deisenroth, A. A. Faisal and C. S. Ong. Mathematics for Machine Learning (2020).']],
];
function citeFormats() {
  const a = SITE.authors, url = siteUrl(), y = SITE.year, d = new Date(), iso = d.toISOString().slice(0, 10), mon = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'][d.getMonth()], month = d.toLocaleString('en-US', { month: 'long' });
  const key = a[0][1].toLowerCase() + y + 'sigma', bib = a.map(([f, l]) => `${l}, ${f}`).join(' and '), join = (xs, last) => xs.length < 2 ? xs[0] : xs.slice(0, -1).join(', ') + last + xs[xs.length - 1];
  const full = join(a.map(([f, l]) => `${f} ${l}`), ' and '), apa = join(a.map(([f, l]) => `${l}, ${f[0]}.`), ', & '), ieee = join(a.map(([f, l]) => `${f[0]}. ${l}`), ' and '), chi = join(a.map(([f, l], i) => i ? `${f} ${l}` : `${l}, ${f}`), ', and ');
  return { full, list: [
    ['BibTeX', `@misc{${key},\n  author       = {${bib}},\n  title        = {${SITE.title}},\n  year         = {${y}},\n  howpublished = {\\url{${url}}},\n  note         = {Interactive website. Accessed: ${iso}}\n}`],
    ['BibLaTeX', `@online{${key},\n  author  = {${bib}},\n  title   = {${SITE.title}},\n  year    = {${y}},\n  url     = {${url}},\n  urldate = {${iso}}\n}`],
    ['APA', `${apa} (${y}). ${SITE.title} [Interactive website]. ${url}`],
    ['IEEE', `${ieee}, “${SITE.title}.” ${y}. [Online]. Available: ${url} (accessed ${mon} ${d.getDate()}, ${d.getFullYear()}).`],
    ['Chicago', `${chi}. ${y}. “${SITE.title}.” Interactive website. Accessed ${month} ${d.getDate()}, ${d.getFullYear()}. ${url}`],
    ['MLA', `${chi}. ${SITE.title}. ${y}, ${url}. Accessed ${d.getDate()} ${mon} ${d.getFullYear()}.`],
    ['Plain text', `${full}, ${SITE.title}, ${y}. ${url}`]] };
}
function buildAbout(id) {
  const lists = groups => groups.map(([h, items]) => [el('h3', null, h), el('ul', null, items.map(t => el('li', null, t)))]);
  const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);
  let body;
  if (id === 'manual') body = buildManual(link);
  else if (id === 'guide-old') body = [el('h1', null, 'A guide to writing in SIGMA'), el('p', 'lead', 'A workspace is a list of lines. Each line defines a mathematical object or asks a question about the ones above. Lines can be in any order; SIGMA works out what depends on what, and recomputes everything downstream when something changes.'),
    SYNTAX.map(([h, t, ex, more]) => [el('h3', null, h), el('p', null, t), el('pre', null, ex.join('\n')), more ? el('p', null, more) : null]),
    el('h3', null, 'Four ways to look at a workspace'), el('p', null, 'Notebook is for writing. Laboratory lays the same objects out side by side so several plots stay in view while you drag a slider. Graph shows the dependencies. Present fills the screen with one object at a time for teaching.')];
  else if (id === 'references') body = [el('h1', null, 'References'), el('p', 'lead', 'The methods SIGMA implements, and where they come from.'), lists(REFS)];
  else if (id === 'books') body = [el('h1', null, 'Suggested books'), el('p', 'lead', 'Good companions for the subjects SIGMA covers.'), lists(BOOKS)];
  else if (id === 'acknowledgements') body = [el('h1', null, 'Acknowledgements'), el('p', 'lead', 'SIGMA stands on a great deal of other people\'s work.'),
    el('p', null, 'The idea of a place where mathematics responds as you touch it owes much to Desmos, GeoGebra, Jupyter and Mathematica, and to the probabilistic programming languages Stan and PyMC, whose tilde notation SIGMA borrows.'),
    el('p', null, 'The typefaces are Cormorant Garamond by Christian Thalmann, Instrument Sans by Rodrigo Fuenzalida and Jordan Egstad, and JetBrains Mono by JetBrains. All three are distributed under the SIL Open Font License.'),
    el('p', null, 'SIGMA is a companion to ', link(SITE.manifold, 'Manifold'), ', which teaches the algorithms. SIGMA is the instrument for investigating them.'),
    el('p', null, 'Thanks, above all, to the students whose questions shaped what this tool needed to do.')];
  else if (id === 'cite') { const cf = citeFormats(); body = [el('h1', null, 'How to cite SIGMA'), el('p', 'lead', 'If you use SIGMA in a course, a talk, a paper or anything else you share, please refer to it. Pick the format you need and copy it.'),
    el('div', 'citebox', el('small', null, 'Please cite as'), el('b', null, `${cf.full} (${SITE.year}).`), el('b', null, SITE.title + '.'), link(siteUrl(), siteUrl().replace(/^https?:\/\//, '').replace(/\/$/, ''))),
    cf.list.map(([name, text]) => el('div', 'fmt', el('div', 'fh', el('span', null, name), el('button', { class: 'btn sm', onclick: () => copy(text, name + ' citation copied') }, 'Copy')), el('pre', null, text)))]; }
  else body = [el('h1', null, 'Contact'), el('p', 'lead', 'Found a mistake, have an idea for an experiment, or want to tell us how you use SIGMA in a course?'),
    el('p', null, 'The best place is the project\'s issue tracker, where others can see the answer too: ', link(SITE.contact, SITE.contact.replace(/^https?:\/\//, '')), '.'),
    el('p', null, 'When reporting a problem, use Share in the workspace and include the link. It contains the whole workspace, so the problem can be reproduced exactly.')];
  $('#aboutView').replaceChildren(el('div', 'about',
    el('nav', 'tabs', ABOUT.map(([k, name]) => el('button', { 'aria-current': k === id ? 'page' : null, onclick: () => go('about', k) }, name))), el('article', null, body),
    el('footer', null, `© ${SITE.year} ${citeFormats().full}. All rights reserved. You are welcome to use the site for teaching and study; please reference it when you do.`)));
}

/* ───────── home: an almost empty page ───────── */
let fxRaf = 0;
function homeFx() {
  const cv = $('#homeFx'); cancelAnimationFrame(fxRaf); if (!cv) return;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
  const draw = now => {
    if (view !== 'home') return;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = window.devicePixelRatio || 1; if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'), t = still ? 0 : (now - t0) / 1000; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const base = h * .86, amp = Math.min(h * .07, 58), N = 9, light = document.documentElement.dataset.theme === 'light';
    for (let n = 1; n <= N; n++) {          // partial sums of a Fourier series: Σ made visible
      g.beginPath();
      for (let px = 0; px <= w; px += 4) { const x = (px / w) * 4 * Math.PI - 2 * Math.PI + t * .12; let s = 0; for (let k = 1; k <= n; k++) s += Math.sin((2 * k - 1) * x + t * .05 * k) / (2 * k - 1); const y = base - s * amp; px ? g.lineTo(px, y) : g.moveTo(px, y); }
      g.strokeStyle = light ? `rgba(122,92,31,${.05 + .035 * n})` : `rgba(198,167,109,${.035 + .03 * n})`; g.lineWidth = n === N ? 1.3 : .8; g.stroke();
    }
    if (!still) fxRaf = requestAnimationFrame(draw);
  };
  fxRaf = requestAnimationFrame(draw);
}

/* ───────── boot ───────── */
function route() {
  const h = location.hash.replace(/^#/, ''), m = /^w=([\w-]+)/.exec(h);
  if (m) { try { const j = JSON.parse(unb64(m[1])); if (Array.isArray(j.c)) { load(j); go('work', null, true); return; } } catch (e) { /* fall through to home */ } }
  if (h === 'workspace') go('work', null, true); else if (h === 'guide') go('about', 'manual', true); else if (ABOUT.some(([k]) => k === h)) go('about', h, true); else go('home', null, true);
}
function boot() {
  document.querySelectorAll('[data-mark]').forEach(n => { n.innerHTML = MARK[n.dataset.mark]; });
  let th = 'dark'; try { th = localStorage.getItem('sigma.theme') || 'dark'; } catch (e) { /* default */ }
  setTheme(th === 'light' ? 'light' : 'dark', true);
  $('#templates').append(...TEMPLATES.map(t => el('button', { class: 'item', onclick: () => openTemplate(t) }, t.title)));
  OBJECTS.forEach(([name, src]) => $('#objects').append(el('button', { class: 'item', onclick: () => { addCell(src, true); document.body.classList.remove('showL'); } }, name, el('code', null, src))));
  SYNTAX.forEach(([name, text, ex, more]) => $('#syntax').append(el('details', null, el('summary', null, name), el('p', null, text), ex.map(x => el('code', 'ex', x)), more ? el('p', null, more) : null)));
  buildMenus();
  document.querySelectorAll('.ddb').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const d = b.parentElement, was = d.classList.contains('open'); closeMenus(); if (!was) { if (d.querySelector('#m-work')) buildMenus(); d.classList.add('open'); b.setAttribute('aria-expanded', 'true'); } }));
  document.addEventListener('click', e => { if (!e.target.closest('.menu')) closeMenus(); if (!e.target.closest('.left, .right, #libBtn, #insBtn')) document.body.classList.remove('showL', 'showR'); });
  $('#home').addEventListener('click', () => go('home'));
  $('#enter').addEventListener('click', () => go('work'));
  $('#citeLink').addEventListener('click', () => go('about', 'cite'));
  $('#theme').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  $('#libBtn').addEventListener('click', () => { document.body.classList.toggle('showL'); document.body.classList.remove('showR'); });
  $('#insBtn').addEventListener('click', () => { document.body.classList.toggle('showR'); document.body.classList.remove('showL'); });
  $('#title').addEventListener('input', e => { S.title = e.target.value || 'Untitled workspace'; save(); });
  document.querySelectorAll('#modes button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  $('#share').addEventListener('click', showShare);
  $('#pprev').addEventListener('click', () => stepCell(-1)); $('#pnext').addEventListener('click', () => stepCell(1)); $('#pexit').addEventListener('click', () => setMode('notebook'));
  $('#file').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { const j = JSON.parse(t); if (!Array.isArray(j.c)) throw new Error('x'); load(j); go('work'); toast('Workspace opened'); }).catch(() => toast('That file is not a SIGMA workspace')); e.target.value = ''; });
  $('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') e.target.hidden = true; });
  document.addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
    if (e.key === 'Escape') { if (!$('#modal').hidden) $('#modal').hidden = true; else if (document.querySelector('.dd.open')) closeMenus(); else if (S.mode === 'present') setMode('notebook'); document.body.classList.remove('showL', 'showR'); }
    if (S.mode === 'present' && view === 'work') { if (e.key === 'PageDown' || (!typing && (e.key === 'ArrowRight' || e.key === ' '))) { e.preventDefault(); stepCell(1); } if (e.key === 'PageUp' || (!typing && e.key === 'ArrowLeft')) { e.preventDefault(); stepCell(-1); } }
  });
  attachAssist($('#new'));
  $('#new').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.value.trim()) { addCell(e.target.value); e.target.value = ''; e.target.focus(); } });
  let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(repaint, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(repaint);
  window.addEventListener('hashchange', route);
  const p = saved(); load(p || { t: TEMPLATES[0].title, c: TEMPLATES[0].cells });
  route();
}
