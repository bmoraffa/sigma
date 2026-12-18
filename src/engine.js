/* SIGMA engine — parser, reactive evaluator, probability, inference, linear algebra, calculus.
   No DOM access in this file. */
const Engine = (() => {
'use strict';
const N = 20000;
const isArr = v => v instanceof Float64Array;
const isMat = v => !!v && v.t === 'mat';
const isFn = v => !!v && v.t === 'fn';

/* ───────── formatting ───────── */
function fmt(x, p = 4) {
  if (typeof x !== 'number') return String(x);
  if (Number.isNaN(x)) return 'undefined';
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞';
  if (x === 0) return '0';
  const a = Math.abs(x);
  let s;
  if (a >= 1e7 || a < 1e-4) {
    const [m, e] = x.toExponential(Math.max(1, p - 2)).split('e');
    s = parseFloat(m) + '×10' + String(parseInt(e, 10)).replace(/./g, ch => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(ch)]);
  } else if (Number.isInteger(x)) s = String(x);
  else s = String(parseFloat(x.toPrecision(p)));
  return s.replace('-', '−');
}

/* ───────── tokenizer & parser ───────── */
const IDS = /[A-Za-z_\u0370-\u03FF]/, IDC = /[A-Za-z0-9_\u0370-\u03FF]/;
const KW = new Set(['and', 'or']);
const AGG = new Set(['E', 'P', 'Var', 'Std', 'Cov', 'Corr', 'Median', 'Quantile']);
function normalize(s) {
  return s.replace(/[−–—]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/²/g, '^2').replace(/³/g, '^3')
    .replace(/∼/g, '~').replace(/π/g, 'pi').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≠/g, '!=').replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
}
function tokenize(s) {
  const t = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ' || c === '\t') { i++; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) {
      const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(s.slice(i));
      t.push({ k: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue;
    }
    if (IDS.test(c)) { let j = i + 1; while (j < s.length && IDC.test(s[j])) j++; t.push({ k: 'id', v: s.slice(i, j) }); i = j; continue; }
    if (c === '"') { const j = s.indexOf('"', i + 1); if (j < 0) throw new Error('This text is missing its closing quotation mark'); t.push({ k: 'str', v: s.slice(i + 1, j) }); i = j + 1; continue; }
    const two = s.slice(i, i + 2);
    if (['<=', '>=', '==', '!=', '**'].includes(two)) { t.push({ k: 'op', v: two === '**' ? '^' : two }); i += 2; continue; }
    if ("+-*/^()[],~=<>|'".includes(c)) { t.push({ k: 'op', v: c }); i++; continue; }
    throw new Error(`Unexpected character “${c}”`);
  }
  return t;
}
function parseTokens(tokens) {
  let p = 0;
  const isOp = v => p < tokens.length && tokens[p].k === 'op' && tokens[p].v === v;
  const isId = v => p < tokens.length && tokens[p].k === 'id' && tokens[p].v === v;
  const eat = v => { if (!isOp(v)) throw new Error(`Expected “${v}”`); p++; };
  const CMP = ['<', '>', '<=', '>=', '==', '!='];
  function given() { let a = or(); if (isOp('|')) { p++; a = { t: 'given', a, b: or() }; } return a; }
  function or() { let a = and(); while (isId('or')) { p++; a = { t: 'bin', op: 'or', a, b: and() }; } return a; }
  function and() { let a = cmp(); while (isId('and')) { p++; a = { t: 'bin', op: 'and', a, b: cmp() }; } return a; }
  function cmp() {
    let l = add(), res = null;
    while (p < tokens.length && tokens[p].k === 'op' && CMP.includes(tokens[p].v)) {
      const op = tokens[p++].v, r = add(), c = { t: 'bin', op, a: l, b: r };
      res = res ? { t: 'bin', op: 'and', a: res, b: c } : c; l = r;
    }
    return res || l;
  }
  function add() { let a = mul(); while (isOp('+') || isOp('-')) { const op = tokens[p++].v; a = { t: 'bin', op, a, b: mul() }; } return a; }
  function mul() {
    let a = unary();
    for (;;) {
      if (isOp('*') || isOp('/')) { const op = tokens[p++].v; a = { t: 'bin', op, a, b: unary() }; }
      else if (p > 0 && p < tokens.length && (
        (tokens[p - 1].k === 'num' && ((tokens[p].k === 'id' && !KW.has(tokens[p].v)) || isOp('('))) ||
        (tokens[p - 1].k === 'op' && tokens[p - 1].v === ')' && isOp('(')))) a = { t: 'bin', op: '*', a, b: pow() };
      else break;
    }
    return a;
  }
  function unary() { if (isOp('-')) { p++; return { t: 'neg', a: unary() }; } if (isOp('+')) { p++; return unary(); } return pow(); }
  function pow() { let a = postfix(); if (isOp('^')) { p++; a = { t: 'bin', op: '^', a, b: unary() }; } return a; }
  function postfix() { let a = primary(); while (isOp("'")) { p++; a = { t: 'call', f: 'transpose', args: [a] }; } return a; }
  function args(close) {
    const r = []; if (isOp(close)) { p++; return r; }
    for (;;) { r.push(given()); if (isOp(',')) { p++; continue; } eat(close); return r; }
  }
  function primary() {
    const k = tokens[p]; if (!k) throw new Error('The expression is incomplete');
    if (k.k === 'num') { p++; return { t: 'num', v: k.v }; }
    if (k.k === 'str') { p++; return { t: 'str', v: k.v }; }
    if (k.k === 'id') {
      p++;
      if (isOp('(')) { p++; return { t: 'call', f: k.v, args: args(')') }; }
      if (isOp('[') && AGG.has(k.v)) { p++; return { t: 'call', f: k.v, args: args(']') }; }
      return { t: 'id', v: k.v };
    }
    if (isOp('(')) { p++; const e = given(); eat(')'); return e; }
    if (isOp('[')) { p++; return { t: 'list', items: args(']') }; }
    throw new Error(`Unexpected “${k.v}”`);
  }
  const e = given();
  if (p < tokens.length) throw new Error(`Unexpected “${tokens[p].v}”`);
  return e;
}
function parseStatement(src) {
  let s = normalize(src).replace(/#.*$/, '').trim();
  if (src.trim().startsWith('#')) return { type: 'note', text: src.trim().replace(/^#+\s*/, '') };
  if (!s) return { type: 'empty' };
  let range = null;
  const rm = /^(.*?)\s+in\s*\[\s*(-?[\d.eE+-]+)\s*,\s*(-?[\d.eE+-]+)\s*\]$/.exec(s);
  if (rm) { s = rm[1].trim(); range = [parseFloat(rm[2]), parseFloat(rm[3])]; if (!(range[1] > range[0])) throw new Error('A range needs its upper bound above its lower bound'); }
  const tk = tokenize(s);
  if (tk.length >= 2 && tk[0].k === 'id' && tk[1].k === 'op') {
    const name = tk[0].v;
    if (tk[1].v === '(') {                       // f(x, y) = …
      let i = 2; const params = []; let ok = true;
      for (;;) {
        if (!tk[i] || tk[i].k !== 'id') { ok = false; break; }
        params.push(tk[i].v); i++;
        if (tk[i] && tk[i].k === 'op' && tk[i].v === ',') { i++; continue; }
        if (tk[i] && tk[i].k === 'op' && tk[i].v === ')') { i++; break; }
        ok = false; break;
      }
      if (ok && tk[i] && tk[i].k === 'op' && tk[i].v === '=') {
        if (RESERVED.has(name)) throw new Error(`“${name}” is a built-in name; choose another name for your function`);
        return { type: 'func', name, params, expr: parseTokens(tk.slice(i + 1)) };
      }
    }
    if (tk[1].v === '~') {
      const e = parseTokens(tk.slice(2));
      if (e.t !== 'call' || !DIST[e.f]) throw new Error('After “~” comes a distribution, such as Normal(0, 1)');
      return { type: 'rv', name, dist: e.f, args: e.args };
    }
    if (tk[1].v === '=') {
      if (RESERVED.has(name)) throw new Error(`“${name}” is a built-in name; choose another`);
      return { type: 'assign', name, expr: parseTokens(tk.slice(2)), range };
    }
  }
  return { type: 'expr', expr: parseTokens(tk) };
}
function free(n, out, bound) {
  switch (n.t) {
    case 'id': if (!bound || !bound.has(n.v)) out.add(n.v); break;
    case 'neg': free(n.a, out, bound); break;
    case 'bin': case 'given': free(n.a, out, bound); free(n.b, out, bound); break;
    case 'list': n.items.forEach(x => free(x, out, bound)); break;
    case 'call': if (!bound || !bound.has(n.f)) out.add(n.f); n.args.forEach(x => free(x, out, bound)); break;
  }
  return out;
}

/* ───────── special functions & random numbers ───────── */
const LG = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
function lgamma(x) {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1; let a = 1.000000000190015; const t = x + 5.5;
  for (let j = 0; j < 6; j++) a += LG[j] / (x + j + 1);
  return -t + Math.log(2.5066282746310005 * a) + (x + 0.5) * Math.log(t);
}
function erf(x) {
  const s = x < 0 ? -1 : 1; x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
}
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) {
  let a = seed >>> 0, spare = null;
  const u = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const n = () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let x, y, r; do { x = 2 * u() - 1; y = 2 * u() - 1; r = x * x + y * y; } while (r >= 1 || r === 0);
    const m = Math.sqrt(-2 * Math.log(r) / r); spare = y * m; return x * m;
  };
  const g = k => {
    if (k < 1) return g(k + 1) * Math.pow(u() || 1e-300, 1 / k);
    const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      let x, v; do { x = n(); v = 1 + c * x; } while (v <= 0);
      v = v * v * v; const w = u();
      if (w < 1 - 0.0331 * x * x * x * x || Math.log(w) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
    }
  };
  return { u, n, g };
}

/* ───────── distributions ───────── */
const L2P = Math.log(2 * Math.PI), xlogy = (x, y) => x === 0 ? 0 : x * Math.log(y), isInt = x => Number.isInteger(x);
const DIST = {
  Normal: { p: ['μ', 'σ'], ok: ([m, s]) => s > 0 && isFinite(m), s: (r, [m, s]) => m + s * r.n(), l: (x, [m, s]) => -0.5 * ((x - m) / s) ** 2 - Math.log(s) - 0.5 * L2P, m: ([m]) => m, v: ([, s]) => s * s, h: ([, s]) => 0.5 * Math.log(2 * Math.PI * Math.E * s * s), py: 'rng.normal({0}, {1}, N)', sp: 'stats.norm.logpdf({x}, {0}, {1})', doc: 'mean μ, standard deviation σ' },
  Uniform: { p: ['a', 'b'], ok: ([a, b]) => b > a, s: (r, [a, b]) => a + (b - a) * r.u(), l: (x, [a, b]) => x >= a && x <= b ? -Math.log(b - a) : -Infinity, m: ([a, b]) => (a + b) / 2, v: ([a, b]) => (b - a) ** 2 / 12, h: ([a, b]) => Math.log(b - a), py: 'rng.uniform({0}, {1}, N)', sp: 'stats.uniform.logpdf({x}, {0}, ({1}) - ({0}))', doc: 'lower a, upper b' },
  Exponential: { p: ['λ'], ok: ([k]) => k > 0, s: (r, [k]) => -Math.log(1 - r.u()) / k, l: (x, [k]) => x >= 0 ? Math.log(k) - k * x : -Infinity, m: ([k]) => 1 / k, v: ([k]) => 1 / (k * k), h: ([k]) => 1 - Math.log(k), py: 'rng.exponential(1 / ({0}), N)', sp: 'stats.expon.logpdf({x}, scale=1 / ({0}))', doc: 'rate λ' },
  Gamma: { p: ['k', 'rate'], ok: ([k, b]) => k > 0 && b > 0, s: (r, [k, b]) => r.g(k) / b, l: (x, [k, b]) => x > 0 ? k * Math.log(b) + (k - 1) * Math.log(x) - b * x - lgamma(k) : -Infinity, m: ([k, b]) => k / b, v: ([k, b]) => k / (b * b), py: 'rng.gamma({0}, 1 / ({1}), N)', sp: 'stats.gamma.logpdf({x}, {0}, scale=1 / ({1}))', doc: 'shape k, rate' },
  Beta: { p: ['α', 'β'], ok: ([a, b]) => a > 0 && b > 0, s: (r, [a, b]) => { const x = r.g(a), y = r.g(b); return x / (x + y); }, l: (x, [a, b]) => x >= 0 && x <= 1 ? xlogy(a - 1, x) + xlogy(b - 1, 1 - x) + lgamma(a + b) - lgamma(a) - lgamma(b) : -Infinity, m: ([a, b]) => a / (a + b), v: ([a, b]) => a * b / ((a + b) ** 2 * (a + b + 1)), py: 'rng.beta({0}, {1}, N)', sp: 'stats.beta.logpdf({x}, {0}, {1})', doc: 'shapes α, β' },
  LogNormal: { p: ['μ', 'σ'], ok: ([, s]) => s > 0, s: (r, [m, s]) => Math.exp(m + s * r.n()), l: (x, [m, s]) => x > 0 ? -0.5 * ((Math.log(x) - m) / s) ** 2 - Math.log(x * s) - 0.5 * L2P : -Infinity, m: ([m, s]) => Math.exp(m + s * s / 2), v: ([m, s]) => (Math.exp(s * s) - 1) * Math.exp(2 * m + s * s), py: 'rng.lognormal({0}, {1}, N)', sp: 'stats.lognorm.logpdf({x}, {1}, scale=np.exp({0}))', doc: 'log-mean μ, log-sd σ' },
  Laplace: { p: ['μ', 'b'], ok: ([, b]) => b > 0, s: (r, [m, b]) => { const u = r.u() - 0.5; return m - b * Math.sign(u) * Math.log(1 - 2 * Math.abs(u)); }, l: (x, [m, b]) => -Math.abs(x - m) / b - Math.log(2 * b), m: ([m]) => m, v: ([, b]) => 2 * b * b, h: ([, b]) => 1 + Math.log(2 * b), py: 'rng.laplace({0}, {1}, N)', sp: 'stats.laplace.logpdf({x}, {0}, {1})', doc: 'location μ, scale b' },
  Cauchy: { p: ['x₀', 'γ'], ok: ([, g]) => g > 0, s: (r, [x0, g]) => x0 + g * Math.tan(Math.PI * (r.u() - 0.5)), l: (x, [x0, g]) => -Math.log(Math.PI * g * (1 + ((x - x0) / g) ** 2)), m: () => NaN, v: () => NaN, h: ([, g]) => Math.log(4 * Math.PI * g), py: '{0} + ({1}) * rng.standard_cauchy(N)', sp: 'stats.cauchy.logpdf({x}, {0}, {1})', doc: 'location x₀, scale γ' },
  StudentT: { p: ['ν'], ok: ([v]) => v > 0, s: (r, [v]) => r.n() / Math.sqrt(2 * r.g(v / 2) / v), l: (x, [v]) => lgamma((v + 1) / 2) - lgamma(v / 2) - 0.5 * Math.log(v * Math.PI) - (v + 1) / 2 * Math.log(1 + x * x / v), m: ([v]) => v > 1 ? 0 : NaN, v: ([v]) => v > 2 ? v / (v - 2) : NaN, py: 'rng.standard_t({0}, N)', sp: 'stats.t.logpdf({x}, {0})', doc: 'degrees of freedom ν' },
  Bernoulli: { d: 1, p: ['p'], ok: ([p]) => p >= 0 && p <= 1, s: (r, [p]) => +(r.u() < p), l: (x, [p]) => x === 1 ? Math.log(p) : x === 0 ? Math.log(1 - p) : -Infinity, m: ([p]) => p, v: ([p]) => p * (1 - p), py: 'rng.binomial(1, {0}, N)', sp: 'stats.bernoulli.logpmf({x}, {0})', doc: 'success probability p' },
  Binomial: { d: 1, p: ['n', 'p'], ok: ([n, p]) => isInt(n) && n >= 0 && p >= 0 && p <= 1, s: (r, [n, p]) => { if (n > 400) return Math.min(n, Math.max(0, Math.round(n * p + Math.sqrt(n * p * (1 - p)) * r.n()))); let k = 0; for (let i = 0; i < n; i++) if (r.u() < p) k++; return k; }, l: (x, [n, p]) => isInt(x) && x >= 0 && x <= n ? lgamma(n + 1) - lgamma(x + 1) - lgamma(n - x + 1) + xlogy(x, p) + xlogy(n - x, 1 - p) : -Infinity, m: ([n, p]) => n * p, v: ([n, p]) => n * p * (1 - p), py: 'rng.binomial({0}, {1}, N)', sp: 'stats.binom.logpmf({x}, {0}, {1})', doc: 'trials n, success probability p' },
  Poisson: { d: 1, p: ['λ'], ok: ([k]) => k > 0, s: (r, [k]) => { if (k > 40) return Math.max(0, Math.round(k + Math.sqrt(k) * r.n())); const L = Math.exp(-k); let n = 0, q = r.u(); while (q > L) { n++; q *= r.u(); } return n; }, l: (x, [k]) => isInt(x) && x >= 0 ? x * Math.log(k) - k - lgamma(x + 1) : -Infinity, m: ([k]) => k, v: ([k]) => k, py: 'rng.poisson({0}, N)', sp: 'stats.poisson.logpmf({x}, {0})', doc: 'rate λ' },
  DiscreteUniform: { d: 1, p: ['a', 'b'], ok: ([a, b]) => isInt(a) && isInt(b) && b >= a, s: (r, [a, b]) => a + Math.floor(r.u() * (b - a + 1)), l: (x, [a, b]) => isInt(x) && x >= a && x <= b ? -Math.log(b - a + 1) : -Infinity, m: ([a, b]) => (a + b) / 2, v: ([a, b]) => ((b - a + 1) ** 2 - 1) / 12, py: 'rng.integers({0}, ({1}) + 1, N)', sp: 'stats.randint.logpmf({x}, {0}, ({1}) + 1)', doc: 'integers a through b' },
  HalfNormal: { p: ['σ'], ok: ([s]) => s > 0, s: (r, [s]) => Math.abs(s * r.n()), l: (x, [s]) => x >= 0 ? Math.log(2) - 0.5 * (x / s) ** 2 - Math.log(s) - 0.5 * L2P : -Infinity, m: ([s]) => s * Math.sqrt(2 / Math.PI), v: ([s]) => s * s * (1 - 2 / Math.PI), py: 'np.abs(rng.normal(0, {0}, N))', sp: 'stats.halfnorm.logpdf({x}, scale={0})', doc: 'scale σ' },
  ChiSquared: { p: ['k'], ok: ([k]) => k > 0, s: (r, [k]) => 2 * r.g(k / 2), l: (x, [k]) => x > 0 ? (k / 2 - 1) * Math.log(x) - x / 2 - (k / 2) * Math.LN2 - lgamma(k / 2) : -Infinity, m: ([k]) => k, v: ([k]) => 2 * k, py: 'rng.chisquare({0}, N)', sp: 'stats.chi2.logpdf({x}, {0})', doc: 'degrees of freedom k' },
  Weibull: { p: ['k', 'λ'], ok: ([k, l]) => k > 0 && l > 0, s: (r, [k, l]) => l * Math.pow(-Math.log(1 - r.u()), 1 / k), l: (x, [k, l]) => x > 0 ? Math.log(k / l) + (k - 1) * Math.log(x / l) - Math.pow(x / l, k) : -Infinity, m: ([k, l]) => l * Math.exp(lgamma(1 + 1 / k)), v: ([k, l]) => l * l * (Math.exp(lgamma(1 + 2 / k)) - Math.exp(2 * lgamma(1 + 1 / k))), py: '({1}) * rng.weibull({0}, N)', sp: 'stats.weibull_min.logpdf({x}, {0}, scale={1})', doc: 'shape k, scale λ' },
  Geometric: { d: 1, p: ['p'], ok: ([p]) => p > 0 && p <= 1, s: (r, [p]) => p === 1 ? 1 : Math.floor(Math.log(1 - r.u()) / Math.log(1 - p)) + 1, l: (x, [p]) => isInt(x) && x >= 1 ? xlogy(x - 1, 1 - p) + Math.log(p) : -Infinity, m: ([p]) => 1 / p, v: ([p]) => (1 - p) / (p * p), py: 'rng.geometric({0}, N)', sp: 'stats.geom.logpmf({x}, {0})', doc: 'success probability p (number of trials until the first success)' },
};
const logpdf = (d, x, p) => { if (!d.ok(p)) return -Infinity; const v = d.l(x, p); return v === v ? v : -Infinity; };

/* ───────── vectors, matrices ───────── */
function un(a, f) { if (!isArr(a)) return f(a); const o = new Float64Array(a.length); for (let i = 0; i < a.length; i++) o[i] = f(a[i]); if (a.isRV) o.isRV = true; return o; }
function bin(a, b, f) {
  const aa = isArr(a), ba = isArr(b);
  if (!aa && !ba) return f(a, b);
  if (aa && ba && a.length !== b.length) throw new Error(`These two vectors have different lengths (${a.length} and ${b.length})`);
  const n = aa ? a.length : b.length, o = new Float64Array(n);
  if (aa && ba) for (let i = 0; i < n; i++) o[i] = f(a[i], b[i]);
  else if (aa) for (let i = 0; i < n; i++) o[i] = f(a[i], b);
  else for (let i = 0; i < n; i++) o[i] = f(a, b[i]);
  if ((aa && a.isRV) || (ba && b.isRV)) o.isRV = true;
  return o;
}
const OPS = { '+': (x, y) => x + y, '-': (x, y) => x - y, '*': (x, y) => x * y, '/': (x, y) => x / y, '^': Math.pow,
  '<': (x, y) => +(x < y), '>': (x, y) => +(x > y), '<=': (x, y) => +(x <= y), '>=': (x, y) => +(x >= y), '==': (x, y) => +(x === y), '!=': (x, y) => +(x !== y),
  and: (x, y) => +(x !== 0 && y !== 0), or: (x, y) => +(x !== 0 || y !== 0) };
const mat = (r, c, f) => { const d = []; for (let i = 0; i < r; i++) { const row = new Float64Array(c); for (let j = 0; j < c; j++) row[j] = f(i, j); d.push(row); } return { t: 'mat', r, c, d }; };
const mmap = (A, f) => mat(A.r, A.c, (i, j) => f(A.d[i][j]));
function mmul(A, B) { if (A.c !== B.r) throw new Error(`Cannot multiply a ${A.r}×${A.c} matrix by a ${B.r}×${B.c} matrix`); return mat(A.r, B.c, (i, j) => { let s = 0; for (let k = 0; k < A.c; k++) s += A.d[i][k] * B.d[k][j]; return s; }); }
const sq = A => { if (A.r !== A.c) throw new Error('This needs a square matrix'); return A; };
function lu(A) {
  sq(A); const n = A.r, M = A.d.map(r => Float64Array.from(r)); let det = 1;
  for (let k = 0; k < n; k++) {
    let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
    if (Math.abs(M[p][k]) < 1e-14) return 0;
    if (p !== k) { [M[p], M[k]] = [M[k], M[p]]; det = -det; }
    det *= M[k][k];
    for (let i = k + 1; i < n; i++) { const f = M[i][k] / M[k][k]; for (let j = k; j < n; j++) M[i][j] -= f * M[k][j]; }
  }
  return det;
}
function inv(A) {
  sq(A); const n = A.r, M = A.d.map((r, i) => { const x = new Float64Array(2 * n); x.set(r); x[n + i] = 1; return x; });
  for (let k = 0; k < n; k++) {
    let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
    if (Math.abs(M[p][k]) < 1e-13) throw new Error('This matrix is singular, so it has no inverse');
    [M[p], M[k]] = [M[k], M[p]];
    const d = M[k][k]; for (let j = 0; j < 2 * n; j++) M[k][j] /= d;
    for (let i = 0; i < n; i++) if (i !== k) { const f = M[i][k]; if (f) for (let j = 0; j < 2 * n; j++) M[i][j] -= f * M[k][j]; }
  }
  return mat(n, n, (i, j) => M[i][n + j]);
}
function rank(A) {
  const M = A.d.map(r => Float64Array.from(r)); let rk = 0; const scale = Math.max(1e-300, ...M.flatMap(r => Array.from(r, Math.abs)));
  for (let c = 0; c < A.c && rk < A.r; c++) {
    let p = rk; for (let i = rk + 1; i < A.r; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
    if (Math.abs(M[p][c]) < 1e-10 * scale) continue;
    [M[p], M[rk]] = [M[rk], M[p]];
    for (let i = rk + 1; i < A.r; i++) { const f = M[i][c] / M[rk][c]; for (let j = c; j < A.c; j++) M[i][j] -= f * M[rk][j]; }
    rk++;
  }
  return rk;
}
const transpose = A => mat(A.c, A.r, (i, j) => A.d[j][i]);
const isSym = A => A.r === A.c && A.d.every((r, i) => r.every((v, j) => Math.abs(v - A.d[j][i]) <= 1e-9 * (1 + Math.abs(v))));
function jacobi(A) {       // symmetric eigen-decomposition → {values (desc), vectors (columns)}
  const n = A.r, a = A.d.map(r => Array.from(r)), V = []; for (let i = 0; i < n; i++) { V.push(new Array(n).fill(0)); V[i][i] = 1; }
  for (let sweep = 0; sweep < 80; sweep++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] * a[i][j];
    if (off < 1e-22) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(a[p][q]) < 1e-300) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
    }
  }
  const idx = [...Array(n).keys()].sort((i, j) => a[j][j] - a[i][i]);
  return { values: idx.map(i => a[i][i]), vectors: idx.map(i => V.map(r => r[i])) };
}
/* eigenvalues: symmetric (any size) or general 2×2. Returns {re:[], im:[], vectors?} or null. */
function eigen(A) {
  if (A.r !== A.c) return null;
  if (isSym(A)) { const j = jacobi(A); return { re: j.values, im: j.values.map(() => 0), vectors: j.vectors }; }
  if (A.r === 2) {
    const [a, b] = A.d[0], [c, d] = A.d[1], tr = a + d, det = a * d - b * c, disc = tr * tr / 4 - det;
    if (disc < 0) return { re: [tr / 2, tr / 2], im: [Math.sqrt(-disc), -Math.sqrt(-disc)] };
    const l1 = tr / 2 + Math.sqrt(disc), l2 = tr / 2 - Math.sqrt(disc);
    const vec = l => { let v = Math.abs(b) > 1e-12 ? [b, l - a] : Math.abs(c) > 1e-12 ? [l - d, c] : (Math.abs(l - a) < Math.abs(l - d) ? [1, 0] : [0, 1]); const m = Math.hypot(v[0], v[1]) || 1; return [v[0] / m, v[1] / m]; };
    return { re: [l1, l2], im: [0, 0], vectors: [vec(l1), vec(l2)] };
  }
  return hqr(A);
}
function hqr(A) {
  const n = A.r, a = []; for (let i = 0; i <= n; i++) { a.push(new Float64Array(n + 1)); if (i) for (let j = 1; j <= n; j++) a[i][j] = A.d[i - 1][j - 1]; }
  for (let m = 2; m < n; m++) {
    let x = 0, i = m; for (let j = m; j <= n; j++) if (Math.abs(a[j][m - 1]) > Math.abs(x)) { x = a[j][m - 1]; i = j; }
    if (i !== m) { for (let j = m - 1; j <= n; j++) { const t = a[i][j]; a[i][j] = a[m][j]; a[m][j] = t; } for (let j = 1; j <= n; j++) { const t = a[j][i]; a[j][i] = a[j][m]; a[j][m] = t; } }
    if (x) for (i = m + 1; i <= n; i++) { let y = a[i][m - 1]; if (y !== 0) { y /= x; a[i][m - 1] = y; for (let j = m; j <= n; j++) a[i][j] -= y * a[m][j]; for (let j = 1; j <= n; j++) a[j][m] += y * a[j][i]; } }
  }
  for (let i = 3; i <= n; i++) for (let j = 1; j <= i - 2; j++) a[i][j] = 0;
  const wr = new Array(n + 1).fill(0), wi = new Array(n + 1).fill(0), SIGN = (x, y) => y >= 0 ? Math.abs(x) : -Math.abs(x);
  let nn = n, t = 0, anorm = 0, p = 0, q = 0, r = 0, s, x, y, z, w, u, v, l, m, its;
  for (let i = 1; i <= n; i++) for (let j = Math.max(i - 1, 1); j <= n; j++) anorm += Math.abs(a[i][j]);
  while (nn >= 1) {
    its = 0;
    do {
      for (l = nn; l >= 2; l--) { s = Math.abs(a[l - 1][l - 1]) + Math.abs(a[l][l]); if (s === 0) s = anorm; if (Math.abs(a[l][l - 1]) + s === s) { a[l][l - 1] = 0; break; } }
      x = a[nn][nn];
      if (l === nn) { wr[nn] = x + t; wi[nn--] = 0; }
      else {
        y = a[nn - 1][nn - 1]; w = a[nn][nn - 1] * a[nn - 1][nn];
        if (l === nn - 1) {
          p = 0.5 * (y - x); q = p * p + w; z = Math.sqrt(Math.abs(q)); x += t;
          if (q >= 0) { z = p + SIGN(z, p); wr[nn - 1] = wr[nn] = x + z; if (z) wr[nn] = x - w / z; wi[nn - 1] = wi[nn] = 0; }
          else { wr[nn - 1] = wr[nn] = x + p; wi[nn] = z; wi[nn - 1] = -z; }
          nn -= 2;
        } else {
          if (its === 60) return null;
          if (its === 10 || its === 20) { t += x; for (let i = 1; i <= nn; i++) a[i][i] -= x; s = Math.abs(a[nn][nn - 1]) + Math.abs(a[nn - 1][nn - 2]); y = x = 0.75 * s; w = -0.4375 * s * s; }
          ++its;
          for (m = nn - 2; m >= l; m--) {
            z = a[m][m]; r = x - z; s = y - z; p = (r * s - w) / a[m + 1][m] + a[m][m + 1]; q = a[m + 1][m + 1] - z - r - s; r = a[m + 2][m + 1];
            s = Math.abs(p) + Math.abs(q) + Math.abs(r); p /= s; q /= s; r /= s;
            if (m === l) break;
            u = Math.abs(a[m][m - 1]) * (Math.abs(q) + Math.abs(r)); v = Math.abs(p) * (Math.abs(a[m - 1][m - 1]) + Math.abs(z) + Math.abs(a[m + 1][m + 1]));
            if (u + v === v) break;
          }
          for (let i = m + 2; i <= nn; i++) { a[i][i - 2] = 0; if (i !== m + 2) a[i][i - 3] = 0; }
          for (let k = m; k <= nn - 1; k++) {
            if (k !== m) { p = a[k][k - 1]; q = a[k + 1][k - 1]; r = 0; if (k !== nn - 1) r = a[k + 2][k - 1]; x = Math.abs(p) + Math.abs(q) + Math.abs(r); if (x !== 0) { p /= x; q /= x; r /= x; } }
            s = SIGN(Math.sqrt(p * p + q * q + r * r), p);
            if (s !== 0) {
              if (k === m) { if (l !== m) a[k][k - 1] = -a[k][k - 1]; } else a[k][k - 1] = -s * x;
              p += s; x = p / s; y = q / s; z = r / s; q /= p; r /= p;
              for (let j = k; j <= nn; j++) { p = a[k][j] + q * a[k + 1][j]; if (k !== nn - 1) { p += r * a[k + 2][j]; a[k + 2][j] -= p * z; } a[k + 1][j] -= p * y; a[k][j] -= p * x; }
              const mmin = nn < k + 3 ? nn : k + 3;
              for (let i = l; i <= mmin; i++) { p = x * a[i][k] + y * a[i][k + 1]; if (k !== nn - 1) { p += z * a[i][k + 2]; a[i][k + 2] -= p * r; } a[i][k + 1] -= p * q; a[i][k] -= p; }
            }
          }
        }
      }
    } while (l < nn - 1);
  }
  const idx = [...Array(n).keys()].sort((i, j) => (wr[j + 1] - wr[i + 1]) || (wi[j + 1] - wi[i + 1]));
  return { re: idx.map(i => wr[i + 1]), im: idx.map(i => wi[i + 1]) };
}
const singular = A => jacobi(mmul(transpose(A), A)).values.map(v => Math.sqrt(Math.max(0, v))).slice(0, Math.min(A.r, A.c));
function matop(op, a, b, node) {
  const out = matop0(op, a, b, node), lb = (isMat(a) && a.labels) || (isMat(b) && b.labels);
  if (isMat(out) && lb && lb.length === out.r) out.labels = lb;
  return out;
}
function matop0(op, a, b, node) {
  const ma = isMat(a), mb = isMat(b);
  if (op === '+' || op === '-') {
    const f = OPS[op];
    if (ma && mb) { if (a.r !== b.r || a.c !== b.c) throw new Error('Matrices must have the same shape to be added'); return mat(a.r, a.c, (i, j) => f(a.d[i][j], b.d[i][j])); }
    if (ma && typeof b === 'number') return mmap(a, x => f(x, b));
    if (mb && typeof a === 'number') return mmap(b, x => f(a, x));
  }
  if (op === '*') {
    if (ma && mb) { node._mm = true; return mmul(a, b); }
    if (ma && typeof b === 'number') return mmap(a, x => x * b);
    if (mb && typeof a === 'number') return mmap(b, x => x * a);
    if (ma && isArr(b)) { if (b.length !== a.c) throw new Error(`A ${a.r}×${a.c} matrix needs a vector of length ${a.c}`); node._mm = true; return Float64Array.from(a.d, r => r.reduce((s, v, j) => s + v * b[j], 0)); }
  }
  if (op === '/' && ma && typeof b === 'number') return mmap(a, x => x / b);
  if (op === '^' && ma && typeof b === 'number' && Number.isInteger(b)) {
    node._mp = true; sq(a); let base = b < 0 ? inv(a) : a, e = Math.abs(b), r = mat(a.r, a.r, (i, j) => +(i === j));
    while (e) { if (e & 1) r = mmul(r, base); base = mmul(base, base); e >>= 1; } return r;
  }
  throw new Error(`“${op}” is not defined for these operands`);
}

