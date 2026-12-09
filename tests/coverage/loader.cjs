const { instrumenter } = require('./instrument.cjs');

module.exports = function instrumentSource(source) {
  const instrument = instrumenter();
  let code = instrument.instrumentSync(source, this.resourcePath);
  if (this.resourcePath.endsWith('/app/layout.js')) {
    // Keep Next's font loader call as the direct initializer SWC expects.
    code = code.replace(/const inter = \((cov_\w+\(\)\.s\[\d+\]\+\+), (Inter\(\{[\s\S]*?\}\))\);/,
      '$1;\nconst inter = $2;');
  }
  if (this.getOptions().server) {
    code += '\n;require(' + JSON.stringify(require.resolve('./server.cjs')) + ')();';
  }
  this.callback(null, code, instrument.lastSourceMap());
};
