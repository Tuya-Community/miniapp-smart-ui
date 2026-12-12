const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const root = path.resolve(__dirname, '../..');
const { template, styles, verify } = require('../../build/lynx.cjs');

test('Field unlimited maxlength is translated for both native input variants without changing WebView', () => {
  const { parseDocument } = require('htmlparser2');
  const vm = require('node:vm');
  for (const [file, tag] of [['input.wxml', 'input'], ['textarea.wxml', 'textarea']]) {
    const markup = fs.readFileSync(path.join(root, 'lynx/lib/field', file), 'utf8');
    const doc = parseDocument(markup, { xmlMode: true });
    const element = doc.children.find(node => node.name === tag);
    const attribute = element.attribs.maxlength;
    const expression = attribute.slice(2, -2);
    for (const maxlength of [-1, 0, 1, 50, 1000]) {
      assert.equal(vm.runInNewContext(expression, { maxlength }), maxlength === -1 ? 1000000000 : maxlength);
    }
    const original = fs.readFileSync(path.join(root, 'packages/field', file), 'utf8');
    assert.match(original, /maxlength="{{ maxlength }}"/);
  }
});

test('forwarded slot metadata is a sorted string and tracks conditional slot occupancy', () => {
  const { parseDocument, DomUtils } = require('htmlparser2');
  const vm = require('node:vm');
  const style = { exports: {} };
  vm.runInNewContext(
    fs.readFileSync(path.join(root, 'lynx/lib/lynx-runtime/style.wxs'), 'utf8'),
    { module: style, getRegExp: RegExp }
  );
  const output = template(
    '<view><smart-cell><view slot="right-icon"/><view slot="right-icon"/>' +
      '<slot name="title" slot="title"/></smart-cell><smart-cell/></view>',
    [], { registeredTags: new Map([['smart-cell', {}]]) }
  );
  const doc = parseDocument(output, { xmlMode: true });
  const [forwarded, empty] = DomUtils.findAll(node => node.name === 'smart-cell', doc.children);
  const metadata = forwarded.attribs['lynx-slot-names'].slice(2, -2);
  const evaluate = lynxSlotNames => vm.runInNewContext(metadata, {
    smartLynxStyle: style.exports, lynxSlotNames, lynxHasDefaultSlot: false,
  });
  assert.equal(evaluate('title'), 'right-icon,title');
  assert.equal(evaluate('subtitle'), 'right-icon');
  assert.equal(empty.attribs['lynx-slot-names'], "{{''}}");
  assert.equal(style.exports.slot('left%2Cright', 'right', false), false);
  assert.equal(style.exports.slot('left%2Cright', 'left,right', false), true);
});

test('slot metadata and private attributes follow local component registrations', () => {
  const { parseDocument } = require('htmlparser2');
  const { componentTags } = require('../../build/lynx-component-units.cjs');
  const tags = componentTags('parent', new Map([
    ['parent', { usingComponents: { dialogAlias: '../popup/index' } }],
    ['popup', { nativePropAliases: { position: 'lynxPosition' } }],
  ]));
  const markup = template(
    '<view><dialogAlias position="bottom"><view slot="title"/></dialogAlias><smart-unregistered position="absolute"/></view>',
    [], { registeredTags: tags }
  );
  const doc = parseDocument(markup, { xmlMode: true });
  const [alias, native] = doc.children.find(node => node.name === 'view').children;
  assert.equal(alias.attribs['lynx-position'], 'bottom');
  assert.equal(alias.attribs.position, undefined);
  assert.ok(alias.attribs['lynx-slot-names'].includes("'title'"));
  assert.equal(native.attribs.position, 'absolute');
  assert.equal(native.attribs['lynx-slot-names'], undefined);
});

test('implicit template text drops formatting newlines without touching explicit multiline text', () => {
  const output = template(
    '<view class="smart-calendar__selected-day">\n  {{ item.text }}\n</view>'
  );
  assert.match(output, /<text class="smart-lynx-text">\{\{ item.text \}\}<\/text>/);
  const explicit = template('<text>First\nSecond</text>');
  assert.match(explicit, />First\nSecond<\/text>/);
  const data = template('<view>{{ message }}</view>');
  assert.match(data, /\{\{ message \}\}/);
});