/* ───────── statistics ───────── */
const mean = x => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i]; return s / x.length; };
const variance = x => { if (x.length < 2) return 0; const m = mean(x); let s = 0; for (let i = 0; i < x.length; i++) s += (x[i] - m) ** 2; return s / (x.length - 1); };
const sorted = x => Float64Array.from(x).sort();
const qs = (s, q) => { const h = (s.length - 1) * q, i = Math.floor(h); return s[i] + (h - i) * ((s[Math.min(i + 1, s.length - 1)]) - s[i]); };
function cov(x, y) { if (x.length !== y.length) throw new Error('Covariance needs two variables of the same length'); const mx = mean(x), my = mean(y); let s = 0; for (let i = 0; i < x.length; i++) s += (x[i] - mx) * (y[i] - my); return s / (x.length - 1); }
function summary(x) {
  const s = sorted(x), m = mean(x), v = variance(x), sd = Math.sqrt(v); let k3 = 0, k4 = 0;
  for (let i = 0; i < x.length; i++) { const z = (x[i] - m) / (sd || 1); k3 += z * z * z; k4 += z * z * z * z; }
  return { n: x.length, mean: m, var: v, sd, min: s[0], max: s[s.length - 1], median: qs(s, .5), q025: qs(s, .025), q975: qs(s, .975), q25: qs(s, .25), q75: qs(s, .75), skew: k3 / x.length, kurt: k4 / x.length - 3, sorted: s };
}

