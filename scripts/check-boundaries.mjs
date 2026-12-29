import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { resolve, sep } from 'node:path';

// This check runs in CI without pnpm or installed dependencies.
const root = resolve(import.meta.dirname, '..');
const app = realpathSync(resolve(root, 'apps/invitation'));
const page = readFileSync(resolve(app, 'index.html'), 'utf8');
const resources = [
  ...page.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi),
].map((m) => m[1]);
assert(resources.includes('src/ui/app.js'), 'Missing invitation entry point');
assert.equal(new Set(resources).size, resources.length, 'Duplicate resources in invitation');
for (const resource of resources) {
  assert(resource, 'Missing resource path');
  assert(
    realpathSync(resolve(app, resource)).startsWith(app + sep),
    `Cross-game reference: ${resource}`,
  );
}
const menu = readFileSync(resolve(root, 'apps/arcade/index.html'), 'utf8');
const routes = [...menu.matchAll(/href="\.\/([\w-]+)\/"/g)].map((m) => m[1]).sort();
assert.deepEqual(routes, ['2048', 'ember', 'idle', 'invitation', 'qinghe', 'starseed']);
console.log(
  `Verified ${resources.length} local invitation resources and ${routes.length} arcade routes.`,
);
