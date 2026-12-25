const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (n) => fs.readFileSync(path.join(__dirname, '..', n), 'utf8');
test('显示层数值统一读取 Balance 配置', () => {
  const a = read('src/ui/app.js'),
    b = read('src/bonds.js');
  assert.match(a, /Balance\.energy\.daily/);
  assert.match(
    a,
    /Balance\.economy\.rotationHands\s*-\s*\(?s\.regular\s*%\s*Balance\.economy\.rotationHands/,
  );
  assert.doesNotMatch(a, /skyPortHands|再完成两手陪练/);
  assert.match(a, /s\.story\.unlocked/);
  assert.match(a, /cost:\s*Balance\.energy\.focused/);
  assert.doesNotMatch(
    a,
    /\/10<\/small>|6\s*-\s*\(?s\.regular\s*%\s*6|打满 8 手|回满到 10|cost:\s*2/,
  );
  assert.match(b, /B\.energy\.commission/);
  assert.match(b, /B\.energy\.focused/);
  assert.doesNotMatch(b, /s\.energy\s*<\s*2|s\.energy\s*-=\s*2|已扣 2 体力|委托和约练各用 2 体力/);
});
