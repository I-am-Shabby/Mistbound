const { test } = require('node:test');
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const A = require('../src/art/npc-art.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const seeds = Array.from({ length: 256 }, (_, i) => `guest-${i}`);
function checkSvg(s) {
  assert.match(s, /width="360" height="560" viewBox="0 0 360 560"/);
  assert.match(s, /<desc>/);
  assert.doesNotMatch(s, /undefined|NaN|<script/i);
  const ids = [...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  const defined = new Set(ids);
  assert.equal(defined.size, ids.length, '重复的 SVG id');
  for (const [, id] of s.matchAll(/url\(#([^)]+)\)/g))
    assert.ok(defined.has(id), '缺少图层或渐变：' + id);
  assert.equal(s.match(/<g\b/g).length, s.match(/<\/g>/g).length);
}
test('相同身份跨刷新可复现；种子不作为 XML 内容或牌局随机源', () => {
  const seed = '港湾:1:0</title><script/>';
  const p = A.profile(seed),
    svg = A.svg(seed);
  assert.deepEqual(p, A.profile(seed));
  assert.equal(svg, A.svg(p));
  assert.doesNotMatch(svg, /<script|港湾:1:0/);
  assert.doesNotMatch(read('src/art/npc-art.js'), /Math\.random\(/);
  const uri = A.dataUri(seed);
  assert.ok(uri.startsWith('data:image/svg+xml;base64,'));
  assert.equal(Buffer.from(uri.split(',')[1], 'base64').toString(), svg);
});
test('连续 256 个身份无重复造型，图层引用完整', () => {
  const seen = new Set();
  for (const seed of seeds) {
    const s = A.svg(seed);
    checkSvg(s);
    seen.add(s);
  }
  assert.equal(seen.size, seeds.length);
});
test('十个维度在连续种子中都有变化，单独修改任一选项会改变实际 SVG', () => {
  const profiles = seeds.map(A.profile);
  for (const key of [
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
  ]) {
    const options = A.pools[key];
    assert.ok(options.length >= 3, key);
    assert.ok(new Set(profiles.map((p) => p[key])).size >= 3, key);
    const renders = new Set(
      options.map((value) =>
        A.svg({ ...profiles[0], [key]: value }).replace(/<title>.*?<\/desc>/g, ''),
      ),
    );
    assert.equal(renders.size, options.length, key);
  }
});
test('11 张专属立绘的头部组包含双眼，身体和前臂独立，原图不混入出包目录', () => {
  const files = fs
    .readdirSync(path.join(__dirname, '../assets/portraits'))
    .filter((f) => f.endsWith('.svg'));
  assert.equal(files.length, 11);
  assert.equal(A.special.size, 11);
  const seen = new Set();
  for (const name of A.special) {
    const s = read(`assets/portraits/${name}.svg`);
    checkSvg(s);
    assert.ok(s.includes(`<title>${name}</title>`));
    const [body, head] = s.split('<g id="head"');
    assert.match(body, /id="torso"/);
    assert.match(body, /id="forearms"/);
    assert.doesNotMatch(body, /data-eye-scale/);
    assert.equal(head.match(/data-eye-scale="mature"/g).length, 2, name);
    assert.match(head, /translate\(126 176\)/);
    assert.match(head, /translate\(205 178\)/);
    seen.add(s.replace(/p\d+-/g, '').replace(/<title>[\s\S]*?<\/desc>/, ''));
  }
  assert.equal(seen.size, 11);
});
