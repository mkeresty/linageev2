const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createCoverageMap } = require('istanbul-lib-coverage');
const report = require('istanbul-lib-report');
const reports = require('istanbul-reports');
const { directories, instrumenter, isFirstPartySource, root } = require('./instrument.cjs');

const reportOnly = process.argv.includes('--report-only');
if (reportOnly && !process.env.LINAGEE_COVERAGE_OUTPUT) {
  throw new Error('Set LINAGEE_COVERAGE_OUTPUT to the existing snapshot directory before generating a report.');
}
const raw = process.env.LINAGEE_COVERAGE_OUTPUT || fs.mkdtempSync(path.join(os.tmpdir(), 'linagee-coverage-'));
const env = { ...process.env, LINAGEE_COVERAGE_OUTPUT: raw };
const checks = reportOnly ? [] : [
  ['run', 'test:unit'],
  ['run', 'test:chain'],
  ['exec', '--', 'playwright', 'test', '-c', 'playwright.coverage.config.cjs'],
].map(command => spawnSync('npm', command, { cwd: root, stdio: 'inherit', env }));
const map = createCoverageMap();
for (const directory of directories) {
  for (const filename of fs.readdirSync(path.join(root, directory), { recursive: true })) {
    const absolute = path.join(root, directory, filename);
    if (!isFirstPartySource(absolute)) continue;
    const instrument = instrumenter();
    instrument.instrumentSync(fs.readFileSync(absolute, 'utf8'), absolute);
    map.addFileCoverage(instrument.lastFileCoverage());
  }
}
for (const filename of fs.readdirSync(raw).filter(file => file.endsWith('.json'))) {
  map.merge(JSON.parse(fs.readFileSync(path.join(raw, filename), 'utf8')));
}

const context = report.createContext({ dir: path.join(root, 'coverage'), coverageMap: map });
for (const format of ['text-summary', 'html', 'json-summary']) reports.create(format).execute(context);
const summary = map.getCoverageSummary().toJSON();
const complete = ['lines', 'statements', 'functions', 'branches'].every(metric => summary[metric].covered === summary[metric].total);
if (!complete) console.error('First-party coverage is below 100%. See coverage/index.html for uncovered code.');
if (!complete || checks.some(run => run.status !== 0)) process.exitCode = 1;
