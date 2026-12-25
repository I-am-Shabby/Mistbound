// 从旧版或当前离线包导出成品立绘用于比对。绝不写回原稿目录。
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'dist/index.html'), 'utf8');
const match = html.match(/<script>(?:const |globalThis\.)portraits=(\{.*?\});/s);
if (!match) throw new Error('未找到离线立绘');
const portraits = JSON.parse(match[1]);
const out = path.join(root, 'qa/shots/extracted');
fs.mkdirSync(out, { recursive: true });
for (const name of Object.keys(require('../assets/character-art-manifest.json').special)) {
  const uri = portraits[name];
  if (!uri?.startsWith('data:image/svg+xml;base64,')) throw new Error('缺少 ' + name);
  fs.writeFileSync(path.join(out, name + '.svg'), Buffer.from(uri.split(',')[1], 'base64'));
}
