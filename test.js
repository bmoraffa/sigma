const E = require('./src/engine.js');
let fails = 0;
const run = (lines, seed = 7) => E.evaluate(lines.map((src, i) => ({ id: i, src })), seed);
const near = (label, got, want, tol) => { const ok = Math.abs(got - want) <= tol; if (!ok) fails++; console.log(ok ? 'ok  ' : 'FAIL', label, 'got', got, 'want', want); };
const noErr = ev => ev.results.forEach(r => { if (r.error) { fails++; console.log('FAIL error in', r.src, '→', r.error); } });

let ev = run(['X ~ Normal(0, 1)', 'Y = X²', 'Z = X + Y', 'Cov(X, Y)', 'P(X > 0 | Y > 2)', 'E[Y]', 'Var(Z)', 'Corr(X,Z)', 'scatter(X,Y)', 'E(Y | X > 1)']);
noErr(ev);
near('Cov(X,X^2)', ev.results[3].value, 0, 0.06); near('P(X>0|Y>2)', ev.results[4].value, 0.5, 0.03);
near('E[X^2]', ev.results[5].value, 1, 0.04); near('Var(X+X^2)', ev.results[6].value, 3, 0.15);
near('E(Y|X>1)', ev.results[9].value, 2.525, 0.08); // 1 + phi(1)/(1-Phi(1)) = 2.525

// conjugate normal: prior N(0,2), sigma=1, data → posterior mean = (sum/1)/(n/1+1/4)
ev = run(['theta ~ Normal(0, 2)', 'sigma = 1 in [0.2, 4]', 'data = [1.2, 2.1, 1.8, 3.2, 2.5]', 'data ~ Normal(theta, sigma)']);
noErr(ev); let p = ev.results[3].post; const prec = 5 + 0.25, pm = 10.8 / prec;
near('post mean', p.stats[0].mean, pm, 1e-3); near('post sd', p.stats[0].sd, Math.sqrt(1 / prec), 1e-3); near('MLE', p.mle[0], 2.16, 5e-3);
// evidence: analytic log marginal for normal-normal
{ const y = [1.2, 2.1, 1.8, 3.2, 2.5], n = 5, s2 = 1, t2 = 4, ybar = 2.16, ss = y.reduce((s, v) => s + (v - ybar) ** 2, 0);
  const le = -n / 2 * Math.log(2 * Math.PI * s2) - ss / (2 * s2) + 0.5 * Math.log(s2 / (n * t2 + s2)) - n * ybar * ybar / (2 * (n * t2 + s2));
  near('log evidence', p.logEvidence, le, 2e-3); }

ev = run(['theta ~ Normal(0, 3)', 'data = [3.6, 4.4, 4.1, 3.2, 4.9]', 'data ~ Normal(theta^2, 1)']);
noErr(ev); p = ev.results[2].post; near('bimodal mean≈0', p.stats[0].mean, 0, 0.02); near('bimodal |MAP|≈2', Math.abs(p.stats[0].map), 2.0, 0.05);

// Beta-Bernoulli: Beta(1,1) + 6 of 8 → Beta(7,3): mean .7
ev = run(['p ~ Beta(1, 1)', 'flips = [1,0,1,1,0,1,1,1]', 'flips ~ Bernoulli(p)']);
noErr(ev); near('beta-bern mean', ev.results[2].post.stats[0].mean, 0.7, 2e-3); near('beta-bern evidence', ev.results[2].post.logEvidence, Math.log(1 / (9 * 28)), 5e-3);

// regression, 2 latents with covariate
ev = run(['x = [-2,-1,0,1,2,3]', 'y = [-3.1,-0.8,1.2,2.9,5.1,7.0]', 'w ~ Normal(0, 5)', 'b ~ Normal(0, 5)', 'y ~ Normal(w*x + b, 0.5)']);
noErr(ev); p = ev.results[4].post; near('slope', p.stats[0].mean, 2.02, 0.03); near('intercept', p.stats[1].mean, 1.04, 0.04); console.log('   corr', p.corr, 'names', p.names, 'covs', p.covs);

