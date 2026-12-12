const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function sourceModule(file, imports = {}, globals = {}) {
  return loadSource(file, imports, globals, new Map());
}
const generatedModules = new Set(['lynx-runtime/component-registry.ts', 'lynx-runtime/icon-names.ts']);

function loadSource(file, imports, globals, cache) {
  if (cache.has(file)) return cache.get(file);
  const generated = generatedModules.has(file);
  const source = fs.readFileSync(path.join(root, generated ? '.generated/packages' : 'overrides', file), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const result = { exports: {} };
  const context = {
    module: result,
    exports: result.exports,
    require: name => {
      if (Object.hasOwn(imports, name)) return imports[name];
      const local = path.posix.normalize(path.posix.join(path.posix.dirname(file), name + '.ts'));
      if (name.startsWith('.') && local.startsWith('lynx-runtime/') &&
          (generatedModules.has(local) || fs.existsSync(path.join(root, 'overrides', local)))) {
        return loadSource(local, imports, globals, cache);
      }
      throw Error('Unmocked module ' + name + ' from ' + file);
    },
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    ...globals,
  };
  vm.runInNewContext(code, context, { filename: file });
  cache.set(file, result.exports);
  return result.exports;
}
const model = sourceModule('lynx-runtime/model.ts');

function adapterRuntime({
  getRect = async () => ({ left: 0, top: 0, width: 100, height: 100 }),
  palettes = {},
  globals = {},
} = {}) {
  const imports = {
    '../common/utils': { getRect },
    '../../common/utils': { getRect },
    '../../common/ty': { default: { vibrateShort() {} } },
    './palettes': { palettes },
  };
  const runtimeGlobals = { Behavior: lifecycle => lifecycle, ...globals };
  const cache = new Map();
  const load = name => loadSource('lynx-runtime/' + name + '.ts', imports, runtimeGlobals, cache);
  return { ...load('adapters'), ...load('palette'), ...load('refresh') };
}

module.exports = { sourceModule, model, adapterRuntime };
