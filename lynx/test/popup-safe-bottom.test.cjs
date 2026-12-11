const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const { sourceModule, model } = require('./helpers.cjs');
const normal = sourceModule('lynx-runtime/normal-slider.ts', {
  './model': model,
  '../common/utils': { getRect: async () => ({}) },
});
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
function create(info, props = {}, { canUnsubscribe = true } = {}) {
  let system = info;
  const resize = new Set();
  let reads = 0;
  let registrations = 0;
  const host = {
    getSystemInfoSync() { reads++; return system; },
    onWindowResize(fn) { registrations++; resize.add(fn); },
  };
  if (canUnsubscribe) host.offWindowResize = fn => resize.delete(fn);
  const adapters = sourceModule(
    'lynx-runtime/adapters.ts',
    {
      './model': model,
      './tracks': {},
      './normal-slider': normal,
      './palette': { themeVars: () => ({}), paletteConsumer() {}, configProvider() {} },
      '../common/utils': { getRect: async () => ({}) },
    },
    { ty: host, wx: host }
  );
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
      setData(value) {
        this.writes.push(value);
        Object.assign(this.data, value);
      },
    };
    for (const [key, fn] of Object.entries(options.methods)) comp[key] = fn.bind(comp);
    options.created?.call(comp);
    return comp;
  }
  const comp = mount(props);
  return {
    comp,
    options,
    resize,
    mount,
    reads: () => reads,
    registrations: () => registrations,
    setInfo(value) {
      system = value;
    },
    update(value) {
      system = value;
      resize.forEach(fn => fn());
    },
  };
}
test('bottom Popup adds the screen-relative safe area and base gap on either platform', () => {
  for (const platform of ['ios', 'android']) {
    const { comp } = create({
      platform,
      screenHeight: 812,
      windowHeight: 724,
      useableWindowHeight: 724,
      safeArea: { bottom: 778 },
    });
    assert.match(popupCss(comp.data), /margin-bottom:50px(?:;|$)/);
    assert.doesNotMatch(popupCss(comp.data), /max\(|env\(/);
    assert.match(
      popupCss({ ...comp.data, status: 'leave' }),
      /translate3d\(0, calc\(100% \+ 50px\), 0\)/
    );
  }
});
test('bottom Popup uses window height when screen height is missing, then the base gap', () => {
  const { comp } = create({ windowHeight: 400, safeArea: { bottom: 380 } });
  assert.match(popupCss(comp.data), /margin-bottom:36px(?:;|$)/);
  for (const info of [
    { useableWindowHeight: 380, safeArea: { bottom: 350 } },
    { screenHeight: 812, safeArea: { bottom: null } },
  ]) {
    assert.match(popupCss(create(info).comp.data), /margin-bottom:16px(?:;|$)/);
  }
});
test('bottom Popup respects an explicit minimum and the safety switch', () => {
  const { comp } = create({ screenHeight: 852, safeArea: { bottom: 818 } }, {
    safeAreaInsetBottomMin: 80,
  });
  assert.match(popupCss(comp.data), /margin-bottom:80px(?:;|$)/);
  assert.doesNotMatch(popupCss({ ...comp.data, safeAreaInsetBottom: false }), /margin-bottom/);
});
test('Popup resize reads once and writes only when each instance needs an updated inset', () => {
  const portrait = { screenHeight: 852, safeArea: { bottom: 818 } };
  const landscape = { screenHeight: 393, useableWindowHeight: 393, safeArea: { bottom: 372 } };
  const x = create(portrait);
  const hidden = x.mount({ show: false, safeAreaInsetBottomMin: 80 });
  assert.equal(x.reads(), 1);
  assert.equal(x.resize.size, 1);
  x.update(landscape);
  assert.match(popupCss(x.comp.data), /margin-bottom:37px(?:;|$)/);
  assert.equal(hidden.writes.length, 1);
  assert.equal(x.reads(), 2);

  x.update(landscape);
  assert.equal(x.comp.writes.length, 2);
  assert.equal(hidden.writes.length, 1);
  assert.equal(x.reads(), 3);
  hidden.data.show = true;
  hidden.data.safeAreaInsetBottomMin = 0;
  x.options.props.safeAreaInsetBottomMin.observer.call(hidden, 0);
  assert.match(popupCss(hidden.data), /margin-bottom:37px(?:;|$)/);
  assert.equal(x.reads(), 3);

  x.options.destroyed.call(x.comp);
  assert.equal(x.resize.size, 1);
  x.options.destroyed.call(hidden);
  assert.equal(x.resize.size, 0);
});

test('Popup reuses the listener on hosts that cannot unsubscribe and discards inactive measurements', () => {
  const portrait = { screenHeight: 852, safeArea: { bottom: 818 } };
  const landscape = { screenHeight: 393, safeArea: { bottom: 372 } };
  const x = create(portrait, {}, { canUnsubscribe: false });
  x.options.destroyed.call(x.comp);
  assert.equal(x.resize.size, 1);
  x.setInfo(landscape);
  const another = x.mount();
  assert.match(popupCss(another.data), /margin-bottom:37px(?:;|$)/);
  assert.equal(x.registrations(), 1);
  assert.equal(x.reads(), 2);
});

test('built Popup actually activates the adapter and passes its inset to native style', () => {
  const code = fs.readFileSync(path.join(__dirname, '../lib/popup/index.js'), 'utf8');
  const template = fs.readFileSync(path.join(__dirname, '../lib/popup/popup.wxml'), 'utf8');
  assert.match(code, /, ['"]popup['"]\);/);
  assert.match(template, /safeAreaInsetBottomMin, safeAreaTabBar, lynxSafeBottomOffset, duoBottomPopup/);
  assert.equal((template.match(/lynxSafeBottomOffset/g) || []).length, 1);
});

test('Popup leaves Behavior-owned show untouched so controlled reopening still runs transition', () => {
  const { options } = create({ screenHeight: 852, safeArea: { bottom: 818 } });
  assert.equal(Object.hasOwn(options.props, 'show'), false);
});

test('caller style keeps the final override and bottom anchor remains independent', () => {
  const { comp } = create({ screenHeight: 852, safeArea: { bottom: 818 } });
  const css = popupCss({ ...comp.data, customStyle: 'bottom:16px;margin-bottom:0px' });
  assert.match(css, /margin-bottom:50px/);
  assert.match(css, /bottom:16px;margin-bottom:0px$/);
});

test('nested native popup calls use a private attribute and keep the public value', () => {
  const template = fs.readFileSync(path.join(__dirname, '../lib/action-sheet/index.wxml'), 'utf8');
  const { parseDocument, DomUtils } = require('htmlparser2');
  const popup = DomUtils.findOne(node => node.name === 'smart-popup', parseDocument(template, { xmlMode: true }).children);
  assert.equal(popup.attribs['lynx-position'], 'bottom');
  assert.equal(popup.attribs.position, undefined);
});
