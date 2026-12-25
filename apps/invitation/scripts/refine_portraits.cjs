const fs = require('node:fs'),
  path = require('node:path');
const srcDir = path.join(__dirname, '../assets/originals'),
  outDir = path.join(__dirname, '../assets/portraits');
const notes = {
  陈遇: { head: 0.72, y: 69, eye: 0.8, age: 36, role: '老对手', look: '克制、疲惫、观察感强' },
  阿绮: { head: 0.73, y: 67, eye: 0.82, age: 29, role: '排班协调', look: '利落、亲切、长期疲劳' },
  叶岚: { head: 0.73, y: 68, eye: 0.81, age: 34, role: '高水平常客', look: '自信、社交感强、警惕' },
  陆小满: {
    head: 0.72,
    y: 70,
    eye: 0.82,
    age: 24,
    role: '年轻常客',
    look: '热情、冲动、注意力跳跃',
  },
  邱工: {
    head: 0.7,
    y: 68,
    eye: 0.79,
    age: 47,
    role: '工程技术人员',
    look: '谨慎、拘谨、计算习惯明显',
  },
  许算盘: { head: 0.71, y: 68, eye: 0.79, age: 43, role: '老牌客', look: '保守、克制、精打细算' },
  季禾: { head: 0.73, y: 67, eye: 0.81, age: 31, role: '夜班常客', look: '温和、敏锐、习惯留退路' },
  梁祺: { head: 0.71, y: 68, eye: 0.79, age: 38, role: '商务客', look: '体面、控制欲强、隐藏意图' },
  程夏: {
    head: 0.73,
    y: 67,
    eye: 0.8,
    age: 32,
    role: '观察型常客',
    look: '冷静、疏离、语言留白多',
  },
  周岑: { head: 0.7, y: 68, eye: 0.78, age: 40, role: '强势熟客', look: '压迫感强、好胜、守规矩' },
  范叔: {
    head: 0.69,
    y: 70,
    eye: 0.78,
    age: 63,
    role: '年长常客',
    look: '温和、病后虚弱、不愿被特殊照顾',
  },
};
const { extendHem } = require('./build_layers.cjs');
const { sleeves } = require('../src/art/npc-art.js');
// 头部侧移、肩线斜度、肩宽与姿势。俯身时头肩反向倾斜，避免全身一起歪转。
const poses = {
  陈遇: [-9, 3, 0.98, 'forward'],
  阿绮: [4, -2, 0.91, 'upright'],
  叶岚: [-7, 3, 0.92, 'relaxed'],
  陆小满: [9, -4, 0.89, 'listening'],
  邱工: [-4, 2, 1, 'forward'],
  许算盘: [-6, 3, 0.94, 'upright'],
  季禾: [-7, 2, 0.92, 'relaxed'],
  梁祺: [8, -3, 1, 'listening'],
  程夏: [6, -2, 0.92, 'upright'],
  周岑: [-7, 2, 1.02, 'forward'],
  范叔: [-2, 1, 0.94, 'relaxed'],
};
for (const [name, c] of Object.entries(notes)) {
  const [dx, slant, width, pose] = poses[name];
  let s = fs
    .readFileSync(path.join(srcDir, name + '.svg'), 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r/g, '');
  const id = s.match(/id="(p\d+-)skin"/)[1];
  s = s
    .replace('height="480" viewBox="0 0 360 480"', 'height="560" viewBox="0 0 360 560"')
    .replace('</title>', `</title>\n  <desc>${c.age}岁，${c.role}；${c.look}。</desc>`);
  // 只切原稿顶层：发尾、后发在原稿中分属头组内外，必须一起移动。
  const root = s.indexOf('\n', s.indexOf('<g', s.indexOf('</defs>'))) + 1;
  const neck = s.indexOf(`<path fill="url(#${id}skin)" stroke="#261926"`);
  const head = s.search(
    /\n {4}<g transform="translate\(\d+ \d+\) rotate\([^)]+\) scale\([^)]+\) translate\(-180 -179\)">/,
  );
  const end = s.lastIndexOf('\n  </g>');
  if (!(root > 0 && neck >= root && head > neck && end > head))
    throw Error(name + ' 原画分层不匹配');
  const transform = `translate(${180 + dx} ${c.y + 127}) scale(${c.head}) translate(-180 -214)`;
  const face = s
    .slice(head, end)
    .replace(
      /<g transform="translate\((126 176|205 178)\) scale\(/g,
      `<g data-eye-scale="mature" transform="translate($1) scale(${c.eye} ${(c.eye - 0.07).toFixed(2)}) scale(`,
    );
  const arms = sleeves(pose)
    .replace('url(#paper)', s.includes('id="' + id + 'paper"') ? 'url(#paper)' : '#f5cc98')
    .replaceAll('id="', 'id="' + id)
    .replaceAll('url(#', `url(#${id}`);
  s =
    s.slice(0, root) +
    `    <g id="back-hair" transform="${transform}">${s.slice(root, neck).trim()}</g>
    <g id="torso" transform="translate(180 283) skewY(${slant}) scale(${width} 1.13) translate(-180 -300)">
    ${extendHem(s.slice(neck, head))}
    </g>
    <g id="forearms" transform="translate(180 0) scale(${width} 1) translate(-180 0)">${arms}</g>
    <g id="head" data-head-proportion="semi-realistic" transform="${transform}">${face}
    </g>` +
    s.slice(end);
  fs.writeFileSync(path.join(outDir, name + '.svg'), s);
}
const manifest = {
  version: 4,
  canvas: [360, 560],
  anchor: 'center-bottom',
  pipeline:
    'original high-detail SVG -> mature anatomy pass -> head/eye proportion normalization -> game-scale validation',
  style: 'mature semi-realistic modern harbor casino; warm-gold key light + cyan-blue rim light',
  bodyProportion: 'target 7–7.5 heads; portrait cropped at waist',
  facialDirection:
    'smaller eyes; clearer nasal bridge, cheekbone plane and jaw silhouette; restrained adult expression',
  special: Object.fromEntries(
    Object.entries(notes).map(([n, v]) => [
      n,
      {
        age: v.age,
        role: v.role,
        headScale: v.head,
        eyeScale: v.eye,
        verticalOffset: v.y,
        pose: poses[n][3],
        characterNote: v.look,
        source: 'existing project portrait; mature semi-realistic anatomy refinement',
      },
    ]),
  ),
  ordinaryGenerator: {
    module: 'src/art/npc-art.js',
    dimensions: [
      'face',
      'skin',
      'age',
      'hair',
      'hairColor',
      'accessory',
      'clothes',
      'palette',
      'body',
      'pose',
    ],
    deterministicBySeed: true,
  },
};
fs.writeFileSync(
  path.join(__dirname, '../assets/character-art-manifest.json'),
  JSON.stringify(manifest, null, 2),
);
console.log('refined mature semi-realistic portraits:', Object.keys(notes).length);
