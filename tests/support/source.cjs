const fs = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { after } = require('node:test');
const { transformSync } = require('next/dist/build/swc');
const { instrumenter, root } = require('../coverage/instrument.cjs');

function createLoader(overrides = {}) {
  const cache = new Map();

  function loadSource(filename) {
    const absolute = path.join(root, filename);
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const localRequire = createRequire(absolute);
    const source = fs.readFileSync(absolute, 'utf8');
    const instrumented = process.env.LINAGEE_COVERAGE_OUTPUT ? instrumenter().instrumentSync(source, absolute) : source;
    const { code } = transformSync(instrumented, {
      filename: absolute,
      jsc: { parser: { syntax: 'ecmascript', jsx: true }, transform: { react: { runtime: 'automatic' } } },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} };
    cache.set(absolute, module);
    const require = id => {
      if (Object.hasOwn(overrides, id)) return overrides[id];
      if (id.startsWith('@/')) {
        const alias = id.slice(2);
        if (fs.existsSync(path.join(root, alias + '.js'))) return loadSource(alias + '.js');
        return localRequire(path.join(root, alias));
      }
      return localRequire(id);
    };
    new Function('module', 'exports', 'require', code)(module, module.exports, require);
    return module.exports;
  }

  return loadSource;
}

function captureCoverage(name) {
  after(() => {
    const directory = process.env.LINAGEE_COVERAGE_OUTPUT;
    if (directory && globalThis.__coverage__) {
      fs.writeFileSync(path.join(directory, name + '-' + process.pid + '.json'), JSON.stringify(globalThis.__coverage__));
    }
  });
}

module.exports = { createLoader, captureCoverage };
