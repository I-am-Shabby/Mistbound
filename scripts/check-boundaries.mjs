import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packagesRoot = path.join(repoRoot, 'packages');
const allowedRuntimeImports = new Set(['@open-indie/contracts']);
const allowedTestImports = new Set(['@open-indie/contracts', '@open-indie/simulation', 'vitest']);
const importPattern = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(entryPath)));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      files.push(entryPath);
    }
  }

  return files;
}

const violations = [];
const packageEntries = await readdir(packagesRoot, { withFileTypes: true });
const featureDirectories = packageEntries
  .filter((entry) => entry.isDirectory() && entry.name.startsWith('feature-'))
  .map((entry) => entry.name)
  .sort();

if (featureDirectories.length === 0) {
  console.error('No packages/feature-* directories found.');
  process.exit(1);
}

for (const packageName of featureDirectories) {
  const packageRoot = path.join(packagesRoot, packageName);
  const sourceRoot = path.join(packageRoot, 'src');
  const manifestPath = path.join(packageRoot, 'package.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const runtimeDependencies = Object.keys(manifest.dependencies ?? {}).filter(
    (dependency) => !allowedRuntimeImports.has(dependency),
  );

  for (const dependency of runtimeDependencies) {
    violations.push(
      `${packageName}: runtime dependency "${dependency}" is not allowed; use @open-indie/contracts and events`,
    );
  }

  const testDependencies = Object.keys(manifest.devDependencies ?? {}).filter(
    (dependency) => !allowedTestImports.has(dependency),
  );
  for (const dependency of testDependencies) {
    violations.push(
      `${packageName}: devDependency "${dependency}" is not allowed; tests may use @open-indie/simulation and vitest`,
    );
  }

  const sourceFiles = await walk(sourceRoot);
  for (const file of sourceFiles) {
    const relativeFile = path.relative(repoRoot, file).replaceAll('\\', '/');
    const isTestFile = file.endsWith('.test.ts');
    const allowedBareImports = isTestFile ? allowedTestImports : allowedRuntimeImports;
    const source = await readFile(file, 'utf8');

    for (const match of source.matchAll(importPattern)) {
      const specifier = match[1];
      if (specifier === undefined) {
        continue;
      }

      if (specifier.startsWith('.')) {
        const resolved = path.resolve(path.dirname(file), specifier);
        const insideOwnSource =
          resolved === sourceRoot || resolved.startsWith(`${sourceRoot}${path.sep}`);

        if (!insideOwnSource) {
          violations.push(
            `${relativeFile}: relative import "${specifier}" leaves its own src directory`,
          );
        }
        continue;
      }

      if (!allowedBareImports.has(specifier)) {
        const kind = isTestFile ? 'test' : 'runtime';
        violations.push(
          `${relativeFile}: bare ${kind} import "${specifier}" is not allowed in a feature package`,
        );
      }
    }
  }
}

if (violations.length > 0) {
  console.error('Module boundary violations found:\n');
  for (const violation of violations) {
    console.error(`- ${violation}`);
  }
  console.error(
    '\nFeature runtime code may depend on @open-indie/contracts only. Tests may additionally use @open-indie/simulation and vitest. Move app composition to apps/game.',
  );
  process.exit(1);
}

console.log(
  `Module boundaries OK (${featureDirectories.length} feature packages: ${featureDirectories.join(', ')}).`,
);
