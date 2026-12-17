const fs = require('node:fs');
const path = require('node:path');
const { componentDefinition } = require('./lynx-template-contract.cjs');

// Lynx treats these names as native integer layout attributes. Forward public
// component strings under private names to avoid error 1301 and a host crash.
const nativeLayoutProps = { position: 'lynxPosition', direction: 'lynxDirection' };

function readUnits(target) {
  const directory = path.join(target, 'components');
  return new Map(fs.readdirSync(directory).filter(file => file.endsWith('.cjs')).map(file => {
    const unit = require(path.join(directory, file));
    return [path.basename(file, '.cjs'), typeof unit === 'function' ? { patch: unit } : unit];
  }));
}

function readComponents(staged, units) {
  const components = new Map();
  for (const name of fs.readdirSync(staged)) {
    const configPath = path.join(staged, name, 'index.json');
    const scriptPath = path.join(staged, name, 'index.ts');
    if (!fs.existsSync(configPath) || !fs.existsSync(scriptPath)) continue;
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (!config.component) continue;
    const script = fs.readFileSync(scriptPath, 'utf8');
    const definition = componentDefinition(script);
    const nativePropAliases = Object.fromEntries(
      Object.entries(nativeLayoutProps).filter(([prop]) => definition.props.has(prop))
    );
    const adapterPath = path.join(staged, 'lynx-runtime/components', name + '.ts');
    const adapter = fs.existsSync(adapterPath) ? adapterPath : undefined;
    components.set(name, { config, script, definition, nativePropAliases, adapter, ...units.get(name) });
  }
  return components;
}

function registrySource(components) {
  const imports = ["import type { ComponentRegistry } from './adapters';"];
  const entries = [];
  for (const [name, { adapter, nativePropAliases }] of components) {
    const options = [];
    if (adapter) {
      const variable = 'component' + imports.length;
      imports.push(`import * as ${variable} from './components/${name}';`);
      options.push('adapter: ' + variable);
    }
    if (Object.keys(nativePropAliases).length) {
      options.push('nativePropAliases: ' + JSON.stringify(nativePropAliases));
    }
    if (options.length) entries.push(`  ${JSON.stringify(name)}: { ${options.join(', ')} },`);
  }
  return imports.join('\n') + '\n\nexport const components: ComponentRegistry = {\n' +
    entries.join('\n') + '\n};\n';
}

function componentTarget(component, request) {
  if (typeof request !== 'string' || !/^[./]/.test(request)) return undefined;
  const local = request.startsWith('/') ? request.slice(1) : path.posix.join(component, request);
  return path.posix.normalize(local).split('/')[0];
}

function componentTags(component, components) {
  const tags = new Map();
  for (const [tag, request] of Object.entries(components.get(component)?.usingComponents || {})) {
    const target = components.get(componentTarget(component, request));
    if (target) tags.set(tag, target.nativePropAliases);
  }
  return tags;
}

module.exports = { readUnits, readComponents, registrySource, componentTarget, componentTags };
