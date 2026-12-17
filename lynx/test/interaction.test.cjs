const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sourceModule, adapterRuntime } = require('./helpers.cjs');
function component(options, data = {}) {
  const instance = {
    data,
    events: [],
    setData(value, callback) {
      Object.assign(this.data, value);
      callback?.();
    },
    $emit(...event) {
      this.events.push(event);
    },
  };
  for (const [name, fn] of Object.entries(options.methods || {}))
    instance[name] = fn.bind(instance);
  return instance;
}
const event = (x, y = 0, id = 1) => ({
  touches: [{ identifier: id, clientX: x, clientY: y }],
  currentTarget: { dataset: {} },
});
function slider(getRect, pageLifetimes) {
  const options = adapterRuntime({ getRect }).adapt('slider', {
    pageLifetimes,
    props: {},
    methods: {
      calcOffset() {
        return '0%';
      },
      getScope() {
        return this.data.max - this.data.min;
      },
      getRange() {
        return this.getScope();
      },
      isRange(value) {
        return Array.isArray(value);
      },
      updateValue(value, end, drag) {
        this.value = Array.isArray(value) ? value.map(v => this.format(v)) : this.format(value);
        if (end) this.$emit('change', this.value);
        if (drag) this.$emit('drag', { value: this.value });
      },
    },
  });
  const comp = component(options, { min: 10, max: 110, step: 5, disabled: false, vertical: false });
  comp.value = 10;
  return { comp, options };
}
test('range slider buffers movement until asynchronous geometry arrives', async () => {
  let resolve;
  const { comp } = slider(
    () =>
      new Promise(r => {
        resolve = r;
      })
  );
  comp.onTouchStart(event(0));
  comp.onTouchMove(event(35));
  assert.equal(comp.value, 10);
  resolve({ left: 0, top: 0, width: 100, height: 100 });
  await Promise.resolve();
  assert.equal(comp.value, 45);
  comp.onTouchEnd({ changedTouches: [{ identifier: 1, clientX: 40 }] });
  assert.equal(comp.events.find(e => e[0] === 'change')[1], 50);
  assert.equal(comp.events.filter(e => e[0] === 'drag-end').length, 1);
});
test('slider ignores secondary-finger end and late geometry after cancellation', async () => {
  let resolve;
  const { comp } = slider(
    () =>
      new Promise(r => {
        resolve = r;
      })
  );
  comp.onTouchStart(event(0));
  comp.onTouchMove(event(30));
  comp.onTouchEnd({ changedTouches: [{ identifier: 2, clientX: 40 }] });
  assert.ok(comp._lynxDrag);
  comp.onLynxCancel();
  resolve({ width: 100, height: 100 });
  await Promise.resolve();
  assert.equal(comp.value, 10);
  assert.equal(comp.events.filter(e => e[0] === 'change').length, 0);
});
test('slider has no ghost updates after detach and no NaN for zero-width track', async () => {
  const { comp, options } = slider(() => Promise.resolve({ left: 0, width: 0, height: 0 }));
  comp.onTouchStart(event(0));
  comp.onTouchMove(event(30));
  options.destroyed.call(comp);
  await Promise.resolve();
  assert.equal(comp.value, 10);
  assert.equal(comp.events.filter(e => e[0] === 'change').length, 0);
});
test('picker preserves disabled options and change payload on drag and cancel', () => {
  const options = adapterRuntime().adapt('picker-column', {
    props: {},
    methods: {
      updateCurrentIndex() {},
      updateVisibleOptions() {},
      setIndex() {},
      animationIndexChange() {},
      activeIndexChange() {},
      animationStart() {
        this.$emit('animation-start');
      },
      animationEnd() {
        this.$emit('animation-end');
      },
      vibrateShort() {},
    },
  });
  const comp = component(options, {
    options: ['A', { text: 'B', disabled: true }, 'C'],
    itemHeight: 44,
    visibleItemCount: 5,
    valueKey: 'text',
    currentIndex: 0,
    animationIndex: 0,
    loop: false,
  });
  comp.onLynxStart(event(0, 100));
  comp.onLynxMove(event(0, 55));
  comp.onLynxCancel();
  assert.equal(comp.data.currentIndex, 0);
  assert.equal(comp.data.lynxDragging, false, "cancellation must leave no dragging state");
  assert.equal(comp.events.filter(e => e[0] === 'change').length, 0);
  comp.onLynxTap({ currentTarget: { dataset: { virtual: 1 } } });
  assert.equal(comp.data.currentIndex, 0);
  assert.equal(comp.events.filter(e => e[0] === 'change').length, 0);
  comp.onLynxTap({ currentTarget: { dataset: { virtual: 2 } } });
  assert.equal(comp.data.currentIndex, 2);
  assert.equal(comp.events.find(e => e[0] === 'change')[1], 2);
});
test('Picker mounts without measuring its explicitly sized columns', () => {
  let measurements = 0;
  const options = adapterRuntime({ getRect: () => { measurements++; return new Promise(() => {}); } }).adapt('picker', {
    props: {},
    methods: {},
  });
  const comp = component(options, { ...options.data });
  options.mounted?.call(comp);
  assert.equal(measurements, 0);
});

