const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { sourceModule } = require('./helpers.cjs');

const { apply: applyTabs } = sourceModule('lynx-runtime/components/tabs.ts', {
  '../common/utils': { requestAnimationFrame() {}, nextTick: queueMicrotask },
});

function definition(name, utilities = {}) {
  let options;
  const module = { exports: {} };
  const dependencies = {
    '../common/component': { SmartComponent(config, kind) {
      if (kind === 'tabs') applyTabs(config);
      options = config;
    } },
    '../common/relation': {
      useChildren: (child, effect) => ({ relations: { [child]: { linked: effect, linkChanged: effect, unlinked: effect } } }),
      useParent: () => ({}),
    },
    '../common/iphone-duo': { isIPhoneDuo: () => false },
    '../common/utils': {
      groupSetData: (_parent, callback) => callback(),
      nextTick: queueMicrotask,
      requestAnimationFrame() {},
      ...utilities,
    },
    '../common/validator': { isDef: value => value != null },
    '../common/ty': { default: { selectionVibrate() {} } },
    '../mixins/touch': { touch: {} },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../lib', name, 'index.js'), 'utf8'), {
    module,
    exports: module.exports,
    require(request) {
      assert(request in dependencies, request);
      return dependencies[request];
    },
  });
  return options;
}

function mount(config, data = {}) {
  const writes = [];
  const owner = {
    ...config.methods,
    data: { ...config.data, ...data },
    setData(patch, complete) {
      Object.assign(this.data, patch);
      writes.push({ ...patch });
      complete?.();
    },
    setView(patch) {
      const changed = Object.fromEntries(Object.entries(patch).filter(([key, value]) => value !== this.data[key]));
      if (Object.keys(changed).length) this.setData(changed);
    },
  };
  return { owner, writes };
}

test('a relation burst publishes its final title list once and keeps inactive writes ahead of activation', async () => {
  const config = definition('tabs');
  const parent = mount(config, { active: 'second', swipeThreshold: 1, inited: true, ellipsis: true, lazyRender: true });
  const calls = [];
  const tab = definition('tab');
  const first = mount(tab, { name: '', title: 'First', active: true });
  const second = mount(tab, { name: 'second', title: 'Second' });
  for (const child of [first, second]) {
    const write = child.owner.setData;
    child.owner.setData = function (patch) { calls.push(this.data.title); write.call(this, patch); };
  }
  let children = [first.owner];
  let reads = 0;
  Object.defineProperty(parent.owner, 'children', { get() { reads++; return children; } });
  parent.owner.trigger = name => calls.push(name);
  const callbacks = config.relation.relations.tab;
  callbacks.linked.call(parent.owner);
  children = [first.owner, second.owner];
  callbacks.linkChanged.call(parent.owner);
  assert.equal(parent.writes.length, 0);
  await Promise.resolve();
  assert.equal(reads, 1);
  assert.deepEqual(Array.from(parent.owner.data.tabs, child => child.title), ['First', 'Second']);
  assert.equal(parent.owner.data.scrollable, true);
  assert.equal(parent.owner.data.currentIndex, 1);
  await Promise.resolve();
  assert.deepEqual(calls, ['First', 'Second', 'input', 'change']);
  callbacks.linked.call(parent.owner);
  await Promise.resolve();
  assert.equal(first.writes.length, 1);
  assert.equal(second.writes.length, 1);
});

test('an explicit active update drains pending relations and preserves numeric zero', async () => {
  const config = definition('tabs');
  const parent = mount(config, { active: 'second', currentIndex: 1, lazyRender: true });
  const tab = definition('tab');
  const first = mount(tab, { name: '', title: 'First' });
  const second = mount(tab, { name: 'second', title: 'Second', active: true });
  parent.owner.children = [first.owner, second.owner];
  parent.owner.trigger = () => {};
  config.relation.relations.tab.linked.call(parent.owner);
  parent.owner.data.active = 0;
  config.props.active.observer.call(parent.owner, 0);
  await Promise.resolve();
  assert.equal(parent.owner.data.currentIndex, 0);
  assert.equal(first.owner.data.shouldShow, true);
  assert.equal(parent.writes.filter(patch => patch.tabs).length, 1);
});

