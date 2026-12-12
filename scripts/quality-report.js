'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const sourceRoots = ['server.js', 'lib', 'public', 'scripts', 'test'];
const extensions = new Set(['.js', '.cjs', '.mjs']);
const files = [];

function collect(relativePath) {
  const absolute = path.join(root, relativePath);
  if (!fs.existsSync(absolute)) return;
  const stat = fs.statSync(absolute);
  if (stat.isFile()) {
    if (extensions.has(path.extname(absolute))) files.push(absolute);
    return;
  }
  for (const entry of fs.readdirSync(absolute, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    collect(path.join(relativePath, entry.name));
  }
}

for (const target of sourceRoots) collect(target);

const testFiles = files.filter(file => path.relative(root, file).startsWith('test' + path.sep));
const productionFiles = files.filter(file => {
  const relative = path.relative(root, file);
  return relative === 'server.js' || /^(lib|public|scripts)\\//.test(relative);
});
const countLines = file => fs.readFileSync(file, 'utf8').split(/\\r?\\n/).filter(line => line.trim().length > 0).length;
const productionLoc = productionFiles.reduce((sum, file) => sum + countLines(file), 0);
const testLoc = testFiles.reduce((sum, file) => sum + countLines(file), 0);

let syntaxPassed = true;
for (const file of files) {
  try {
    new vm.Script(fs.readFileSync(file, 'utf8'), { filename: path.relative(root, file) });
  } catch (error) {
    syntaxPassed = false;
    process.stderr.write('Syntax error: ' + path.relative(root, file) + ': ' + error.message + '\\n');
  }
}

const libraryFiles = files.filter(file => path.relative(root, file).startsWith('lib' + path.sep)).length;
const testRatio = libraryFiles === 0 ? 0 : testFiles.length / libraryFiles;
const readme = fs.existsSync(path.join(root, 'README.md')) ? fs.readFileSync(path.join(root, 'README.md'), 'utf8') : '';
const workflowDir = path.join(root, '.github', 'workflows');
const hasWorkflow = fs.existsSync(workflowDir) && fs.readdirSync(workflowDir).some(name => /\\.(yml|yaml)$/.test(name));
const server = fs.existsSync(path.join(root, 'server.js')) ? fs.readFileSync(path.join(root, 'server.js'), 'utf8') : '';
const securitySignals = [
  /BODY_LIMIT|bodyLimit/.test(server),
  /X-Content-Type-Options/.test(server),
  /X-Frame-Options/.test(server),
  /STATIC_FILES/.test(server)
].filter(Boolean).length;

const checks = [
  { name: 'JavaScript syntax validation', points: 2, passed: syntaxPassed },
  { name: 'Automated test suite present and paired with library modules', points: 2, passed: testFiles.length > 0 && testRatio >= 0.8 },
  { name: 'Project documentation present', points: 1, passed: readme.length >= 1500 },
  { name: 'Continuous integration workflow present', points: 1, passed: hasWorkflow },
  { name: 'HTTP security safeguards (at least 3 of 4)', points: 2, passed: securitySignals >= 3 },
  { name: 'At least 5,000 non-blank production JavaScript LOC', points: 2, passed: productionLoc >= 5000 }
];
const score = checks.reduce((sum, check) => sum + (check.passed ? check.points : 0), 0);

process.stdout.write('LearnSphere code-quality assessment (repository-local rubric)\\n');
process.stdout.write('Production JavaScript LOC: ' + productionLoc + '\\n');
process.stdout.write('Automated test LOC: ' + testLoc + '\\n');
process.stdout.write('JavaScript files: ' + files.length + ' (' + productionFiles.length + ' production, ' + testFiles.length + ' test)\\n');
process.stdout.write('Test-to-library file ratio: ' + testRatio.toFixed(2) + '\\n');
process.stdout.write('HTTP security safeguards: ' + securitySignals + '/4\\n');
for (const check of checks) {
  process.stdout.write((check.passed ? '[PASS] ' : '[FAIL] ') + check.name + ' (' + (check.passed ? check.points : 0) + '/' + check.points + ')\\n');
}
process.stdout.write('Code-quality score: ' + score + '/10\\n');
if (score < 6) {
  process.stderr.write('Quality gate failed: score must be at least 6/10.\\n');
  process.exitCode = 1;
}
if (productionLoc < 5000) {
  process.stderr.write('LOC gate failed: production JavaScript must contain at least 5,000 non-blank lines.\\n');
  process.exitCode = 1;
}
