const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const { adapterRuntime } = require('./helpers.cjs');
function style(value) {
  if (Array.isArray(value))
    return value
      .filter(v => v != null)
      .map(style)
      .join(';');
  if (typeof value === 'object')
    return Object.entries(value)
      .filter(([, v]) => v != null && v !== '')
      .map(([k, v]) => `${k}:${v}`)
      .join(';');
  return value || '';
}
function popupCss(data) {
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../lib/popup/index.wxs'), 'utf8'), {
    module,
    require: name => {
      assert.equal(name, '../wxs/style.wxs');
      return style;
    },
  });
  return module.exports.popupStyle({
    position: 'bottom',
    status: 'enter',
    display: true,
    zIndex: 101,
    currentDuration: 300,
    ...data,
  });
}
function create(height, { canUnsubscribe = true } = {}) {
  let measuredHeight = height;
  const resize = new Set();
  const pending = [];
  let reads = 0;
  let registrations = 0;
  const host = {
    onWindowResize(fn) { registrations++; resize.add(fn); },
  };
  if (canUnsubscribe) host.offWindowResize = fn => resize.delete(fn);
  const adapters = adapterRuntime({
    globals: { ty: host, wx: host },
    getRect(owner, selector) {
      assert.equal(selector, '.smart-popup__inset-probe');
      assert.equal(owner.data.lynxProbeBottomInset, true);
      reads++;
      const height = measuredHeight;
      return new Promise(resolve => pending.push(() => resolve(height === undefined ? null : { height })));
    },
  });
  const options = adapters.adapt('popup', {
    props: { safeAreaInsetBottom: Boolean, safeAreaInsetBottomMin: Number },
    data: {},
    methods: {},
  });
  function mount(properties = {}) {
    const comp = {
      data: {
        ...options.data,
        show: true,
        safeAreaInsetBottom: true,
        safeAreaInsetBottomMin: 0,
        ...properties,
      },
      writes: [],
      setData(value, done) {
        this.writes.push(value);
        Object.assign(this.data, value);
        done?.();
      },
    };
    for (const [key, fn] of Object.entries(options.methods)) comp[key] = fn.bind(comp);
    options.mounted?.call(comp);
    return comp;
  }
  return {
    options,
    resize,
    mount,
    reads: () => reads,
    registrations: () => registrations,
    set(owner, prop, value) {
      owner.data[prop] = value;
      options.props[prop].observer.call(owner, value);
    },
    update(height) {
      measuredHeight = height;
      resize.forEach(fn => fn());
    },
    async finish() {
      pending.shift()();
      await new Promise(resolve => setImmediate(resolve));
    },
  };
}

test('Popup delegates default and small minimums to CSS without a probe or resize subscription', () => {
  const popup = create(34);
  for (const minimum of [0, 8, 16]) {
    const comp = popup.mount({ safeAreaInsetBottomMin: minimum });
    assert.match(popupCss(comp.data), /margin-bottom:calc\(env\(safe-area-inset-bottom\) \+ 16px\)/);
    assert.match(popupCss({ ...comp.data, status: 'leave' }),
      /translate3d\(0, calc\(100% \+ env\(safe-area-inset-bottom\) \+ 16px\), 0\)/);
    assert.equal(comp.data.lynxProbeBottomInset, false);
  }
  const disabled = popup.mount({ safeAreaInsetBottom: false, safeAreaInsetBottomMin: 80 });
  assert.doesNotMatch(popupCss(disabled.data), /margin-bottom/);
  assert.equal(popup.reads(), 0);
  assert.equal(popup.registrations(), 0);
});

test('Popup uses the greater of its custom minimum and measured inset plus the base gap', async () => {
  const popup = create(34);
  const large = popup.mount({ safeAreaInsetBottomMin: 80 });
  const small = popup.mount({ safeAreaInsetBottomMin: 32 });
  assert.match(popupCss(large.data), /margin-bottom:80px/);
  await popup.finish();
  assert.match(popupCss(large.data), /margin-bottom:80px/);
  assert.match(popupCss(small.data), /margin-bottom:50px/);
  popup.set(small, 'safeAreaInsetBottomMin', 60);
  assert.match(popupCss(small.data), /margin-bottom:60px/);
  assert.equal(popup.reads(), 1);
  popup.set(large, 'safeAreaInsetBottom', false);
  assert.doesNotMatch(popupCss(large.data), /margin-bottom/);
  assert.equal(large.data.lynxProbeBottomInset, false);
  popup.set(small, 'safeAreaInsetBottomMin', 16);
  assert.match(popupCss(small.data), /margin-bottom:calc/);
  assert.equal(popup.resize.size, 0);
});

