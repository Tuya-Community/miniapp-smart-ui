const { test } = require('node:test');
const assert = require('node:assert/strict');
const { adapterRuntime, model } = require('./helpers.cjs');

function image(tintColor, providers = []) {
  let listener;
  const vars = {};
  const host = {
    getThemeInfo: () => vars,
    onThemeChange: callback => {
      listener = callback;
    },
    offThemeChange: callback => {
      assert.equal(callback, listener);
      listener = null;
    },
  };
  const { adapt } = adapterRuntime({ globals: { ty: host } });
  const options = adapt('image', {
    props: {
      src: { type: String },
      tintColor: String,
    },
    methods: {},
  });
  const writes = [];
  const instance = {
    data: { ...options.data, src: 'https://example.com/icon.png?signature=a+b%2Fc', tintColor, loading: false },
    getRelationNodes: () => providers,
    setData(values) {
      writes.push(values);
      Object.assign(this.data, values);
    },
  };
  Object.assign(instance, options.methods);
  options.created.call(instance);
  return { instance, options, vars, writes, notify: () => listener(), hasListener: () => !!listener };
}

test('native tint resolves nested theme variables, refreshes on theme change and unregisters', async () => {
  const { instance, options, vars, notify, hasListener } = image(
    'var(--icon, var(--missing, black))'
  );
  await Promise.resolve();
  assert.equal(instance.data.lynxImageTint, 'black');
  vars['--icon'] = 'white';
  notify();
  await Promise.resolve();
  assert.equal(instance.data.lynxImageTint, 'white');
  assert.equal(instance.data.src, 'https://example.com/icon.png?signature=a+b%2Fc');
  options.destroyed.call(instance);
  assert.equal(hasListener(), false);
});

test('ConfigProvider custom colors and bitmap/SVG/no-tint transitions never retain old tint', async () => {
  const provider = { data: { themeVars: { customTint: '#123456' } } };
  const { instance, options } = image('var(--custom-tint)', [provider]);
  await Promise.resolve();
  assert.equal(instance.data.lynxImageTint, '#123456');
  instance.data.src = model.svgUri('<svg><path fill="#000"/></svg>');
  options.props.src.observer.call(instance);
  await Promise.resolve();
  assert.equal(instance.data.loading, true);
  assert.equal(instance.data.lynxImageTint, '');
  assert.match(instance.data.lynxImageSvg, /fill="#123456"/);
  instance.data.src = 'other.png';
  options.props.src.observer.call(instance);
  await Promise.resolve();
  assert.equal(instance.data.lynxImageTint, '#123456');
  assert.equal(instance.data.lynxImageSvg, '');
  instance.data.tintColor = '';
  options.props.tintColor.observer.call(instance);
  await Promise.resolve();
  assert.equal(instance.data.lynxImageTint, '');
  assert.equal(instance.data.lynxImageSvg, '');
  options.destroyed.call(instance);
});

test('Image coalesces source and tint and cancels queued work on detach', async () => {
  const { instance, options, writes, notify } = image('');
  instance.data.src = '/assets/local.png';
  instance.data.tintColor = '#203040';
  options.props.src.observer.call(instance);
  options.props.tintColor.observer.call(instance);
  await Promise.resolve();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].loading, true);
  assert.equal(writes[0].error, false);
  assert.equal(writes[0].lynxBitmapSrc, '/assets/local.png');
  assert.equal(writes[0].lynxImageTint, '#203040');

  notify();
  options.props.tintColor.observer.call(instance);
  await Promise.resolve();
  assert.equal(writes.length, 1);
  instance.data.tintColor = '#404040';
  options.props.tintColor.observer.call(instance);
  options.destroyed.call(instance);
  await Promise.resolve();
  assert.equal(writes.length, 1);
});

for (const first of ['src', 'tintColor']) {
  test('Image replaces source and tint together when ' + first + ' arrives first',
    { todo: first === 'src' ? 'Source observer publishes before tint is known' : false }, async () => {
      const { instance, options, writes } = image('#aabbcc');
      await Promise.resolve();
      writes.length = 0;
      const next = { src: '/assets/new.png', tintColor: '#2244aa' };
      for (const key of [first, first === 'src' ? 'tintColor' : 'src']) {
        instance.data[key] = next[key];
        options.props[key].observer.call(instance);
      }
      await Promise.resolve();
      assert.deepEqual(writes.map(patch => [patch.lynxBitmapSrc, patch.lynxImageTint, patch.loading]),
        [['/assets/new.png', '#2244aa', true]]);
    });
}

test('Image first source uses the local tint when the provider links in the mount batch',
  { todo: 'Source observer publishes before the provider links' }, async () => {
    const providers = [];
    const { instance, options, writes, vars } = image('var(--brand)', providers);
    vars['--brand'] = '#112233';
    instance.data.src = '/assets/local.png';
    options.props.src.observer.call(instance);
    providers.push({ data: { themeVars: { brand: '#556677' } } });
    options.relation.relations['../config-provider/index'].linked.call(instance);
    await Promise.resolve();
    assert.deepEqual(writes.map(patch => [patch.lynxBitmapSrc, patch.lynxImageTint]),
      [['/assets/local.png', '#556677']]);
  });
