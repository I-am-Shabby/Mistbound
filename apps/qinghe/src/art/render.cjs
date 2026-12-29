const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = __dirname;
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const source = fs.readFileSync(path.join(root, 'paint.js'), 'utf8');
const requested = process.argv.slice(2);
const assets = requested.length ? requested : ['home','dock','grove','guard','boat','clerk','boss','bandit'];
const page = path.join(root, 'render.html');
fs.writeFileSync(page, '<!doctype html><meta charset="utf-8"><main></main><script>' + source + '\nfor (const name of ' + JSON.stringify(assets) + ') {const data = render(name).toDataURL("image/webp", ["home","dock","grove"].includes(name) ? .86 : .96).split(",")[1]; document.querySelector("main").insertAdjacentHTML("beforeend", "<p id="+name+">"+data+"</p>");}</script>');
const run = spawnSync(chrome, ['--headless', '--disable-gpu', '--no-sandbox', '--disable-background-networking', '--no-default-browser-check', '--disable-extensions', '--user-data-dir=' + path.join(root, 'chrome-profile'), '--dump-dom', new URL('file:///' + page.replaceAll('\\','/')).href], {encoding:'utf8', maxBuffer:40 * 1024 * 1024});
if (run.status !== 0) throw new Error(run.stderr || run.error || ('Chrome status: ' + run.status));
for (const name of assets) {
  const match = run.stdout.match(new RegExp('<p id="' + name + '">([a-zA-Z0-9+/=]+)</p>'));
  if (!match) throw new Error(name + ' could not render: ' + run.stdout.slice(-500));
  fs.writeFileSync(path.join(root, name + '.webp'), Buffer.from(match[1], 'base64'));
  console.log(name, fs.statSync(path.join(root, name + '.webp')).size);
}