ev = run(['k = 1.5', 's = 0.5', 'A = [[1, s],[0, 1]] * [[k, 0],[0, 1/k]]', 'det(A)', 'S = [[2,1],[1,3]]', 'eig(S)', 'inv(S)*S', 'cond(S)', 'rank([[1,2],[2,4]])', "S'", 'S^2', 'S*[1,1]']);
noErr(ev); near('det', ev.results[3].value, 1, 1e-12); near('eig1', ev.results[5].value[0], (5 + Math.sqrt(5)) / 2, 1e-9); near('rank', ev.results[8].value, 1, 0);
near('inv*S', ev.results[6].value.d[0][0], 1, 1e-12); near('S^2[0][1]', ev.results[10].value.d[0][1], 5, 1e-12);

ev = run(['a = 1', 'f(x) = sin(a*x)*exp(-x^2/8)', 'integral(f, 0, 3)', 'D(f, 1)', 'g(x) = x^2 - 2', 'root(g, 0, 2)', 'U(x,y) = (x^2-1)^2+(y^2-1)^2+0.5x*y', 'U(1,1)', '2pi', '-2^2', '0 < 1 < 2']);
noErr(ev); near('root', ev.results[5].value, Math.SQRT2, 1e-9); near('U(1,1)', ev.results[7].value, 0.5, 1e-12); near('2pi', ev.results[8].value, 2 * Math.PI, 1e-12); near('-2^2', ev.results[9].value, -4, 0);
near("f'(1)", ev.results[3].value, Math.exp(-1 / 8) * (Math.cos(1) - Math.sin(1) / 4), 1e-6);
console.log('   kinds', ev.results.map(r => r.kind).join(' '));

// distributions: sample mean/var vs analytic
for (const [name, args] of [['Normal', [1, 2]], ['Uniform', [-1, 3]], ['Exponential', [2]], ['Gamma', [3, 2]], ['Gamma', [0.5, 1]], ['Beta', [2, 5]], ['LogNormal', [0, 0.5]], ['Laplace', [1, 2]], ['StudentT', [6]], ['Bernoulli', [0.3]], ['Binomial', [10, 0.3]], ['Poisson', [4]], ['Poisson', [60]], ['DiscreteUniform', [1, 6]]]) {
  ev = run([`X ~ ${name}(${args.join(',')})`, 'E(X)', 'Var(X)']); noErr(ev); const d = E.DIST[name];
  near(name + ' mean', ev.results[1].value, d.m(args), 0.04 * (1 + Math.sqrt(d.v(args)))); near(name + ' var', ev.results[2].value, d.v(args), 0.08 * (1 + d.v(args)));
  // pdf integrates to 1
  if (!d.d) { let s = 0; const lo = d.m(args) - 30 * Math.sqrt(d.v(args)), hi = d.m(args) + 30 * Math.sqrt(d.v(args)), n = 200000; for (let i = 0; i < n; i++) { const x = lo + (hi - lo) * (i + .5) / n; s += Math.exp(E.logpdf(d, x, args)) * (hi - lo) / n; } near(name + ' ∫pdf', s, 1, name === 'StudentT' ? 2e-3 : name === 'Gamma' && args[0] < 1 ? 2e-2 : 1e-3); }
}
// hierarchical + errors
ev = run(['B ~ Bernoulli(0.5)', 'X ~ Normal(6*B - 3, 0.5)', 'Var(X)']); noErr(ev); near('mixture var', ev.results[2].value, 9.25, 0.2);
ev = run(['a = b + 1', 'b = a', 'X ~ Normal(0, -1)', 'foo(3)', 'q = ', 'sin = 3', 'x = 1', 'x = 2', 'P(X > 0 | 1)']);
ev.results.forEach(r => console.log('   err:', r.src, '→', r.error));
// order independence
ev = run(['Y = X^2', 'X ~ Normal(0,1)']); noErr(ev);
console.log(E.toPython(run(['X ~ Normal(0, 1)', 'Y = X^2', 'Cov(X, Y)', 'P(X > 0 | Y > 2)', 'f(x) = sin(x)/x', 'integral(f, 1, 2)', 'A = [[1,2],[3,4]]', 'A*A', 'x = [-2,-1,0,1,2,3]', 'y = [-3.1,-0.8,1.2,2.9,5.1,7.0]', 'w ~ Normal(0, 5)', 'b ~ Normal(0, 5)', 'y ~ Normal(w*x + b, 0.5)', 'scatter(X,Y)']), 'Test', 1));
console.log(fails ? `\n${fails} FAILURES` : '\nALL PASS');