test('small picker moves use one position update and retain the same visible row window', () => {
  const options = adapterRuntime().adapt('picker-column', {
    props: {}, methods: { animationStart() {}, animationEnd() {}, vibrateShort() {} },
  });
  const comp = component(options, {
    options: Array.from({ length: 60 }, (_, i) => String(i)),
    itemHeight: 44, visibleItemCount: 5, valueKey: 'text',
    currentIndex: 10, animationIndex: 10, loop: true,
  });
  comp.refreshLynxRows();
  comp.onLynxStart(event(0, 200));
  const updates = [];
  const setData = comp.setData;
  comp.setData = function (patch) { updates.push(patch); setData.call(this, patch); };
  for (let i = 1; i <= 120; i++) comp.onLynxMove(event(0, 200 - i / 10));
  assert.equal(comp.data.animationIndex, 10 + 12 / 44);
  assert.ok(updates.length <= 120, `${updates.length} bridge writes for 120 moves`);
  assert.equal(updates.filter(p => p.lynxRows).length, 0, 'no row window changed');
  comp.onLynxCancel();
  assert.equal(comp.data.animationIndex, 10);
  options.destroyed.call(comp);
  const count = updates.length;
  comp.refreshLynxRows();
  assert.equal(updates.length, count, 'detached picker must not paint');
});
test('picker window changes, cyclic positions and theme/style invalidation preserve row geometry', async () => {
  const options = adapterRuntime().adapt('picker-column', { props: {}, methods: {} });
  const comp = component(options, {
    options: ['A', 'B', 'C'], itemHeight: 44, visibleItemCount: 5,
    valueKey: 'text', currentIndex: 0, animationIndex: 0, loop: true,
  });
  for (const [position, first, offset] of [
    [-6.8, -11, -96.8],
    [-0.6, -5, -105.6],
    [0, -4, -88],
    [2.7, -1, -74.8],
    [30.2, 26, -96.8],
  ]) {
    comp.refreshLynxRows({ animationIndex: position });
    assert.deepEqual(Array.from(comp.data.lynxRows, row => row.virtual),
      Array.from({ length: 9 }, (_, i) => first + i));
    assert.ok(Math.abs(comp.data.lynxOffset - offset) < 1e-9);
    assert.equal(comp.data.lynxRows[0].text, ['A', 'B', 'C'][((first % 3) + 3) % 3]);
  }
  comp.data.fontStyle = 'color: red; font-weight: 400';
  comp.data.activeStyle = 'color: blue; font-weight: 600';
  comp.refreshLynxRows();
  assert.ok(comp.data.lynxRows.filter(r => r.selected).every(r => r.textColor === 'blue' && r.textWeight === '600'));
  assert.ok(comp.data.lynxRows.filter(r => !r.selected).every(r => r.textColor === 'red' && r.textWeight === '400'));
  const rows = comp.data.lynxRows;
  comp.refreshLynxPickerTheme();
  await Promise.resolve();
  assert.equal(comp.data.lynxRows, rows, 'unchanged theme keeps the rendered row window');
  comp.data.loop = false;
  comp.refreshLynxRows({ animationIndex: 0 });
  assert.equal(comp.data.lynxRows[0].virtual, 0);
  assert.equal(comp.data.lynxOffset, 88);
  comp.data.options = [];
  comp.refreshLynxRows();
  assert.equal(comp.data.lynxRows.length, 0);
  assert.equal(comp.data.lynxOffset, 0);
});
test('normal slider preserves change/end contracts, reverse and fractional steps', async () => {
  const options = adapterRuntime().adapt('normal-slider', {
    props: { value: Number, disable: Boolean }, methods: {},
  });
  assert.equal(options.props.disable, Boolean);
  const comp = component(options, {
    min: 10,
    max: 20,
    value: 10,
    step: 0.2,
    reverse: true,
    enableTouch: true,
  });
  const patches = [];
  const setData = comp.setData;
  comp.setData = function (patch) {
    patches.push(patch);
    setData.call(this, patch);
    if ('value' in patch) options.props.value.observer.call(this);
  };
  comp.refreshNormal();
  patches.length = 0;
  comp.onNormalStart(event(50));
  await Promise.resolve();
  assert.equal(comp.data.normalValue, 15);
  comp.onNormalEnd({ changedTouches: [{ identifier: 1, clientX: 20 }] });
  assert.equal(comp.events.find(e => e[0] === 'end')[1].value, 18);
  comp.onNormalStart(event(50));
  await Promise.resolve();
  comp.onNormalCancel();
  assert.equal(comp.events.at(-1)[0], 'cancel');
  assert.equal(comp.data.normalValue, 18);
  assert.deepEqual(patches.map(({ value, normalValue }) => [value, normalValue]),
    [[15, 15], [18, 18], [15, 15], [18, 18]]);
  assert.deepEqual(Array.from(comp.events, ([event]) => event),
    ['start', 'change', 'change', 'end', 'start', 'change', 'change', 'cancel']);
  comp.data.value = 17;
  options.props.value.observer.call(comp);
  assert.equal(comp.data.normalValue, 17);
});
test('page hide cancels active gestures and invalidates pending measurements', () => {
  const { comp, options } = slider(undefined, { hide() { this.$emit('hidden'); } });
  comp.onTouchStart(event(0));
  options.pageLifetimes.hide.call(comp);
  assert.equal(comp.events.filter(([name]) => name === 'hidden').length, 1);
  assert.equal(comp._lynxDrag, null);
  assert.ok(comp._lynxGeneration > 1);
});
test('NormalSlider preserves the original property observer and detach hook', () => {
  const calls = [];
  const options = adapterRuntime().adapt('normal-slider', {
    props: { value: { type: Number, observer: 'originalObserver' } },
    methods: { originalObserver(value) { calls.push(value); } },
    destroyed() { calls.push('original detach'); },
  });
  const comp = component(options, { value: 10, min: 0, max: 20, step: 1 });
  options.props.value.observer.call(comp, 10);
  assert.equal(comp.data.normalValue, 10);
  options.destroyed.call(comp);
  assert.deepEqual(calls, [10, 'original detach']);
  assert.equal(comp._normalDisposed, true);
});

