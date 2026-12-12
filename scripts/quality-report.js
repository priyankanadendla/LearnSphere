'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const roots = ['server.js', 'lib', 'public', 'scripts', 'test'];
const files = [];

function walk(relative) {
  const absolute = path.join(root, relative);
  if (!fs.existsSync(absolute)) return;

  const stat = fs.statSync(absolute);
  if (stat.isFile()) {
    if (/\.(?:js|cjs|mjs)$/.test(absolute)) files.push(absolute);
    return;
  }

  for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
    if (entry.name !== 'node_modules' && entry.name !== '.git') {
      walk(path.join(relative, entry.name));
    }
  }
}

roots.forEach(walk);

// Normalize Windows and POSIX paths before applying repository-relative filters.
const rel = file => path.relative(root, file).split(path.sep).join('/');
const tests = files.filter(file => rel(file).startsWith('test/'));
const production = files.filter(file =>
  rel(file) === 'server.js' || /^(?:lib|public)\//.test(rel(file))
);
const count = file =>
  fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(line => line.trim()).length;

const productionLoc = production.reduce((total, file) => total + count(file), 0);
const testLoc = tests.reduce((total, file) => total + count(file), 0);
const productionBreakdown = {
  server: production.filter(file => rel(file) === 'server.js'),
  library: production.filter(file => rel(file).startsWith('lib/')),
  public: production.filter(file => rel(file).startsWith('public/'))
};

let syntaxPassed = true;
for (const file of files) {
  try {
    new vm.Script(fs.readFileSync(file, 'utf8'), { filename: rel(file) });
  } catch (error) {
    syntaxPassed = false;
    process.stderr.write('Syntax error in ' + rel(file) + ': ' + error.message + '\n');
  }
}

const libraryCount = productionBreakdown.library.length;
const testRatio = libraryCount ? tests.length / libraryCount : 0;
const readme = fs.existsSync(path.join(root, 'README.md'))
  ? fs.readFileSync(path.join(root, 'README.md'), 'utf8')
  : '';
const workflowDir = path.join(root, '.github', 'workflows');
const hasWorkflow = fs.existsSync(workflowDir) &&
  fs.readdirSync(workflowDir).some(name => /\.(?:yml|yaml)$/.test(name));
const server = fs.existsSync(path.join(root, 'server.js'))
  ? fs.readFileSync(path.join(root, 'server.js'), 'utf8')
  : '';
const safeguards = [
  /BODY_LIMIT|bodyLimit/.test(server),
  /X-Content-Type-Options/.test(server),
  /X-Frame-Options/.test(server),
  /STATIC_FILES/.test(server)
].filter(Boolean).length;

const checks = [
  { label: 'JavaScript syntax validation', points: 2, pass: syntaxPassed },
  { label: 'Automated tests paired with library modules', points: 2, pass: tests.length > 0 && testRatio >= 0.8 },
  { label: 'Project documentation', points: 1, pass: readme.length >= 1500 },
  { label: 'Continuous integration workflow', points: 1, pass: hasWorkflow },
  { label: 'HTTP security safeguards (3 of 4)', points: 2, pass: safeguards >= 3 },
  { label: '5,000+ non-blank production JavaScript LOC', points: 2, pass: productionLoc >= 5000 }
];

const score = checks.reduce((total, item) => total + (item.pass ? item.points : 0), 0);
const countGroup = group => group.reduce((total, file) => total + count(file), 0);

console.log('LearnSphere code-quality assessment (repository-local rubric)');
console.log('Production LOC breakdown:');
console.log('  server.js:', countGroup(productionBreakdown.server));
console.log('  lib/:', countGroup(productionBreakdown.library), '(' + productionBreakdown.library.length + ' files)');
console.log('  public/:', countGroup(productionBreakdown.public));
console.log('Production JavaScript LOC:', productionLoc);
console.log('Automated test LOC:', testLoc);
console.log('JavaScript files:', files.length, '(' + production.length + ' production, ' + tests.length + ' test)');
console.log('Test-to-library file ratio:', testRatio.toFixed(2));
console.log('HTTP security safeguards:', safeguards + '/4');

checks.forEach(item => {
  console.log((item.pass ? '[PASS] ' : '[FAIL] ') + item.label +
    ' (' + (item.pass ? item.points : 0) + '/' + item.points + ')');
});

console.log('Code-quality score:', score + '/10');
if (score < 6) {
  console.error('Quality gate failed: score must be at least 6/10.');
  process.exitCode = 1;
}
if (productionLoc < 5000) {
  console.error('LOC gate failed: production JavaScript must contain at least 5,000 non-blank lines.');
  process.exitCode = 1;
}
