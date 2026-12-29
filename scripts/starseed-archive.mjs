import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Only read the three published files. Never execute code from a fetched checkout.
const revision = '9ff744e04eccc00779cade3cf31f13df1107b982';
const source = 'https://github.com/I-am-Shabby/Mistbound.git';
const files = ['index.html', 'assets/index-5cid2FE7.js', 'assets/index-CXliv3FY.css'];

export function stageStarseed(destination = 'dist/starseed') {
  const cwd = resolve(import.meta.dirname, '..');
  try {
    execFileSync('git', ['cat-file', '-e', `${revision}^{commit}`], { cwd, stdio: 'ignore' });
  } catch {
    // Actions and shallow clones normally lack the separate archive tag.
    execFileSync(
      'git',
      ['fetch', '--no-tags', '--depth=1', source, 'refs/tags/archive/starseed-web-v1'],
      { cwd, stdio: 'inherit' },
    );
  }
  mkdirSync(resolve(cwd, destination, 'assets'), { recursive: true });
  for (const file of files) {
    const content = execFileSync('git', ['cat-file', 'blob', `${revision}:${file}`], {
      cwd,
      maxBuffer: 2 * 1024 * 1024,
    });
    writeFileSync(resolve(cwd, destination, file), content);
  }
}