function fakeTimers() {
  let id = 0;
  const jobs = new Map();
  return {
    setTimeout: fn => {
      jobs.set(++id, fn);
      return id;
    },
    clearTimeout: key => jobs.delete(key),
    flush() {
      for (let count = 0; jobs.size && count < 20; count++) {
        const tasks = [...jobs];
        jobs.clear();
        tasks.forEach(([, fn]) => fn());
      }
    },
    get size() {
      return jobs.size;
    },
  };
}
test('initial hidden transition never starts a leave animation or mounts toast content', () => {
  const clock = fakeTimers();
  const transition = sourceModule('mixins/transition.ts', {
    '../lynx-runtime/layers': { holdNative() {}, releaseNative() {} },
  }, { Behavior: value => value, ...clock });
  const behavior = transition.transition(true);
  const comp = component(behavior, { ...behavior.data, show: false, name: 'fade', duration: 300 });
  comp.observeShow(false, undefined);
  assert.equal(comp.data.inited, false);
  assert.equal(comp.data.display, false);
  assert.equal(clock.size, 0);
  assert.equal(comp.events.length, 0);
  comp.observeShow(true, false);
  clock.flush();
  assert.equal(comp.data.display, true);
  comp.observeShow(false, true);
  clock.flush();
  assert.equal(comp.data.display, false);
});
test('rapid popup open/close releases mask and emits only the final completion', () => {
  const locks = [];
  const clock = fakeTimers();
  const transition = sourceModule(
    'mixins/transition.ts',
    {
      '../lynx-runtime/layers': {
        holdNative: () => locks.push(true),
        releaseNative: () => locks.push(false),
      },
    },
    { Behavior: value => value, ...clock }
  );
  const behavior = transition.transition(false);
  const comp = component(behavior, {
    show: false,
    name: 'fade',
    duration: 300,
    nativeDisabled: true,
  });
  comp.observeShow(true, false);
  comp.observeShow(false, true);
  clock.flush();
  assert.equal(comp.data.display, false);
  assert.equal(comp.data.isShowed, false);
  assert.equal(comp.data.animating, false);
  assert.equal(comp.events.filter(e => e[0] === 'after-enter').length, 0);
  assert.equal(comp.events.filter(e => e[0] === 'after-leave').length, 1);
  assert.equal(locks.at(-1), false);
});
test('popup detach cancels all transition timers and native locks', () => {
  const clock = fakeTimers();
  let releases = 0;
  const transition = sourceModule(
    'mixins/transition.ts',
    {
      '../lynx-runtime/layers': {
        holdNative() {},
        releaseNative() {
          releases++;
        },
      },
    },
    { Behavior: value => value, ...clock }
  );
  const behavior = transition.transition(false);
  const comp = component(behavior, {
    show: true,
    name: 'fade',
    duration: 300,
    nativeDisabled: true,
  });
  comp.observeShow(true, false);
  behavior.detached.call(comp);
  clock.flush();
  assert.equal(clock.size, 0);
  assert.equal(releases, 1);
  assert.equal(comp.events.filter(e => e[0].startsWith('after')).length, 0);
});

