const { test } = require('node:test');
const assert = require('node:assert/strict');
const { adapterRuntime, sourceModule } = require('./helpers.cjs');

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
  const { adapt } = adapterRuntime({ globals: { ty: host } });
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
    setView(patch) { this.setData(patch); },
    ...options.methods,
  };
  options.created.call(instance);
  for (const key of Object.keys(data)) options.props[key]?.observer?.call(instance);
  const relation = options.relation.relations['../config-provider/index'];
  return {
    data: instance.data,
    writes,
    change(props) {
      Object.assign(instance.data, props);
      for (const key of Object.keys(props)) options.props[key]?.observer?.call(instance);
      for (const [fields, callback] of Object.entries(options.watch || {})) {
        if (fields.split(',').some(field => Object.hasOwn(props, field))) callback.call(instance);
      }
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
  assert.deepEqual({ ...comp.data.lynxIconTheme }, { '--icon-color': '#123456' });
  await Promise.resolve();
  comp.change({ name: 'M0 0 L2 2 Z', color: '#abcdef', customStyle: 'width:30px' });
  await Promise.resolve();
  assert.deepEqual(comp.writes, []);
});

test('Icon resolves an explicit variable once after the mount updates', async () => {
  const comp = icon({ name: 'M0 0 L1 1 Z', customStyle: 'color:var(--custom-paint)' });
  assert.equal(comp.data.lynxIconTint, null);
  await Promise.resolve();
  assert.equal(comp.writes.length, 1);
  assert.equal(comp.data.lynxIconTint.value, '#226688');
});

test('Icon resolves a variable synchronously after a first refresh with no tint write', async () => {
  const comp = icon({ name: 'Check', color: '#abcdef' });
  await Promise.resolve();
  assert.deepEqual(comp.writes, []);
  comp.change({ color: '', customStyle: 'color:var(--custom-paint)' });
  assert.deepEqual(comp.writes.map(patch => patch.lynxIconTint.value), ['#226688']);
  await Promise.resolve();
  assert.equal(comp.writes.length, 1);
  comp.destroy();
});

test('Icon reconciles a changed expression even when both expressions resolve to the same color', async () => {
  const comp = icon({ name: 'Check', color: 'var(--custom-paint)' });
  comp.setTheme('#226688');
  await Promise.resolve();
  comp.writes.length = 0;
  const expression = 'var(--icon-color, #abcdef)';
  comp.change({ color: expression });
  await Promise.resolve();
  assert.deepEqual(comp.writes.map(({ lynxIconTint }) => [lynxIconTint.input, lynxIconTint.value]),
    [[expression, '#226688']]);
  comp.setTheme('#fedcba');
  await Promise.resolve();
  assert.equal(comp.writes.at(-1).lynxIconTint.value, '#fedcba');
  comp.destroy();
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

test('Field seeds only its left SVG color and still forwards scoped arrow color', async () => {
  let themeChange;
  const vars = { '--icon-color': 'var(--host-paint)', '--host-paint': '#123456', '--unused': '#fedcba' };
  const host = {
    getThemeInfo: () => vars,
    onThemeChange: callback => { themeChange = callback; },
  };
  const { adapt } = adapterRuntime({ globals: { ty: host } });
  const arrow = 'var(--cell-right-icon-color, #cccccc)';
  const options = adapt('field', {
    data: { lynxCellArrowColor: arrow },
    props: { type: String, leftIcon: String, isLink: Boolean },
  });
  const providers = [];
  const field = {
    data: { ...options.data, type: 'text', leftIcon: 'check', isLink: true },
    ...options.methods,
    getRelationNodes: () => providers,
    setData(values) { Object.assign(this.data, values); },
  };
  options.created.call(field);
  assert.deepEqual({ ...field.data.lynxInlineIconTheme }, { '--icon-color': '#123456' });
  await Promise.resolve();
  assert.deepEqual({ ...field.data.lynxInlineIconColors }, {});

  providers.push({ data: { themeVars: { iconColor: '#334466', cellRightIconColor: '#445577' } } });
  options.relation.relations['../config-provider/index'].linked.call(field);
  await Promise.resolve();
  assert.deepEqual({ ...field.data.lynxInlineIconColors }, {
    'var(--icon-color, var(--app-B4-N2, rgba(0, 0, 0, 0.7)))': '#334466',
    [arrow]: '#445577',
  });
  providers.pop();
  vars['--host-paint'] = '#654321';
  themeChange();
  await Promise.resolve();
  assert.deepEqual({ ...field.data.lynxInlineIconColors }, {
    'var(--icon-color, var(--app-B4-N2, rgba(0, 0, 0, 0.7)))': '#654321',
  });
  options.destroyed.call(field);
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

test('Grid inline SVG resolves scoped colors on mount', async () => {
  let listener;
  let hostColor = '#113355';
  const customPaint = '#663355';
  const host = {
    getThemeInfo: () => ({ '--icon-color': hostColor, '--custom-paint': customPaint }),
    onThemeChange: callback => { listener = callback; },
    offThemeChange: () => { listener = undefined; },
  };
  const { adapt } = adapterRuntime({ globals: { ty: host } });
  const options = adapt('grid-item', {
    props: { icon: String, iconColor: String, iconPrefix: String, dot: Boolean,
      badge: null, info: null, useSlot: Boolean },
    data: {},
  });
  const writes = [];
  const providers = [];
  const tile = {
    ...options.methods,
    data: { ...options.data, icon: 'check', iconPrefix: 'smart-icon' },
    getRelationNodes: () => providers,
    setData(data) { writes.push(data); Object.assign(this.data, data); },
    setView(data) { this.setData(data); },
    parent: {},
  };
  options.created.call(tile);
  await Promise.resolve();
  assert.deepEqual({ ...tile.data.lynxInlineIconTheme }, { '--icon-color': '#113355' });
  assert.deepEqual(writes, []);

  const relation = options.relation.relations['../config-provider/index'];
  providers.push({ data: { themeVars: { iconColor: '#334477' } } });
  relation.linked.call(tile);
  await Promise.resolve();
  assert.equal(writes.length, 1);
  assert.equal(tile.data.lynxInlineIconTint.value, '#334477');
  hostColor = '#558877';
  listener();
  await Promise.resolve();
  assert.equal(writes.length, 1);

  tile.data.badge = 8;
  providers.pop();
  relation.unlinked.call(tile);
  await Promise.resolve();
  assert.equal(writes.length, 1);

  tile.data.badge = null;
  tile.data.icon = 'data:image/svg+xml;utf8,%3Csvg%3E%3C%2Fsvg%3E';
  options.props.badge.observer.call(tile);
  await Promise.resolve();
  assert.equal(tile.data.lynxInlineIconTint.value, '#558877');
  assert.equal(writes.length, 2);

  tile.data.icon = '';
  tile.data.iconColor = 'var(--custom-paint)';
  options.props.iconColor.observer.call(tile);
  assert.equal(writes.length, 2);
  tile.data.icon = 'check';
  options.props.icon.observer.call(tile);
  assert.equal(writes.length, 2);
  await Promise.resolve();
  assert.equal(tile.data.lynxInlineIconTint.value, customPaint);
  assert.equal(writes.length, 3);

  options.destroyed.call(tile);
  assert.equal(listener, undefined);
});
