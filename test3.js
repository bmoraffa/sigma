const E = require('./src/engine.js'); const fs = require('fs');
const run = (lines, seed = 7) => E.evaluate(lines.map((src, i) => ({ id: i, src })), seed);
// mistakes → hints and fixes
const bad = [['Z = Normla(0, 1)'], ['X ~ normal(0, 1)'], ['X ~ N(0, 1)'], ['X ~ Normal(0, 1)', 'Y = x^2'], ['X ~ Normal(0, 1)', 'P(X = 1)'], ['y = sin 2'], ['f = x^2 + 1'], ['a = (1 + 2'], ['A = [[1, 2], [3, 4]'], ['X ~ Normal(0; 1)'], ['X ~ Normal(0, 1)', 'Var(X'], ['X ~ Normal(0, 1)', 'variance(X)'], ['X ~ Normal(0)'], ['X ~ Normal(0, -1)'], ['a = 3 +'], ['X ~ Normal(0,1)', 'd = [1,2,3]', 'X + d'], ['sqrt'], ['a = 2 3'], ['X ~ Normal(0,1)', 'P(X > 4.5 | X > 4)'], ['a = log(-1)'], ['e = 3'], ['X ~ Normal(0,1)', 'Y = sqrt(X)'], ['# just a note', 'theta ~ Normal(0,1)', 'thta + 1'], ['f(x) = x^2', 'integrate(f, 0, 1)'], ['X ~ Gama(2, 1)'], ['w = embed("the cat, 4)']];
for (const lines of bad) { const ev = run(lines), r = ev.results[ev.results.length - 1]; console.log(JSON.stringify(lines[lines.length - 1]).padEnd(26), '→', r.kind === 'error' ? r.error : '(' + r.kind + ')', r.help ? '\n     hint: ' + r.help.hint + (r.help.fix ? '\n     fix:  ' + r.help.fix + (run([...lines.slice(0, -1), r.help.fix]).results.pop().kind === 'error' ? '   ✗ STILL AN ERROR' : '   ✓') : '') : '', r.warn ? '\n     warn: ' + r.warn : ''); }
// python export for every template
const src = fs.readFileSync('src/ui.js', 'utf8') + fs.readFileSync('src/ui2.js', 'utf8');
const T = eval(/const TEMPLATES = (\[[\s\S]*?\n\]);/.exec(src)[1]); const more = /TEMPLATES\.push\(\n([\s\S]*?)\n\);/.exec(src)[1]; T[6].cells.push('sweep(Var(X), w)'); T.push(...eval('[' + more + ']'));
T.push({ title: 'extra', cells: ['# a note', 'D = spiral(120)', 'net = mlp(D, [6], relu)', 'W = embed("a b c", 4)', 'attention(W, randn(4, 2), randn(4, 2), randn(4, 3))', 'C = cosine(W)', 'Z = pca(D)', 'k = 1.5 in [0, 3]', 'A = [[k, 1], [0, 2]]', 'sweep(det(A), k)', 'sde(0, 0, 1, 1)', 'xor(50)'] });
fs.mkdirSync('pyout', { recursive: true });
T.forEach((t, i) => { const ev = run(t.cells, 1); ev.results.forEach(r => { if (r.error) console.log('TEMPLATE ERROR', t.title, r.src, r.error); }); fs.writeFileSync(`pyout/t${i}.py`, E.toPython(ev, t.title, 1)); });
console.log('templates', T.length);
