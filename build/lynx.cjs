/* Independent build: never writes packages/, dist/ or lib/. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createStyleCache } = require('./lynx-style-cache.cjs');
const postcss = require('postcss');
const ts = require('typescript');
const vm = require('vm');
const { parseDocument } = require('htmlparser2');
const serialize = require('dom-serializer').default;
const { Element, Text } = require('domhandler');
const { commonFields, adapterFields, verifyTemplateContract } = require('./lynx-template-contract.cjs');
const { readUnits, readComponents, registrySource, componentTags } = require('./lynx-component-units.cjs');
const { collectEmptyClasses } = require('./lynx-empty.cjs');
const { SourcePatch } = require('./lynx-source-patch.cjs');
const { fontWeightRules } = require('./lynx-font-weight.cjs');
const fontWeight = fontWeightRules(RegExp);
const { hostTags, rootPseudoRules, rootPseudoDecision } = require('./lynx-pseudo.cjs');
const { classFacts, templateClassFacts, externalClassNames, classBindings, possibleRootClasses } = require('./lynx-root-classes.cjs');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'packages');
const target = path.join(root, 'lynx');
const generated = path.join(target, '.generated');
const staged = path.join(generated, 'packages');
const componentInventory = path.join(generated, 'components.json');
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const inherited = {
  color: '#323233',
  'font-size': '14px',
  'line-height': 'normal',
  'font-weight': 'normal',
  'font-family': 'sans-serif',
  'font-style': 'normal',
  'letter-spacing': '0px',
  'text-align': 'left',
  'border-radius': '0px',
  'border-color': 'transparent',
  'border-style': 'solid',
  border: '0px solid transparent',
};
function files(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? files(file) : [file];
  });
}
function slotMetadataReaders(directory) {
  const readers = new Set();
  for (const file of files(directory).filter(file => file.endsWith('.wxml'))) {
    const bindings = fs.readFileSync(file, 'utf8').match(/\{\{[\s\S]*?\}\}/g) || [];
    if (bindings.some(value => /\b(?:lynxSlotNames|lynxHasDefaultSlot)\b/.test(value)))
      readers.add(path.relative(directory, file).split(path.sep)[0]);
  }
  return [...readers].sort();
}
function write(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
}
function readBaseline() {
  return JSON.parse(fs.readFileSync(path.join(target, 'webview-baseline.json'), 'utf8'));
}
function baseline() {
  const data = readBaseline();
  for (const [rel, expected] of Object.entries(data.sha256)) {
    const file = path.join(root, rel);
    if (!fs.existsSync(file) || sha(fs.readFileSync(file)) !== expected) {
      throw new Error(`WebView isolation failed: ${rel}`);
    }
  }
  return data.commit;
}
function inventory(base = readBaseline().commit) {
  const components = fs
    .readdirSync(source)
    .filter(name => {
      const file = path.join(source, name, 'index.json');
      return fs.existsSync(file) && JSON.parse(fs.readFileSync(file)).component;
    })
    .sort();
  const data = components.map(name => {
    const json = JSON.parse(fs.readFileSync(path.join(source, name, 'index.json')));
    return {
      name,
      dependencies: json.usingComponents || {},
      override: files(path.join(target, 'overrides', name)).map(f => path.relative(target, f)),
    };
  });
  write(
    componentInventory,
    JSON.stringify({ base, components: data }, null, 2) + '\n'
  );
  return data;
}

// Replace decorative pseudo-elements with real nodes. All changes are confined
// to the Lynx output; descendant properties and state selectors are retained.
function template(input, rules = [], {
  possibleClasses = (facts, isRoot) => [{ facts, source: isRoot ? 'root class' : 'nested class' }],
  audit = () => {},
  component,
  registeredTags = new Map(),
  emptyClasses = new Set(),
  queryClasses = classFacts,
} = {}) {
  // XML parsers must not interpret `<` inside WXML interpolation as a tag.
  const expressions = [];
  const masked = input.replace(
    /\{\{[\s\S]*?\}\}/g,
    value => `SMART_UI_EXPR_${expressions.push(value) - 1}_END`
  );
  const restore = text => text.replace(/SMART_UI_EXPR_(\d+)_END/g, (_, i) => expressions[+i]);
  const expression = value => {
    const text = restore(value || '').trim();
    if (/^\{\{[\s\S]*\}\}$/.test(text)) return text.slice(2, -2);
    return text ? "'" + text.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'" : "''";
  };
  const mask = text =>
    text.replace(/\{\{[\s\S]*?\}\}/g, value => `SMART_UI_EXPR_${expressions.push(value) - 1}_END`);
  const joinClass = (node, text) => {
    node.attribs.class = (node.attribs.class || '') + ' ' + mask(text);
  };
  function childrenPresent(children) {
    let previousIf = [];
    return (
      children
        .map(child => {
          if (child.type === 'text') {
            if (!child.data.trim()) return 'false';
            return `smartLynxStyle.content(${expression(child.data)})`;
          }
          if (!child.name || ['wxs', 'import'].includes(child.name)) return 'false';
          const attrs = child.attribs || {};
          if ('wx:for' in attrs) return `smartLynxStyle.length(${expression(attrs['wx:for'])}) > 0`;
          let condition = 'true';
          if ('wx:if' in attrs) {
            condition = expression(attrs['wx:if']);
            previousIf = [condition];
          } else if ('wx:elif' in attrs) {
            const current = expression(attrs['wx:elif']);
            condition = `!(${previousIf.join(' || ')}) && (${current})`;
            previousIf.push(current);
          } else if ('wx:else' in attrs)
            condition = previousIf.length ? `!(${previousIf.join(' || ')})` : 'true';
          else previousIf = [];
          if ('wx:for' in attrs)
            condition = `(${condition}) && smartLynxStyle.length(${expression(
              attrs['wx:for']
            )}) > 0`;
          const present =
            child.name === 'slot'
              ? `smartLynxStyle.slot(lynxSlotNames, '${attrs.name || ''}', lynxHasDefaultSlot)`
              : child.name === 'block'
              ? childrenPresent(child.children || [])
              : 'true';
          return `((${condition}) && (${present}))`;
        })
        .join(' || ') || 'false'
    );
  }
  const doc = parseDocument(masked, { xmlMode: true, decodeEntities: false });
  function visit(node, parent) {
    if (
      node.type === 'text' &&
      node.data.trim() &&
      parent &&
      !['text', 'wxs', 'rich-text'].includes(parent.name)
    ) {
      // Formatting newlines around implicit text are collapsed by MiniApp
      // templates, but Lynx paints them as extra lines. Keep explicit <text>
      // and data-provided newlines intact; remove only source indentation here.
      const text = node.data.replace(/^\s*\r?\n\s*|\s*\r?\n\s*$/g, '');
      const el = new Element('text', { class: 'smart-lynx-text' }, [new Text(text)]);
      el.children[0].parent = el;
      el.parent = parent;
      return el;
    }
    if (!node.children || node.name === 'wxs') return node;
    const original = node.children.slice();
    const isElement =
      !!node.name && !['wxs', 'import', 'include', 'template', 'block'].includes(node.name);
    let facts;
    if (isElement) {
      const list = node.attribs['wx:for'];
      const siblings = (parent?.children || []).filter(
        n => n.name && !['wxs', 'import'].includes(n.name)
      );
      const index = node.attribs['wx:for-index'] || 'index';
      const rootNode = parent?.type === 'root';
      const first = list
        ? `${index} === 0`
        : rootNode
        ? 'lynxIndex === 0'
        : String(siblings[0] === node);
      const last = list
        ? `${index} === smartLynxStyle.length(${expression(list)}) - 1`
        : rootNode
        ? 'lynxCount > 0 && lynxIndex === lynxCount - 1'
        : String(siblings[siblings.length - 1] === node);
      joinClass(
        node,
        `{{(${first}) ? 'smart-lynx-first' : ''}} {{(${last}) ? 'smart-lynx-last' : ''}}`
      );
      const cls = restore(node.attribs.class || '');
      if (
        node.name === 'view' &&
        (/smart-bottom-sheet__content/.test(cls) ||
          /bem\('dialog__message'/.test(cls) ||
          /bem\('tab__pane'/.test(cls))
      ) {
        node.name = 'scroll-view';
        node.attribs['scroll-y'] = mask('{{true}}');
      }
      if (node.name === 'scroll-view' && /smart-action-sheet__list/.test(cls))
        node.attribs['scroll-y'] = mask('{{true}}');
      if (node.name === 'scroll-view' && /tabs__scroll/.test(cls))
        node.attribs['show-scrollbar'] = mask('{{false}}');
      const nativeFieldControl =
        ['input', 'textarea'].includes(node.name) && /bem\('field__control'/.test(cls);
      const needsEmptyMarker = !nativeFieldControl && emptyClasses.size > 0;
      if (needsEmptyMarker || hostTags.has(node.name)) facts = queryClasses(cls);
      if (needsEmptyMarker && [...facts.classes].some(name => emptyClasses.has(name)))
        joinClass(node, `{{(${childrenPresent(original)}) ? '' : 'smart-lynx-empty'}}`);
      const aliases = registeredTags.get(node.name);
      if (aliases) {
        for (const [key, alias] of Object.entries(aliases)) {
          if (Object.hasOwn(node.attribs, key)) {
            const attribute = alias.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
            node.attribs[attribute] = node.attribs[key];
            delete node.attribs[key];
          }
        }
        node.attribs['lynx-has-default-slot'] = mask(
          `{{!!(${childrenPresent(original.filter(c => !c.attribs?.slot))})}}`
        );
        const slotNames = original.filter(child => child.attribs?.slot).map(child => {
          const name = expression(child.attribs.slot);
          return child.name === 'slot' ? `(${childrenPresent([child])}) ? ${name} : ''` : name;
        });
        node.attribs['lynx-slot-names'] = mask(
          slotNames.length ? `{{smartLynxStyle.slotNames([${slotNames.join(',')}])}}` : "{{''}}"
        );
        if (list) {
          node.attribs['lynx-index'] = mask(`{{${index}}}`);
          node.attribs['lynx-count'] = mask(`{{smartLynxStyle.length(${expression(list)})}}`);
        }
      }
      if (node.name === 'text') {
        joinClass(node, 'smart-lynx-text');
        if (cls.includes('smart-multi-ellipsis--l2')) node.attribs['text-maxline'] = '2';
        else if (cls.includes('smart-multi-ellipsis--l3')) node.attribs['text-maxline'] = '3';
        else if (cls.includes('smart-ellipsis')) node.attribs['text-maxline'] = '1';
      }
      // Field's WebView visibility uses :empty + sibling CSS. Native inputs must
      // select visibility from slot metadata; void controls are not empty views.
      if (['input', 'textarea'].includes(node.name) && /bem\('field__control'/.test(cls)) {
        node.attribs.style =
          (node.attribs.style || '') +
          mask(";display:{{smartLynxStyle.slot(lynxSlotNames, 'input', lynxHasDefaultSlot) ? 'none' : 'flex'}};");
      }
      // Expose inline visual styles as inherited CSS variables. Literal and
      // mixed interpolation are handled by the same concatenation expression.
      if (node.attribs.style) {
        const raw = restore(node.attribs.style);
        const parts = raw
          .split(/(\{\{[\s\S]*?\}\})/)
          .filter(Boolean)
          .map(part =>
            part.startsWith('{{')
              ? `(${part.slice(2, -2)})`
              : "'" + part.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"
          );
        node.attribs.style = mask(`{{smartLynxStyle.decorate(${parts.join(' + ')})}}`);
      }
    }
    node.children = node.children.map(n => visit(n, node));
    const attr = restore(node.attribs?.class || '');
    if (hostTags.has(node.name)) {
      let ancestor = parent;
      while (ancestor && !hostTags.has(ancestor.name)) ancestor = ancestor.parent;
      const isRoot = !ancestor;
      const decision = rootPseudoDecision(node, possibleClasses(facts, isRoot), rules, isRoot, component);
      if (isRoot) audit({ tag: node.name, class: attr, ...decision });
      for (const kind of decision.sides) {
        const attrs = { class: 'smart-lynx-' + kind, 'aria-hidden': 'true' };
        const guard = decision.guards[kind];
        if (guard) attrs['wx:if'] = mask('{{' + guard + '}}');
        const child = new Element(
          'view',
          attrs,
          []
        );
        child.parent = node;
        if (kind === 'before') node.children.unshift(child);
        else node.children.push(child);
      }
    }
    return node;
  }
  doc.children = doc.children.map(n => visit(n, doc));
  return (
    '<wxs src="../lynx-runtime/style.wxs" module="smartLynxStyle"/>\n' +
    restore(serialize(doc, { xmlMode: true, encodeEntities: false }))
  );
}
// The Lynx style compiler accepts only simple `:not(...)` arguments and drops
// rules with `[class~=...]`, `:is(...)` or `:has(...)`. Rewrite the duo layout
// selectors to equivalent class selectors. Drop rules whose exclusion needs
// `:has()` to avoid applying them to elements the original rule excluded.
function balanced(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return i;
  }
  throw new Error('Unbalanced selector: ' + text);
}
function splitTopLevel(text) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')') depth--;
    else if (text[i] === ',' && depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(text.slice(start).trim());
  return parts.filter(Boolean);
}
function nativeSelector(selector) {
  let text = selector.replace(/\[class~=(['"]?)([\w-]+)\1\]/g, '.$2');
  let output = '';
  for (let index = 0; index < text.length; ) {
    const at = text.indexOf(':not(', index);
    if (at < 0) {
      output += text.slice(index);
      break;
    }
    const close = balanced(text, at + 4);
    let inner = text.slice(at + 5, close).trim();
    if (/:has\(/i.test(inner)) return null;
    const wrapped = /^:(?:is|-webkit-any|matches)\(/.exec(inner);
    if (wrapped && balanced(inner, wrapped[0].length - 1) === inner.length - 1)
      inner = inner.slice(wrapped[0].length, -1);
    output +=
      text.slice(index, at) +
      splitTopLevel(inner)
        .map(part => `:not(${part})`)
        .join('');
    index = close + 1;
  }
  return output;
}
function styles(input) {
  const tree = postcss.parse(input);
  // Keep the original non-blur overlay fallback. @supports is a browser query,
  // not a runtime capability switch in this compiler.
  tree.walkAtRules('supports', rule => rule.remove());
  tree.walkDecls(decl => {
    if (fontWeight.matches(decl.prop)) decl.value = fontWeight.normalize(decl.value);
  });
  tree.walkRules(rule => {
    if (rule.selector.includes('::-webkit-scrollbar')) {
      rule.remove();
      return;
    }
    if (/\[class~=|:not\(/.test(rule.selector)) {
      const selector = nativeSelector(rule.selector);
      if (selector === null) {
        console.warn(`removed rule (unsupported :has() exclusion): ${rule.selector}`);
        rule.remove();
        return;
      }
      rule.selector = selector;
    }
    rule.selector = rule.selector
      .replace(/:first-child\b/g, '.smart-lynx-first')
      .replace(/:last-child\b/g, '.smart-lynx-last')
      .replace(/:empty\b/g, '.smart-lynx-empty');
    if (/::?(before|after)\b/.test(rule.selector)) {
      rule.selector = rule.selector.replace(/::?(before|after)\b/g, ' > .smart-lynx-$1');
      rule.prepend({ prop: 'display', value: 'flex' });
      rule.walkDecls('content', d => d.remove());
    }
    // Lynx has no float layout. Col spans/offsets remain percentages.
    rule.walkDecls('float', d => d.remove());
    rule.walkDecls('clear', d => d.remove());
    rule.walkDecls('display', d => {
      if (['inline-block', 'inline-flex', 'table', 'block'].includes(d.value)) d.value = 'flex';
    });
    rule.walkDecls('box-sizing', d => {
      if (d.value === 'content-box') {
        // Keep it as a known review item; component-specific overrides define
        // the correct border-box dimensions instead of silently shrinking it.
        d.value = 'border-box';
      }
    });
    rule.walkDecls(d => {
      if (d.prop === 'border-left' && rule.selector === '.smart-sidebar-item') {
        d.cloneBefore({
          prop: 'border-left-width',
          value: '3px',
        });
        d.cloneBefore({ prop: 'border-left-style', value: 'solid' });
        d.cloneBefore({
          prop: 'border-left-color',
          value: 'transparent',
        });
        d.remove();
      }
      if (
        /^border-image-/.test(d.prop) &&
        rule.selector.includes('smart-datetime-picker-hairline')
      ) {
        d.remove();
      }
      if (
        /^(-webkit-)?(font-smoothing|text-size-adjust|overflow-scrolling)$/.test(d.prop) ||
        ['text-rendering', 'will-change', 'cursor'].includes(d.prop)
      )
        d.remove();
      if (d.value === 'inherit' && inherited[d.prop])
        d.value = `var(--smart-lynx-${d.prop}, ${inherited[d.prop]})`;
      else if (inherited[d.prop] && !d.value.includes('--smart-lynx-'))
        rule.append({ prop: '--smart-lynx-' + d.prop, value: d.value });
      if (d.prop === 'display' && ['inline', '-webkit-box'].includes(d.value)) d.value = 'flex';
      if (
        [
          '-webkit-box-orient',
          '-webkit-line-clamp',
          '-webkit-appearance',
          '-webkit-tap-highlight-color',
          '-webkit-user-select',
          'user-select',
          'resize',
          'isolation',
        ].includes(d.prop) ||
        d.value.includes('constant(safe-area')
      )
        d.remove();
      // Strip Picker's own WebView gradient from the Lynx stylesheet.
      if (rule.selector.includes('smart-picker__columns') && /^(?:-webkit-)?mask-/.test(d.prop))
        d.remove();
      if (/^overflow(-[xy])?$/.test(d.prop) && /^(auto|scroll)$/.test(d.value)) d.remove();
      if (
        d.prop === 'background' &&
        /^(#[0-9a-f]+|rgba?\([^)]*\)|transparent|white|black)$/i.test(d.value)
      )
        d.prop = 'background-color';
      if (/^border-(width|style|color)$/.test(d.prop)) {
        const values =
          d.prop === 'border-width' && rule.selector.includes('smart-hairline--top-bottom')
            ? ['1px', '0', '1px', '0']
            : postcss.list.space(d.value);
        if (values.length > 1) {
          const sides = [
            values[0],
            values[1] || values[0],
            values[2] || values[0],
            values[3] || values[1] || values[0],
          ];
          ['top', 'right', 'bottom', 'left'].forEach((side, i) =>
            d.cloneBefore({
              prop: `border-${side}-${d.prop.slice(7)}`,
              value: sides[i],
            })
          );
          d.remove();
        }
      }
    });
  });
  const textDefaults = [
    'font-size',
    'line-height',
    'color',
    'font-family',
    'font-weight',
    'text-align',
  ]
    .map(p => `${p}:var(--smart-lynx-${p},${inherited[p]})`)
    .join(';');
  return (
    `.smart-lynx-before,.smart-lynx-after{display:none;pointer-events:none}.smart-lynx-text{${textDefaults};flex-shrink:1}\n` +
    tree.toString()
  );
}
async function prepare(styleCache = createStyleCache(styles)) {
  const base = baseline();
  fs.rmSync(generated, { recursive: true, force: true });
  for (const file of files(source).filter(f => !/\/(test|demo)\//.test(f))) {
    const rel = path.relative(source, file);
    const override = path.join(target, 'overrides', rel);
    const selected = fs.existsSync(override) ? override : file;
    write(path.join(staged, rel), fs.readFileSync(selected));
  }
  for (const file of files(path.join(target, 'overrides'))) {
    const rel = path.relative(path.join(target, 'overrides'), file);
    write(path.join(staged, rel), fs.readFileSync(file));
  }
  const component = path.join(staged, 'common/component.ts');
  let registration = new SourcePatch(
    'common/component.ts',
    "import { adapt } from '../lynx-runtime/adapters';\n" + fs.readFileSync(component, 'utf8')
  );
  registration = registration.replace(
    "    classes: 'externalClasses',",
    "    classes: 'externalClasses',\n    pageLifetimes: 'pageLifetimes',"
  );
  registration = registration.replace(
    '  // add default externalClasses',
    `  options.properties = { ...options.properties, lynxHasDefaultSlot: {type:null,value:null}, lynxSlotNames: {type:null,value:null}, lynxIndex: {type:Number,value:-1}, lynxCount: {type:Number,value:0} } as any;\n  // add default externalClasses`
  );
  registration = registration.replace(
    'smartOptions: SmartComponentOptions<Data, Props, Methods>): void {',
    'smartOptions: SmartComponentOptions<Data, Props, Methods>, lynxKind?: string): void {\n  smartOptions = adapt(lynxKind, smartOptions);'
  );
  const units = readUnits(target);
  // The span or grid width belongs to the row's flex item, not an inner view.
  registration = registration.replace(
    '    multipleSlots: true,',
    '    multipleSlots: true,\n    virtualHost: ' +
      [...units].filter(([, unit]) => unit.virtualHost)
        .map(([name]) => `lynxKind === '${name}'`).join(' || ') + ','
  );
  write(component, registration.toString());
  const iconDir = path.dirname(require.resolve('@tuya-miniapp/icons/package.json'));
  const icons = {};
  for (const file of files(path.join(iconDir, 'dist/svg')).filter(f => f.endsWith('.js'))) {
    const syntax = ts.createSourceFile(
      file,
      fs.readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true
    );
    const statement = syntax.statements.find(
      s => ts.isExportAssignment(s) && ts.isStringLiteral(s.expression)
    );
    if (statement)
      icons[path.basename(file, '.js').replace(/[-_]/g, '').toLowerCase()] =
        statement.expression.text;
  }
  for (const [alias, name] of Object.entries({
    success: 'checkmark',
    fail: 'xmark',
    cross: 'xmark',
    arrow: 'right',
    arrowleft: 'left',
    arrowup: 'up',
    arrowdown: 'down',
    clear: 'xmarkcircle',
    plus: 'plus',
    minus: 'minus',
  })) {
    if (icons[name]) icons[alias] = icons[name];
  }
  write(path.join(staged, 'icon/names.wxs'), 'module.exports = ' + JSON.stringify(icons) + ';\n');
  write(
    path.join(staged, 'lynx-runtime/icon-names.ts'),
    'export const iconNames = new Set<string>(' + JSON.stringify(Object.keys(icons)) + ');\n'
  );
  const staticIcons = {};
  for (const unit of units.values()) {
    for (const name of unit.staticIcons || []) {
      if (!Object.hasOwn(icons, name)) throw new Error('Missing Lynx static icon: ' + name);
      staticIcons[name] = icons[name];
    }
  }
  write(
    path.join(staged, 'lynx-runtime/static-icons.wxs'),
    'module.exports = ' + JSON.stringify(staticIcons) + ';\n'
  );
  const visual = fs.readFileSync(path.join(staged, 'lynx-runtime/icon-visual.ts'), 'utf8');
  // WXS runs in the template and exposes its own regular expression constructor.
  const compiledVisual = ts
    .transpileModule(new SourcePatch('lynx-runtime/icon-visual.ts', visual).replace(/^export .*$/m, '').text, {
      compilerOptions: { target: ts.ScriptTarget.ES5, module: ts.ModuleKind.None },
    }).outputText;
  const wxsVisual = new SourcePatch('icon/visual.wxs', compiledVisual)
    .replace(/new RegExp\(/g, 'getRegExp(', 6).text;
  write(path.join(staged, 'icon/visual.wxs'), wxsVisual +
    '\nmodule.exports = { colorInput: iconColorInput, draw: iconVisual, resolveColor: resolveColor };\n');
  const palettes = {};
  for (const name of ['light', 'dark']) {
    const context = { module: { exports: {} } };
    vm.runInNewContext(
      fs.readFileSync(path.join(source, 'config-provider', name + '.wxs'), 'utf8'),
      context
    );
    palettes[name] = context.module.exports;
  }
  write(
    path.join(staged, 'lynx-runtime/palettes.ts'),
    'export const palettes: Record<string, Record<string,string>> = ' +
      JSON.stringify(palettes) +
      ';\n'
  );
  const change = (rel, fn) => {
    const file = path.join(staged, rel);
    const patch = new SourcePatch(rel, fs.readFileSync(file, 'utf8'));
    write(file, String(fn(patch)));
  };
  change('lynx-runtime/style.wxs', source =>
    'var fontWeight = (' + fontWeightRules.toString() + ')(getRegExp);\n' +
    'var fontProps = [' + Object.keys(inherited).map(prop => `'${prop}'`).join(', ') + '];\n' +
    source
  );
  const declared = async (rel, selector, prop) => {
    const file = path.join(staged, rel);
    let value;
    postcss
      .parse(await styleCache.less(file))
      .walkRules(rule => {
        if (rule.selector === selector)
          rule.walkDecls(prop, d => {
            value = d.value;
          });
      });
    if (!value) throw new Error(`Missing ${prop} for ${selector} in ${rel}`);
    return value;
  };
  for (const { patch } of units.values()) await patch?.({ change, declared });
  change('wxs/utils.wxs', s =>
    s
      .replace(/function queryComponent[\s\S]*?\};/, '')
      .replace('  queryComponent: queryComponent,', '')
  );
  // Only the two WXS-driven rendering components had DOM mutations. Pure WXS
  // formatting/calendars remain in use, preserving the public date API.
  // No canvas RJS or WXS DOM bridges in the Lynx component graph.
  for (const file of files(staged).filter(f => f.endsWith('.rjs'))) fs.unlinkSync(file);
  const rootRules = [];
  const emptyClasses = new Set();
  for (const file of files(staged).filter(f => f.endsWith('.less'))) {
    const css = await styleCache.less(file);
    postcss.parse(css).walkRules(rule => {
      if (/:empty\b/.test(rule.selector)) {
        const selector = nativeSelector(rule.selector);
        if (selector) collectEmptyClasses(selector, emptyClasses);
      }
      if (!/::?(before|after)\b/.test(rule.selector)) return;
      const selector = /\[class~=|:not\(/.test(rule.selector)
        ? nativeSelector(rule.selector)
        : rule.selector;
      const hidden = rule.parent.type === 'root' &&
        rule.nodes.length === 1 &&
        rule.nodes[0].prop === 'display' && rule.nodes[0].value === 'none' && !rule.nodes[0].important;
      if (selector) rootRules.push(...rootPseudoRules(selector).map(entry => ({
        ...entry, hidden, style: path.relative(staged, file),
      })));
    });
  }
  const components = readComponents(staged, units);
  const adapters = new Map();
  for (const [name, component] of components) {
    const { adapter, config, script, definition, nativePropAliases, virtualHost, fields } = component;
    component.usingComponents = config.usingComponents || {};
    component.external = externalClassNames(script, config);
    if (adapter || virtualHost || Object.keys(nativePropAliases).length) {
      change(name + '/index.ts', source => source.replace(/\}\);\s*$/, `}, '${name}');\n`));
      definition.kind = name;
    }
    adapters.set(name, new Set([
      ...(fields || []),
      ...(adapter ? adapterFields(fs.readFileSync(adapter, 'utf8')) : []),
    ]));
  }
  write(path.join(staged, 'lynx-runtime/component-registry.ts'), registrySource(components));
  const templates = files(staged).filter(file => file.endsWith('.wxml')).map(file => {
    const markup = fs.readFileSync(file, 'utf8');
    const rel = path.relative(staged, file);
    const component = rel.split(path.sep)[0];
    const queryClasses = templateClassFacts(markup, request => {
      const module = path.resolve(path.dirname(file), request);
      return module.startsWith(staged + path.sep) && fs.existsSync(module)
        ? fs.readFileSync(module, 'utf8')
        : null;
    }, components.get(component)?.definition.props);
    return { file: rel, component, markup, queryClasses };
  });
  const bindings = classBindings(templates, components);
  const audit = [];
  const shared = commonFields(fs.readFileSync(path.join(staged, 'common/component.ts'), 'utf8'));
  for (const { file, component, markup, queryClasses } of templates) {
    const output = template(markup, rootRules, {
      possibleClasses: (facts, isRoot) => possibleRootClasses(component, facts, components, bindings, isRoot),
      audit: decision => audit.push({ component, file, ...decision }),
      component,
      registeredTags: componentTags(component, components),
      emptyClasses,
      queryClasses,
    });
    const definition = components.get(component)?.definition;
    if (definition) verifyTemplateContract(file, output, definition, shared, adapters);
    write(path.join(staged, file), output);
  }
  write(path.join(target, '.generated/root-pseudo-audit.json'), JSON.stringify(audit, null, 2));
  return {
    base,
    components: inventory(base),
    nativeLayoutComponents: [...components].filter(([, { nativePropAliases }]) =>
      Object.keys(nativePropAliases).length
    ).map(([name]) => name).sort(),
  };
}
async function build() {
  const styleCache = createStyleCache(styles);
  const { base, components, nativeLayoutComponents } = await prepare(styleCache);
  for (const kind of ['dist', 'lib']) {
    const out = path.join(target, kind);
    fs.rmSync(out, { recursive: true, force: true });
    const config = ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile).config;
    const parsed = ts.parseJsonConfigFileContent(config, ts.sys, root);
    const compilerOptions = {
      ...parsed.options,
      paths: { ...parsed.options.paths, 'definitions/*': [path.join(staged, 'definitions/*')] },
      outDir: out,
      rootDir: staged,
      declaration: true,
      module: kind === 'dist' ? ts.ModuleKind.ES2015 : ts.ModuleKind.CommonJS,
      noEmitOnError: true,
    };
    const program = ts.createProgram(
      files(staged).filter(f => /\.ts$/.test(f)),
      compilerOptions
    );
    const errors = ts
      .getPreEmitDiagnostics(program)
      .filter(d => d.category === ts.DiagnosticCategory.Error);
    if (errors.length)
      throw new Error(
        ts.formatDiagnosticsWithColorAndContext(errors, {
          getCanonicalFileName: f => f,
          getCurrentDirectory: () => root,
          getNewLine: () => '\n',
        })
      );
    const emitted = program.emit();
    if (emitted.emitSkipped) throw new Error('Lynx TypeScript emit skipped');
    for (const file of files(staged)) {
      const rel = path.relative(staged, file);
      if (file.endsWith('.less')) {
        const css = await styleCache.css(file);
        const prefix =
          path.dirname(rel) === 'common'
            ? ''
            : `@import '${path
                .relative(path.dirname(rel), 'common/index.css')
                .replace(/\\/g, '/')}';\n`;
        write(path.join(out, rel.replace(/\.less$/, '.css')), prefix + css);
        write(
          path.join(out, rel.replace(/\.less$/, '.wxss')),
          prefix.replace(/\.css'/g, ".wxss'") + css
        );
      } else if (/\.(wxml|wxs|json|tyml|tyss)$/.test(file))
        write(path.join(out, rel), fs.readFileSync(file));
    }
    for (const { name } of components)
      for (const ext of ['css', 'wxss']) {
        const stylesheet = path.join(out, name, 'index.' + ext);
        if (!fs.existsSync(stylesheet)) write(stylesheet, `@import '../common/index.${ext}';\n`);
      }
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json')));
  write(
    path.join(target, 'package.json'),
    JSON.stringify(
      {
        name: pkg.name,
        version: pkg.version,
        miniprogram: 'lib',
        private: true,
        description: 'Isolated Lynx entry; default package remains WebView',
      },
      null,
      2
    )
  );
  write(
    path.join(target, 'slot-metadata-readers.json'),
    JSON.stringify(slotMetadataReaders(staged), null, 2) + '\n'
  );
  write(path.join(target, 'native-layout-props.json'), JSON.stringify(nativeLayoutComponents, null, 2) + '\n');
  write(
    path.join(target, 'build-receipt.json'),
    JSON.stringify(
      {
        base,
        builtAt: new Date().toISOString(),
        components: components.map(c => c.name),
        sourceHashes: Object.fromEntries(
          files(staged).map(f => [path.relative(staged, f), sha(fs.readFileSync(f))])
        ),
        runtimeVerified: false,
      },
      null,
      2
    )
  );
  verify();
}
function verify() {
  baseline();
  if (!fs.existsSync(componentInventory)) throw new Error('Run yarn build:lynx first');
  const rows = JSON.parse(fs.readFileSync(componentInventory, 'utf8')).components;
  const readers = JSON.parse(fs.readFileSync(path.join(target, 'slot-metadata-readers.json'), 'utf8'));
  for (const kind of ['dist', 'lib']) {
    const folder = path.join(target, kind);
    if (JSON.stringify(readers) !== JSON.stringify(slotMetadataReaders(folder)))
      throw new Error(`Lynx slot metadata manifest differs from ${kind} templates; rebuild the SDK`);

    for (const { name } of rows)
      for (const ext of ['js', 'json', 'wxml', 'css', 'wxss']) {
        if (!fs.existsSync(path.join(folder, name, 'index.' + ext)))
          throw new Error(`Missing ${kind}/${name}/index.${ext}`);
      }
    for (const file of files(folder)) {
      const rel = path.relative(folder, file);
      if (/\.(js|wxml|wxs|json)$/.test(file)) {
        const text = fs.readFileSync(file, 'utf8');
        if (
          /\.rjs\b|ownerInstance\.callMethod|ownerInstance\.selectComponent|\.setStyle\(/.test(text)
        )
          throw new Error(`WebView render dependency leaked: ${kind}/${rel}`);
        if (file.endsWith('.json')) {
          const config = JSON.parse(text);
          for (const request of Object.values(config.usingComponents || {})) {
            if (request.startsWith('.')) {
              const resolved = path.resolve(path.dirname(file), request + '.json');
              if (!resolved.startsWith(folder + path.sep) || !fs.existsSync(resolved))
                throw new Error(`Invalid Lynx dependency: ${rel}: ${request}`);
            }
          }
        }
      }
      if (/\.(css|wxss)$/.test(file)) {
        postcss.parse(fs.readFileSync(file, 'utf8')).walkRules(rule => {
          if (/::?(before|after)\b/.test(rule.selector))
            throw new Error(`Pseudo element leaked: ${rel}`);
        });
      }
    }
  }
  console.log(
    `Verified ${rows.length} isolated Lynx components; WebView sources and baseline artifacts unchanged. Runtime acceptance remains pending.`
  );
}
if (require.main === module) {
  const command = process.argv[2] || 'build';
  Promise.resolve(
    command === 'build' ? build() : command === 'verify' ? verify() : inventory()
  ).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
module.exports = { template, styles, nativeSelector, inventory, prepare, verify };
