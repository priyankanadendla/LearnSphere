'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const roots = ['server.js', 'lib', 'public'];
const files = [];

function collect(target) {
  const absolute = path.join(root, target);
  const stat = fs.statSync(absolute);
  if (stat.isFile()) {
    if (absolute.endsWith('.js')) files.push(absolute);
    return;
  }
  for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
    const child = path.join(absolute, entry.name);
    if (entry.isDirectory()) collect(path.relative(root, child));
    else if (entry.isFile() && child.endsWith('.js')) files.push(child);
  }
}

for (const target of roots) collect(target);

let failed = 0;
for (const file of files.sort()) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed += 1;
    process.stderr.write('\nSyntax error in ' + path.relative(root, file) + '\n');
    process.stderr.write(result.stderr || result.stdout || 'Node syntax check failed\n');
  }
}

if (failed) {
  process.stderr.write('\n' + failed + ' of ' + files.length + ' JavaScript files failed syntax validation.\n');
  process.exitCode = 1;
} else {
  process.stdout.write('Syntax validation passed for ' + files.length + ' JavaScript files.\n');
}
