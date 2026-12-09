const fs = require('node:fs');
const path = require('node:path');

module.exports = function registerCoverageSnapshot() {
  const directory = process.env.LINAGEE_COVERAGE_OUTPUT;
  if (!directory || globalThis.__linageeCoverageSnapshot) return;
  globalThis.__linageeCoverageSnapshot = true;
  function snapshot() {
    if (!globalThis.__coverage__) return;
    const file = path.join(directory, 'server-' + process.pid + '.json');
    fs.writeFileSync(file + '.tmp', JSON.stringify(globalThis.__coverage__));
    fs.renameSync(file + '.tmp', file);
  }
  setInterval(snapshot, 500).unref();
  process.once('SIGTERM', snapshot);
  process.once('exit', snapshot);
};