test('Image emits native bitmap tint and reserves its full-size layer for SVG', () => {
  const wxml = fs.readFileSync(path.join(root, 'lynx/lib/image/index.wxml'), 'utf8');
  assert.match(wxml, /<image\b[^>]*src="{{ lynxBitmapSrc }}"[^>]*tint-color="{{ lynxImageTint }}"/);
  assert.match(wxml, /mode="{{ computed.mode\(fit\) }}"/);
  assert.match(wxml, /<svg-render[^>]*bind:load="onLoad"[^>]*bind:error="onError"/);
  const css = fs.readFileSync(path.join(root, 'lynx/lib/image/index.css'), 'utf8');
  const postcss = require('postcss');
  const declarations = selector => {
    const result = {};
    postcss.parse(css).walkRules(rule => {
      if (rule.selector !== selector) return;
      rule.walkDecls(decl => {
        result[decl.prop] = decl.value;
      });
    });
    return result;
  };
  const tint = declarations('.smart-image__tint-color');
  for (const [prop, value] of Object.entries({
    position: 'absolute',
    top: '0',
    left: '0',
    width: '100%',
    height: '100%',
    'z-index': '1',
  }))
    assert.equal(tint[prop], value, `Image tint layer lost ${prop}`);
  assert.equal(declarations('.smart-image')['z-index'], '0');
});

test('native Image requests original-size decoding on its bitmap branch', () => {
  const { parseDocument, DomUtils } = require('htmlparser2');
  for (const [folder, native] of [['lynx/lib', true], ['lib', false]]) {
    const markup = fs.readFileSync(path.join(root, folder, 'image/index.wxml'), 'utf8');
    const { children } = parseDocument(markup, { xmlMode: true });
    const bitmaps = DomUtils.findAll(node => node.name === 'image', children);
    assert.equal(bitmaps[0].attribs['disable-default-resize'], native ? '{{true}}' : undefined);
    assert.equal(bitmaps[0].attribs.downsampling, native ? '{{false}}' : undefined);
    assert.equal(bitmaps[1].attribs['disable-default-resize'], undefined);
  }
});

test('Charging Battery supplies the native SVG before any lifecycle callback', () => {
  const vm = require('node:vm');
  const { parseDocument, DomUtils } = require('htmlparser2');
  const dir = path.join(root, 'lynx/lib/battery');
  const markup = parseDocument(fs.readFileSync(path.join(dir, 'index.wxml'), 'utf8'), {
    xmlMode: true,
  });
  const bolt = DomUtils.findOne(node => node.name === 'svg-render', markup.children);
  const binding = bolt.attribs.source.slice(2, -2).trim();
  let initialData;
  vm.runInNewContext(fs.readFileSync(path.join(dir, 'index.js'), 'utf8'), {
    exports: {},
    require: () => ({ SmartComponent: options => { initialData = options.data; } }),
  });
  assert.match(initialData[binding], /^<svg[\s\S]*fill="#FFFFFF"[\s\S]*<\/svg>$/);
});

