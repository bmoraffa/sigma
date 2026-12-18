const E = require('./src/engine.js'); const fs = require('fs');
let fails = 0;
const run = (lines, seed = 7) => E.evaluate(lines.map((src, i) => ({ id: i, src })), seed);
const near = (label, got, want, tol) => { const ok = Math.abs(got - want) <= tol; if (!ok) fails++; console.log(ok ? 'ok  ' : 'FAIL', label, 'got', got, 'want', want); };
const noErr = ev => ev.results.forEach(r => { if (r.error) { fails++; console.log('FAIL error in', r.src, '→', r.error); } });
// eigenvalues vs numpy (written by python below)
const cases = JSON.parse(fs.readFileSync(__dirname + '/eigcases.json'));
let worst = 0; for (const cse of cases) { const A = { t: 'mat', r: cse.A.length, c: cse.A.length, d: cse.A.map(r => Float64Array.from(r)) }; const e = E.eigen(A); if (!e) { fails++; console.log('FAIL hqr no convergence'); continue; }
  const got = e.re.map((r, i) => [r, e.im[i]]), want = cse.ev.slice(); let err = 0; for (const g of got) { let bi = 0, bd = 1e9; want.forEach((w, i) => { const d = Math.hypot(g[0] - w[0], g[1] - w[1]); if (d < bd) { bd = d; bi = i; } }); err = Math.max(err, bd); want.splice(bi, 1); } worst = Math.max(worst, err); }
near('hqr vs numpy over ' + cases.length + ' matrices (max abs err)', worst, 0, 1e-8);
// hierarchical 3-unknown MCMC: regression with unknown noise
let t0 = Date.now();
let ev = run(['x = [-2,-1,0,1,2,3,4,5]', 'y = [-3.1,-0.8,1.2,2.9,5.1,7.0,9.2,10.8]', 'w ~ Normal(0, 5)', 'b ~ Normal(0, 5)', 's ~ HalfNormal(2)', 'y ~ Normal(w*x + b, s)']);
noErr(ev); let p = ev.results[5].post; console.log('   mcmc ms', Date.now() - t0, 'accept', p.accept.toFixed(3), 'rhat', p.rhat.map(v => v.toFixed(3)), 'ess', p.ess.map(Math.round), 'means', p.stats.map(s => s.mean.toFixed(3)), 'sd', p.stats.map(s => s.sd.toFixed(3)));
near('mcmc slope', p.stats[0].mean, 2.0, 0.05); near('mcmc intercept', p.stats[1].mean, 1.03, 0.12); near('rhat', Math.max(...p.rhat), 1, 0.05);

