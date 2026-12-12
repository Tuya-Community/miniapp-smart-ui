const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { sourceModule } = require('./helpers.cjs');

const { apply: applyTabs } = sourceModule('lynx-runtime/components/tabs.ts', {
  '../common/utils': { requestAnimationFrame() {}, nextTick: queueMicrotask },
  '../../common/utils': { nextTick: queueMicrotask },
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
    '../common/ty': { __esModule: true, default: { selectionVibrate() {} } },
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
  parent.owner.$emit = name => calls.push(name);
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
  parent.owner.$emit = () => {};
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

function namedTabs(active = 'A', names = ['A', 'B', 'C']) {
  const config = definition('tabs');
  const tab = definition('tab');
  const { owner } = mount(config, { active, inited: true, lazyRender: true, useBeforeChange: true });
  const events = [];
  owner.$emit = (type, detail) => events.push({ type, ...detail });
  function children(...names) {
    return names.map(name => {
      const child = mount(tab, { name, title: name }).owner;
      child.parent = owner;
      Object.defineProperty(child, 'index', { get: () => owner.children.indexOf(child) });
      return child;
    });
  }
  const linked = nodes => {
    owner.children = nodes;
    config.relation.relations.tab.linkChanged.call(owner);
  };
  linked(children(...names));
  return { config, owner, children, events, linked };
}

function selectionOf(owner) {
  return {
    title: owner.data.tabs[owner.data.currentIndex]?.title,
    displayed: owner.children.filter(child => child.data.active).map(child => [
      child.data.title, child.data.shouldRender, child.data.shouldShow,
    ]),
  };
}

test('a controlled selection is rendered by the first relation batch', async () => {
  const { owner } = namedTabs('B');
  await Promise.resolve();
  assert.deepEqual(selectionOf(owner), { title: 'B', displayed: [['B', true, true]] });
});

test('invalid active updates preserve the first batch selection before any pane was displayed', async () => {
  for (const initiallyEmpty of [false, true]) {
    for (const active of ['', 'missing', 0]) {
      const { config, owner, children, linked } = namedTabs('B', initiallyEmpty ? [] : ['A', 'B', 'C']);
      if (initiallyEmpty) {
        await Promise.resolve();
        linked(children('A', 'B', 'C'));
      }
      owner.data.active = active;
      config.props.active.observer.call(owner, active, 'B');
      await Promise.resolve();

      assert.equal(owner.data.active, active);
      assert.deepEqual(selectionOf(owner), { title: 'B', displayed: [['B', true, true]] });
    }
  }
});

test('a valid active update wins over the first relation batch selection', async () => {
  const { config, owner } = namedTabs('B');
  owner.data.active = 'C';
  config.props.active.observer.call(owner, 'C', 'B');
  await Promise.resolve();
  assert.deepEqual(selectionOf(owner), { title: 'C', displayed: [['C', true, true]] });
});

test('an unmatched first batch never activates the placeholder title on a later sync', async () => {
  const { config, owner, linked } = namedTabs('missing');
  owner.data.active = 'absent';
  config.props.active.observer.call(owner, 'absent', 'missing');
  await Promise.resolve();
  assert.deepEqual(selectionOf(owner).displayed, []);
  linked(owner.children);
  await Promise.resolve();
  assert.deepEqual(selectionOf(owner).displayed, []);
});

test('an unmatched active value reconciles reordered and replaced panes against the previous selection', async () => {
  for (const active of ['', 'missing', 0]) {
    for (const replace of [false, true]) {
      const { config, owner, children, linked } = await namedTabs();
      const [a, b, c] = owner.children;
      linked(replace ? children('B', 'A', 'C') : [b, a, c]);
      owner.data.active = active;
      config.props.active.observer.call(owner, active);
      assert.equal(owner.data.tabs[owner.data.currentIndex].title, 'A');
      assert.deepEqual(owner.children.map(child => child.data.active), [false, true, false]);
      assert.equal(owner.children[1].data.shouldShow, true);
    }
  }
});

test('approval during a reorder emits a single change for the clicked child', async () => {
  const { owner, events, linked } = await namedTabs();
  owner.onTap({ currentTarget: { dataset: { index: 1 } } });
  const [a, b, c] = owner.children;
  linked([b, a, c]);
  events[0].callback(true);
  await new Promise(setImmediate);
  assert.deepEqual(events.map(({ type, name, index }) => [type, name, index]), [
    ['before-change', 'B', 1], ['input', 'A', 1], ['change', 'A', 1],
    ['input', 'B', 0], ['change', 'B', 0], ['click', 'B', 0],
  ]);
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

test('fixed Tabs accepts native rounding without an extra layout pass', async () => {
  const { owner, frames, queries } = layoutFixture({
    tabs: [{}, {}, {}, {}, {}, {}], swipeThreshold: 5, currentIndex: 0, lynxViewportWidth: 0,
  });
  owner.requestTabsLayout(true);
  frames.shift()();
  queries.shift().done([{ width: 345 }]);
  await Promise.resolve();
  const tabs = [60.67, 60.67, 60.67, 61, 60.67, 60.67].map(width => ({ width, height: 32 }));
  queries.shift().done([tabs, { width: 16 }]);
  await Promise.resolve();
  assert.equal(owner.data.lineOffsetLeft, 22.335);
  assert.equal(frames.length, 0);
  assert.equal(queries.length, 0);
});

test('fixed Tabs waits once for the new width before positioning the line and scrolling', async () => {
  const { owner, writes, frames, queries } = layoutFixture({
    tabs: [{}, {}, {}, {}, {}, {}], swipeThreshold: 5, currentIndex: 1, lynxViewportWidth: 0,
  });
  owner.requestTabsLayout(true);
  frames.shift()();
  queries.shift().done([{ width: 345 }]);
  await Promise.resolve();
  const line = { width: 16 };
  const bars = [36.33, 38, 38.33, 38.67, 38.33, 38.33].map(width => ({ width, height: 47 }));
  queries.shift().done([bars, line]);
  await Promise.resolve();
  assert.deepEqual(writes, [{ lynxViewportWidth: 345 }]);
  assert.equal(frames.length, 1);

  frames.shift()();
  assert.deepEqual(queries[0].selectors, ['.smart-tab', '.smart-tabs__line']);
  const stable = [60.67, 60.67, 60.67, 61, 60.67, 60.67].map(width => ({ width, height: 32 }));
  queries.shift().done([stable, line]);
  await Promise.resolve();
  assert.equal(writes.filter(patch => 'lineOffsetLeft' in patch).length, 1);
  assert.ok(Math.abs(owner.data.lineOffsetLeft - 83.005) < 0.001);
  assert.ok(Math.abs(owner.data.scrollLeft + 81.495) < 0.001);
  assert.equal(frames.length, 0);
});

test('the new fixed width remains pending across a selection change and custom sizes can settle', async () => {
  const { owner, writes, frames, queries } = layoutFixture({
    tabs: [{}, {}, {}, {}, {}, {}], swipeThreshold: 5, currentIndex: 0, lynxViewportWidth: 0,
  });
  owner.requestTabsLayout(true);
  frames.shift()();
  queries.shift().done([{ width: 345 }]);
  await Promise.resolve();
  owner.data.currentIndex = 1;
  owner.requestTabsLayout(true);
  const line = { width: 16 };
  const custom = [45, 80, 40, 65, 62, 45].map(width => ({ width, height: 32 }));
  queries.shift().done([custom, line]);
  await Promise.resolve();
  assert.deepEqual(writes, [{ lynxViewportWidth: 345 }]);

  frames.shift()();
  queries.shift().done([custom, line, { width: 345 }]);
  await Promise.resolve();
  assert.deepEqual(writes, [{ lynxViewportWidth: 345 }]);
  assert.equal(frames.length, 1);

  frames.shift()();
  queries.shift().done([custom, line]);
  await Promise.resolve();
  assert.equal(owner.data.lineOffsetLeft, 77);
  assert.equal(owner.data.scrollLeft, -87.5);
  assert.equal(frames.length, 0);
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

test('geometry changes only reclaim scroll when the active tab would leave the viewport', async () => {
  const { owner, frames, queries } = layoutFixture({
    tabs: [{}, {}, {}, {}, {}], currentIndex: 2, ellipsis: false,
  });
  async function measure(firstWidth, requestScroll = false) {
    owner.requestTabsLayout(requestScroll);
    frames.shift()();
    const { selectors, done } = queries.shift();
    done(selectors.map(selector => {
      if (selector === '.smart-tab') return [firstWidth, 80, 80, 80, 80].map(width => ({ width, height: 30 }));
      return { width: selector === '.smart-tabs__line' ? 16 : 240 };
    }));
    await Promise.resolve();
  }
  await measure(80, true);
  assert.equal(owner.data.scrollLeft, 80);
  await measure(320);
  assert.equal(owner.data.lineOffsetLeft, 440);
  assert.equal(owner.data.scrollLeft, 320);
  owner.recordTabsScroll(5);
  await measure(320);
  assert.equal(owner.data.scrollLeft, 320);
});

test('missing line geometry does not prevent valid scrolling', async () => {
  const { owner, frames, queries } = layoutFixture({
    tabs: [{}, {}, {}, {}, {}], currentIndex: 4, ellipsis: false,
    lineOffsetLeft: 200, scrollLeft: 80,
  });
  owner.requestTabsLayout(true);
  frames.shift()();
  queries.shift().done([Array(5).fill({ width: 80, height: 30 }), null, { width: 240 }]);
  await Promise.resolve();
  assert.equal(owner.data.scrollLeft, 240);
  assert.equal(owner.data.lineOffsetLeft, 200);
});

test('a zero-width line gets another measurement after scrollable Tabs lay out', async () => {
  const { owner, frames, queries } = layoutFixture({ ellipsis: false, scrollLeft: 0, inited: false });
  const titles = [{ width: 80 }, { width: 80, height: 30 }];
  owner.requestTabsLayout(true);
  frames.shift()();
  queries.shift().done([titles, { width: 0 }, { width: 240 }]);
  await Promise.resolve();
  assert.equal(owner.data.inited, false);
  assert.equal(frames.length, 1);
  frames.shift()();
  queries.shift().done([titles, { width: 16 }, { width: 240 }]);
  await Promise.resolve();
  assert.equal(owner.data.inited, true);
  assert.equal(owner.data.lineOffsetLeft, 120);
  assert.equal(frames.length, 0);
});

test('missing scroll viewport does not prevent valid non-fixed line geometry', async () => {
  const { owner, frames, queries } = layoutFixture({ ellipsis: false });
  owner.requestTabsLayout(true);
  frames.shift()();
  queries.shift().done([[{ width: 80 }, { width: 80, height: 30 }], { width: 16 }, { width: 0 }]);
  await Promise.resolve();
  assert.equal(owner.data.lineOffsetLeft, 120);
  assert.equal(owner.data.inited, true);
});

test('a newer layout request does not discard animation after the first valid scroll', async () => {
  const { owner, frames, queries } = layoutFixture({ ellipsis: false });
  owner.requestTabsLayout(true);
  frames.shift()();
  queries.shift().done([[{ width: 80 }, { width: 80, height: 30 }], { width: 16 }, { width: 120 }]);
  await Promise.resolve();
  owner.requestTabsLayout();
  await Promise.resolve();
  assert.equal(owner.data.scrollWithAnimation, true);
});

test('an approval followed by a reorder delivers the approved child, not the prior index', async () => {
  const { owner, events, linked } = await namedTabs();
  owner.onTap({ currentTarget: { dataset: { index: 1 } } });
  events[0].callback(true);
  const [a, b, c] = owner.children;
  linked([b, a, c]);
  await new Promise(setImmediate);
  assert.deepEqual(events.filter(event => event.type === 'click').map(({ name, title }) => [name, title]), [['B', 'B']]);
});

test('removing the target, moving it to another parent, disabling it or rejecting approval emits no click', async () => {
  for (const scenario of ['remove', 'move', 'disable', 'reject', 'detach']) {
    const { config, owner, events, linked } = await namedTabs();
    owner.onTap({ currentTarget: { dataset: { index: 1 } } });
    const [a, b, c] = owner.children;
    if (scenario === 'remove') linked([a, c]);
    if (scenario === 'move') {
      b.parent = {};
      linked([a, c]);
    }
    if (scenario === 'disable') b.data.disabled = true;
    if (scenario === 'detach') config.destroyed.call(owner);
    events[0].callback(scenario !== 'reject');
    await new Promise(setImmediate);
    assert.deepEqual(events.map(event => event.type), ['before-change'], scenario);
  }
});

test('ordinary Tabs approval, selected clicks, direct clicks and disabled taps keep their event contracts', async () => {
  const { owner, events } = await namedTabs();
  const tap = index => owner.onTap({ currentTarget: { dataset: { index } } });
  tap(1);
  events[0].callback(true);
  await new Promise(setImmediate);
  assert.deepEqual(events.map(({ type, index, name }) => [type, index, name]), [
    ['before-change', 1, 'B'], ['input', 1, 'B'], ['change', 1, 'B'], ['click', 1, 'B'],
  ]);
  events.length = 0;
  tap(1);
  events[0].callback(true);
  await new Promise(setImmediate);
  assert.deepEqual(events.map(event => event.type), ['before-change', 'click']);
  events.length = 0;
  owner.data.useBeforeChange = false;
  tap(0);
  await new Promise(setImmediate);
  assert.deepEqual(events.map(event => event.type), ['input', 'change', 'click']);
  events.length = 0;
  owner.children[2].data.disabled = true;
  tap(2);
  await new Promise(setImmediate);
  assert.deepEqual(events.map(event => event.type), ['disabled']);
});

test('baseline layout reports the current width with the known repeated scroll target after manual scroll', async () => {
  const { owner, writes, frames, queries } = layoutFixture({
    tabs: Array.from({ length: 5 }, () => ({})), currentIndex: 2, ellipsis: false,
  });
  async function measure(widths, scroll = false) {
    owner.requestTabsLayout(scroll);
    frames.shift()();
    const { selectors, done } = queries.shift();
    done(selectors.map(selector => {
      if (selector === '.smart-tab') return widths.map(width => ({ width, height: 30 }));
      return { width: selector === '.smart-tabs__line' ? 16 : 240 };
    }));
    await Promise.resolve();
  }
  await measure([80, 80, 80, 80, 80], true);
  assert.equal(owner.data.scrollLeft, 80);
  owner.recordTabsScroll(0);
  writes.length = 0;
  await measure([40, 80, 160, 80, 80]);
  assert.equal(owner.data.cardWidth, 160);
  assert.equal(owner.data.scrollLeft, 80);
  assert.equal(writes.some(patch => Object.hasOwn(patch, 'scrollLeft')), false);
});

test('resizing a fixed Tabs viewport remeasures both title geometry and scroll', async () => {
  const { owner, frames, queries } = layoutFixture({
    tabs: Array.from({ length: 5 }, () => ({})), currentIndex: 2, lynxViewportWidth: 240,
  });
  async function feed(width, tabWidth) {
    await Promise.resolve();
    while (queries.length) {
      const { selectors, done } = queries.shift();
      done(selectors.map(selector => selector === '.smart-tab'
        ? Array.from({ length: 5 }, () => ({ width: tabWidth, height: 30 }))
        : { width: selector === '.smart-tabs__line' ? 16 : width }));
      await Promise.resolve();
    }
  }
  owner.requestTabsLayout(true);
  frames.shift()();
  await feed(240, 105.6);
  assert.ok(Math.abs(owner.data.scrollLeft - 144) < 0.001);
  owner.requestTabsLayout(true);
  frames.shift()();
  await feed(480, 211.2);
  assert.equal(owner.data.lynxViewportWidth, 480);
  assert.ok(Math.abs(owner.data.cardWidth - 211.2) < 0.001);
  assert.ok(Math.abs(owner.data.scrollLeft - 288) < 0.001);
});

test('an approved swipe skips disabled tabs and sends input and change without a click', async () => {
  const { owner, events } = await namedTabs();
  owner.data.swipeable = true;
  owner.children[1].data.disabled = true;
  Object.assign(owner, { swiping: true, direction: 'horizontal', deltaX: -90, offsetX: 90 });
  owner.onTouchEnd();
  events[0].callback(true);
  await new Promise(setImmediate);
  assert.deepEqual(events.map(({ type, index, name }) => [type, index, name]), [
    ['before-change', 2, 'C'], ['input', 2, 'C'], ['change', 2, 'C'],
  ]);
});

test('Tabs strictly distinguishes numeric and string names and selects the first duplicate', async () => {
  const { config, owner } = await namedTabs('0', ['X', 0, '0', '0', '']);
  assert.equal(owner.data.currentIndex, 2);
  config.props.active.observer.call(owner, 0, '0');
  assert.equal(owner.data.currentIndex, 1);
  config.props.active.observer.call(owner, 4, 0);
  assert.equal(owner.data.currentIndex, 4);
});

for (const [lazyRender, inactiveDestroy, animated, renderA, renderC, showInactive] of [
  [false, false, false, true, true, false],
  [false, false, true, true, true, true],
  [false, true, false, false, false, false],
  [false, true, true, false, false, true],
  [true, false, false, true, false, false],
  [true, false, true, true, false, true],
  [true, true, false, false, false, false],
  [true, true, true, false, false, true],
]) {
  const title = `pane render flags survive A to B (lazy=${lazyRender}, destroy=${inactiveDestroy}, animated=${animated})`;
  test(title, async () => {
    const { config, owner } = namedTabs();
    Object.assign(owner.data, { lazyRender, inactiveDestroy, animated });
    await Promise.resolve();
    owner.data.active = 'B';
    config.props.active.observer.call(owner, 'B', 'A');
    assert.deepEqual(owner.children.map(({data}) => [data.active, data.shouldRender, data.shouldShow]), [
      [false, renderA, showInactive], [true, true, true], [false, renderC, showInactive],
    ]);
  });
}
