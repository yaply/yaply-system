const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
// Compile the actual source, with optional explicit dependency doubles.
module.exports = function load(file, doubles = {}) {
  const previous = Module._load;
  const extensions = ['.ts', '.tsx'];
  const handlers = extensions.map(ext => require.extensions[ext]);
  for (const ext of extensions) require.extensions[ext] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX}}).outputText, filename);
  Module._load = function(id, ...args) { return Object.hasOwn(doubles, id) ? doubles[id] : previous.call(this, id, ...args); };
  try { const resolved = require.resolve(file); delete require.cache[resolved]; return require(resolved); }
  finally { Module._load = previous; extensions.forEach((ext,i) => { if (handlers[i]) require.extensions[ext] = handlers[i]; else delete require.extensions[ext]; }); }
};
