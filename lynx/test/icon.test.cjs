const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sourceModule, model } = require('./helpers.cjs');

function icon(data) {
  let themeListener;
  const hostColors = { '--icon-color': '#123456' };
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
    './icons': { icons: {} },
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
    data,
    getRelationNodes: () => providers,
    setData(value) {
      writes.push(value);
      Object.assign(data, value);
    },
    ...options.methods,
  };
  options.created.call(instance);
  return {
    writes,
    change(props) {
      Object.assign(data, props);
      for (const key of Object.keys(props)) options.props[key].observer.call(instance);
    },
    setTheme(value) {
      hostColors['--icon-color'] = value;
      themeListener();
    },
    linkProvider(value) {
      providers.push({ data: { themeVars: { iconColor: value } } });
      options.relation.relations['../config-provider/index'].linked.call(instance);
    },
    destroy: () => options.destroyed.call(instance),
  };
}

test('Icon sends one native update for simultaneous props and skips an unchanged drawing', async () => {
  const comp = icon({ name: 'M0 0 L1 1 Z', color: '#000000' });
  comp.change({ name: 'M0 0 L2 2 Z', color: '#abcdef', customStyle: 'width:30px' });
  await Promise.resolve();
  assert.equal(comp.writes.length, 1);
  assert.match(comp.writes[0].lynxIconSvg, /d="M0 0 L2 2 Z" fill="#abcdef"/);

  comp.change({ customStyle: 'width:40px' });
  await Promise.resolve();
  assert.equal(comp.writes.length, 1);
});

test('Icon refreshes its default color on host and provider theme updates', async () => {
  const comp = icon({ name: 'M0 0 L1 1 Z' });
  await Promise.resolve();
  comp.setTheme('#fedcba');
  await Promise.resolve();
  comp.linkProvider('#226688');
  await Promise.resolve();
  assert.deepEqual(comp.writes.map(value => value.lynxIconSvg.match(/fill="([^"]+)"/)[1]), [
    '#123456', '#fedcba', '#226688',
  ]);
});

test('Icon cancels pending native work when destroyed', async () => {
  const comp = icon({ name: 'M0 0 L1 1 Z' });
  comp.destroy();
  await Promise.resolve();
  assert.deepEqual(comp.writes, []);
});