/* ───────── a small multilayer perceptron (binary classification, Adam) ───────── */
const NN = {
  ACT: { tanh: [Math.tanh, a => 1 - a * a], relu: [x => x > 0 ? x : 0, a => a > 0 ? 1 : 0], sigmoid: [x => 1 / (1 + Math.exp(-x)), a => a * (1 - a)] },
  init(sizes, act, seed) {
    const g = rng(seed), W = [], b = [];
    for (let l = 0; l < sizes.length - 1; l++) { const fi = sizes[l], w = new Float64Array(fi * sizes[l + 1]), s = Math.sqrt((act === 'relu' ? 2 : 1) / fi); for (let i = 0; i < w.length; i++) w[i] = s * g.n(); W.push(w); b.push(new Float64Array(sizes[l + 1])); }
    const z = arr => arr.map(w => new Float64Array(w.length));
    return { sizes, act, W, b, mW: z(W), vW: z(W), mb: z(b), vb: z(b), t: 0, a: sizes.map(n => new Float64Array(n)) };
  },
  forward(net, x, y) {
    const { sizes, W, b, a } = net, f = NN.ACT[net.act][0], Lr = sizes.length - 1; a[0][0] = x; a[0][1] = y;
    for (let l = 0; l < Lr; l++) { const fi = sizes[l], fo = sizes[l + 1], w = W[l], ai = a[l], ao = a[l + 1]; for (let o = 0; o < fo; o++) { let s = b[l][o]; for (let i = 0; i < fi; i++) s += w[o * fi + i] * ai[i]; ao[o] = l === Lr - 1 ? 1 / (1 + Math.exp(-s)) : f(s); } }
    return a[Lr][0];
  },
  step(net, D, lr) {
    const { sizes, W, b, a } = net, df = NN.ACT[net.act][1], Lr = sizes.length - 1, gW = W.map(w => new Float64Array(w.length)), gb = b.map(x => new Float64Array(x.length)), del = sizes.map(n => new Float64Array(n)); let loss = 0, ok = 0;
    for (let s = 0; s < D.n; s++) {
      const p = NN.forward(net, D.X[2 * s], D.X[2 * s + 1]), t = D.y[s]; loss -= t ? Math.log(p + 1e-12) : Math.log(1 - p + 1e-12); if ((p > .5 ? 1 : 0) === t) ok++;
      del[Lr][0] = p - t;
      for (let l = Lr - 1; l >= 0; l--) {
        const fi = sizes[l], fo = sizes[l + 1], w = W[l], dl = del[l + 1], ai = a[l];
        for (let o = 0; o < fo; o++) { const dd = dl[o]; gb[l][o] += dd; for (let i = 0; i < fi; i++) gW[l][o * fi + i] += dd * ai[i]; }
        if (l > 0) { const dp = del[l]; for (let i = 0; i < fi; i++) { let q = 0; for (let o = 0; o < fo; o++) q += w[o * fi + i] * dl[o]; dp[i] = q * df(ai[i]); } }
      }
    }
    net.t++; const b1 = .9, b2 = .999, c1 = 1 - Math.pow(b1, net.t), c2 = 1 - Math.pow(b2, net.t), gn = [];
    const upd = (p, gr, m, v) => { let s = 0; for (let i = 0; i < p.length; i++) { const gi = gr[i] / D.n; s += gi * gi; m[i] = b1 * m[i] + (1 - b1) * gi; v[i] = b2 * v[i] + (1 - b2) * gi * gi; p[i] -= lr * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8); } return s; };
    for (let l = 0; l < Lr; l++) gn.push(Math.sqrt(upd(W[l], gW[l], net.mW[l], net.vW[l]) + upd(b[l], gb[l], net.mb[l], net.vb[l])));
    return { loss: loss / D.n, acc: ok / D.n, gnorm: gn };
  },
};

/* ───────── evaluator ───────── */
const F1 = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  exp: Math.exp, log: Math.log, ln: Math.log, log2: Math.log2, log10: Math.log10, sqrt: Math.sqrt, abs: Math.abs, sign: Math.sign, floor: Math.floor, ceil: Math.ceil, round: Math.round,
  sigmoid: x => 1 / (1 + Math.exp(-x)), relu: x => x > 0 ? x : 0, step: x => +(x >= 0), erf, Phi: x => 0.5 * (1 + erf(x / Math.SQRT2)), lgamma, gamma: x => Math.exp(lgamma(x)) };
const F2 = { atan2: Math.atan2, mod: (a, b) => ((a % b) + b) % b, pow: Math.pow };
const CONST = { pi: Math.PI, e: Math.E, inf: Infinity };
const SPECIAL = ['E', 'mean', 'Var', 'var', 'Std', 'std', 'sd', 'Median', 'median', 'P', 'Cov', 'cov', 'Corr', 'corr', 'Quantile', 'quantile', 'sum', 'len', 'count', 'min', 'max',
  'D', 'deriv', 'integral', 'root', 'scatter', 'det', 'inv', 'tr', 'trace', 'transpose', 'rank', 'eig', 'svd', 'norm', 'dot', 'eye', 'solve', 'cond',
  'randn', 'softmax', 'cosine', 'pos', 'embed', 'stationary', 'moons', 'circles', 'spiral', 'blobs', 'xor', 'mlp', 'attention', 'pca', 'sde', 'flow', 'sweep'];
const RESERVED = new Set([...Object.keys(F1), ...Object.keys(F2), ...SPECIAL, ...Object.keys(DIST), 'and', 'or', 'in']); RESERVED.delete('D');

