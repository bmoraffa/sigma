// Bundles src/ into a single self-contained dist/index.html (fonts embedded as base64).
const fs = require('fs'), path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const font = (family, file, weight, style) => {
  const b = fs.readFileSync(path.join(__dirname, 'node_modules', file)).toString('base64');
  return `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${b}) format("woff2")}`;
};
const fonts = [
  font('Cormorant Garamond', '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2', 500, 'normal'),
  font('Cormorant Garamond', '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff2', 500, 'italic'),
  font('Cormorant Garamond', '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2', 600, 'normal'),
  font('Instrument Sans', '@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2', '400 700', 'normal'),
  font('JetBrains Mono', '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2', '400 700', 'normal'),
].join('\n');
const out = R('src/index.html')
  .replace('/*FONTS*/', () => fonts).replace('/*CSS*/', () => R('src/style.css'))
  .replace('/*FAVICON*/', () => R('src/favicon.txt').trim())
  .replace('/*ENGINE*/', () => R('src/engine.js'))
  .replace('/*UI*/', () => R('src/logo.js') + R('src/ui.js') + R('src/ui2.js') + 'boot();\n})();\n');

fs.writeFileSync(path.join(__dirname, 'index.html'), out);
console.log('index.html', (out.length / 1024).toFixed(0) + ' KB');
