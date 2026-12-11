const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sourceModule } = require('./helpers.cjs');

function setup() {
  let current = { '--host-color': 'day' };
  let listener;
  let reads = 0;
  const globals = {
    Behavior: lifecycle => lifecycle,
    ty: {
      getThemeInfo() { reads++; return current; },
      onThemeChange(callback) { listener = callback; },
      offThemeChange() { listener = undefined; },
    },
  };
  const refresh = sourceModule('lynx-runtime/refresh.ts', {}, globals);
  const palette = sourceModule('lynx-runtime/palette.ts', {
    './refresh': refresh,
    './palettes': { palettes: { light: { '--icon-color': 'palette' } } },
  }, globals);
  return {
    ...refresh,
    ...palette,
    reads: () => reads,
    setHost(color) {
      current = { '--host-color': color };
      listener?.();
    },
  };
}

test('consumers share palette work by provider chain and refresh after a provider or host change', () => {
  const runtime = setup();
  const options = {};
  runtime.configProvider(options);
  const update = provider => options.watch['theme,themeVars'].call(provider);
  const outer = { data: { themeVars: { iconColor: 'outer', loadingColor: 'loading' } }, getRelationNodes: () => [] };
  const inner = {
    data: { theme: 'light', themeVars: { iconColor: 'inner' } },
    getRelationNodes: relation => relation === '../config-provider/index' ? [outer] : [],
  };
  let nearest = inner;
  const first = { getRelationNodes: () => [nearest] };
  const second = { getRelationNodes: () => [inner] };
  let snapshot;
  const unsubscribe = runtime.subscribeHostTheme(() => { snapshot = runtime.themeVars(second); });

  const initial = runtime.themeVars(first);
  assert.equal(runtime.themeVars(second), initial);
  assert.equal(initial['--icon-color'], 'palette');
  assert.equal(initial['--loading-color'], 'loading');
  assert.equal(runtime.reads(), 1);

  outer.data.themeVars.loadingColor = 'updated';
  update(outer);
  const changed = runtime.themeVars(first);
  assert.equal(changed['--loading-color'], 'updated');
  assert.equal(runtime.themeVars(second), changed);
  assert.equal(runtime.reads(), 1);

  nearest = outer;
  assert.equal(runtime.themeVars(first)['--icon-color'], 'outer');
  assert.equal(runtime.themeVars(second)['--icon-color'], 'palette');

  runtime.setHost('night');
  assert.equal(snapshot['--host-color'], 'night');
  assert.equal(runtime.themeVars(second), snapshot);
  assert.equal(runtime.reads(), 2);

  unsubscribe();
  runtime.setHost('next');
  assert.equal(runtime.themeVars(first)['--host-color'], 'next');
  const again = runtime.subscribeHostTheme(() => {});
  assert.equal(runtime.themeVars(first)['--host-color'], 'next');
  again();
});

test('linking a theme consumer refreshes only the new consumer', () => {
  const { configProvider } = setup();
  const options = {};
  configProvider(options);
  const calls = [];
  const first = { refreshLynxIcon: () => calls.push('first') };
  const second = { refreshLynxIcon: () => calls.push('second') };
  const provider = { getRelationNodes: () => { throw new Error('Link should refresh only its target'); } };

  const relation = options.relation.relations['../icon/index'];
  relation.linked.call(provider, first);
  relation.linked.call(provider, second);
  assert.deepEqual(calls, ['first', 'second']);
});

test('provider updates refresh only their branch, including nested consumers', () => {
  const { configProvider, paletteConsumer } = setup();
  const options = {};
  configProvider(options);
  const callbacks = [];
  const outerIcon = { refreshLynxIcon: () => callbacks.push('outer') };
  const innerIcon = { refreshLynxIcon: () => callbacks.push('inner') };
  const inner = { getRelationNodes: relation => relation === '../icon/index' ? [innerIcon] : [] };
  const outer = { getRelationNodes: relation => {
    if (relation === './index') return [inner];
    return relation === '../icon/index' ? [outerIcon, innerIcon] : [];
  } };

  options.watch['theme,themeVars'].call(outer);
  assert.deepEqual(callbacks, ['outer', 'inner']);
  callbacks.length = 0;
  options.watch['theme,themeVars'].call(inner);
  assert.deepEqual(callbacks, ['inner']);

  callbacks.length = 0;
  const relation = options.relation.relations['../config-provider/index'];
  relation.linkChanged.call(inner);
  assert.deepEqual(callbacks, ['inner']);

  callbacks.length = 0;
  const consumer = {};
  paletteConsumer(consumer, 'refreshLynxIcon');
  consumer.relation.mixin.detached.call(innerIcon);
  consumer.relation.relations['../config-provider/index'].unlinked.call(innerIcon);
  options.watch['theme,themeVars'].call(outer);
  assert.deepEqual(callbacks, ['outer']);
});