function lookup(name, c) {
  if (c.scope && name in c.scope) return c.scope[name];
  if (c.env.has(name)) return c.env.get(name);
  if (name in CONST) return CONST[name];
  if (RESERVED.has(name)) throw new Error(`“${name}” is a function; give it arguments in parentheses`);
  throw new Error(`“${name}” is not defined`);
}
function callFn(u, vals, c) {
  if (vals.length !== u.params.length) throw new Error(`${u.name} takes ${u.params.length} argument${u.params.length === 1 ? '' : 's'}`);
  const sc = Object.create(c.scope || null); u.params.forEach((p, i) => { sc[p] = vals[i]; });
  return ev(u.body, { env: c.env, scope: sc, out: c.out, seed: c.seed, name: c.name });
}
function pick(node, c) {
  let x, m = null;
  if (node.t === 'given') { x = ev(node.a, c); m = ev(node.b, c); if (!isArr(m)) throw new Error('The condition after “|” must involve a random variable'); }
  else x = ev(node, c);
  if (typeof x === 'number') x = m ? new Float64Array(m.length).fill(x) : Float64Array.of(x);
  if (!isArr(x)) throw new Error('Expected a random variable or a data vector here');
  if (!m) return x;
  if (m.length !== x.length) throw new Error('The variable and its condition have different lengths');
  let k = 0; for (let i = 0; i < m.length; i++) if (m[i]) k++;
  c.out.nsel = k;
  if (!k) throw new Error('The conditioning event never occurred in the sample, so this is undefined');
  const o = new Float64Array(k); k = 0; for (let i = 0; i < m.length; i++) if (m[i]) o[k++] = x[i];
  return o;
}
const needFn = (node, c) => { const f = ev(node, c); if (!isFn(f)) throw new Error('The first argument must be a function you have defined, such as f'); return f; };
const num = (node, c, what) => { const v = ev(node, c); if (typeof v !== 'number') throw new Error(`${what} must be a number`); return v; };
const needMat = (node, c) => { const v = ev(node, c); if (!isMat(v)) throw new Error('This needs a matrix, such as [[1, 2], [3, 4]]'); return v; };
function call(n, c) {
  const f = n.f, A = n.args, argc = k => { if (A.length !== k) throw new Error(`${f} takes ${k} argument${k === 1 ? '' : 's'}`); };
  const u = c.scope && f in c.scope ? c.scope[f] : c.env.get(f);
  if (isFn(u)) return callFn(u, A.map(a => ev(a, c)), c);
  if (u !== undefined && f !== 'D') throw new Error(`“${f}” is not a function`);
  switch (f) {
    case 'E': case 'mean': { argc(1); const x = pick(A[0], c); const m = mean(x); c.out.se = Math.sqrt(variance(x) / x.length); return m; }
    case 'P': { argc(1); const x = pick(A[0], c); const p = mean(x); c.out.se = Math.sqrt(Math.max(p * (1 - p), 0) / x.length); return p; }
    case 'Var': case 'var': argc(1); return variance(pick(A[0], c));
    case 'Std': case 'std': case 'sd': argc(1); return Math.sqrt(variance(pick(A[0], c)));
    case 'Median': case 'median': argc(1); return qs(sorted(pick(A[0], c)), .5);
    case 'Quantile': case 'quantile': argc(2); return qs(sorted(pick(A[0], c)), num(A[1], c, 'The quantile level'));
    case 'Cov': case 'cov': { argc(2); const x = pick(A[0], c), y = pick(A[1], c); const v = cov(x, y); const mx = mean(x), my = mean(y), pr = new Float64Array(x.length); for (let i = 0; i < x.length; i++) pr[i] = (x[i] - mx) * (y[i] - my); c.out.se = Math.sqrt(variance(pr) / x.length); return v; }
    case 'Corr': case 'corr': { argc(2); const x = pick(A[0], c), y = pick(A[1], c); return cov(x, y) / Math.sqrt(variance(x) * variance(y)); }
    case 'sum': { argc(1); const x = pick(A[0], c); return mean(x) * x.length; }
    case 'len': case 'count': argc(1); return pick(A[0], c).length;
    case 'min': case 'max': {
      if (A.length === 1) { const x = pick(A[0], c); let m = x[0]; for (let i = 1; i < x.length; i++) if (f === 'min' ? x[i] < m : x[i] > m) m = x[i]; return m; }
      argc(2); return bin(ev(A[0], c), ev(A[1], c), f === 'min' ? Math.min : Math.max);
    }
    case 'D': case 'deriv': { argc(2); const fn = needFn(A[0], c), x = ev(A[1], c), h = 1e-5; return bin(bin(callFn(fn, [bin(x, h, OPS['+'])], c), callFn(fn, [bin(x, h, OPS['-'])], c), OPS['-']), 2 * h, OPS['/']); }
    case 'integral': { argc(3); return integrate(needFn(A[0], c), num(A[1], c, 'The lower limit'), num(A[2], c, 'The upper limit'), c); }
    case 'root': {
      argc(3); const fn = needFn(A[0], c); let a = num(A[1], c, 'The left end'), b = num(A[2], c, 'The right end'), fa = callFn(fn, [a], c), fb = callFn(fn, [b], c);
      if (!(fa * fb <= 0)) throw new Error('root(f, a, b) needs f(a) and f(b) to have opposite signs');
      for (let i = 0; i < 80; i++) { const m = (a + b) / 2, fm = callFn(fn, [m], c); if (fa * fm <= 0) { b = m; fb = fm; } else { a = m; fa = fm; } }
      return (a + b) / 2;
    }
    case 'scatter': { argc(2); const x = ev(A[0], c), y = ev(A[1], c); if (!isArr(x) || !isArr(y) || x.length !== y.length) throw new Error('scatter(X, Y) needs two variables of the same length'); return { t: 'scatter', x, y }; }
    case 'det': argc(1); return lu(needMat(A[0], c));
    case 'inv': argc(1); return inv(needMat(A[0], c));
    case 'tr': case 'trace': { argc(1); const M = sq(needMat(A[0], c)); return M.d.reduce((s, r, i) => s + r[i], 0); }
    case 'transpose': argc(1); return transpose(needMat(A[0], c));
    case 'rank': argc(1); return rank(needMat(A[0], c));
    case 'eig': { argc(1); const e = eigen(needMat(A[0], c)); if (!e) throw new Error('The eigenvalue iteration did not converge for this matrix'); if (e.im.some(v => v !== 0)) throw new Error('This matrix has complex eigenvalues; select the matrix to see them in the inspector'); return Float64Array.from(e.re); }
    case 'svd': argc(1); return Float64Array.from(singular(needMat(A[0], c)));
    case 'cond': { argc(1); const s = singular(needMat(A[0], c)); return s[0] / s[s.length - 1]; }
    case 'norm': { argc(1); const v = ev(A[0], c); if (isMat(v)) return Math.sqrt(v.d.reduce((s, r) => s + r.reduce((q, x) => q + x * x, 0), 0)); if (isArr(v)) return Math.sqrt(v.reduce((s, x) => s + x * x, 0)); return Math.abs(v); }
    case 'dot': { argc(2); const x = ev(A[0], c), y = ev(A[1], c); if (!isArr(x) || !isArr(y) || x.length !== y.length) throw new Error('dot needs two vectors of the same length'); let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * y[i]; return s; }
    case 'eye': { argc(1); const k = num(A[0], c, 'The size'); return mat(k, k, (i, j) => +(i === j)); }
    case 'solve': { argc(2); const M = needMat(A[0], c), b = ev(A[1], c); if (!isArr(b) || b.length !== M.r) throw new Error('solve(A, b) needs a vector b with one entry per row of A'); const I = inv(M); return Float64Array.from(I.d, r => r.reduce((s, v, j) => s + v * b[j], 0)); }
  }
  switch (f) {
    case 'randn': { argc(2); const rr = num(A[0], c, 'The number of rows'), cc = num(A[1], c, 'The number of columns'), g = rng(hash(c.name + 'randn') ^ c.seed); if (!(rr >= 1 && cc >= 1 && rr * cc <= 4096)) throw new Error('randn(rows, columns) makes matrices of up to 4,096 entries'); return mat(rr, cc, () => g.n()); }
    case 'softmax': { argc(1); const v = ev(A[0], c), sm = x => { let mx = -Infinity; for (const q of x) if (q > mx) mx = q; let s = 0; const o = Float64Array.from(x, q => Math.exp(q - mx)); for (const q of o) s += q; return o.map(q => q / s); };
      if (isMat(v)) { const o = { t: 'mat', r: v.r, c: v.c, d: v.d.map(sm) }; if (v.labels) o.labels = v.labels; return o; } if (isArr(v) && !v.isRV) return sm(v); throw new Error('softmax takes a vector or a matrix (it acts on each row)'); }
    case 'cosine': { argc(1); const M = needMat(A[0], c), nr = M.d.map(r => Math.sqrt(r.reduce((s, x) => s + x * x, 0)) || 1), o = mat(M.r, M.r, (i, j) => M.d[i].reduce((s, x, k) => s + x * M.d[j][k], 0) / (nr[i] * nr[j])); if (M.labels) { o.labels = M.labels; o.colLabels = M.labels; } return o; }
    case 'pos': { argc(2); const nn = num(A[0], c, 'The number of positions'), d = num(A[1], c, 'The dimension'); return mat(nn, d, (i, j) => { const w = i / Math.pow(10000, 2 * Math.floor(j / 2) / d); return j % 2 ? Math.cos(w) : Math.sin(w); }); }
    case 'embed': { argc(2); const txt = ev(A[0], c), d = num(A[1], c, 'The dimension'); if (typeof txt !== 'string') throw new Error('embed takes text in quotation marks and a dimension: embed("the cat sat", 8)');
      const tok = txt.toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, ' ').split(/\s+/).filter(Boolean); if (!tok.length || tok.length > 40) throw new Error('embed needs between 1 and 40 words'); if (!(d >= 2 && d <= 64)) throw new Error('The embedding dimension must be between 2 and 64');
      const rows = tok.map(w => { const g = rng(hash('tok:' + w)); return Float64Array.from({ length: d }, () => g.n()); }), o = { t: 'mat', r: tok.length, c: d, d: rows, labels: tok }; return o; }
    case 'stationary': { argc(1); const P = sq(needMat(A[0], c)); if (P.d.some(r => Math.abs(r.reduce((s, x) => s + x, 0) - 1) > 1e-6 || r.some(x => x < 0))) throw new Error('A transition matrix needs non-negative rows that each sum to 1');
      let pi = new Float64Array(P.r).fill(1 / P.r); for (let it = 0; it < 5000; it++) { const nx = new Float64Array(P.r); for (let i = 0; i < P.r; i++) for (let j = 0; j < P.r; j++) nx[j] += pi[i] * P.d[i][j]; let df = 0; for (let j = 0; j < P.r; j++) df += Math.abs(nx[j] - pi[j]); pi = nx; if (df < 1e-13) break; } return pi; }
    case 'moons': case 'circles': case 'spiral': case 'blobs': case 'xor': {
      if (A.length > 2) throw new Error(`${f}(n, noise) takes at most two arguments`);
      const n = A.length ? Math.round(num(A[0], c, 'The number of points')) : 200, def = { moons: .12, circles: .08, spiral: .05, blobs: .45, xor: .05 }[f], nz = A.length > 1 ? num(A[1], c, 'The noise level') : def;
      if (!(n >= 10 && n <= 1000)) throw new Error('Datasets hold between 10 and 1,000 points');
      const g = rng(hash(f) ^ c.seed), X = new Float64Array(2 * n), y = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const k = i % 2, u = g.u(); let px, py;
        if (f === 'moons') { const t = Math.PI * u; px = k ? 1 - Math.cos(t) - .5 : Math.cos(t) - .5; py = k ? .5 - Math.sin(t) - .25 : Math.sin(t) - .25; }
        else if (f === 'circles') { const t = 2 * Math.PI * u, r = k ? .4 : 1; px = r * Math.cos(t); py = r * Math.sin(t); }
        else if (f === 'spiral') { const r = .08 + .95 * u, t = 3.4 * Math.PI * u + k * Math.PI; px = r * Math.cos(t); py = r * Math.sin(t); }
        else if (f === 'blobs') { px = k ? .8 : -.8; py = k ? .8 : -.8; }
        else { px = 2 * u - 1; py = 2 * g.u() - 1; }
        X[2 * i] = px + nz * g.n(); X[2 * i + 1] = py + nz * g.n(); y[i] = f === 'xor' ? +(px * py > 0) : k;
      }
      return { t: 'obj', kind: 'dataset', X, y, n, name: f, noise: nz };
    }
    case 'mlp': {
      if (A.length < 2 || A.length > 3) throw new Error('mlp takes a dataset, the hidden layer sizes and an activation: mlp(D, [8, 8], tanh)');
      const D = ev(A[0], c); if (!D || D.kind !== 'dataset') throw new Error('The first argument must be a dataset, such as D = moons(200)');
      const hv = ev(A[1], c), hidden = typeof hv === 'number' ? [hv] : isArr(hv) ? Array.from(hv) : null;
      if (!hidden || hidden.some(h => !isInt(h) || h < 1 || h > 32) || hidden.length > 5) throw new Error('Hidden layers are a list of up to five sizes between 1 and 32, such as [8, 8]');
      const act = A[2] ? (A[2].t === 'id' ? A[2].v : A[2].t === 'str' ? A[2].v : '') : 'tanh'; if (!NN.ACT[act]) throw new Error('The activation is tanh, relu or sigmoid');
      return { t: 'obj', kind: 'net', data: D, hidden, act };
    }
    case 'attention': {
      if (A.length !== 1 && A.length !== 4) throw new Error('attention takes a matrix of embeddings, optionally followed by the query, key and value matrices');
      const X = needMat(A[0], c), W = A.length === 4 ? A.slice(1).map(a => needMat(a, c)) : null, Q = W ? mmul(X, W[0]) : X, K = W ? mmul(X, W[1]) : X, V = W ? mmul(X, W[2]) : X;
      if (Q.c !== K.c) throw new Error('The query and key matrices must project to the same dimension'); if (X.r > 40) throw new Error('attention handles up to 40 tokens');
      const dk = Q.c, S = mmul(Q, transpose(K)); S.d.forEach(r => { for (let j = 0; j < r.length; j++) r[j] /= Math.sqrt(dk); });
      return { t: 'obj', kind: 'attn', X, V, scores: S, dk, labels: X.labels || X.d.map((_, i) => 'x' + (i + 1)) };
    }
    case 'pca': {
      argc(1); const v = ev(A[0], c); let rows, labels = null, cls = null;
      if (v && v.kind === 'dataset') { rows = Array.from({ length: v.n }, (_, i) => [v.X[2 * i], v.X[2 * i + 1]]); cls = v.y; } else if (isMat(v)) { rows = v.d.map(r => Array.from(r)); labels = v.labels || null; } else throw new Error('pca takes a matrix whose rows are points');
      const n = rows.length, d = rows[0].length; if (n < 2 || d < 2) throw new Error('pca needs at least two points in at least two dimensions');
      const mu = new Array(d).fill(0); rows.forEach(r => r.forEach((x, j) => { mu[j] += x / n; }));
      const Cm = mat(d, d, (i, j) => rows.reduce((s, r) => s + (r[i] - mu[i]) * (r[j] - mu[j]), 0) / (n - 1)), e = jacobi(Cm), tot = e.values.reduce((s, x) => s + Math.max(x, 0), 0) || 1;
      return { t: 'obj', kind: 'pca', pts: rows.map(r => [0, 1].map(k => r.reduce((s, x, j) => s + (x - mu[j]) * e.vectors[k][j], 0))), labels, cls, explained: e.values.map(x => Math.max(x, 0) / tot), d, n };
    }
    case 'sde': {
      if (A.length < 4 || A.length > 5) throw new Error('sde takes a starting value, a drift, a diffusion and an end time: sde(X0, f, g, 1)');
      const x0 = ev(A[0], c), fd = ev(A[1], c), gd = ev(A[2], c), T = num(A[3], c, 'The end time'), steps = A[4] ? Math.round(num(A[4], c, 'The number of steps')) : 200;
      if (!(T > 0)) throw new Error('The end time must be positive'); if (!(steps >= 10 && steps <= 2000)) throw new Error('Use between 10 and 2,000 time steps');
      if (!(typeof x0 === 'number' || (isArr(x0) && x0.length === N))) throw new Error('The starting value must be a number or a random variable');
      const coef = (u, what, one) => { if (typeof u === 'number') return () => u; if (!isFn(u) || u.params.length > 2) throw new Error(`The ${what} must be a number or a function of (x, t)`); return u.params.length === 2 ? (x, t) => callFn(u, [x, t], c) : one === 'x' ? (x) => callFn(u, [x], c) : (x, t) => callFn(u, [t], c); };
      const F = coef(fd, 'drift', 'x'), Gf = coef(gd, 'diffusion', 't'), g = rng(hash(c.name + 'sde') ^ c.seed), dt = T / steps, sq = Math.sqrt(dt);
      let x = typeof x0 === 'number' ? new Float64Array(N).fill(x0) : Float64Array.from(x0);
      const NP = 48, NS = 1500, SN = 60, paths = Array.from({ length: NP }, () => new Float64Array(steps + 1)), snaps = [], times = [];
      const rec = k => { for (let i = 0; i < NP; i++) paths[i][k] = x[i]; };
      const snap = t => { snaps.push(x.slice(NP, NP + NS)); times.push(t); };
      rec(0); snap(0);
      for (let k = 0; k < steps; k++) {
        const t = k * dt, dr = F(x, t), df = Gf(x, t), da = isArr(dr), fa = isArr(df);
        if ((da && dr.length !== N) || (fa && df.length !== N) || (!da && typeof dr !== 'number') || (!fa && typeof df !== 'number')) throw new Error('The drift and diffusion must return a number for each particle');
        const nx = new Float64Array(N); for (let i = 0; i < N; i++) nx[i] = x[i] + (da ? dr[i] : dr) * dt + (fa ? df[i] : df) * sq * g.n();
        x = nx; rec(k + 1); if (Math.floor((k + 1) * SN / steps) > Math.floor(k * SN / steps)) snap((k + 1) * dt);
      }
      x.isRV = true; x.sde = { paths, snaps, times, T, steps }; return x;
    }
    case 'flow': { argc(2); const fx = needFn(A[0], c), fy = needFn(A[1], c); if (fx.params.length !== 2 || fy.params.length !== 2) throw new Error('flow takes two functions of (x, y): the rates of change of x and of y'); return { t: 'obj', kind: 'flow', fx, fy }; }
    case 'sweep': throw new Error('Write sweep on a line of its own: sweep(Var(X), w) plots a quantity as the parameter w moves across its range');
  }
  if (F1[f]) { argc(1); const a = ev(A[0], c); if (isMat(a)) return mmap(a, F1[f]); if (isFn(a)) throw new Error('Call the function with an argument first'); return un(a, F1[f]); }
  if (F2[f]) { argc(2); return bin(ev(A[0], c), ev(A[1], c), F2[f]); }
  if (DIST[f]) throw new Error(`To draw from a distribution, write a definition such as X ~ ${f}(…)`);
  throw new Error(`“${f}” is not a known function`);
}
function integrate(fn, a, b, c) {
  const n = 2000, xs = new Float64Array(n + 1), h = (b - a) / n; for (let i = 0; i <= n; i++) xs[i] = a + i * h;
  let ys = callFn(fn, [xs], c); if (typeof ys === 'number') ys = new Float64Array(n + 1).fill(ys);
  let s = ys[0] + ys[n]; for (let i = 1; i < n; i++) s += ys[i] * (i % 2 ? 4 : 2);
  return s * h / 3;
}
function ev(n, c) {
  switch (n.t) {
    case 'num': case 'str': return n.v;
    case 'id': return lookup(n.v, c);
    case 'neg': { const a = ev(n.a, c); if (isMat(a)) return mmap(a, x => -x); if (isFn(a)) throw new Error('Call the function with an argument first'); return un(a, x => -x); }
    case 'bin': {
      const a = ev(n.a, c), b = ev(n.b, c);
      if (typeof a === 'string' || typeof b === 'string') throw new Error('Text can only be used as an argument, as in embed("the cat sat", 8)');
      if (isMat(a) || isMat(b)) return matop(n.op, a, b, n);
      if (typeof a === 'object' && !isArr(a) || typeof b === 'object' && !isArr(b)) throw new Error('A function must be called with arguments, for example f(1)');
      return bin(a, b, OPS[n.op]);
    }
    case 'list': {
      const v = n.items.map(x => ev(x, c));
      if (!v.length) throw new Error('A list needs at least one entry');
      if (v.every(x => typeof x === 'number')) return Float64Array.from(v);
      if (v.every(x => isArr(x) && !x.isRV && x.length === v[0].length)) return mat(v.length, v[0].length, (i, j) => v[i][j]);
      throw new Error('Lists hold numbers, and matrices hold rows of equal length: [[1, 2], [3, 4]]');
    }
    case 'given': throw new Error('“|” (given) belongs inside P(…) or E(…), as in P(X > 0 | Y > 2)');
    case 'call': return call(n, c);
  }
  throw new Error('Could not evaluate this');
}

