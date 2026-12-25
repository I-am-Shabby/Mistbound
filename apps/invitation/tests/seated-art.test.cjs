const { test } = require('node:test'),
  assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path');
require('../src/art/seated-art.js');
const art = globalThis.SeatedArt;
const regular = ['邱工', '陆小满', '许算盘'];
const fixed = ['陈遇', '阿绮', '范叔', '叶岚', '季禾', '梁祺', '程夏', '周岑'];
const read = (n) =>
  fs.readFileSync(path.join(__dirname, '../assets/portraits', 'seated', n + '.svg'), 'utf8');
test('坐姿立绘：底部锚点、渐变与裁剪引用完整', () => {
  for (const n of [...regular, ...fixed]) {
    const svg = read(n),
      ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    assert.match(svg, /viewBox="0 0 360 480"/);
    assert.equal(ids.length, new Set(ids).size, n);
    for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g))
      assert(ids.includes(ref), n + ' / ' + ref);
  }
});
test('普通桌：每人 144 种组合；固定人物不随种子变动', () => {
  for (const n of regular) {
    assert.equal(art.isFixed(n), false);
    const svg = read(n),
      seen = new Set();
    for (let i = 0; i < 5000; i++) {
      const { model, fragment } = art.profile(i, n);
      assert.equal(model, n);
      seen.add(fragment);
    }
    assert.equal(seen.size, 144, n);
    for (const id of seen) assert(svg.includes(`id="${id.slice(1)}"`), id);
  }
  for (const n of fixed) {
    assert.equal(art.isFixed(n), true);
    assert.equal(art.create(2).src(n), art.create(350).src(n));
    assert.equal(art.profile(12, n).fragment, '');
  }
});
test('熟人录、席位、离线内嵌图一致；新普通牌客可复用图层', () => {
  const packed = { 邱工: 'data:image/svg+xml;base64,abc' },
    standing = { 邱工: 'data:image/svg+xml;base64,def' };
  for (const [base, album] of [
    [null, null],
    [packed, standing],
  ]) {
    const cast = art.create(82, base),
      input = `<img src="${album?.邱工 || 'assets/portraits/邱工.svg'}" alt="">`;
    assert.equal(cast.album(input, album), `<img src="${cast.src('邱工')}" alt="">`);
    assert.equal(cast.src('邱工'), art.create(82, base).src('邱工'));
  }
  const guest = art.profile(25, '临时牌客');
  assert(regular.includes(guest.model));
  assert(guest.fragment);
});
