const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const builderPath = 'C:/Users/HP/AppData/Local/npm-cache/_npx/67eb4586ca667318/node_modules/@vercel/node/dist/index.js';
const builder = new Module(builderPath, module);
builder.filename = builderPath;
builder.paths = Module._nodeModulePaths(path.dirname(builderPath));
// Expose the installed builder's compiler in memory, without editing its files.
builder._compile(fs.readFileSync(builderPath, 'utf8') + '\nmodule.exports.compileForReproduction = register;', builderPath);
process.env.EXPERIMENTAL_NODE_TYPESCRIPT_ERRORS = '1';
const basePath = path.resolve('server');
const file = path.join(basePath, 'app.ts');
const compile = builder.exports.compileForReproduction({basePath, project:file, rootDir:basePath, files:true, nodeVersionMajor:24});
try {
  compile(fs.readFileSync(file, 'utf8'), file);
  console.log('Vercel builder TypeScript check passed.');
} catch(error) {
  console.error(error.message);
  process.exitCode=1;
}
