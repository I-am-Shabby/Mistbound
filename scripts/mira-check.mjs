import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';

const root = resolve(import.meta.dirname, '..');
/** @param {...string} args */
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
console.log('项目目录：', root);
console.log(
  '分支与版本：',
  git('branch', '--show-current') || 'DETACHED',
  git('rev-parse', '--short', 'HEAD'),
);
console.log('Node：', process.version);
if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('需要 Node.js 24+');
console.log('任务范围：apps/invitation；候选稿和 work/ 不作为需求。');
const dirty = git('status', '--porcelain', '--untracked-files=normal');
if (dirty) {
  console.warn('工作树有未提交内容，写入前请确认归属；不要清理或重置。');
  process.exitCode = 1;
}
for (const file of [
  'AGENTS.md',
  'docs/mira.md',
  'apps/invitation/README.md',
  'apps/invitation/docs/design/沉浸叙事与存档.md',
]) {
  if (!existsSync(resolve(root, file))) throw new Error(`缺少 ${file}`);
}
await import('./check-boundaries.mjs');
try {
  const requireQA = createRequire(resolve(root, 'apps/invitation/qa/immersion.cjs'));
  console.log('Playwright：', requireQA.resolve('playwright'));
  console.log('Chrome 需在浏览器验收时另行验证。');
} catch {
  console.warn('Playwright 未解析：规则测试和打包仍可运行。浏览器验收准备见 docs/mira.md。');
}
console.log('仅预检，不代表测试通过。验证命令：npm --prefix apps/invitation run verify');
