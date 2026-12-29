const fs = require('node:fs');
const path = require('node:path');

const base = __dirname;
const output = path.resolve(base, '../outputs/青河镖局.html');
const assets = {};
for (const name of ['home', 'dock', 'grove', 'guard', 'boat', 'boat_intro', 'clerk', 'boss', 'bandit', 'han', 'cheng', 'luo', 'tang', 'wen', 'lu', 'iron', 'oar', 'abacus', 'cloth_guard', 'cloth_boat', 'cloth_clerk', 'reed', 'tide', 'wader', 'harness', 'goldblade', 'redmail']) {
  for (const format of ['webp', 'png']) {
    const file = path.join(base, 'art', `${name}.${format}`);
    if (!fs.existsSync(file)) continue;
    assets[name] = `data:image/${format};base64,${fs.readFileSync(file).toString('base64')}`;
    break;
  }
  if (!assets[name]) throw new Error(`Missing art: ${name}`);
}

const sources = {
  STYLES: fs.readFileSync(path.join(base, 'style.css'), 'utf8'),
  OPENING_STYLES: fs.readFileSync(path.join(base, 'opening.css'), 'utf8'),
  ASSETS: `const QH_ART = ${JSON.stringify(assets)};`,
  ENGINE: fs.readFileSync(path.join(base, 'engine.js'), 'utf8'),
  OPENING: fs.readFileSync(path.join(base, 'opening.js'), 'utf8'),
  APP: fs.readFileSync(path.join(base, 'app.js'), 'utf8')
};

fs.mkdirSync(path.dirname(output), { recursive: true });
for (const [template, destination] of [
  ['page.html', output],
  ['opening-preview.html', path.join(path.dirname(output), '青河镖局-开场预览.html')],
]) {
  const result = fs.readFileSync(path.join(base, template), 'utf8')
    .replace(/\/\*__([A-Z_]+)__\*\//g, (_, key) => sources[key]);
  fs.writeFileSync(destination, result);
  console.log(`${destination} (${Buffer.byteLength(result)} bytes)`);
}
