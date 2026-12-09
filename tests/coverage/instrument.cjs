const { resolve, relative, sep } = require('node:path');
const { createInstrumenter } = require('istanbul-lib-instrument');

const root = resolve(__dirname, '../..');
const directories = ['app', 'components', 'config', 'context', 'utils'];

function isFirstPartySource(filename) {
  const path = relative(root, filename).split(sep);
  return directories.includes(path[0]) && path.at(-1).endsWith('.js') && path.join('/') !== 'utils/lnrethers.js';
}

function instrumenter() {
  return createInstrumenter({
    esModules: true,
    compact: false,
    produceSourceMap: true,
    coverageGlobalScope: 'globalThis',
    coverageGlobalScopeFunc: false,
    parserPlugins: ['jsx'],
  });
}

module.exports = { directories, instrumenter, isFirstPartySource, root };