function props(file) {
  const syntax = ts.createSourceFile(
    file,
    fs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true
  );
  let result = [];
  function walk(node) {
    if (
      ts.isCallExpression(node) &&
      node.expression.getText(syntax) === 'SmartComponent' &&
      ts.isObjectLiteralExpression(node.arguments[0])
    ) {
      const prop = node.arguments[0].properties.find(p => p.name?.getText(syntax) === 'props');
      if (prop && ts.isObjectLiteralExpression(prop.initializer))
        result = prop.initializer.properties.map(p => p.name?.getText(syntax));
    }
    ts.forEachChild(node, walk);
  }
  walk(syntax);
  return result;
}
test('all component props remain available and the original sources/artifacts are unchanged', () => {
  const rows = JSON.parse(fs.readFileSync(path.join(root, 'lynx/.generated/components.json'))).components;
  const sourceComponents = fs.readdirSync(path.join(root, 'packages')).filter(name => {
    const config = path.join(root, 'packages', name, 'index.json');
    return fs.existsSync(config) && JSON.parse(fs.readFileSync(config, 'utf8')).component;
  });
  assert.deepEqual(rows.map(row => row.name), sourceComponents.sort());
  for (const row of rows) {
    const original = props(path.join(root, 'packages', row.name, 'index.ts'));
    const current = props(path.join(root, 'lynx/.generated/packages', row.name, 'index.ts'));
    for (const name of original)
      assert.ok(current.includes(name), row.name + ': lost property ' + name);
  }
  verify();
});
test('template interpolation containing <= stays an expression, not a generated XML tag', () => {
  const out = template('<view class="test">{{ item <= -1 || item >= maxNum ? "" : item }}</view>');
  assert.match(out, /\{\{ item <= -1 \|\| item >= maxNum \? "" : item \}\}/);
  assert.doesNotMatch(out.replace(/\{\{[\s\S]*?\}\}/g, ''), /<\/?=/);
});
test('decorative borders are real nodes and text styles use explicit inherited variables', () => {
  const out = styles(
    '.line::after{content:"";border-bottom:1px solid red}.label{font-size:18px;color:#fff}.child{font-size:inherit}'
  );
  assert.match(out, /\.line > \.smart-lynx-after/);
  assert.doesNotMatch(out, /::after|font-size:\s*inherit/);
  assert.match(out, /--smart-lynx-font-size:\s*18px/);
  assert.match(out, /font-size:\s*var\(--smart-lynx-font-size/);
});
test('slot names and default slot API are retained in all isolated templates', () => {
  const rows = JSON.parse(fs.readFileSync(path.join(root, 'lynx/.generated/components.json'))).components;
  const names = text =>
    [...text.matchAll(/<slot\b[^>]*>/g)].map(m => /\bname="([^"]+)"/.exec(m[0])?.[1] || 'default');
  for (const row of rows) {
    const original = names(fs.readFileSync(path.join(root, 'packages', row.name, 'index.wxml'), 'utf8'));
    const current = names(fs.readFileSync(path.join(root, 'lynx/dist', row.name, 'index.wxml'), 'utf8'));
    for (const name of original)
      assert.ok(current.includes(name), `${row.name}: missing ${name} slot`);
  }
});

test('Picker drawing viewport contains columns but leaves both toolbars in normal flow', () => {
  const { parseDocument } = require('htmlparser2');
  const input = fs.readFileSync(path.join(root, 'lynx/lib/picker/index.wxml'), 'utf8');
  const doc = parseDocument(input.replace(/\{\{[\s\S]*?\}\}/g, 'EXPR'), { xmlMode: true });
  const nodes = [];
  const walk = node => {
    nodes.push(node);
    (node.children || []).forEach(walk);
  };
  walk(doc);
  const has = (node, name) => (node.attribs?.class || '').split(/\s+/).includes(name);
  const viewport = nodes.find(node => has(node, 'smart-picker__viewport'));
  const columns = nodes.find(node => has(node, 'smart-picker__columns'));
  assert.ok(viewport && columns, 'native drawing bounds must be present in emitted WXML');
  assert.equal(columns.parent, viewport);
  assert.ok(
    has(columns, 'smart-lynx-picker-columns'),
    'native columns must be distinguishable from WebView mask resets'
  );
  const css = fs.readFileSync(path.join(root, 'lynx/lib/picker/index.css'), 'utf8');
  const postcss = require('postcss');
  const stylesheet = postcss.parse(css);
  const stacking = [];
  stylesheet.walkRules('.smart-picker__viewport', rule => {
    rule.walkDecls('z-index', decl => stacking.push(decl.value));
  });
  assert.deepEqual(stacking, ['0'], 'absolute drawing layer requires a parent stacking context');
  stylesheet.walkRules('.smart-picker__columns', rule => {
    rule.walkDecls(/^(?:-webkit-)?mask-/, decl => {
      assert.fail(`Picker columns must not receive the WebView mask: ${decl.prop}`);
    });
  });
  assert.equal(
    viewport.parent,
    nodes.find(node => has(node, 'smart-picker'))
  );
  const toolbars = nodes.filter(node => node.name === 'include');
  assert.equal(toolbars.length, 2);
  for (const toolbar of toolbars) assert.equal(toolbar.parent, viewport.parent);
});

// Platform pan recognizers do not honor JavaScript touch bubbling alone.
test('PickerColumn intercepts ancestor vertical pans using scalar native properties', () => {
  const source = fs.readFileSync(
    path.join(root, 'lynx/overrides/picker-column/index.wxml'),
    'utf8'
  );
  const built = fs.readFileSync(path.join(root, 'lynx/lib/picker-column/index.wxml'), 'utf8');
  for (const markup of [source, built]) {
    const { parseDocument } = require('htmlparser2');
    const doc = parseDocument(markup, { xmlMode: true });
    const column = doc.children.find(node => node.name === 'view');
    assert.equal(
      column.attribs['pan-intercept-direction'],
      '{{disabled || !options.length ? 2 : 1}}'
    );
    assert.equal(column.attribs['pan-intercept-scope'], '{{disabled || !options.length ? 6 : 1}}');
    assert.equal(
      column.attribs['consume-slide-event'],
      undefined,
      'MiniApp stringifies this array-valued native property'
    );
    assert.equal(column.attribs.flatten, '{{false}}');
    assert.equal(column.attribs['catch:touchmove'], 'onLynxMove');
  }
});


