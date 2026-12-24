const { test } = require('node:test');
const assert = require('node:assert/strict');
const { adapterRuntime, sourceModule } = require('./helpers.cjs');

const known = process.env.SVG_GATE_KNOWN !== '1';

function drawingOwner(kind) {
  const options = adapterRuntime({
    globals: { ty: { getThemeInfo: () => ({ '--brand': '#123456' }) } },
  }).adapt(kind, {
    data: {},
    props: kind === 'icon'
      ? { name: String, color: String, customStyle: String }
      : { icon: String, iconColor: String, iconPrefix: String, dot: Boolean, badge: null, info: null, useSlot: Boolean },
  });
  const props = kind === 'icon'
    ? { name: 'Check', color: 'var(--brand, #abadab)' }
    : { icon: 'Check', iconColor: 'var(--brand, #abadab)', iconPrefix: 'smart-icon' };
  const writes = [];
  const providers = [];
  const owner = {
    ...options.methods,
    data: { ...options.data, ...props },
    getRelationNodes: () => providers,
    setData(patch) {
      for (const [key, value] of Object.entries(patch)) {
        if (['lynxIconTint', 'lynxIconFrame', 'lynxInlineIconTint', 'lynxGridIconFrame'].includes(key) && value) {
          writes.push(value.value ?? value.color);
        }
      }
      Object.assign(this.data, patch);
    },
    setView(patch) { this.setData(patch); },
  };
  return {
    writes,
    init() {
      for (const key of Object.keys(props)) options.props[key]?.observer?.call(owner);
      options.created.call(owner);
    },
    link() {
      providers.push({ data: { themeVars: { brand: '#aa2211' } } });
      options.relation.relations['../config-provider/index'].linked.call(owner);
    },
    destroy() { options.destroyed?.call(owner); },
  };
}

for (const kind of ['icon', 'grid-item']) {
  test('L01 ' + kind + ' publishes the scoped color for synchronous linking', async () => {
    const comp = drawingOwner(kind);
    try {
      comp.init();
      comp.link();
      await Promise.resolve();
      assert.deepEqual(comp.writes, ['#aa2211']);
    } finally {
      comp.destroy();
    }
  });

  test('L02 ' + kind + ' settles to the scoped color after late linking without duplicate writes', async () => {
    const comp = drawingOwner(kind);
    try {
      comp.init();
      await Promise.resolve();
      comp.link();
      await Promise.resolve();
      assert.equal(comp.writes.at(-1), '#aa2211');
      const n = comp.writes.length;
      await Promise.resolve();
      assert.equal(comp.writes.length, n);
    } finally {
      comp.destroy();
    }
  });

  test('K05 ' + kind + ' publishes only scoped color on late link [baseline publishes host color before relation]', { skip: known }, async () => {
    const comp = drawingOwner(kind);
    try {
      comp.init();
      await Promise.resolve();
      comp.link();
      await Promise.resolve();
      assert.deepEqual(comp.writes, ['#aa2211']);
    } finally {
      comp.destroy();
    }
  });
}

test('L03 the bitmap route preserves signed and base64 URLs verbatim, and leaves unknown names empty', () => {
  const { iconVisual } = sourceModule('lynx-runtime/icon-visual.ts');
  for (const src of ['/signed.png?x=a+b%2Fc', 'data:image/svg+xml;base64,PHN2Zz4=']) {
    const drawing = iconVisual(src, '#aa2211');
    assert.equal(drawing.src, src);
    assert.equal(drawing.svg, '');
  }
  const missing = iconVisual('not-an-icon', '#aa2211');
  assert.equal(missing.src, '');
  assert.equal(missing.svg, '');
});

test('L04 Icon and GridItem default data does not retain a full host palette', () => {
  const host = { getThemeInfo: () => ({
    '--icon-color': '#112233',
    ...Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['--unused-' + i, '#abcdef'])),
  }) };
  const { adapt } = adapterRuntime({ globals: { ty: host } });
  for (const [kind, budget] of [['icon', 64], ['grid-item', 115]]) {
    const options = adapt(kind, { data: {}, props: {} });
    const encoded = JSON.stringify(options.data);
    assert.ok(!encoded.includes('--unused'), kind);
    assert.ok(Buffer.byteLength(encoded) <= budget, kind + ' ' + encoded);
  }
});
