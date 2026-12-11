const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sourceModule, model } = require('./helpers.cjs');

function icon(data) {
  let themeListener;
  const hostColors = { '--icon-color': '#123456', '--custom-paint': '#226688' };
  const host = {
    getThemeInfo: () => hostColors,
    onThemeChange: callback => { themeListener = callback; },
    offThemeChange: callback => {
      assert.equal(callback, themeListener);
      themeListener = undefined;
    },
  };
  const palette = sourceModule('lynx-runtime/palette.ts', {
    './palettes': { palettes: {} },
  }, { ty: host, Behavior: value => value });
  const { adapt } = sourceModule('lynx-runtime/adapters.ts', {
    './model': model,
    './palette': palette,
    './tracks': {},
    './normal-slider': {},
    '../common/utils': {},
  }, { ty: host });
  const options = adapt('icon', {
    props: { name: String, color: String, customStyle: String },
    methods: {},
  });
  const writes = [];
  const providers = [];
  const instance = {
    data: { ...options.data, ...data },
    getRelationNodes: () => providers,
    setData(patch) {
      writes.push(patch);
      Object.assign(this.data, patch);
    },
    ...options.methods,
  };
  options.created.call(instance);
  const relation = options.relation.relations['../config-provider/index'];
  return {
    data: instance.data,
    writes,
    change(props) {
      Object.assign(instance.data, props);
      for (const key of Object.keys(props)) options.props[key]?.observer?.call(instance);
    },
    setTheme(value) {
      hostColors['--icon-color'] = value;
      themeListener();
    },
    linkProvider(value) {
      providers.push({ data: { themeVars: { iconColor: value, customPaint: value } } });
      relation.linked.call(instance);
    },
    unlinkProvider() {
      providers.pop();
      relation.linkChanged.call(instance);
    },
    destroy: () => options.destroyed.call(instance),
  };
}

test('Icon supplies the host palette in the first render and skips native writes for ordinary props', async () => {
  const comp = icon({ name: 'M0 0 L1 1 Z' });
  assert.equal(comp.data.lynxIconTheme['--icon-color'], '#123456');
  assert.equal(comp.data.lynxIconTheme['--custom-paint'], '#226688');
  await Promise.resolve();
  comp.change({ name: 'M0 0 L2 2 Z', color: '#abcdef', customStyle: 'width:30px' });
  await Promise.resolve();
  comp.change({ color: 'var(--custom-paint)' });
  await Promise.resolve();
  assert.deepEqual(comp.writes, []);
});

test('Icon sends only the color when asynchronous theme context changes the drawing', async () => {
  const comp = icon({ name: 'M0 0 L1 1 Z' });
  await Promise.resolve();
  comp.setTheme('#fedcba');
  comp.linkProvider('#abcdef');
  await Promise.resolve();
  comp.change({ customStyle: 'width:30px' });
  await Promise.resolve();
  comp.change({ color: 'var(--custom-paint)' });
  await Promise.resolve();
  comp.unlinkProvider();
  await Promise.resolve();
  comp.change({ color: '' });
  await Promise.resolve();
  assert.deepEqual(comp.writes.map(value => value.lynxIconTint.value), [
    '#abcdef', '#abcdef', '#226688', '#fedcba',
  ]);
});

test('Icon cancels pending theme work when destroyed', async () => {
  const comp = icon({ name: 'M0 0 L1 1 Z' });
  comp.setTheme('#fedcba');
  comp.destroy();
  await Promise.resolve();
  assert.deepEqual(comp.writes, []);
});

test('Icon passes image sources through verbatim and leaves unknown names unloaded', () => {
  const { iconVisual } = sourceModule('lynx-runtime/icon-visual.ts');
  for (const path of ['/assets/icon.png?signature=a+b%2Fc', 'data:image/svg+xml;base64,PHN2Zz4=']) {
    const drawing = iconVisual(path, '#123456');
    assert.equal(drawing.src, path);
    assert.equal(drawing.svg, '');
  }
  const missing = iconVisual('not-an-icon', '#123456');
  assert.equal(missing.src, '');
  assert.equal(missing.svg, '');
});