test('Lynx Popup releases the overlay and content as siblings without a fixed ancestor', () => {
  const { parseDocument } = require('htmlparser2');
  for (const directory of ['overrides', 'lib']) {
    const markup = fs.readFileSync(path.join(root, 'lynx', directory, 'popup/index.wxml'), 'utf8');
    const doc = parseDocument(markup, { xmlMode: true });
    const rendered = doc.children.find(node => node.name === 'block' && node.attribs['wx:if'] === '{{ isShowed }}');
    const layers = rendered.children.filter(node => node.type === 'tag');
    assert.deepEqual(layers.map(node => node.name), ['view', 'include']);
    assert.match(layers[0].attribs.class, /smart-lynx-popup-mask/);
    assert.match(layers[0].attribs.style, /computed.maskStyle/);
    assert.equal(layers[0].attribs['bind:tap'], 'onClickOverlay');
    assert.equal(layers[0].attribs['wx:if'], '{{ overlay }}');
    assert.equal(layers[1].attribs.src, './popup.wxml');
  }
});

test('Field dynamic input slot receives an empty marker without hiding the native input itself', () => {
  const { parseDocument } = require('htmlparser2');
  const source = fs.readFileSync(path.join(root, 'packages/field/cell-input.wxml'), 'utf8');
  const output = template(source, [], { emptyClasses: new Set(['smart-field__control']) });
  const doc = parseDocument(output, { xmlMode: true, decodeEntities: false });
  const nodes = [];
  const visit = node => { nodes.push(node); (node.children || []).forEach(visit); };
  visit(doc);
  const custom = nodes.find(node => node.name === 'view' && /field__control/.test(node.attribs?.class || '') && /custom/.test(node.attribs?.class || ''));
  assert.ok(custom, 'actual Field custom input slot wrapper must be present');
  assert.match(custom.attribs.class, /smart-lynx-empty/);
  assert.match(custom.attribs.class, /smartLynxStyle.slot\(lynxSlotNames, 'input', lynxHasDefaultSlot\)/);
});

test('Field native controls select their own visibility instead of relying on adjacent sibling CSS', () => {
  const { parseDocument } = require('htmlparser2');
  for (const name of ['input', 'textarea']) {
    const source = fs.readFileSync(path.join(root, `packages/field/${name}.wxml`), 'utf8');
    const output = template(source, [], { emptyClasses: new Set(['smart-field__control']) });
    const doc = parseDocument(output, { xmlMode: true, decodeEntities: false });
    const node = doc.children.find(child => child.name === name);
    assert.ok(node);
    assert.doesNotMatch(node.attribs.class, /smart-lynx-empty/);
    assert.match(node.attribs.style || '', /smartLynxStyle.slot\(lynxSlotNames, 'input', lynxHasDefaultSlot\)/);
    assert.match(node.attribs.style, /'none'\s*:\s*'flex'/);
  }
});

test('Field text control and its background share one native root rather than a nested Cell slot', () => {
  const { parseDocument } = require('htmlparser2');
  const markup = fs.readFileSync(path.join(root, 'lynx/lib/field/cell-input.wxml'), 'utf8');
  const doc = parseDocument(markup.replace(/\{\{[\s\S]*?\}\}/g, 'EXPR'), { xmlMode: true });
  const field = doc.children.find(node => node.name === 'view' && /smart-field/.test(node.attribs?.class || ''));
  assert.ok(field, 'Field needs its own background and control layout host');
  const all = []; const visit = node => { all.push(node); (node.children || []).forEach(visit); }; visit(field);
  assert.ok(all.some(node => node.name === 'include' && node.attribs?.src === './input.wxml'));
  assert.equal(all.filter(node => node.name === 'smart-cell').length, 1, 'only optional trailing arrow may use Cell; it must not own the input slot');
  const arrow = all.find(node => node.name === 'smart-cell');
  assert.equal(arrow.attribs['wx:if'], 'EXPR');
  assert.ok(!(arrow.children || []).some(node => node.name));
});
