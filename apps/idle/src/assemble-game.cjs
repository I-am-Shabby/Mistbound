'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const template = fs.readFileSync(path.join(__dirname, 'game-template.html'), 'utf8');
const marker = '<!-- BUNDLE -->';
if (template.split(marker).length !== 2) throw new Error('Expected one bundle placeholder.');
const portraitMarker = '__GEORGIO_IMAGE__';
if (template.split(portraitMarker).length !== 2) throw new Error('Expected one Georgio portrait placeholder.');
const portrait = fs.readFileSync(path.join(__dirname, 'georgio.png')).toString('base64');

const scripts = ['game-engine.js', 'game-view.js', 'game-controller.js'].map(file => {
  const source = fs.readFileSync(path.join(__dirname, file), 'utf8');
  if (/<\/script/i.test(source)) throw new Error(`${file} contains a closing HTML script tag.`);
  new vm.Script(source, {filename: file});
  return `<script>\n${source}\n</script>`;
});

const output = path.resolve(__dirname, '../outputs/梦尘水培站.html');
fs.mkdirSync(path.dirname(output), {recursive: true});
const html = template.replace(portraitMarker, `data:image/png;base64,${portrait}`).replace(marker, () => scripts.join('\n'));
fs.writeFileSync(output, html, 'utf8');
process.stdout.write(`${output}\n`);
