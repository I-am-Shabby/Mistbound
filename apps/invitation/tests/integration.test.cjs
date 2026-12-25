const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (n) => fs.readFileSync(path.join(__dirname, '..', n), 'utf8');
test('入口加载钱包、存档与 NPCArt', () => {
  const h = read('index.html');
  for (const f of ['src/wallet.js', 'src/save.js', 'src/art/npc-art.js', 'src/ui/app.js'])
    assert.ok(h.includes('<script src="' + f + '"></script>'), f);
  assert.ok(h.indexOf('wallet.js') < h.indexOf('app.js'));
  assert.ok(h.indexOf('save.js') < h.indexOf('app.js'));
  assert.ok(h.indexOf('npc-art.js') < h.indexOf('app.js'));
  assert.match(h, /wallet\.css/);
});
test('关键状态动作走 Save 事务', () => {
  const a = read('src/ui/app.js');
  assert.doesNotMatch(a, /function save\(/);
  assert.match(a, /Save\.load\(/);
  assert.match(a, /Save\.begin\(/);
  assert.match(a, /Save\.commit\(/);
  for (const x of ['match-start:', 'play:', 'advance', 'story:', 'wallet:', 'next-day', 'hall:'])
    assert.ok(a.includes(x), x);
});
test('HUD 筹码点击始终打开筹码盒', () => {
  const a = read('src/ui/app.js');
  assert.match(a, /btn\('wallet',\s*icon\('chip'\)\s*\+\s*s\.chips/);
  assert.match(a, /case 'wallet':\s*return Wallet\.render\(s\)/);
  assert.match(a, /btn\('log',\s*icon\('journal'\)\s*\+\s*'记录'/);
});
test('陈遇 checkpoint 与 show 都在牌桌 UI 并通过 Game.respond', () => {
  const a = read('src/ui/app.js');
  assert.match(a, /Dialogue\.checkpoint\(s\)/);
  assert.match(a, /Dialogue\.mount\(panel,\s*ev,\s*s\)/);
  assert.match(read('src/ui/dialogue.js'), /action: 'show'/);
  assert.match(a, /Game\.respond\(s,\s*a,\s*v\)/);
});
test('普通 NPC 使用 deterministic npcSeed，特殊 NPC 保留专属立绘', () => {
  const a = read('src/ui/app.js'),
    g = read('src/game.js');
  assert.match(a, /NPCArt\.special\.has\(n\)/);
  assert.match(a, /NPCArt\.dataUri\(seed/);
  assert.match(
    g.replace(/\s/g, ''),
    /npcSeed:opts\.npcSeed\|\|\['guest',npc,game,title,kind\]\.join\('\|'\)/,
  );
});
test('构建脚本会合并 wallet.css', () => {
  const html = require('../scripts/build.cjs').bundle();
  assert.ok(html.includes(read('styles/wallet.css').trim()));
  assert.doesNotMatch(html, /<script\s+src=|<link\s+rel="stylesheet"|url\(['"]?\.\.\/assets\//);
  assert.ok(html.includes('globalThis.seatedPortraits='));
});

test('桌卡与手后反馈展示风险、规则和真实净变化', () => {
  const a = read('src/ui/app.js');
  for (const x of [
    '最大可能亏损',
    '最低投入',
    '正式牌局',
    '练习牌局',
    '可能暗招',
    '公开手法',
    '本手投入',
    '返还/派奖',
    '实际净变化',
  ])
    assert.ok(a.includes(x), x);
  assert.match(a, /Game\.publicAbility\(t\)/);
});