/* ───────── Bayesian inference: exact on a grid for one or two unknowns, adaptive Metropolis beyond ───────── */
function latentsOf(obs, def) {
  const lat = [], seen = new Set();
  const visit = (args, self) => {
    const ids = new Set(); args.forEach(a => free(a, ids));
    for (const id of ids) {
      const dr = def.get(id); if (!dr || id === self) continue;
      if (dr.kind === 'rv' || dr.kind === 'sde') {
        if (dr.st.type !== 'rv') throw new Error(`“${id}” is computed from other variables. Put the prior on its source and write the transformation inside the likelihood`);
        if (!seen.has(dr)) { seen.add(dr); visit(dr.st.args, null); lat.push(dr); }
      }
    }
  };
  obs.forEach(o => visit(o.st.args, o.st.name)); return lat;
}
function posterior(obs, def, c, limit) {
  const lat = latentsOf(obs, def);
  if (!lat.length) throw new Error('Nothing to infer: no variable with a prior appears in this likelihood');
  const O = obs.map(o => {
    const st = o.st, d = DIST[st.dist];
    if (st.args.length !== d.p.length) throw new Error(`${st.dist} takes ${d.p.length} parameter${d.p.length === 1 ? '' : 's'}: ${d.p.join(', ')}`);
    const full = c.env.get(st.name); let y = typeof full === 'number' ? Float64Array.of(full) : full;
    if (!isArr(y) || y.isRV) throw new Error(`“${st.name}” is already defined. To condition on observations it must be a number or a data vector`);
    const ids = new Set(); st.args.forEach(a => free(a, ids));
    const covs = [...ids].filter(id => { const v = c.env.get(id); return def.has(id) && id !== st.name && isArr(v) && !v.isRV && v.length === y.length && y.length > 1; });
    if (limit != null) y = y.subarray(0, limit);
    return { st, d, y, covs };
  });
  const base = { names: lat.map(L => L.st.name), latSt: lat.map(L => L.st), obsSt: O.map(o => ({ st: o.st, covs: o.covs })), n: O.reduce((s, o) => s + o.y.length, 0), obs: [...new Set(O.map(o => o.st.name))].join(', '), covs: [...new Set(O.flatMap(o => o.covs))], single: O.length === 1 };
  return lat.length <= 2 ? gridPosterior(lat, O, c, base) : mcmcPosterior(lat, O, c, base);
}
function gridPosterior(lat, O, c, out) {
  const dim = lat.length, G = dim === 1 ? 1200 : 120, M = dim === 1 ? G : G * G, bad = 'Parameters may depend on the unknowns, on covariates the same length as the data, and on constants';
  let rg = lat.map(L => { const s = sorted(c.env.get(L.st.name)); let a = qs(s, .0005), b = qs(s, .9995); if (!(b > a)) { a -= 1; b += 1; } return [a, b]; });
  const rg0 = rg.map(x => x.slice());
  let res;
  for (let it = 0; it < 4; it++) {
    const axes = rg.map(([a, b]) => { const x = new Float64Array(G); for (let i = 0; i < G; i++) x[i] = a + (b - a) * i / (G - 1); return x; });
    let grids;
    if (dim === 1) grids = [axes[0]];
    else { grids = [new Float64Array(M), new Float64Array(M)]; for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { grids[0][i * G + j] = axes[0][j]; grids[1][i * G + j] = axes[1][i]; } }
    const sc = Object.create(c.scope || null); lat.forEach((L, k) => { sc[L.st.name] = grids[k]; });
    const cc = { env: c.env, scope: sc, out: {}, seed: c.seed, name: c.name }, lp = new Float64Array(M), ll = new Float64Array(M);
    const add = (acc, d, av, xv) => {
      const p = new Array(av.length);
      for (const a of av) { if (isArr(a) && a.length !== M) throw new Error(bad); if (typeof a === 'object' && !isArr(a)) throw new Error('Distribution parameters must be numeric'); }
      for (let m = 0; m < M; m++) { for (let j = 0; j < p.length; j++) p[j] = isArr(av[j]) ? av[j][m] : av[j]; acc[m] += logpdf(d, isArr(xv) ? xv[m] : xv, p); }
    };
    lat.forEach((L, k) => add(lp, DIST[L.st.dist], L.st.args.map(a => ev(a, cc)), grids[k]));
    for (const o of O) {
      if (o.covs.length) for (let i = 0; i < o.y.length; i++) { o.covs.forEach(nm => { sc[nm] = c.env.get(nm)[i]; }); add(ll, o.d, o.st.args.map(a => ev(a, cc)), o.y[i]); }
      else { const av = o.st.args.map(a => ev(a, cc)); for (let i = 0; i < o.y.length; i++) add(ll, o.d, av, o.y[i]); }
      o.covs.forEach(nm => { delete sc[nm]; });
    }
    let mx = -Infinity; const lpo = new Float64Array(M); for (let m = 0; m < M; m++) { lpo[m] = lp[m] + ll[m]; if (lpo[m] > mx) mx = lpo[m]; }
    if (!isFinite(mx)) throw new Error('These observations are impossible under the model for every parameter value the prior allows');
    res = { axes, lp, ll, lpo, mx };
    const lo = [G, G], hi = [-1, -1];
    for (let m = 0; m < M; m++) if (lpo[m] > mx - 16) { const j = dim === 1 ? m : m % G, i = dim === 1 ? 0 : (m / G) | 0; if (j < lo[0]) lo[0] = j; if (j > hi[0]) hi[0] = j; if (i < lo[1]) lo[1] = i; if (i > hi[1]) hi[1] = i; }
    let shrunk = false;
    const next = rg.map(([a, b], k) => {
      const st2 = (b - a) / (G - 1), w = (hi[k] - lo[k]) * st2, pad = Math.max(0.2 * w, 2 * st2);
      const na = Math.max(rg0[k][0], a + lo[k] * st2 - pad), nb = Math.min(rg0[k][1], a + hi[k] * st2 + pad);
      if (nb - na < 0.6 * (b - a)) shrunk = true; return [na, nb];
    });
    if (!shrunk) break; rg = next;
  }
  const { axes, lp, ll, lpo, mx } = res, dx = axes[0][1] - axes[0][0], dy = dim === 2 ? axes[1][1] - axes[1][0] : 1;
  const w = new Float64Array(M); let Z = 0; for (let m = 0; m < M; m++) { w[m] = Math.exp(lpo[m] - mx); Z += w[m]; }
  Z *= dx * dy; for (let m = 0; m < M; m++) w[m] /= Z;
  const margStats = (xs, dens, h) => {
    let mu = 0, m2 = 0, cdf = 0, lo = xs[0], hi = xs[xs.length - 1], gotLo = false, gotHi = false, mode = 0, med = xs[0], gotMed = false;
    for (let i = 0; i < xs.length; i++) { mu += xs[i] * dens[i] * h; if (dens[i] > dens[mode]) mode = i; }
    for (let i = 0; i < xs.length; i++) { m2 += (xs[i] - mu) ** 2 * dens[i] * h; cdf += dens[i] * h; if (!gotLo && cdf >= .025) { lo = xs[i]; gotLo = true; } if (!gotMed && cdf >= .5) { med = xs[i]; gotMed = true; } if (!gotHi && cdf >= .975) { hi = xs[i]; gotHi = true; } }
    return { mean: mu, sd: Math.sqrt(m2), lo, hi, map: xs[mode], median: med };
  };
  let iml = 0; for (let m = 1; m < M; m++) if (ll[m] > ll[iml]) iml = m;
  Object.assign(out, { dim, axes, logEvidence: Math.log(Z) + mx });
  if (dim === 1) {
    let lmax = ll[iml], zl = 0; const lik = new Float64Array(G), prior = new Float64Array(G);
    for (let m = 0; m < G; m++) { lik[m] = Math.exp(ll[m] - lmax); zl += lik[m]; prior[m] = Math.exp(lp[m]); }
    for (let m = 0; m < G; m++) lik[m] /= zl * dx;
    out.post = w; out.lik = lik; out.prior = prior; out.stats = [margStats(axes[0], w, dx)]; out.mle = [axes[0][iml]];
  } else {
    const m0 = new Float64Array(G), m1 = new Float64Array(G);
    for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { m0[j] += w[i * G + j] * dy; m1[i] += w[i * G + j] * dx; }
    out.post = w; out.marg = [m0, m1]; out.stats = [margStats(axes[0], m0, dx), margStats(axes[1], m1, dy)];
    let cxy = 0, imap = 0; for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const m = i * G + j; cxy += (axes[0][j] - out.stats[0].mean) * (axes[1][i] - out.stats[1].mean) * w[m] * dx * dy; if (w[m] > w[imap]) imap = m; }
    out.corr = cxy / (out.stats[0].sd * out.stats[1].sd);
    out.stats[0].map = axes[0][imap % G]; out.stats[1].map = axes[1][(imap / G) | 0];
    out.mle = [axes[0][iml % G], axes[1][(iml / G) | 0]];
  }
  return out;
}
function mcmcPosterior(lat, O, c, out) {
  const d = lat.length, names = out.names, sc = Object.create(c.scope || null), cc = { env: c.env, scope: sc, out: {}, seed: c.seed, name: c.name };
  O.forEach(o => o.covs.forEach(nm => { sc[nm] = c.env.get(nm); }));
  const logp = th => {
    for (let k = 0; k < d; k++) sc[names[k]] = th[k];
    let s = 0;
    for (let k = 0; k < d; k++) { const av = lat[k].st.args.map(a => ev(a, cc)); if (av.some(a => typeof a !== 'number')) throw new Error('Prior parameters must be numbers or other unknowns'); s += logpdf(DIST[lat[k].st.dist], th[k], av); if (s === -Infinity) return s; }
    for (const o of O) {
      const av = o.st.args.map(a => ev(a, cc)), y = o.y, p = new Array(av.length);
      for (const a of av) if ((isArr(a) && a.length !== y.length) || (typeof a === 'object' && !isArr(a))) throw new Error('Likelihood parameters may depend on the unknowns, on covariates the same length as the data, and on constants');
      for (let i = 0; i < y.length; i++) { for (let j = 0; j < p.length; j++) p[j] = isArr(av[j]) ? av[j][i] : av[j]; s += logpdf(o.d, y[i], p); }
      if (s === -Infinity) return s;
    }
    return s === s ? s : -Infinity;
  };
  const g = rng(hash(names.join()) ^ c.seed ^ 0x9e3779b9), prior = lat.map(L => c.env.get(L.st.name)), sd0 = prior.map(x => Math.sqrt(variance(x.subarray(0, 2000))) || 1);
  const CH = 4, W = 2500, Sn = 2500, draws = names.map(() => new Float64Array(CH * Sn)); let accTot = 0;
  const chol = Cv => { const L = Cv.map(r => new Array(d).fill(0)); for (let i = 0; i < d; i++) for (let j = 0; j <= i; j++) { let s = Cv[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-14)) : s / L[j][j]; } return L; };
  for (let ch = 0; ch < CH; ch++) {
    let th = null, lpv = -Infinity;
    for (let tries = 0; tries < 500 && !isFinite(lpv); tries++) { const i = Math.floor(g.u() * N); th = prior.map(x => x[i]); lpv = logp(th); }
    if (!isFinite(lpv)) throw new Error('No starting point with non-zero posterior probability was found. Check that the data are possible under the model');
    let Lc = sd0.map((sd, i) => { const row = new Array(d).fill(0); row[i] = sd * 0.2; return row; }), lam = 0; const hist = [];
    for (let t = 0; t < W + Sn; t++) {
      const z = Array.from({ length: d }, () => g.n()), sc2 = Math.exp(lam) * 2.38 / Math.sqrt(d), prop = th.map((v, i) => { let s = 0; for (let j = 0; j <= i; j++) s += Lc[i][j] * z[j]; return v + sc2 * s; });
      const lpn = logp(prop), a = Math.min(1, Math.exp(lpn - lpv)); if (g.u() < a) { th = prop; lpv = lpn; if (t >= W) accTot++; }
      if (t < W) {
        hist.push(th); lam += (a - 0.234) / Math.pow(t + 1, 0.6);
        if (t >= 300 && t % 100 === 0) { const H = hist.slice(hist.length >> 1), mu = new Array(d).fill(0); H.forEach(h => h.forEach((v, i) => { mu[i] += v / H.length; })); const Cv = mu.map((_, i) => mu.map((_, j) => H.reduce((s, h) => s + (h[i] - mu[i]) * (h[j] - mu[j]), 0) / (H.length - 1) + (i === j ? 1e-10 * sd0[i] * sd0[i] : 0))); Lc = chol(Cv); if (t === 300) lam = 0; }
      } else for (let k = 0; k < d; k++) draws[k][ch * Sn + t - W] = th[k];
    }
  }
  const stats = [], rhat = [], ess = [];
  for (let k = 0; k < d; k++) {
    const x = draws[k], s = summary(x); stats.push({ mean: s.mean, sd: s.sd, lo: s.q025, hi: s.q975, median: s.median });
    const cm = [], cv = []; for (let ch = 0; ch < CH; ch++) { const sub = x.subarray(ch * Sn, (ch + 1) * Sn); cm.push(mean(sub)); cv.push(variance(sub)); }
    const Wn = mean(Float64Array.from(cv)), B = Sn * variance(Float64Array.from(cm)); rhat.push(Math.sqrt(((Sn - 1) / Sn * Wn + B / Sn) / Wn));
    const nb = 25, bl = Sn / nb, bm = []; for (let ch = 0; ch < CH; ch++) for (let q = 0; q < nb; q++) bm.push(mean(x.subarray(ch * Sn + q * bl, ch * Sn + (q + 1) * bl)));
    ess.push(Math.min(CH * Sn, CH * Sn * s.var / (bl * variance(Float64Array.from(bm)) || 1e-300)));
  }
  const corr = names.map((_, i) => names.map((_, j) => i === j ? 1 : cov(draws[i], draws[j]) / (stats[i].sd * stats[j].sd)));
  return Object.assign(out, { dim: 'mcmc', draws, stats, rhat, ess, corr, accept: accTot / (CH * Sn), chains: CH, perChain: Sn, warmup: W });
}
function posteriorAt(evres, r, k) { return posterior(r.group, evres.def, { env: evres.env, scope: null, out: {}, seed: evres.seed, name: 'post' }, k); }

