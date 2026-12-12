const { test } = require('node:test');
const assert = require('node:assert/strict');
const { adapterRuntime, sourceModule } = require('./helpers.cjs');

function icon(data, waitsForProvider = false) {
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
  let afterWrite;
  const providers = [];
  const instance = {
    data: { ...options.data, ...data },
    getRelationNodes: () => providers,
    setData(patch) {
      writes.push(patch);
      Object.assign(this.data, patch);
      const notify = afterWrite;
      afterWrite = undefined;
      notify?.();
    },
    setView(patch) { this.setData(patch); },
    ...options.methods,
  };
  const watch = options.watch['name,color,customStyle,lynxIconRequest'];
  if (waitsForProvider) {
    const config = adapt('config-provider', {});
    config.beforeCreate.call({});
  }
  watch.call(instance);
  options.created.call(instance);
  const relation = options.relation.relations['../config-provider/index'];
  return {
    data: instance.data,
    writes,
    afterWrite(callback) { afterWrite = callback; },
    change(props) {
      Object.assign(instance.data, props);
      watch.call(instance);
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

test('Icon coalesces a batch of glyph and tint changes, including a change during a write', async () => {
  const a = 'M0 0 L1 1 Z';
  const b = 'M0 0 L2 2 Z';
  const comp = icon({ name: a, color: '#123456' });
  await Promise.resolve();
  const paints = () => comp.writes.map(({ lynxIconFrame }) => [lynxIconFrame.name, lynxIconFrame.color]);
  assert.deepEqual(paints(), [[a, '#123456']]);
  comp.change({ name: b });
  comp.change({ color: 'var(--custom-paint)' });
  comp.change({ name: a });
  comp.afterWrite(() => comp.change({ color: '#552244' }));
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(paints(), [[a, '#123456'], [a, '#226688'], [a, '#552244']]);
  comp.change({ name: a, color: '#552244', customStyle: 'width:30px' });
  await Promise.resolve();
  assert.equal(comp.writes.length, 3);
});

test('Icon resolves the final scope and keeps expressions distinct even when they resolve to the same color', async () => {
  const comp = icon({ name: 'M0 0 L1 1 Z', customStyle: 'color:var(--custom-paint)' }, true);
  assert.equal(comp.data.lynxIconFrame, null);
  comp.linkProvider('#abcdef');
  await Promise.resolve();
  assert.equal(comp.writes.length, 1);
  assert.equal(comp.data.lynxIconFrame.color, '#abcdef');
  comp.change({ color: 'var(--icon-color)' });
  await Promise.resolve();
  assert.equal(comp.writes.length, 1);
  comp.setTheme('#fedcba');
  comp.unlinkProvider();
  await Promise.resolve();
  assert.deepEqual(comp.writes.map(value => value.lynxIconFrame.color), ['#abcdef', '#fedcba']);
});

test('Icon does not write when replaying equivalent inputs and samples the new scope after a clear', async () => {
  const comp = icon({ name: 'Check' });
  await Promise.resolve();
  comp.change({ name: 'Check' });
  await Promise.resolve();
  assert.equal(comp.writes.length, 1);
  comp.change({ name: '' });
  await Promise.resolve();
  assert.equal(comp.writes[1].lynxIconFrame, null);
  comp.linkProvider('#abcdef');
  comp.setTheme('#fedcba');
  await Promise.resolve();
  assert.equal(comp.writes.length, 2);
  comp.change({ name: 'Check' });
  await Promise.resolve();
  assert.equal(comp.data.lynxIconFrame.color, '#abcdef');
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
  await Promise.resolve();
  comp.setTheme('#fedcba');
  comp.destroy();
  await Promise.resolve();
  assert.equal(comp.writes.length, 2);
  assert.equal(comp.data.lynxIconFrame, null);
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
  const frame = () => tile.data.lynxGridIconFrame;
  const notify = () => options.watch['icon,iconColor,iconPrefix,dot,badge,info,useSlot'].call(tile);
  assert.equal(frame().color, '#113355');
  assert.equal(writes.length, 1);

  const relation = options.relation.relations['../config-provider/index'];
  providers.push({ data: { themeVars: { iconColor: '#334477' } } });
  relation.linked.call(tile);
  await Promise.resolve();
  assert.equal(writes.length, 2);
  assert.equal(frame().color, '#334477');
  hostColor = '#558877';
  listener();
  await Promise.resolve();
  assert.equal(writes.length, 2);

  tile.data.badge = 8;
  notify();
  providers.pop();
  relation.unlinked.call(tile);
  await Promise.resolve();
  assert.equal(frame().mode, 'delegate');
  assert.equal(frame().info, 8);
  assert.equal(writes.length, 3);

  tile.data.badge = null;
  tile.data.icon = 'data:image/svg+xml;utf8,%3Csvg%3E%3C%2Fsvg%3E';
  notify();
  await Promise.resolve();
  assert.equal(frame().mode, 'draw');
  assert.equal(frame().color, '#558877');
  assert.equal(writes.length, 4);

  tile.data.icon = '';
  notify();
  tile.data.iconColor = 'var(--custom-paint)';
  notify();
  tile.data.icon = 'check';
  notify();
  assert.equal(writes.length, 4);
  await Promise.resolve();
  assert.equal(frame().mode, 'draw');
  assert.equal(frame().color, customPaint);
  assert.equal(writes.length, 5);

  options.destroyed.call(tile);
  assert.equal(listener, undefined);
});

test('the first unscoped Icon property batch reads the current host color', async () => {
  let paint = '#123456';
  const { adapt } = adapterRuntime({ globals: { ty: { getThemeInfo: () => ({ '--icon-color': paint }) } } });
  const options = adapt('icon', { props: {name: String, color: String, customStyle: String} });
  const writes = [];
  const owner = {
    ...options.methods,
    data: {...options.data, name: 'Check'},
    setData(patch) { writes.push(patch); Object.assign(this.data, patch); },
  };
  paint = '#cd3412';
  options.watch['name,color,customStyle,lynxIconRequest'].call(owner);
  assert.equal(owner.data.lynxIconFrame.color, '#cd3412');
  options.created.call(owner);
  await Promise.resolve();
  assert.equal(writes.length, 1);
  options.destroyed.call(owner);
});

test('a queued refresh cannot consume the pending work from a synchronous reattach', async () => {
  const { batchRefresh } = sourceModule('lynx-runtime/refresh.ts');
  const marks = [];
  const options = {};
  batchRefresh(options, 'refresh', () => { marks.push('refresh'); });
  const owner = { ...options.methods };
  owner.refresh();
  options.destroyed.call(owner);
  Promise.resolve().then(() => marks.push('reattached'));
  owner.refresh();
  await Promise.resolve();
  assert.deepEqual(marks, ['reattached', 'refresh']);
});
