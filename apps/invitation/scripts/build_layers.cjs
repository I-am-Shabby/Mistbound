// 从同一套手绘分层中取材，保证随机访客与固定立绘共用画法。无需浏览器读取本地文件。
const fs = require('node:fs'),
  path = require('node:path');
// 原稿宽 360，衣服绝对路径中大于 420 的坐标均为腰线以下的 y 值。
// 在裁切处补足下摆，同时延伸衬衣、翻领与剪裁蒙版，不拉长脖颈。
function extendHem(xml) {
  return xml.replace(/ d="[^"]+"/g, (d) =>
    d.replace(/(?<![\d.])4[2-9]\d(?![\d.])/g, (y) =>
      String(Number(y) + Math.round((Number(y) - 420) * 1.4)),
    ),
  );
}
function layers(name) {
  const svg = fs
    .readFileSync(path.join(__dirname, '../assets/originals', name + '.svg'), 'utf8')
    .replace(/p\d+-/g, '')
    .replace(/\r/g, '');
  const [body, head] = svg.split(
    /\n {4}<g transform="translate\(\d+ \d+\) rotate\([^)]+\) scale\([^)]+\) translate\(-180 -179\)">/,
  );
  const end = head.indexOf('\n    </g>\n'),
    face = head.slice(0, end),
    tail = head.slice(end + 10);
  const piece = (s, a, b) => {
    const i = s.indexOf(a),
      j = b ? s.indexOf(b, i + 1) : s.length;
    if (i < 0 || j < 0) throw Error(`${name} 缺少图层 ${a} / ${b}`);
    return s.slice(i, j).trim();
  };
  const startHair = '<path fill="url(#hair)" stroke="#201927" stroke-width="2.6"';
  const ear = '<path fill="url(#skin)" stroke="#291b27"';
  const main = body.split('</defs>')[1].trim().split('\n').slice(1).join('\n');
  const neck = '<path fill="url(#skin)" stroke="#261926"';
  const suit = '<path fill="url(#coat)" stroke="#201927"';
  const firstEye = '<g transform="translate(126 176)',
    nose = '<g transform="translate(155 216)',
    mouth = '<g transform="translate(0 ';
  const m = piece(face, mouth).split('\n      </g>')[0] + '\n      </g>';
  return {
    defs: name === '陆小满' && piece(body, '<linearGradient id="lit"', '</defs>'),
    back: main.slice(0, main.indexOf(neck)).trim(),
    neck: piece(main, neck, suit),
    suit: piece(main, suit),
    hairBack: face.slice(0, face.indexOf(ear)).trim(),
    hair: piece(face, startHair),
    outline: face.match(/id="fac">\s*<path d="([^"]+)"/)[1],
    face: piece(face, ear, firstEye),
    eyes: piece(face, firstEye, nose),
    nose: piece(face, nose, mouth),
    mouth: m,
    locks: (tail || '')
      .split('\n  </g>')[0]
      .trim()
      .replace(/^<\/g>\s*<\/svg>$/, ''),
    detail: face.slice(face.indexOf(m) + m.length, face.indexOf(startHair)).trim(),
  };
}
const names = ['陈遇', '叶岚', '阿绮', '陆小满', '程夏', '邱工', '季禾', '梁祺', '周岑', '许算盘'];
const all = Object.fromEntries(names.map((n) => [n, layers(n)]));
const a = all.陈遇,
  b = all.邱工,
  c = all.许算盘;
const select = (key, list) => list.map((n) => all[n][key]);
const pieces = {
  defs: all.陆小满.defs,
  neck: a.neck,
  face: a.face,
  nose: a.nose,
  jaw: select('outline', ['阿绮', '陈遇', '邱工', '陆小满', '叶岚', '程夏']),
  eyes: select('eyes', ['陈遇', '季禾', '邱工', '阿绮']),
  mouth: select('mouth', ['许算盘', '阿绮', '陈遇', '季禾', '梁祺']),
  hair: ['周岑', '许算盘', '阿绮', '叶岚', '程夏', '梁祺', '邱工', '季禾'].map((n) => {
    const { back, hairBack, hair, locks } = all[n];
    return { back: back + hairBack, hair: hair + locks };
  }),
  coat: select('suit', ['周岑', '陈遇', '季禾', '许算盘', '叶岚']).map(extendHem),
  glasses: b.detail.slice(
    b.detail.indexOf('<path fill="none" stroke="#201927" stroke-width="5"'),
    b.detail.indexOf('<ellipse'),
  ),
  round: c.detail.slice(
    c.detail.indexOf('<path fill="none" stroke="#201927" stroke-width="3.9"'),
    c.detail.indexOf('<path fill="none" stroke="#ffd49a"'),
  ),
  mustache: c.detail.split('\n').slice(1, 3).join('\n'),
};
// 内联线稿，确保单独加载脚本和 file:// 离线包均不需要 fetch。
function buildLayers() {
  const file = path.join(__dirname, '../src/art/npc-art.js'),
    code = fs.readFileSync(file, 'utf8');
  const region = /\/\/ BEGIN GENERATED LAYERS[\s\S]*?\/\/ END GENERATED LAYERS/;
  if (!region.test(code)) throw Error('找不到 NPC 原画图层区');
  fs.writeFileSync(
    file,
    code.replace(
      region,
      () =>
        '// BEGIN GENERATED LAYERS\nconst layers=' +
        JSON.stringify(pieces, null, 2) +
        ';\n// END GENERATED LAYERS',
    ),
  );
}
module.exports = { extendHem, buildLayers };
if (require.main === module) buildLayers();