/* ───────── parameter sweeps ───────── */
function runSweep(cells, evres, r, range, K) {
  const inner = normalize(r.src).replace(/#.*$/, '').trim().replace(/^sweep\s*\(/, '').replace(/\)\s*$/, '');
  let depth = 0, cut = -1; for (let i = 0; i < inner.length; i++) { const ch = inner[i]; if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth--; else if (ch === ',' && depth === 0) cut = i; }
  const expr = inner.slice(0, cut).trim(), pname = r.sweep.param, need = new Set();
  const walk = x => x.deps.forEach(dp => { if (!need.has(dp)) { need.add(dp); walk(dp); } }); walk(r);
  const idx = cells.map((_, i) => i).filter(i => need.has(evres.results[i])), xs = [], ys = []; let error = null;
  for (let k = 0; k < K; k++) {
    const v = +(range[0] + (range[1] - range[0]) * k / (K - 1)).toPrecision(8);
    const cs = idx.map(i => evres.results[i].name === pname ? { id: i, src: `${pname} = ${v}` } : { id: i, src: cells[i].src }).concat({ id: -1, src: expr });
    const o = evaluate(cs, evres.seed).results.pop(); xs.push(v);
    if (o.kind === 'error') { error = error || o.error; ys.push(NaN); } else if (typeof o.value !== 'number') { error = 'The swept quantity must be a single number, such as Var(X) or det(A)'; ys.push(NaN); } else ys.push(o.value);
  }
  return { xs, ys, expr, param: pname, error: ys.some(isFinite) ? null : error };
}

/* ───────── workspace evaluation (the reactive graph) ───────── */
function evaluate(cells, seed) {
  const R = cells.map(c => { const r = { id: c.id, src: c.src, deps: [], users: [], kind: 'empty' }; try { r.st = parseStatement(c.src); } catch (e) { r.st = { type: 'bad' }; r.error = e.message; } return r; });
  const def = new Map(), env = new Map();
  for (const r of R) if (r.st.type === 'assign' || r.st.type === 'func') { if (def.has(r.st.name)) { r.error = `“${r.st.name}” is already defined above`; r.st = { type: 'bad' }; } else def.set(r.st.name, r); }
  for (const r of R) if (r.st.type === 'rv') { if (def.has(r.st.name)) { if (def.get(r.st.name).st.type === 'rv') { r.error = `“${r.st.name}” already has a distribution`; r.st = { type: 'bad' }; } else r.observe = true; } else def.set(r.st.name, r); }
  for (const r of R) {
    const st = r.st, ids = new Set();
    if (st.type === 'assign' || st.type === 'expr') free(st.expr, ids);
    else if (st.type === 'func') free(st.expr, ids, new Set(st.params));
    else if (st.type === 'rv') { st.args.forEach(a => free(a, ids)); if (r.observe) ids.add(st.name); }
    r.name = (st.type === 'assign' || st.type === 'func' || (st.type === 'rv' && !r.observe)) ? st.name : null;
    for (const id of ids) { const d = def.get(id); if (d && (d !== r)) { r.deps.push(d); d.users.push(r); } else if (d === r) r.error = r.error || `“${id}” is defined in terms of itself`; }
  }
  const order = [], state = new Map();
  const visit = r => {
    const s = state.get(r); if (s === 2) return; if (s === 1) { r.error = r.error || 'Circular definition: these objects depend on each other'; return; }
    state.set(r, 1); r.deps.forEach(visit); state.set(r, 2); order.push(r);
  };
  R.forEach(visit);
  for (const r of order) {
    const st = r.st;
    r.stoch = (st.type === 'rv' && !r.observe) || r.deps.some(d => d.stoch);
    r.depth = r.deps.length ? 1 + Math.max(...r.deps.map(d => d.depth || 0)) : 0;
    if (r.error) { r.kind = 'error'; continue; }
    const bad = r.deps.find(d => d.kind === 'error');
    if (bad) { r.kind = 'error'; r.blocked = true; r.error = `Waiting on ${bad.name ? '“' + bad.name + '”' : 'an earlier line'}, which has a problem`; continue; }
    const c = { env, scope: null, out: {}, seed, name: r.name || 'line' + r.id };
    try {
      if (st.type === 'empty') { r.kind = 'empty'; continue; }
      if (st.type === 'note') { r.kind = 'note'; continue; }
      if (r.name && r.name in CONST) r.warn = `This redefines the built-in constant ${r.name} for the whole workspace.`;
      if (st.type === 'func') { r.value = { t: 'fn', name: st.name, params: st.params, body: st.expr }; r.kind = st.params.length === 1 ? 'func1' : st.params.length === 2 ? 'func2' : 'func'; env.set(st.name, r.value); continue; }
      if (st.type === 'rv' && r.observe) { r.pendingObs = true; r.kind = 'posterior'; continue; }
      if (st.type === 'expr' && st.expr.t === 'call' && st.expr.f === 'sweep') {
        const A = st.expr.args, pr = A.length === 2 && A[1].t === 'id' ? def.get(A[1].v) : null;
        if (!pr || pr.kind !== 'param') throw new Error('sweep takes a quantity and a parameter with a slider: sweep(Var(X), w)');
        r.kind = 'sweep'; r.sweep = { param: A[1].v }; continue;
      }
      if (st.type === 'rv') {
        const d = DIST[st.dist];
        if (st.args.length !== d.p.length) throw new Error(`${st.dist} takes ${d.p.length} parameter${d.p.length === 1 ? '' : 's'}: ${d.doc}`);
        const av = st.args.map(a => ev(a, c));
        av.forEach(a => { if (!(typeof a === 'number' || (isArr(a) && a.length === N && a.isRV))) throw new Error('Distribution parameters must be numbers or other random variables'); });
        const g = rng(hash(st.name) ^ seed), o = new Float64Array(N), p = new Array(av.length);
        for (let i = 0; i < N; i++) {
          for (let j = 0; j < p.length; j++) p[j] = isArr(av[j]) ? av[j][i] : av[j];
          if (!d.ok(p)) throw new Error(`${st.dist} cannot take ${d.p.map((nm, j) => nm + ' = ' + fmt(p[j])).join(', ')}. It expects ${d.doc}`);
          o[i] = d.s(g, p);
        }
        o.isRV = true; r.value = o; r.kind = 'rv'; env.set(st.name, o);
        if (av.every(a => typeof a === 'number')) r.prior = { dist: st.dist, params: av };
        continue;
      }
      const v = ev(st.expr, c); r.value = v;
      if (typeof v === 'number') {
        const lit = st.expr.t === 'num' || (st.expr.t === 'neg' && st.expr.a.t === 'num');
        r.kind = st.type === 'assign' && lit ? 'param' : 'value';
        if (r.kind === 'param') r.range = st.range;
        if (v !== v) r.warn = 'The result is undefined. Look for 0/0, or the square root or logarithm of a negative number.';
        else if (r.stoch && c.out.nsel != null && c.out.nsel < 200) r.warn = `Only ${c.out.nsel} of ${N.toLocaleString()} draws satisfy the condition, so this estimate is rough.`;
        if (r.stoch && st.expr.t === 'call' && ['E', 'P', 'Cov', 'cov', 'mean'].includes(st.expr.f) && c.out.se != null) r.se = c.out.se;
      } else if (isArr(v)) { r.kind = v.sde ? 'sde' : v.isRV ? 'rv' : 'data'; let bad = 0; for (let i = 0; i < v.length; i++) if (v[i] !== v[i]) bad++; if (bad) r.warn = `${bad === v.length ? 'Every value' : (100 * bad / v.length < 1 ? 'A few values' : Math.round(100 * bad / v.length) + '% of the values')} here ${bad === 1 ? 'is' : 'are'} undefined. Look for 0/0, or the square root or logarithm of a negative number.`; }
      else if (v && v.t === 'obj') r.kind = v.kind;
      else if (typeof v === 'string') throw new Error('Text can only be used as an argument, as in embed("the cat sat", 8)');
      else if (isMat(v)) r.kind = 'matrix';
      else if (isFn(v)) r.kind = v.params.length === 1 ? 'func1' : v.params.length === 2 ? 'func2' : 'func';
      else if (v && v.t === 'scatter') r.kind = 'scatter';
      if (st.type === 'assign') env.set(st.name, v);
    } catch (e) { r.kind = 'error'; r.error = e.message; }
  }
  // likelihood lines that share unknowns form one joint posterior
  const groups = [];
  for (const r of R) {
    if (!r.pendingObs) continue;
    try { r._lat = latentsOf([r], def); } catch (e) { r.kind = 'error'; r.error = e.message; continue; }
    const hit = groups.filter(G => G.lat.some(L => r._lat.includes(L))), G = hit[0] || { obs: [], lat: [] };
    if (!hit.length) groups.push(G);
    hit.slice(1).forEach(H => { G.obs.push(...H.obs); H.lat.forEach(L => { if (!G.lat.includes(L)) G.lat.push(L); }); groups.splice(groups.indexOf(H), 1); });
    G.obs.push(r); r._lat.forEach(L => { if (!G.lat.includes(L)) G.lat.push(L); });
  }
  for (const G of groups) {
    G.obs.sort((a, b) => R.indexOf(a) - R.indexOf(b));
    try { const post = posterior(G.obs, def, { env, scope: null, out: {}, seed, name: 'post' }); G.obs.forEach(r => { r.post = post; r.group = G.obs; r.primary = G.obs[0]; }); }
    catch (e) { G.obs.forEach(r => { r.kind = 'error'; r.error = e.message; }); }
  }
  const names = [...def.keys()];
  for (const r of R) if (r.kind === 'error' && !r.blocked) { try { r.help = diagnose(r.src, r.error, names); } catch (e) { r.help = null; } }
  return { results: R, env, def, order, seed };
}

/* ───────── documentation: one line per function ───────── */
const DOCS = {};
[
  ['E', 'E(X)', 'The mean of a random variable or data vector. E(X | X > 0) conditions on an event.', 'Probability'],
  ['P', 'P(event)', 'The probability of an event such as X > 1. P(A | B) is a conditional probability.', 'Probability'],
  ['Var', 'Var(X)', 'Variance.', 'Probability'], ['Std', 'Std(X)', 'Standard deviation.', 'Probability'],
  ['Cov', 'Cov(X, Y)', 'Covariance of two variables.', 'Probability'], ['Corr', 'Corr(X, Y)', 'Correlation, between −1 and 1.', 'Probability'],
  ['Median', 'Median(X)', 'The middle value.', 'Probability'], ['Quantile', 'Quantile(X, q)', 'The value below which a fraction q of the distribution lies.', 'Probability'],
  ['scatter', 'scatter(X, Y)', 'A scatter plot of two variables drawn together.', 'Probability'],
  ['mean', 'mean(x)', 'The average of a data vector or random variable.', 'Data'], ['sum', 'sum(x)', 'The sum of a vector.', 'Data'], ['len', 'len(x)', 'The number of entries.', 'Data'],
  ['min', 'min(x) or min(a, b)', 'The smallest entry, or the smaller of two values.', 'Data'], ['max', 'max(x) or max(a, b)', 'The largest entry, or the larger of two values.', 'Data'],
  ['sqrt', 'sqrt(x)', 'Square root.', 'Elementary functions'], ['exp', 'exp(x)', 'e raised to the power x.', 'Elementary functions'], ['log', 'log(x)', 'Natural logarithm (ln also works; log2 and log10 exist).', 'Elementary functions'],
  ['abs', 'abs(x)', 'Absolute value.', 'Elementary functions'], ['sin', 'sin(x)', 'Sine, in radians. Also cos, tan, asin, acos, atan, sinh, cosh, tanh.', 'Elementary functions'],
  ['sigmoid', 'sigmoid(x)', '1 / (1 + exp(−x)).', 'Elementary functions'], ['relu', 'relu(x)', 'x when positive, otherwise 0.', 'Elementary functions'], ['step', 'step(x)', '1 when x ≥ 0, otherwise 0.', 'Elementary functions'],
  ['Phi', 'Phi(x)', 'The standard normal cumulative distribution function.', 'Elementary functions'], ['erf', 'erf(x)', 'The error function.', 'Elementary functions'], ['gamma', 'gamma(x)', 'The gamma function; lgamma is its logarithm.', 'Elementary functions'],
  ['floor', 'floor(x)', 'Round down. Also ceil, round and sign.', 'Elementary functions'], ['mod', 'mod(a, b)', 'The remainder of a divided by b.', 'Elementary functions'], ['atan2', 'atan2(y, x)', 'The angle of the point (x, y).', 'Elementary functions'],
  ['D', 'D(f, x)', 'The derivative of your function f at x.', 'Calculus'], ['integral', 'integral(f, a, b)', 'The integral of f from a to b.', 'Calculus'], ['root', 'root(f, a, b)', 'A solution of f(x) = 0 between a and b, where f changes sign.', 'Calculus'],
  ['det', 'det(A)', 'Determinant.', 'Linear algebra'], ['inv', 'inv(A)', 'Inverse matrix.', 'Linear algebra'], ['transpose', "transpose(A) or A'", 'Transpose.', 'Linear algebra'], ['tr', 'tr(A)', 'Trace: the sum of the diagonal.', 'Linear algebra'],
  ['rank', 'rank(A)', 'Rank.', 'Linear algebra'], ['eig', 'eig(A)', 'Eigenvalues (select the matrix to see complex ones).', 'Linear algebra'], ['svd', 'svd(A)', 'Singular values.', 'Linear algebra'], ['cond', 'cond(A)', 'Condition number.', 'Linear algebra'],
  ['norm', 'norm(v)', 'Euclidean length of a vector, or Frobenius norm of a matrix.', 'Linear algebra'], ['dot', 'dot(u, v)', 'Dot product.', 'Linear algebra'], ['solve', 'solve(A, b)', 'The vector x with A x = b.', 'Linear algebra'],
  ['eye', 'eye(n)', 'The n × n identity matrix.', 'Linear algebra'], ['randn', 'randn(rows, columns)', 'A matrix of standard normal draws.', 'Linear algebra'], ['softmax', 'softmax(v)', 'Exponentiate and normalise; on a matrix, row by row.', 'Linear algebra'],
  ['cosine', 'cosine(X)', 'Cosine similarity between every pair of rows.', 'Linear algebra'], ['stationary', 'stationary(M)', 'The long-run distribution of a Markov chain with transition matrix M.', 'Linear algebra'],
  ['sde', 'sde(start, drift, diffusion, T)', 'Simulate dX = f dt + g dW up to time T. Drift: a number or f(x, t). Diffusion: a number, g(t) or g(x, t). A fifth argument sets the number of steps.', 'Processes and dynamics'],
  ['flow', 'flow(u, v)', 'The phase portrait of dx/dt = u(x, y), dy/dt = v(x, y).', 'Processes and dynamics'],
  ['moons', 'moons(n, noise)', 'A two-class dataset of interleaved half-circles. Also circles, spiral, blobs and xor.', 'Learning'], ['circles', 'circles(n, noise)', 'A two-class dataset: a ring around a disc.', 'Learning'],
  ['spiral', 'spiral(n, noise)', 'A two-class dataset of two spiral arms.', 'Learning'], ['blobs', 'blobs(n, noise)', 'A two-class dataset of two Gaussian clouds.', 'Learning'], ['xor', 'xor(n, noise)', 'A two-class dataset in a checkerboard pattern.', 'Learning'],
  ['mlp', 'mlp(dataset, [sizes], activation)', 'A neural network on a dataset. Hidden layer sizes in brackets; activation tanh, relu or sigmoid.', 'Learning'],
  ['embed', 'embed("text", d)', 'One d-dimensional vector per word of the text.', 'Learning'], ['pos', 'pos(n, d)', 'Sinusoidal position encodings for n positions.', 'Learning'],
  ['attention', 'attention(X) or attention(X, WQ, WK, WV)', 'Scaled dot-product self-attention over the rows of X.', 'Learning'], ['pca', 'pca(X)', 'Project the rows of X onto their two main directions of variation.', 'Learning'],
  ['sweep', 'sweep(quantity, parameter)', 'Plot a number, such as Var(X), as a slider parameter moves across its range.', 'Tools'],
].forEach(([name, sig, desc, group]) => { DOCS[name] = { sig, desc, group }; });
const EX = { E: 'E(X^2)', P: 'P(X > 1 | X > 0)', Var: 'Var(X)', Std: 'Std(X)', Cov: 'Cov(X, Y)', Corr: 'Corr(X, Y)', Median: 'Median(X)', Quantile: 'Quantile(X, 0.975)', scatter: 'scatter(X, Y)', mean: 'mean(data)', sum: 'sum(data)', len: 'len(data)', min: 'min(a, b)', max: 'max(a, b)',
  sqrt: 'sqrt(16)', exp: 'exp(-x^2 / 2)', log: 'log(10)', abs: 'abs(-3)', sin: 'sin(pi / 2)', sigmoid: 'sigmoid(0)', relu: 'relu(-2)', step: 'step(x - 1)', Phi: 'Phi(1.96)', erf: 'erf(0.5)', gamma: 'gamma(5)', floor: 'floor(2.7)', mod: 'mod(7, 3)', atan2: 'atan2(1, 1)',
  D: 'D(f, 1)', integral: 'integral(f, 0, 2)', root: 'root(f, 1, 2)', det: 'det(A)', inv: 'inv(A)', transpose: "A'", tr: 'tr(A)', rank: 'rank(A)', eig: 'eig(A)', svd: 'svd(A)', cond: 'cond(A)', norm: 'norm([3, 4])', dot: 'dot([1, 2], [3, 4])', solve: 'solve(A, [1, 2])', eye: 'eye(3)', randn: 'randn(3, 3)', softmax: 'softmax([1, 2, 3])', cosine: 'cosine(W)', stationary: 'stationary(M)',
  sde: 'Xt = sde(3, f, 1, 2)', flow: 'flow(u, v)', moons: 'D = moons(200)', circles: 'D = circles(300)', spiral: 'D = spiral(300)', blobs: 'D = blobs(200)', xor: 'D = xor(200)', mlp: 'net = mlp(D, [8, 8], tanh)', embed: 'W = embed("the cat sat", 8)', pos: 'pos(6, 8)', attention: 'attention(W)', pca: 'pca(W)', sweep: 'sweep(Var(X), w)' };
const CHMAP = { Probability: 'questions', Data: 'bayes', 'Elementary functions': 'numbers', Calculus: 'functions', 'Linear algebra': 'matrices', 'Processes and dynamics': 'sde', Learning: 'nets', Tools: 'sweeps' };
Object.keys(DOCS).forEach(k => { DOCS[k].ex = EX[k] || DOCS[k].sig; DOCS[k].ch = { flow: 'flow', embed: 'attention', pos: 'attention', attention: 'attention', pca: 'attention', cosine: 'attention', softmax: 'attention' }[k] || CHMAP[DOCS[k].group]; });
const DEX = { Normal: '0, 1', Uniform: '0, 1', Exponential: '2', Gamma: '2, 1', Beta: '2, 5', LogNormal: '0, 0.5', Laplace: '0, 1', Cauchy: '0, 1', StudentT: '4', Bernoulli: '0.3', Binomial: '10, 0.3', Poisson: '4', DiscreteUniform: '1, 6', HalfNormal: '1', ChiSquared: '3', Weibull: '1.5, 2', Geometric: '0.3' };
Object.keys(DIST).forEach(k => { DIST[k].ex = `X ~ ${k}(${DEX[k]})`; });
const ALIAS = { n: 'Normal', norm: 'Normal', gaussian: 'Normal', gauss: 'Normal', unif: 'Uniform', expon: 'Exponential', bern: 'Bernoulli', binom: 'Binomial', pois: 'Poisson', t: 'StudentT', student: 'StudentT', chi2: 'ChiSquared', chisq: 'ChiSquared', lognorm: 'LogNormal',
  variance: 'Var', stdev: 'Std', stddev: 'Std', prob: 'P', pr: 'P', expect: 'E', expectation: 'E', correlation: 'Corr', covariance: 'Cov', average: 'mean', avg: 'mean', percentile: 'Quantile', arcsin: 'asin', arccos: 'acos', arctan: 'atan',
  inverse: 'inv', determinant: 'det', trace: 'tr', identity: 'eye', eigenvalues: 'eig', eigen: 'eig', integrate: 'integral', int: 'integral', derivative: 'D', diff: 'D', length: 'len', size: 'len', plot: 'scatter' };

/* ───────── explaining mistakes ───────── */
function lev(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
function nearest(word, cands) {
  const lw = word.toLowerCase(); if (ALIAS[lw] && cands.includes(ALIAS[lw])) return ALIAS[lw];
  let best = null, bd = 1e9; for (const c of cands) { if (c === word) continue; const dd = c.toLowerCase() === lw ? .5 : word.length >= 3 ? lev(lw, c.toLowerCase()) : 9; if (dd < bd) { bd = dd; best = c; } }
  return bd <= Math.max(1, Math.floor(word.length / 3)) ? best : null;
}
function diagnose(src, msg, names) {
  const h = diagnose0(src, msg, names) || {};
  if (h.fix) { try { const st = parseStatement(h.fix); if (st.type === 'empty' || h.fix === src) delete h.fix; } catch (e) { delete h.fix; } }
  if (!h.topic) {          // point to the part of the manual that covers this line, with an example
    const ids = normalize(h.fix || src).replace(/"[^"]*"/g, '').match(/[A-Za-z_]\w*/g) || [], d = ids.find(w => DIST[w]), f = ids.find(w => DOCS[w] && !names.includes(w));
    if (d) { h.topic = 'random'; h.example = DIST[d].ex; } else if (f) { h.topic = DOCS[f].ch; h.example = DOCS[f].ex; }
    else if (/~/.test(src)) { h.topic = 'random'; h.example = 'X ~ Normal(0, 1)'; } else if (/\[/.test(src)) { h.topic = 'matrices'; h.example = 'A = [[2, 1], [1, 3]]'; }
    else if (/^\s*[\w\u0370-\u03FF]+\s*\(/.test(src)) { h.topic = 'functions'; h.example = 'f(x) = x^2'; } else { h.topic = 'numbers'; if (!h.hint) h.example = 'c = a*b + sqrt(16)'; }
  }
  return h;
}
function diagnose0(src, msg, names) {
  const s = normalize(src).replace(/#.*$/, ''), fns = [...RESERVED].filter(k => !DIST[k] && !['and', 'or', 'in'].includes(k)), dists = Object.keys(DIST), ID = '[A-Za-z_\\u0370-\\u03FF][\\w\\u0370-\\u03FF]*';
  const swap = (from, to) => src.replace(new RegExp('(?<![\\w\\u0370-\\u03FF])' + from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w\\u0370-\\u03FF])'), to);
  let m;
  if ((s.match(/"/g) || []).length % 2) return { hint: 'A quotation mark is opened but not closed. Text goes between two straight quotation marks.' };
  const stack = []; let extra = false;
  for (const ch of s.replace(/"[^"]*"/g, '')) { if (ch === '(' || ch === '[') stack.push(ch === '(' ? ')' : ']'); else if (ch === ')' || ch === ']') { if (stack[stack.length - 1] === ch) stack.pop(); else extra = true; } }
  if (!extra && stack.length) return { hint: stack.length === 1 ? 'A bracket is opened but never closed.' : `${stack.length} brackets are opened but never closed.`, fix: src.trimEnd() + stack.reverse().join('') };
  if (extra) return { hint: 'The brackets do not pair up: a closing bracket has no partner, or a round bracket is closed with a square one.' };
  if ((m = new RegExp('^\\s*(' + ID + ')\\s*=\\s*([A-Za-z]\\w*)\\s*\\(').exec(s)) && !fns.includes(m[2]) && !names.includes(m[2])) {
    const d = DIST[m[2]] ? m[2] : nearest(m[2], dists);
    if (d) return { hint: `A random variable is drawn with a tilde, not an equals sign: ${m[1]} ~ ${d}(${DIST[d].p.join(', ')}).`, fix: src.replace('=', '~').replace(m[2], d) };
  }
  if ((m = /~\s*([A-Za-z]\w*)/.exec(s)) && !DIST[m[1]]) { const d = nearest(m[1], dists); return d ? { hint: `“${m[1]}” is not a distribution. Did you mean ${d}? It takes ${DIST[d].doc}.`, fix: swap(m[1], d) } : { hint: 'Available distributions: ' + dists.join(', ') + '.' }; }
  if (/~/.test(s) && !new RegExp('^\\s*' + ID + '\\s*~').test(s)) return { hint: 'A tilde needs one name on its left and a distribution on its right: X ~ Normal(0, 1).' };
  if ((m = /^“(.+?)” is not (defined|a known function)/.exec(msg))) {
    const w = m[1], call = m[2] !== 'defined', am = new RegExp('^\\s*(' + ID + ')\\s*=').exec(s);
    if (!call && w.length === 1 && am && am[1] !== w && !names.includes(w.toUpperCase()) && !names.includes(w.toLowerCase())) return { topic: 'functions', example: 'f(x) = x^2', hint: `If ${w} is the variable of a function, name it on the left: ${am[1]}(${w}) = …`, fix: src.replace(am[1], `${am[1]}(${w})`) };
    const c = nearest(w, call ? [...fns, ...names] : [...names, 'pi', 'e', 'inf']);
    if (c) return { hint: `Did you mean ${c}?${c.toLowerCase() === w.toLowerCase() ? ' Names are case-sensitive.' : ''}`, fix: swap(w, c) };
    return call ? { hint: 'Check the spelling. The reference at the end of the manual lists every function.' } : { topic: 'numbers', example: `${w} = 1`, hint: 'Define it on a line of its own first, or check the spelling. Names are case-sensitive.' };
  }
  if ((m = /^“(.+?)” is a function; give it arguments/.exec(msg))) return { hint: DOCS[m[1]] ? `Write it as ${DOCS[m[1]].sig}.` : `Write it with its argument in parentheses, as in ${m[1]}(x).` };
  if (/Expected “\)”|Unexpected “=”/.test(msg) && /\([^()]*[^=<>!]=[^=][^()]*\)/.test(s)) return { topic: 'questions', example: 'P(X == 1)', hint: 'To compare two things, use a double equals sign: P(X == 1).', fix: src.replace(/(\([^()]*[^=<>!])=([^=][^()]*\))/, '$1==$2') };
  if ((m = new RegExp('(?<![\\w])(' + Object.keys(F1).join('|') + ')\\s+([\\w.]+)').exec(s))) return { hint: `Functions take their argument in parentheses: ${m[1]}(${m[2]}).`, fix: src.replace(m[0], `${m[1]}(${m[2]})`) };
  if (/Unexpected character “;”/.test(msg)) return { hint: 'Separate arguments and entries with commas. Matrix rows are separate bracketed lists: [[1, 2], [3, 4]].', fix: src.replace(/;/g, ',') };
  if (/Unexpected character “[{}]”/.test(msg)) return { hint: 'Use round brackets for grouping and square brackets for vectors and matrices.', fix: src.replace(/{/g, '(').replace(/}/g, ')') };
  if (/Unexpected character/.test(msg)) return { hint: 'SIGMA reads numbers, names, + − * / ^, comparisons, brackets, commas and the tilde.' };
  if (/incomplete/.test(msg)) return { hint: 'Something is missing at the end of the line, such as the right-hand side of an operator.' };
  if ((m = /^(\w+) takes \d+ (parameter|argument)/.exec(msg)) && (DOCS[m[1]] || DIST[m[1]])) return { hint: DIST[m[1]] ? `Write it as ${m[1]}(${DIST[m[1]].p.join(', ')}): ${DIST[m[1]].doc}.` : `Write it as ${DOCS[m[1]].sig}.` };
  if (/cannot take/.test(msg) && /Normal/.test(msg)) return { hint: 'The second number of Normal is a standard deviation, so it must be positive. For a variance v, write sqrt(v).' };
  if (/different lengths/.test(msg)) return { topic: 'bayes', example: 'mean(data)', hint: `A random variable holds ${N.toLocaleString()} draws, so it cannot be combined entry by entry with a shorter data vector. Summarise one side first, for example with mean(data).` };
  if (/Unexpected “(.+?)”/.test(msg)) return { hint: 'Two things sit next to each other with no operator between them. Is a *, a comma or a bracket missing?' };
  return null;
}

/* ───────── Python export ───────── */
const PYF = { sin: 'np.sin', cos: 'np.cos', tan: 'np.tan', asin: 'np.arcsin', acos: 'np.arccos', atan: 'np.arctan', sinh: 'np.sinh', cosh: 'np.cosh', tanh: 'np.tanh', exp: 'np.exp', log: 'np.log', ln: 'np.log', log2: 'np.log2', log10: 'np.log10', sqrt: 'np.sqrt', abs: 'np.abs', sign: 'np.sign', floor: 'np.floor', ceil: 'np.ceil', round: 'np.round', erf: 'special.erf', Phi: 'stats.norm.cdf', lgamma: 'special.gammaln', gamma: 'special.gamma', atan2: 'np.arctan2', mod: 'np.mod', pow: 'np.power',
  det: 'np.linalg.det', inv: 'np.linalg.inv', tr: 'np.trace', trace: 'np.trace', rank: 'np.linalg.matrix_rank', eig: 'np.linalg.eigvals', norm: 'np.linalg.norm', dot: 'np.dot', eye: 'np.eye', solve: 'np.linalg.solve', cond: 'np.linalg.cond', softmax: 'special.softmax', sum: 'np.sum', len: 'len', count: 'len', Median: 'np.median', median: 'np.median', Quantile: 'np.quantile', quantile: 'np.quantile' };
function py(n, ren, defs, top) {
  const P = x => py(x, ren, defs);
  const sel = x => x.t === 'given' ? `(${P(x.a)})[${P(x.b)}]` : P(x);
  switch (n.t) {
    case 'num': return String(n.v);
    case 'str': return JSON.stringify(n.v);
    case 'id': return ren[n.v] || (!defs.has(n.v) && { pi: 'np.pi', e: 'np.e', inf: 'np.inf' }[n.v]) || n.v;
    case 'neg': return `-${P(n.a)}`;
    case 'bin': { const op = n._mm ? '@' : ({ '^': '**', and: '&', or: '|' }[n.op] || n.op); const s = n._mp ? `np.linalg.matrix_power(${P(n.a)}, ${P(n.b)})` : `${P(n.a)} ${op} ${P(n.b)}`; return top || n._mp ? s : `(${s})`; }
    case 'list': { const inner = x => x.t === 'list' ? `[${x.items.map(inner).join(', ')}]` : py(x, ren, defs, true); return `np.array(${inner(n)})`; }
    case 'given': return sel(n);
    case 'call': {
      const A = n.args, f = n.f;
      if (defs.has(f)) return `${f}(${A.map(a => py(a, ren, defs, true)).join(', ')})`;
      switch (f) {
        case 'E': case 'mean': case 'P': return `np.mean(${sel(A[0])})`;
        case 'Var': case 'var': return `np.var(${sel(A[0])}, ddof=1)`;
        case 'Std': case 'std': case 'sd': return `np.std(${sel(A[0])}, ddof=1)`;
        case 'Cov': case 'cov': return `np.cov(${P(A[0])}, ${P(A[1])})[0, 1]`;
        case 'Corr': case 'corr': return `np.corrcoef(${P(A[0])}, ${P(A[1])})[0, 1]`;
        case 'min': case 'max': return A.length === 1 ? `np.${f}(${sel(A[0])})` : `np.${f}imum(${P(A[0])}, ${P(A[1])})`;
        case 'transpose': return `${P(A[0])}.T`;
        case 'svd': return `np.linalg.svd(${P(A[0])}, compute_uv=False)`;
        case 'sigmoid': return `(1 / (1 + np.exp(-(${P(A[0])}))))`;
        case 'relu': return `np.maximum(${P(A[0])}, 0)`;
        case 'step': return `np.heaviside(${P(A[0])}, 1)`;
        case 'D': case 'deriv': return `derivative(${P(A[0])}, ${P(A[1])})`;
        case 'integral': return `integrate.quad(${P(A[0])}, ${P(A[1])}, ${P(A[2])})[0]`;
        case 'root': return `optimize.brentq(${P(A[0])}, ${P(A[1])}, ${P(A[2])})`;
        case 'randn': return `rng.normal(size=(${P(A[0])}, ${P(A[1])}))`;
        case 'softmax': return `special.softmax(${P(A[0])}, axis=-1)`;
        case 'scatter': return `plt.scatter(${P(A[0])}, ${P(A[1])}, s=2, alpha=0.3)`;
        case 'moons': case 'circles': case 'spiral': case 'blobs': case 'xor': return `make_dataset(${[JSON.stringify(f), ...A.map(a => py(a, ren, defs, true))].join(', ')})`;
        case 'mlp': return `MLP([2, ${A[1].t === 'list' ? A[1].items.map(a => py(a, ren, defs, true)).join(', ') : `int(${P(A[1])})`}, 1], ${JSON.stringify(A[2] ? A[2].v : 'tanh')}).fit(*${P(A[0])})`;
        case 'flow': return `phase_portrait(${P(A[0])}, ${P(A[1])})`;
      }
      return `${PYF[f] || f}(${A.map(a => f === 'Quantile' || f === 'Median' || f === 'sum' || f === 'len' ? sel(a) : py(a, ren, defs, true)).join(', ')})`;
    }
  }
  return '?';
}
const fill = (tpl, a, x) => tpl.replace(/\{(\d)\}/g, (_, i) => a[+i]).replace('{x}', x);
const PYHELP = [
  ['derivative(', `def derivative(f, x, h=1e-5):
    return (f(x + h) - f(x - h)) / (2 * h)`],
  ['make_dataset(', `def make_dataset(kind, n=200, noise=None):
    """A two-class toy dataset, as in SIGMA. Returns (X, y)."""
    if noise is None:
        noise = {"moons": .12, "circles": .08, "spiral": .05, "blobs": .45, "xor": .05}[kind]
    k = np.arange(n) % 2
    u = rng.uniform(size=n)
    if kind == "moons":
        t = np.pi * u
        x, y = np.where(k, .5 - np.cos(t), np.cos(t) - .5), np.where(k, .25 - np.sin(t), np.sin(t) - .25)
    elif kind == "circles":
        t, r = 2 * np.pi * u, np.where(k, .4, 1.0)
        x, y = r * np.cos(t), r * np.sin(t)
    elif kind == "spiral":
        r, t = .08 + .95 * u, 3.4 * np.pi * u + k * np.pi
        x, y = r * np.cos(t), r * np.sin(t)
    elif kind == "blobs":
        x = np.where(k, .8, -.8)
        y = x.copy()
    else:
        x, y = 2 * u - 1, 2 * rng.uniform(size=n) - 1
        k = (x * y > 0).astype(int)
    return np.column_stack([x, y]) + noise * rng.normal(size=(n, 2)), k.astype(float)`],
  ['MLP(', `class MLP:
    """A fully connected network for two-class data: binary cross-entropy, full-batch Adam."""
    def __init__(self, sizes, act="tanh"):
        self.act = act
        self.W = [rng.normal(size=(a, b)) * np.sqrt((2 if act == "relu" else 1) / a) for a, b in zip(sizes[:-1], sizes[1:])]
        self.b = [np.zeros(b) for b in sizes[1:]]
    def _f(self, z):
        return np.tanh(z) if self.act == "tanh" else np.maximum(z, 0) if self.act == "relu" else 1 / (1 + np.exp(-z))
    def _df(self, a):
        return 1 - a**2 if self.act == "tanh" else (a > 0).astype(float) if self.act == "relu" else a * (1 - a)
    def forward(self, X):
        acts = [X]
        for l, (W, b) in enumerate(zip(self.W, self.b)):
            z = acts[-1] @ W + b
            acts.append(1 / (1 + np.exp(-z)) if l == len(self.W) - 1 else self._f(z))
        return acts
    def predict(self, X):
        return self.forward(X)[-1].ravel()
    def fit(self, X, y, lr=0.03, epochs=1500):
        params = self.W + self.b
        m, v, self.loss = [np.zeros_like(q) for q in params], [np.zeros_like(q) for q in params], []
        for t in range(1, epochs + 1):
            acts = self.forward(X)
            p = acts[-1].ravel()
            self.loss.append(-np.mean(y * np.log(p + 1e-12) + (1 - y) * np.log(1 - p + 1e-12)))
            delta, gW, gb = (p - y)[:, None] / len(y), [], []
            for l in reversed(range(len(self.W))):          # backpropagation
                gW.insert(0, acts[l].T @ delta)
                gb.insert(0, delta.sum(0))
                if l:
                    delta = (delta @ self.W[l].T) * self._df(acts[l])
            for i, (q, g) in enumerate(zip(params, gW + gb)):   # Adam
                m[i] = .9 * m[i] + .1 * g
                v[i] = .999 * v[i] + .001 * g**2
                q -= lr * (m[i] / (1 - .9**t)) / (np.sqrt(v[i] / (1 - .999**t)) + 1e-8)
        return self
    def plot(self, X, y):
        gx, gy = np.meshgrid(np.linspace(X[:, 0].min() - .5, X[:, 0].max() + .5, 200), np.linspace(X[:, 1].min() - .5, X[:, 1].max() + .5, 200))
        plt.contourf(gx, gy, self.predict(np.column_stack([gx.ravel(), gy.ravel()])).reshape(gx.shape), levels=20, cmap="RdBu_r", alpha=.6)
        plt.scatter(X[:, 0], X[:, 1], c=y, cmap="RdBu_r", edgecolors="k", s=18)
        plt.show()`],
  ['embed(', `def embed(text, d):
    """One vector per word, fixed by the word. (The numbers differ from SIGMA's; the construction is the same.)"""
    import zlib
    return np.array([np.random.default_rng(zlib.crc32(w.encode())).normal(size=d) for w in text.lower().split()])`],
  ['pos(', `def pos(n, d):
    """Sinusoidal position encodings."""
    i, j = np.arange(n)[:, None], np.arange(d)[None, :]
    w = i / 10000 ** (2 * (j // 2) / d)
    return np.where(j % 2, np.cos(w), np.sin(w))`],
  ['attention(', `def attention(X, WQ=None, WK=None, WV=None):
    """Scaled dot-product attention. Returns (weights, output)."""
    Q, K, V = (X if W is None else X @ W for W in (WQ, WK, WV))
    A = special.softmax(Q @ K.T / np.sqrt(Q.shape[1]), axis=-1)
    return A, A @ V`],
  ['pca(', `def pca(X):
    """Scores on the first two principal components, and each component's share of the variance."""
    X = X[0] if isinstance(X, tuple) else X
    Xc = X - X.mean(0)
    U, s, Vt = np.linalg.svd(Xc, full_matrices=False)
    return Xc @ Vt[:2].T, s**2 / np.sum(s**2)`],
  ['cosine(', `def cosine(X):
    Xn = X / np.linalg.norm(X, axis=1, keepdims=True)
    return Xn @ Xn.T`],
  ['stationary(', `def stationary(M):
    """The long-run distribution of a Markov chain: the left eigenvector of M with eigenvalue 1."""
    w, V = np.linalg.eig(M.T)
    p = np.real(V[:, np.argmax(np.real(w))])
    return p / p.sum()`],
  ['phase_portrait(', `def phase_portrait(u, v, lim=3.2):
    """Streamlines of dx/dt = u(x, y), dy/dt = v(x, y)."""
    x, y = np.meshgrid(np.linspace(-1.6 * lim, 1.6 * lim, 60), np.linspace(-lim, lim, 40))
    plt.streamplot(x, y, u(x, y) + 0 * x, v(x, y) + 0 * x, density=1.3, linewidth=.8)
    plt.xlabel("x"); plt.ylabel("y"); plt.show()`],
];
function toPython(ev, title, seed) {
  const defs = new Set(ev.def.keys()), done = new Set(), E = (x, ren = {}) => py(x, ren, defs, true), is = (x, f) => x && x.t === 'call' && x.f === f && !defs.has(f); let nsw = 0;
  const emit = r => {
    const st = r.st; if (r.kind === 'error' || st.type === 'empty' || st.type === 'bad') return [];
    if (st.type === 'note') return ['', '# ' + st.text];
    if (r.kind === 'sweep') {
      const A = st.expr.args, pn = r.sweep.param, pr = ev.def.get(pn), v = pr.value, rg = pr.range || (v === 0 ? [-1, 1] : v > 0 ? [0, 2 * v] : [2 * v, 0]), dep = new Set(), anc = new Set();
      const down = x => x.users.forEach(u => { if (!dep.has(u)) { dep.add(u); down(u); } }), up = x => x.deps.forEach(d => { if (!anc.has(d)) { anc.add(d); up(d); } }); down(pr); up(r);
      const body = ev.order.filter(x => dep.has(x) && anc.has(x)).flatMap(emit).join('\n').split('\n').filter(l => l.trim()), fn = '_sweep_' + (++nsw), ret = E(A[0]);
      return ['', `# ${r.src.trim()}: re-run the lines that depend on ${pn} at 25 values`, `def ${fn}(${pn}):`, ...((body.join() + ret).includes('rng.') ? [`    rng = np.random.default_rng(${seed})  # the same random draws at every value`] : []), ...body.map(l => '    ' + l), `    return ${ret}`,
        `${pn}_values = np.linspace(${rg[0]}, ${rg[1]}, 25)`, `plt.plot(${pn}_values, [${fn}(value) for value in ${pn}_values], marker="o", markersize=3)`, `plt.xlabel(${JSON.stringify(pn)}); plt.ylabel(${JSON.stringify(r.src.trim())}); plt.show()`, ''];
    }
    if (st.type === 'func') return [`def ${st.name}(${st.params.join(', ')}):\n    return ${E(st.expr)}\n`];
    if (st.type === 'rv' && !r.observe) return [`${st.name} = ${fill(DIST[st.dist].py, st.args.map(a => E(a)))}`];
    if (r.kind === 'posterior') {
      const p = r.post, L = []; if (done.has(p)) return []; done.add(p);
      if (p.dim === 'mcmc') {
        const d = p.names.length;
        return ['', `# Posterior of ${p.names.join(', ')} given ${p.obs}: random-walk Metropolis`, `def log_post(theta):`, `    ${p.names.join(', ')} = theta`,
          `    lp = ${p.latSt.map((ls, k) => fill(DIST[ls.dist].sp, ls.args.map(a => E(a)), p.names[k])).join(' + ')}  # prior`,
          ...p.obsSt.map(o => `    lp = lp + np.sum(${fill(DIST[o.st.dist].sp, o.st.args.map(a => E(a)), o.st.name)})`), `    return lp if np.isfinite(lp) else -np.inf`,
          `theta = np.array([${p.stats.map(q => +q.mean.toPrecision(5)).join(', ')}])  # start where SIGMA found the posterior`, `step = np.array([${p.stats.map(q => +q.sd.toPrecision(4)).join(', ')}]) * 2.38 / np.sqrt(${d})`,
          `lp, draws = log_post(theta), []`, `with np.errstate(all="ignore"):`, `    for t in range(24000):`, `        proposal = theta + step * rng.normal(size=${d})`, `        lp_new = log_post(proposal)`, `        if np.log(rng.uniform()) < lp_new - lp:`, `            theta, lp = proposal, lp_new`, `        if t >= 4000:  # discard the warm-up`, `            draws.append(theta)`,
          `draws = np.array(draws)`, `for name, column in zip(${JSON.stringify(p.names)}, draws.T):`, `    print("posterior of", name, "mean", round(column.mean(), 4), "sd", round(column.std(), 4))`, ''];
      }
      const ren = {}, g = p.names.map(nm => nm + '_g'); p.names.forEach((nm, k) => { ren[nm] = g[k]; });
      const lin = k => `np.linspace(${+p.axes[k][0].toPrecision(6)}, ${+p.axes[k][p.axes[k].length - 1].toPrecision(6)}, ${p.dim === 1 ? 2000 : 300})`;
      L.push(`\n# Posterior of ${p.names.join(', ')} given ${p.obs} (grid approximation)`);
      L.push(p.dim === 1 ? `${g[0]} = ${lin(0)}` : `${g[0]}, ${g[1]} = np.meshgrid(${lin(0)}, ${lin(1)})`);
      L.push(`log_post = ${p.latSt.map((ls, k) => fill(DIST[ls.dist].sp, ls.args.map(a => E(a, ren)), g[k])).join(' + ')}  # prior`);
      for (const o of p.obsSt) {
        const rn = Object.assign({}, ren); o.covs.forEach(nm => { rn[nm] = nm + '_i'; });
        const yi = o.st.name + '_i', like = fill(DIST[o.st.dist].sp, o.st.args.map(a => E(a, rn)), yi);
        L.push(o.covs.length ? `for ${[yi, ...o.covs.map(cv => cv + '_i')].join(', ')} in zip(${[o.st.name, ...o.covs].join(', ')}):` : `for ${yi} in np.atleast_1d(${o.st.name}):`, `    log_post = log_post + ${like}`);
      }
      L.push(`post = np.exp(log_post - log_post.max()); post /= post.sum()`);
      p.names.forEach((nm, k) => L.push(`print("posterior mean of ${nm}:", (${g[k]} * post).sum())`));
      L.push(''); return L;
    }
    const x = st.expr, nm = st.type === 'assign' ? st.name : null, label = JSON.stringify(r.src.trim() + ' =');
    if (is(x, 'sde')) {
      const A = x.args, fd = ev.env.get(A[1].v), gd = ev.env.get(A[2].v), v = nm || '_x', stp = A[4] ? E(A[4]) : '200';
      const dr = isFn(fd) ? `${fd.name}(${fd.params.length === 2 ? v + ', t' : v})` : E(A[1]), di = isFn(gd) ? `${gd.name}(${gd.params.length === 2 ? v + ', t' : 't'})` : E(A[2]);
      return [`\n# Euler–Maruyama simulation of d${v} = f dt + g dW`, `${v} = np.zeros(N) + ${E(A[0])}`, `dt = ${E(A[3])} / ${stp}`, `for k in range(${stp}):`, `    t = k * dt`, `    ${v} = ${v} + ${dr} * dt + ${di} * np.sqrt(dt) * rng.normal(size=N)`, ...(nm ? [] : [`print(${label}, "mean", ${v}.mean(), "sd", ${v}.std())`]), ''];
    }
    if (is(x, 'mlp')) { const v = nm || '_net', d = E(x.args[0]); return ['', `${v} = ${E(x)}  # trains for 1,500 epochs`, `print("${v}: training accuracy", np.mean((${v}.predict(${d}[0]) > 0.5) == ${d}[1]))`, `${v}.plot(*${d})  # the decision surface`, '']; }
    if (is(x, 'attention')) { const v = nm || '_attention'; return [`${v} = ${E(x)}  # (weights, output)`, `print("attention weights (each row sums to 1):\\n", np.round(${v}[0], 3))`]; }
    if (is(x, 'pca')) { const v = nm || '_pca'; return [`${v} = ${E(x)}  # (scores, share of variance)`, `plt.scatter(${v}[0][:, 0], ${v}[0][:, 1]); plt.xlabel("first component"); plt.ylabel("second component"); plt.show()`, `print("share of variance:", np.round(${v}[1][:2], 3))`]; }
    if (is(x, 'flow')) return [E(x)];
    if (r.kind === 'scatter') return [`${nm ? nm + ' = ' : ''}${E(x)}; plt.show()`];
    if (nm) return [`${nm} = ${E(x)}`];
    if (r.kind === 'dataset') return [`print(${label}, "points and their classes:", ${E(x)}[0].shape)`];
    return [r.kind === 'rv' || r.kind === 'sde' ? `print(${JSON.stringify('E[' + r.src.trim() + '] =')}, np.mean(${E(x)}))` : `print(${label}, ${E(x)})`];
  };
  let body = ev.order.flatMap(r => { try { return emit(r); } catch (e) { return [`# (could not be exported) ${r.src.trim()}`]; } }).join('\n');
  const helpers = PYHELP.filter(([key]) => body.includes(key)).map(([, code]) => code), all = helpers.join('\n') + body, imp = ['import numpy as np'];
  const sc = ['stats', 'special', 'integrate', 'optimize'].filter(m => all.includes(m + '.'));
  if (sc.length) imp.push(`from scipy import ${sc.join(', ')}`);
  if (all.includes('plt.')) imp.push('import matplotlib.pyplot as plt');
  let pre = `# ${title}\n# Exported from SIGMA\n\n${imp.join('\n')}\n`;
  if (all.includes('rng.')) pre += `\nrng = np.random.default_rng(${seed})\nN = ${N}  # Monte Carlo sample size\n`;
  if (helpers.length) pre += '\n' + helpers.join('\n\n') + '\n';
  return pre + '\n' + body.replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

return { DOCS, diagnose, NN, posteriorAt, runSweep, hqr, jacobi, N, evaluate, parseStatement, DIST, fmt, isArr, isMat, isFn, callFn, summary, eigen, singular, rank, lu, rng, hash, cov, mean, variance, toPython, logpdf, lgamma, integrate, isSym, sorted, qs };
})();
if (typeof module !== 'undefined') module.exports = Engine;
