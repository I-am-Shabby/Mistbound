// 从同一份 HTML 入口读取依赖及加载顺序。离线包不依赖网络、服务端或运行库。
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '');
const data = (file) => 'data:image/svg+xml;base64,' + Buffer.from(read(file)).toString('base64');

function bundle() {
  const manifest = JSON.parse(read('assets/character-art-manifest.json'));
  const names = Object.keys(manifest.special);
  const album = (folder) =>
    Object.fromEntries(names.map((name) => [name, data(`${folder}/${name}.svg`)]));
  const portraits = album('assets/portraits');
  const seated = album('assets/portraits/seated');
  const assets = `globalThis.portraits=${JSON.stringify(portraits)};globalThis.seatedPortraits=${JSON.stringify(seated)};`;
  return read('index.html')
    .replace(/<link rel="stylesheet" href="([^"]+)"\s*\/?>/g, (_, file) => {
      const css = read(file).replace(
        /url\(['"]?([^'"()]+\.svg)['"]?\)/g,
        (_, ref) => `url('${data(path.join(path.dirname(file), ref))}')`,
      );
      return `<style>${css}</style>`;
    })
    .replace('</head>', () => `<script>${assets}</script></head>`)
    .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => `<script>${read(file)}</script>`);
}

if (require.main === module) {
  const html = bundle();
  const out = path.join(root, 'dist', 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log(out, Buffer.byteLength(html), 'bytes');
}
module.exports = { bundle };