test('an approved tap follows the child through reorder and skips a removed child', async () => {
  const config = definition('tabs');
  const parent = mount(config);
  const first = { data: { disabled: false } };
  const second = { data: { disabled: false } };
  parent.owner.children = [first, second];
  const approved = [];
  parent.owner.setApprovedTab = index => approved.push(index);
  let confirm;
  parent.owner.onBeforeChange = () => new Promise(resolve => { confirm = resolve; });
  parent.owner.onTap({ currentTarget: { dataset: { index: 1 } } });
  parent.owner.children = [second, first];
  confirm();
  await Promise.resolve();
  assert.deepEqual(approved, [0]);
  parent.owner.onTap({ currentTarget: { dataset: { index: 0 } } });
  parent.owner.children = [first];
  confirm();
  await Promise.resolve();
  assert.deepEqual(approved, [0]);
});

test('detaching a Tabs instance cancels its pending relation update', async () => {
  const config = definition('tabs');
  const parent = mount(config);
  config.relation.relations.tab.linked.call(parent.owner);
  config.destroyed.call(parent.owner);
  await Promise.resolve();
  assert.deepEqual(parent.writes, []);
});

function layoutFixture(data) {
  const frames = [];
  const queries = [];
  const selected = [];
  const config = {};
  const { applyTabsLayout } = sourceModule('lynx-runtime/tabs-layout.ts', {
    '../common/utils': { requestAnimationFrame: callback => frames.push(callback), nextTick: queueMicrotask },
  }, {
    wx: {
      createSelectorQuery() {
        const query = {
          in: () => query,
          select(selector) { selected.push(selector); return query; },
          selectAll(selector) { selected.push(selector); return query; },
          boundingClientRect() { return query; },
          exec(callback) { queries.push({ selectors: selected.splice(0), done: callback }); },
        };
        return query;
      },
    },
  });
  applyTabsLayout(config);
  return {
    ...mount(config, { tabs: [{}, {}], ellipsis: true, scrollable: true, type: 'line',
      currentIndex: 1, skipTransition: false, ...data }),
    frames,
    queries,
    destroy: config.destroyed,
  };
}

test('fixed Tabs measure the viewport once and reuse the results for the line and scrolling', async () => {
  const { owner, writes, frames, queries } = layoutFixture({ lynxViewportWidth: 0 });
  owner.requestTabsLayout();
  owner.requestTabsLayout(true);
  assert.equal(frames.length, 1);
  frames.shift()();
  assert.deepEqual(queries[0].selectors, ['.smart-tabs__scroll']);
  queries.shift().done([{ width: 240 }]);
  await Promise.resolve();
  assert.deepEqual(queries[0].selectors, ['.smart-tab', '.smart-tabs__line']);
  queries.shift().done([[{ width: 80 }, { width: 80, height: 30 }], { width: 16 }]);
  await Promise.resolve();
  assert.equal(owner.data.lineOffsetLeft, 112);
  assert.equal(owner.data.scrollLeft, 0);
  assert.equal(writes[0].lynxViewportWidth, 240);
  assert.equal(writes[1].lineOffsetLeft, 112);
  assert.equal(writes[1].scrollLeft, 0);
  assert.equal(queries.length, 0);
});

test('a stale or detached layout cannot overwrite newer Tabs geometry', async () => {
  const { owner, writes, frames, queries, destroy } = layoutFixture({ lynxViewportWidth: 240 });
  owner.requestTabsLayout(true);
  frames.shift()();
  owner.data.currentIndex = 0;
  owner.requestTabsLayout(true);
  queries.shift().done([[{ width: 80 }, { width: 80, height: 30 }], { width: 16 }, { width: 240 }]);
  await Promise.resolve();
  assert.equal(writes.length, 0);
  frames.shift()();
  destroy.call(owner);
  queries.shift().done([[{ width: 80, height: 30 }, { width: 80 }], { width: 16 }, { width: 240 }]);
  await Promise.resolve();
  assert.equal(writes.length, 0);
});
