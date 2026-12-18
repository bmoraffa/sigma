<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="logo/sigma-logo-dark.png">
    <img src="logo/sigma-logo-light.png" alt="SIGMA: Statistical Inference, Geometry, and Mathematical Analysis" width="620">
  </picture>
</p>

<p align="center">
  <em>An interactive workspace for the mathematics of intelligence.</em>
</p>

<p align="center">
  <a href="https://bmoraffa.github.io/sigma/"><strong>Open SIGMA</strong></a>
  &nbsp;·&nbsp;
  <a href="https://bmoraffa.github.io/sigma/#manual">Manual</a>
  &nbsp;·&nbsp;
  <a href="https://bmoraffa.github.io/sigma/#cite">How to cite</a>
  &nbsp;·&nbsp;
  <a href="https://bmoraffa.github.io/manifold/">Manifold</a>
</p>

---

SIGMA is a scientific instrument for mathematics, statistics and machine learning that runs in a web browser. You write mathematical objects (a distribution, a function, a matrix, a dataset, a model, a stochastic process), and SIGMA recognises each one and gives it the right plots and tools. The objects are connected: change one, and everything that depends on it follows.

There is nothing to install and nothing to sign up for. The whole site is a single HTML file with no server behind it, so it also works offline.

SIGMA is the companion to [Manifold](https://bmoraffa.github.io/manifold/). Manifold teaches the algorithms through lessons an instructor designed. SIGMA is where students build their own experiments and investigate why the algorithms behave as they do.

![An energy landscape as a 3D surface, with optimizer and sampler paths](docs/landscape.jpg)

## A first workspace

Type these lines one at a time, pressing Enter after each:

```
sigma = 1 in [0.2, 3]
X ~ Normal(0, sigma)
Y = X^2
Cov(X, Y)
P(Y > 2 | X > 0)
```

The first line is a number with a slider. The second draws a random variable; the third transforms it. The last two ask questions about them. Drag the slider and every line updates. You have also just shown that two variables can be completely dependent and still have zero covariance.

## What you can build

| Write | You get |
|---|---|
| `X ~ Normal(0, 1)` | A random variable: histogram, exact density, cumulative curve, moments |
| `Y = X^2 + 1` | A transformed variable that follows `X` |
| `E(Y)`, `P(X > 1 \| X > 0)`, `Cov(X, Y)` | Monte Carlo answers with standard errors |
| `s = 1 in [0.1, 5]` | A parameter with a slider |
| `data ~ Normal(theta, s)` | The posterior of `theta`, replayable one observation at a time |
| a prior that depends on another unknown | A hierarchical model, inferred jointly |
| three or more unknowns | A posterior sampled with adaptive Metropolis, with R-hat |
| `f(x) = sin(x) / x` | A plot with derivative, roots, critical points and integral |
| `U(x, y) = (x^2 - 1)^2 + y^2` | A landscape, as a contour map or a rotatable 3D surface, with seven optimizers and samplers |
| `A = [[2, 1], [1, 3]]` | A matrix: its action on the plane, eigenvalues, singular values, rank |
| `Xt = sde(X0, f, g, T)` | A stochastic differential equation: paths, density over time, a time slider |
| `flow(u, v)` | A phase portrait with trajectories and fixed-point classification |
| `net = mlp(D, [8, 8], tanh)` | A neural network you train in the page |
| `attention(embed("the cat sat", 8))` | Self-attention: scores, weights, output, causal mask |
| `sweep(Var(X), s)` | Any number plotted as a parameter moves across its range |

The [manual](https://bmoraffa.github.io/sigma/#manual) lists every distribution, function and operator.

<p align="center">
  <img src="docs/network.jpg" alt="A neural network training on the two-moons dataset" width="49%">
  <img src="docs/diffusion.jpg" alt="A diffusion process shown in presentation mode" width="49%">
</p>

## Built for learning

**A guided tour.** A first-time visitor lands on a short annotated workspace that explains the language line by line.

**A manual.** Thirteen short chapters, each with lines to try in one click, a table of common mistakes, and a complete reference. It prints cleanly as a handout.

**Help while you type.** Matching names appear as you write. Inside a function SIGMA shows what it expects, with the argument you are on in bold, an example, and a link to the chapter of the manual that covers it.

**Help that teaches.** When a line cannot be understood, the help comes in stages, so students can fix it themselves first: what is wrong in plain words, a hint, an example of the correct form, and a link to the relevant chapter. Only if they ask does SIGMA show the corrected line and apply it.

![A misspelt name, with SIGMA's suggestion and a one-click correction](docs/corrections.jpg)

## Four ways to look at a workspace

- **Notebook** for writing.
- **Laboratory** for keeping several plots in view while you drag a slider.
- **Graph** for seeing what depends on what.
- **Present** for teaching, one object at a time, full screen.

## For instructors

**Share an exercise.** Build a workspace, click **Share**, and paste the link into Canvas or a syllabus. The link contains the whole workspace. Each student who opens it gets their own copy; yours does not change.

**Annotate it.** A line beginning with `#` is a note. Use notes to pose questions and explain what to look for.

**Continue in Python.** **Export to Python** writes any workspace as a NumPy, SciPy and Matplotlib script for Jupyter or Colab. That includes the neural networks (as a small class with backpropagation and Adam), attention, stochastic differential equations and sampled posteriors.

**Present it.** Presentation mode turns any workspace into a live demonstration for lectures.

## How the numbers are computed

SIGMA is meant to be trusted in a classroom, so the methods are stated plainly.

- **Probabilities, expectations and covariances** are Monte Carlo estimates from 20,000 draws, shown with a standard error. Resample draws a fresh sample.
- **Posteriors** with one or two unknowns are computed exactly on a grid as prior × likelihood, normalised. With three or more unknowns they are sampled with adaptive Metropolis: four chains, with R-hat to check that the chains agree.
- **Stochastic differential equations** use the Euler–Maruyama method on 20,000 particles.
- **Derivatives** use central differences; **integrals** use Simpson's rule.
- **Eigenvalues** use Jacobi rotations for symmetric matrices and the shifted QR algorithm otherwise.
- **Neural networks** are fully connected, trained on the whole dataset at each step with Adam on the binary cross-entropy.

The engine is checked against closed-form answers: conjugate posteriors, analytic moments of every distribution, the Ornstein–Uhlenbeck process, and NumPy's eigenvalues on 84 test matrices.

## Limits

SIGMA does what a browser tab can compute in a fraction of a second. Networks have up to five hidden layers of 32 units and learn two-dimensional, two-class data. Attention runs over up to 40 words, with embeddings generated from the words themselves and not from a trained language model, so it shows the mechanism and not real linguistic structure. Stochastic differential equations are one-dimensional. Exported Python uses different random numbers, so its Monte Carlo answers agree with SIGMA's to within sampling error.

## Running your own copy

**On your computer.** Download this repository and double-click `index.html`.

**On GitHub Pages.** Fork or upload the repository, then open **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, and save. The site appears at `https://YOUR-USERNAME.github.io/REPOSITORY/` within a couple of minutes.

Only `index.html` is needed to run the site. If you publish your own copy, edit the `SITE` block at the top of `src/ui2.js` (authors, address, contact link) and rebuild.

## Development

`index.html` is built from the files in `src/`. You need Node.js.

```
npm install        # fetches the three font packages
node build.js      # bundles src/ into index.html
npm test           # numerical checks of the engine
node test3.js      # checks mistake diagnosis and writes every experiment as Python
```

| Path | Contents |
|---|---|
| `index.html` | The built site: one self-contained file |
| `src/engine.js` | Parser, reactive evaluator, distributions, inference, linear algebra, calculus, SDEs, neural network core, mistake diagnosis, Python export. No browser dependencies |
| `src/ui.js`, `src/ui2.js` | The interface: plots, cards, views, manual and pages |
| `src/style.css`, `src/index.html` | Appearance and the page shell |
| `logo/` | The mark, app icon and full logo, as SVG and PNG, for light and dark backgrounds |
| `test.js`, `test2.js`, `test3.js` | Engine tests |

To add an experiment to the menu, append an entry to `TEMPLATES` in `src/ui2.js` and rebuild.

## Citing SIGMA

If you use SIGMA in a course, a talk or a paper, please cite it. The [How to cite](https://bmoraffa.github.io/sigma/#cite) page has BibLaTeX, APA, IEEE, Chicago and MLA versions.

```bibtex
@misc{moraffah2026sigma,
  author       = {Moraffah, Bahman},
  title        = {SIGMA: Statistical Inference, Geometry, and Mathematical Analysis},
  year         = {2026},
  howpublished = {\url{https://bmoraffa.github.io/sigma/}},
  note         = {Interactive website}
}
```

## Acknowledgements

SIGMA owes its central idea, mathematics that responds as you touch it, to Desmos, GeoGebra, Jupyter and Mathematica, and its tilde notation to the probabilistic programming languages Stan and PyMC. The typefaces are Cormorant Garamond, Instrument Sans and JetBrains Mono, each distributed under the SIL Open Font License.

## Copyright

© 2026 Bahman Moraffah. All rights reserved. You are welcome to use the site for teaching and study; please reference it when you do.