test('page hide cancels overlay timers; background show changes do not acquire native locks', () => {
  const clock = fakeTimers();
  const locks = [];
  const transition = sourceModule(
    'mixins/transition.ts',
    {
      '../lynx-runtime/layers': {
        holdNative: () => locks.push(true),
        releaseNative: () => locks.push(false),
      },
    },
    { Behavior: value => value, ...clock }
  );
  const behavior = transition.transition(false);
  const comp = component(behavior, {
    show: true,
    name: 'fade',
    duration: 300,
    nativeDisabled: true,
  });
  comp.observeShow(true, false);
  behavior.pageLifetimes.hide.call(comp);
  clock.flush();
  assert.equal(comp.data.animating, false);
  assert.equal(clock.size, 0);
  assert.equal(comp.events.filter(e => e[0].startsWith('after')).length, 0);
  comp.observeShow(true, false);
  behavior.properties.nativeDisabled.observer.call(comp, true);
  assert.equal(locks.at(-1), false);
  behavior.pageLifetimes.show.call(comp);
  assert.equal(locks.at(-1), true);
});

test('transition waits for the initial render acknowledgement before changing animation frames', () => {
  const clock = fakeTimers();
  const transition = sourceModule('mixins/transition.ts', {
    '../lynx-runtime/layers': { holdNative() {}, releaseNative() {} },
  }, { Behavior: value => value, ...clock });
  const behavior = transition.transition(false);
  const comp = component(behavior, { ...behavior.data, show: true, name: 'bottom', duration: 300 });
  const acknowledgements = [];
  comp.setData = function(value, callback) { Object.assign(this.data, value); if (callback) acknowledgements.push(callback); };
  comp.observeShow(true, false);
  assert.equal(clock.size, 0, 'enter-to must not be queued before the native initial frame is acknowledged');
  assert.equal(acknowledgements.length, 1);
  acknowledgements[0]();
  clock.flush();
  assert.equal(comp.data.animating, false);
  assert.match(comp.data.classes, /bottom-enter-to/);
});


test('late initial-render acknowledgement cannot revive a closed or detached transition', () => {
  for (const action of ['close', 'detach', 'hide']) {
    const clock = fakeTimers();
    const transition = sourceModule('mixins/transition.ts', {
      '../lynx-runtime/layers': { holdNative() {}, releaseNative() {} },
    }, { Behavior: value => value, ...clock });
    const behavior = transition.transition(false);
    const comp = component(behavior, { ...behavior.data, show: true, name: 'bottom', duration: 300 });
    const acknowledgements = [];
    comp.setData = function(value, callback) {
      Object.assign(this.data, value);
      if (callback) acknowledgements.push(callback);
    };
    comp.observeShow(true, false);
    if (action === 'close') comp.observeShow(false, true);
    if (action === 'detach') behavior.detached.call(comp);
    if (action === 'hide') behavior.pageLifetimes.hide.call(comp);
    acknowledgements[0]();
    assert.equal(clock.size, 0, action + ': stale enter must not schedule another frame');
    assert.equal(comp.events.filter(event => event[0] === 'enter').length, 0);
  }
});