test('Popup uses zero inset when the engine does not return a measurement', async () => {
  const popup = create(undefined);
  const comp = popup.mount({ safeAreaInsetBottomMin: 24 });
  await popup.finish();
  assert.equal(comp.data.lynxSafeBottomOffset, 24);
  assert.match(popupCss(comp.data), /margin-bottom:24px/);
});

test('Popup shares each resize measurement and ignores results invalidated while in flight', async () => {
  const popup = create(34);
  const small = popup.mount({ safeAreaInsetBottomMin: 20 });
  const large = popup.mount({ safeAreaInsetBottomMin: 80 });
  assert.equal(popup.reads(), 1);
  assert.equal(popup.resize.size, 1);
  popup.update(21);
  await popup.finish();
  assert.match(popupCss(small.data), /margin-bottom:20px/);
  await popup.finish();
  assert.match(popupCss(small.data), /margin-bottom:37px/);
  assert.match(popupCss(large.data), /margin-bottom:80px/);
  const writes = [small.writes.length, large.writes.length];
  popup.update(21);
  await popup.finish();
  assert.equal(popup.reads(), 3);
  assert.deepEqual([small.writes.length, large.writes.length], writes);
});

test('Popup reassigns a pending probe if its owner unmounts and discards inactive measurements', async () => {
  const popup = create(34, { canUnsubscribe: false });
  const first = popup.mount({ safeAreaInsetBottomMin: 20 });
  const second = popup.mount({ safeAreaInsetBottomMin: 20 });
  popup.options.destroyed.call(first);
  assert.equal(popup.reads(), 2);
  await popup.finish();
  assert.equal(first.data.lynxSafeBottomOffset, null);
  await popup.finish();
  assert.match(popupCss(second.data), /margin-bottom:50px/);
  popup.options.destroyed.call(second);
  popup.update(21);
  const another = popup.mount({ safeAreaInsetBottomMin: 20 });
  await popup.finish();
  assert.match(popupCss(another.data), /margin-bottom:37px/);
  assert.equal(popup.registrations(), 1);
  assert.equal(popup.reads(), 3);
});

test('built Popup actually activates the adapter and passes its inset to native style', () => {
  const code = fs.readFileSync(path.join(__dirname, '../lib/popup/index.js'), 'utf8');
  const template = fs.readFileSync(path.join(__dirname, '../lib/popup/popup.wxml'), 'utf8');
  assert.match(code, /, ['"]popup['"]\);/);
  assert.match(template, /safeAreaInsetBottomMin, safeAreaTabBar, lynxSafeBottomOffset, duoBottomPopup/);
  assert.equal((template.match(/lynxSafeBottomOffset/g) || []).length, 1);
  const root = fs.readFileSync(path.join(__dirname, '../lib/popup/index.wxml'), 'utf8');
  assert.match(root, /wx:if="{{ lynxProbeBottomInset }}" class="smart-popup__inset-probe\b[^"]*"[\s\S]*?height:env\(safe-area-inset-bottom\)/);
});

test('Popup leaves Behavior-owned show untouched so controlled reopening still runs transition', () => {
  const { options } = create(34);
  assert.equal(Object.hasOwn(options.props, 'show'), false);
});

test('caller style keeps the final override and bottom anchor remains independent', () => {
  const comp = create(34).mount();
  const css = popupCss({ ...comp.data, customStyle: 'bottom:16px;margin-bottom:0px' });
  assert.match(css, /margin-bottom:calc\(env\(safe-area-inset-bottom\) \+ 16px\)/);
  assert.match(css, /bottom:16px;margin-bottom:0px$/);
});

test('nested native popup calls use a private attribute and keep the public value', () => {
  const template = fs.readFileSync(path.join(__dirname, '../lib/action-sheet/index.wxml'), 'utf8');
  const { parseDocument, DomUtils } = require('htmlparser2');
  const popup = DomUtils.findOne(node => node.name === 'smart-popup', parseDocument(template, { xmlMode: true }).children);
  assert.equal(popup.attribs['lynx-position'], 'bottom');
  assert.equal(popup.attribs.position, undefined);
});