ev = run(['a ~ Normal(0, 2)', 'b ~ Normal(0, 2)', 'c ~ Normal(0, 2)', 'da = [1.2, 2.1, 1.8, 3.2, 2.5]', 'da ~ Normal(a, 1)', 'db = [0.1, -0.3]', 'db ~ Normal(b + c, 1)', 'dc = [1, 1.4, 0.6]', 'dc ~ Normal(c, 0.5)', 'dd = [2.0]', 'dd ~ Normal(a + b + c, 1)']);
noErr(ev); p = ev.results[4].post; console.log('   joint names', p.names, 'dim', p.dim, 'same post object', ev.results[6].post === p, ev.results[8].post === p, ev.results[10].post === p, 'rhat', p.rhat.map(v => v.toFixed(3)), 'means', p.stats.map(s => s.mean.toFixed(3)));
near('joint rhat', Math.max(...p.rhat), 1, 0.05);
// two likelihoods sharing one unknown → joint grid posterior
ev = run(['m ~ Normal(0, 2)', 'd1 = [1.2, 2.1, 1.8]', 'd2 = [3.2, 2.5]', 'd1 ~ Normal(m, 1)', 'd2 ~ Normal(m, 1)']);
noErr(ev); near('joint grid mean', ev.results[3].post.stats[0].mean, 10.8 / 5.25, 1e-3); near('n', ev.results[3].post.n, 5, 0);
// hierarchical 2-level on grid
ev = run(['mu ~ Normal(0, 3)', 'th ~ Normal(mu, 1)', 'd = [2.0, 2.4, 1.6, 2.2]', 'd ~ Normal(th, 1)']); noErr(ev); p = ev.results[3].post;
// analytic: marginal prior th ~ N(0, 10); posterior th: prec = 4 + 1/10
near('hier th mean', p.stats[p.names.indexOf('th')].mean, 8.2 / 4.1, 5e-3); near('hier th sd', p.stats[p.names.indexOf('th')].sd, Math.sqrt(1 / 4.1), 5e-3);
// time machine
ev = run(['theta ~ Normal(0, 2)', 'data = [1.2, 2.1, 1.8, 3.2, 2.5]', 'data ~ Normal(theta, 1)']); const p2 = E.posteriorAt(ev, ev.results[2], 2); near('posteriorAt k=2', p2.stats[0].mean, 3.3 / 2.25, 1e-3); near('posteriorAt k=0 sd', E.posteriorAt(ev, ev.results[2], 0).stats[0].sd, 2, 0.02);
// SDE: OU process dX = -X dt + sqrt(2) dW from X0=3: mean 3e^-T, var 1-e^-2T
ev = run(['f(x, t) = -x', 'Xt = sde(3, f, 1.4142135623730951, 1.5)', 'E(Xt)', 'Var(Xt)']); noErr(ev); near('OU mean', ev.results[2].value, 3 * Math.exp(-1.5), 0.03); near('OU var', ev.results[3].value, 1 - Math.exp(-3), 0.04); console.log('   kind', ev.results[1].kind, 'snaps', ev.results[1].value.sde.snaps.length);
// reverse diffusion template
ev = run(['beta = 2', 'T = 2', 'B ~ Bernoulli(0.5)', 'X0 ~ Normal(6*B - 3, 0.5)', 'f(x, t) = -0.5*beta*x', 'XT = sde(X0, f, sqrt(beta), T)', 'a(t) = exp(-0.5*beta*t)', 'v(t) = 0.25*a(t)^2 + 1 - a(t)^2', 'score(x, t) = (-x + 3*a(t)*tanh(3*a(t)*x / v(t))) / v(t)', 'r(y, s) = 0.5*beta*y + beta*score(y, T - s)', 'Z ~ Normal(0, 1)', 'Y = sde(Z, r, sqrt(beta), T, 400)', 'Var(XT)', 'Var(Y)', 'E(abs(Y))']);
noErr(ev); console.log('   forward var', ev.results[12].value.toFixed(3), '(≈1)  reverse var', ev.results[13].value.toFixed(3), '(≈9.25)  E|Y|', ev.results[14].value.toFixed(3), '(≈3)'); near('reverse var', ev.results[13].value, 9.25, 0.5);
// NN learns moons
ev = run(['D = moons(200)', 'net = mlp(D, [8, 8], tanh)', 'E0 = embed("the cat sat on the mat", 8)', 'X = E0 + 0.3*pos(6, 8)', 'att = attention(X)', 'pca(X)', 'C = cosine(X)', 'softmax([1, 2, 3])', 'M = [[0.9, 0.1], [0.5, 0.5]]', 'stationary(M)', 'W = randn(3, 3)', 'eig(W*W\')', 'fx(x, y) = y', 'fy(x, y) = -x - 0.3*y', 'flow(fx, fy)', 'k = 1 in [0, 2]', 'sweep(det(k*M), k)', 'pca(D)']);
noErr(ev); console.log('   kinds', ev.results.map(r => r.kind).join(' '));
const D = ev.results[0].value, net = E.NN.init([2, 8, 8, 1], 'tanh', 5); let st; t0 = Date.now(); for (let i = 0; i < 600; i++) st = E.NN.step(net, D, 0.03); console.log('   nn 600 steps ms', Date.now() - t0, 'loss', st.loss.toFixed(4), 'acc', st.acc); near('nn acc', st.acc, 1, 0.03);
near('stationary', ev.results[9].value[0], 5 / 6, 1e-9); near('softmax', ev.results[7].value[2], 0.66524096, 1e-7); console.log('   labels', ev.results[3].value.labels, 'attn rows sum check', ev.results[4].value.scores.r);
const sw = E.runSweep(ev.results.map(r => ({ src: r.src })), ev, ev.results[16], [0, 2], 5); console.log('   sweep', sw.xs, sw.ys.map(v => +v.toFixed(3)), sw.error);
near('sweep det', sw.ys[4], 4 * 0.4, 1e-9);
for (const [name, args] of [['HalfNormal', [2]], ['ChiSquared', [3]], ['Weibull', [1.5, 2]], ['Geometric', [0.3]]]) { ev = run([`X ~ ${name}(${args.join(',')})`, 'E(X)', 'Var(X)']); noErr(ev); const d = E.DIST[name]; near(name + ' mean', ev.results[1].value, d.m(args), 0.05 * (1 + Math.sqrt(d.v(args)))); near(name + ' var', ev.results[2].value, d.v(args), 0.1 * (1 + d.v(args))); }
console.log(E.toPython(run(['f(x, t) = -x', 'Xt = sde(3, f, 1.41, 1.5)', 'E(Xt)', 'D = moons(200)', 'net = mlp(D, [8], tanh)', 'mu ~ Normal(0, 3)', 'th ~ Normal(mu, 1)', 'd = [2.0, 2.4, 1.6, 2.2]', 'd ~ Normal(th, 1)', 'W = randn(2,2)', 'softmax(W)']), 'T', 3));
console.log(fails ? `\n${fails} FAILURES` : '\nALL PASS');
