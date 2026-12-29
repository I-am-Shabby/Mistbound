import { execFileSync } from 'node:child_process';
import { cpSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stageStarseed } from './starseed-archive.mjs';
import { resolve } from 'node:path';

process.chdir(resolve(import.meta.dirname, '..'));
for (const script of [
  'idle/src/assemble-game.cjs',
  'ember/web/build.cjs',
  'qinghe/src/build.cjs',
]) {
  execFileSync(process.execPath, [`apps/${script}`], { stdio: 'inherit' });
}

// Keep the individual game builds independent of the Pages layout and release archives.
cpSync('apps/arcade', 'dist', { recursive: true });
stageStarseed();
const pages = {
  invitation: 'invitation/dist/index.html',
  idle: 'idle/outputs/梦尘水培站.html',
  ember: 'ember/dist/index.html',
  qinghe: 'qinghe/outputs/青河镖局.html',
  2048: '2048/index.html',
};
for (const [slug, file] of Object.entries(pages)) {
  mkdirSync(`dist/${slug}`, { recursive: true });
  copyFileSync(`apps/${file}`, `dist/${slug}/index.html`);
}
for (const file of ['main.js', 'logic.js', 'PlayScene.js']) {
  copyFileSync(`apps/2048/${file}`, `dist/2048/${file}`);
}
const phaser = 'apps/2048/node_modules/phaser';
copyFileSync(`${phaser}/dist/phaser.min.js`, 'dist/2048/phaser.min.js');
copyFileSync(`${phaser}/LICENSE.md`, 'dist/2048/PHASER-LICENSE.md');

const menu = readFileSync('dist/index.html', 'utf8');
const links = [...menu.matchAll(/href="\.\/([\w-]+)\/"/g)].map((match) => match[1]);
if (
  links.length !== 6 ||
  !['starseed', ...Object.keys(pages)].every((slug) => links.includes(slug))
) {
  throw new Error('Every game needs exactly one arcade link');
}
for (const slug of links) {
  const file = `dist/${slug}/index.html`;
  const html = readFileSync(file, 'utf8');
  // No floating UI over the games: browser Back returns to the same focused tile.
  writeFileSync(file, html.replace('</head>', '<link rel="icon" href="../icon.svg"></head>'));
}
