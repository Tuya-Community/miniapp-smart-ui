const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Script } = require('node:vm');
const postcss = require('postcss');
const { parseDocument, DomUtils } = require('htmlparser2');

function read(component, extension) {
  return fs.readFileSync(path.join(__dirname, '../lib', component, 'index.' + extension), 'utf8');
}

function declarations(component, selector) {
  const result = {};
  postcss.parse(read(component, 'css')).walkRules(rule => {
    if (!rule.selectors.includes(selector)) return;
    rule.walkDecls(decl => { result[decl.prop] = decl.value; });
  });
  return result;
}

test('Row and Grid arrange percentage-width items across wrapping rows', () => {
  for (const name of ['row', 'grid']) {
    const css = declarations(name, '.smart-' + name);
    assert.equal(css.display, 'flex');
    assert.equal(css['flex-direction'], 'row');
    assert.equal(css['flex-wrap'], 'wrap');
  }
  assert.equal(declarations('col', '.smart-col--12').width, '50%');
  assert.equal(declarations('col', '.smart-col--offset-6')['margin-left'], '25%');
});

test('GridItem host takes the entire track without flex resizing', () => {
  const host = declarations('grid-item', ':host');
  assert.equal(host.width, 'var(--smart-grid-track-width)');
  assert.equal(host['flex-basis'], 'var(--smart-grid-track-width)');
  assert.equal(host['flex-grow'], '0');
  assert.equal(host['flex-shrink'], '0');
  assert.equal(host['box-sizing'], 'border-box');
  assert.equal(host['min-width'], '0');
});

test('Calendar month and year choices keep four columns and a full-width tap target', () => {
  for (const list of ['calendar-month-list', 'calendar-year-list']) {
    const row = declarations(list, '.calendar-choice-row');
    assert.equal(row['flex-direction'], 'row');
    assert.equal(row['flex-wrap'], 'wrap');
    assert.equal(row.width, '100%');
    const column = declarations(list, '.col_item');
    assert.equal(column.width, '25%');
    assert.equal(column['flex-shrink'], '0');
    assert.match(declarations(list, '.item').width, /52px/);
    assert.equal(declarations(list, '.item')['flex-shrink'], '0');

    const doc = parseDocument(read(list, 'wxml'), { xmlMode: true });
    const choices = DomUtils.findAll(node => node.attribs['data-index'], doc.children);
    assert.equal(choices.length, 3);
    for (const choice of choices) {
      const columnNode = choice.parent;
      assert.equal(columnNode.name, 'view');
      assert.match(columnNode.attribs.class, /\bcol_item\b/);
      assert.equal(columnNode.parent.name, 'view');
      assert.match(columnNode.parent.attribs.class, /\bcalendar-choice-row\b/);
      if (choice.attribs.class.includes('item_disabled')) {
        assert.equal(choice.attribs.bindtap, undefined);
      } else {
        assert.equal(choice.attribs.bindtap, 'onClick');
      }
    }
  }
});

test('Compact button and tag roots shrink to content while block buttons span the row', () => {
  for (const name of ['button', 'tag']) {
    const css = declarations(name, '.smart-' + name);
    assert.equal(css['align-self'], 'flex-start');
    assert.equal(css['flex-direction'], 'row');
  }
  for (const size of ['block', 'large']) {
    const css = declarations('button', '.smart-button--' + size);
    assert.equal(css.width, '100%');
    assert.equal(css['align-self'], 'stretch');
  }
});

test('NavBar leaves intrinsic sizing to the non-wrapping Android left title', () => {
  const { runInNewContext } = require('node:vm');
  const doc = parseDocument(read('nav-bar', 'wxml'), { xmlMode: true });
  const labels = DomUtils.findAll(node => node.name === 'text' &&
    /smart-nav-bar__label/.test(node.attribs.class || ''), doc.children);
  assert.deepEqual(labels.map(node => DomUtils.textContent(node).trim()).sort(),
    ['{{ leftText }}', '{{ leftText }}', '{{ rightText }}', '{{ title }}']);
  const leftLabel = labels.find(node => /\bsmart-nav-bar__text left-text-class\b/.test(node.parent.attribs.class));
  const lineLimit = leftLabel.attribs['text-maxline'].slice(2, -2);
  for (const [lynxAndroid, leftTextType, expected] of [
    [true, 'title', -1],
    [true, 'back', 1],
    [false, 'title', 1],
  ]) {
    assert.equal(runInNewContext(lineLimit, { lynxAndroid, leftTextType }), expected);
  }
  const nativeLabel = declarations('nav-bar', '.smart-nav-bar__label--android-left-title');
  assert.equal(nativeLabel.width, 'max-content');
  assert.equal(nativeLabel['white-space'], 'nowrap');
  assert.equal(nativeLabel.overflow, 'hidden');
  assert.equal(declarations('nav-bar', '.smart-nav-bar__label')['text-overflow'], 'ellipsis');
  for (const node of labels.filter(node => node !== leftLabel)) assert.equal(node.attribs['text-maxline'], '1');
});

test('IndexBar layers the rail after its height-constrained scroller without z-index', () => {
  const doc = parseDocument(read('index-bar', 'wxml'), { xmlMode: true });
  const sidebar = DomUtils.findOne(node => /\bsmart-index-bar__sidebar\b/.test(node.attribs.class || ''), doc.children);
  const scroller = DomUtils.findOne(node => node.name === 'scroll-view', doc.children);
  const railItem = DomUtils.findOne(node => 'data-item' in node.attribs, sidebar.children);
  assert.equal(sidebar.parent, scroller.parent);
  assert.equal(scroller.attribs['scroll-y'], '{{true}}');
  assert.ok(DomUtils.findOne(node => node.name === 'slot', scroller.children));
  assert.equal(DomUtils.nextElementSibling(scroller), sidebar);
  for (const node of [sidebar, railItem]) {
    assert.doesNotMatch(node.attribs.style || '', /\bz-index\s*:/i);
  }
  for (const selector of ['.smart-index-bar__sidebar', '.smart-index-bar__index']) {
    assert.equal(declarations('index-bar', selector)['z-index'], undefined);
  }
  assert.equal(sidebar.attribs['bind:touchstart'], 'onLynxRailStart');
  assert.equal(sidebar.attribs['catch:touchmove'], 'onLynxRailMove');
  assert.equal(sidebar.attribs['bind:touchend'], 'onLynxRailEnd');
  assert.equal(sidebar.attribs['bind:touchcancel'], 'cancelLynxRail');
  assert.equal(railItem.attribs['catch:tap'], undefined);
  assert.equal(declarations('index-bar', ':host').height, '100%');
  assert.equal(declarations('index-bar', '.smart-index-bar__scroll').height, '100%');
  assert.equal(declarations('index-bar', '.smart-index-bar__sidebar').position, 'absolute');
});

test('IndexBar gives its native labels the WebView default line height', () => {
  const label = declarations('index-bar', '.smart-index-bar__label');
  assert.equal(label['line-height'], 'var(--index-bar-index-line-height, 16px)');
  assert.equal(label['font-size'], 'var(--index-bar-index-font-size, 10px)');
});

test('IndexBar centers a rail sized to its full content height', () => {
  const rail = declarations('index-bar', '.smart-index-bar__sidebar');
  assert.equal(rail.height, 'max-content');
  assert.equal(rail.top, '50%');
  assert.equal(rail.transform, 'translateY(-50%)');
  assert.equal(rail.bottom, undefined);
});

test('NavBar keeps right actions in their original visual order', () => {
  assert.equal(declarations('nav-bar', '.smart-nav-bar__right')['flex-direction'], 'row-reverse');
});

test('NavBar preserves the WebView width limit for a left-aligned title', () => {
  const leftTitle = declarations('nav-bar', '.smart-nav-bar__left--title');
  assert.equal(leftTitle['max-width'], 'var(--nav-bar-title-max-width, calc(100% - 98px - 16px))');
  assert.equal(leftTitle['flex-shrink'], '0');
  assert.equal(declarations('nav-bar', '.smart-nav-bar__title')['min-width'], '0');
  assert.equal(declarations('nav-bar', '.smart-nav-bar__right--max').width,
    'var(--nav-bar-side-width-max, var(--nav-bar-side-width, 105px))');
});

test('Circle scales the SVG to the final container including custom dimensions', () => {
  const css = declarations('circle', '.smart-progress-circle__image');
  assert.equal(css.width, '100%');
  assert.equal(css.height, '100%');
  const doc = parseDocument(read('circle', 'wxml'), { xmlMode: true });
  const svg = DomUtils.findOne(node => node.name === 'svg-render', doc.children);
  assert.doesNotMatch(svg.attribs.style || '', /width|height/);
});

test('Row reuses initial geometry at the same viewport width and only changes child widths', async () => {
  const { sourceModule } = require('./helpers.cjs');
  let width = 345;
  let queries = 0;
  const { measureTracks } = sourceModule('lynx-runtime/tracks.ts', {
    '../common/utils': { getRect: async () => { queries++; return { width }; } },
  });
  const relation = { linked() {} };
  const options = { relation: { relations: { '../col/index': relation } } };
  measureTracks(options);
  const widths = [];
  const child = {
    data: {},
    setData(patch) {
      Object.assign(this.data, patch);
      widths.push(patch.lynxTrackWidth);
    },
  };
  const row = { children: [child], ...options.methods };
  await Promise.all([row.measureLynxTracks(393, false), row.measureLynxTracks(393, true)]);
  options.relation.relations['../col/index'].linked.call(row, child);
  assert.equal(queries, 1);
  assert.deepEqual(widths, [345]);
  await row.measureLynxTracks(400, false);
  assert.deepEqual(widths, [345]);
  width = 215;
  await row.measureLynxTracks(250, false);
  options.relation.relations['../col/index'].linked.call(row, { ...child, data: {} });
  assert.deepEqual(widths, [345, 215, 215]);
});

test('Row retries after a zero width on initial resize', async () => {
  const { sourceModule } = require('./helpers.cjs');
  const rects = [null, { width: 250 }];
  const { measureTracks } = sourceModule('lynx-runtime/tracks.ts', {
    '../common/utils': { getRect: async () => rects.shift() },
  });
  const options = { relation: { relations: { '../col/index': {} } } };
  measureTracks(options);
  const row = { children: [], ...options.methods };
  await Promise.all([row.measureLynxTracks(393, false), row.measureLynxTracks(393, true)]);
  assert.equal(row.lynxTrackWidth, 250);
});

test('Duo layout selectors are rewritten to class selectors the native compiler keeps', () => {
  const { nativeSelector } = require('../../build/lynx.cjs');
  assert.equal(
    nativeSelector(".a.b:not( :is([class~='c'], [class~=\"d\"]))"),
    '.a.b:not(.c):not(.d)'
  );
  assert.equal(nativeSelector(".x[class~='y'][class~='z']"), '.x.y.z');
  const unsupported = /\[class~=|:is\(|:-webkit-any\(|:has\(|:not\([^)]*,/;
  const expected = {
    popup: [
      '.smart-popup--top.smart-popup--duoTopPopup:not(.smart-calendar__popup--top)',
      '.smart-popup--bottom.smart-popup--duoBottomPopup',
    ],
    toast: ['.smart-toast.smart-toast--duo', '.smart-toast__container.smart-toast--duo.smart-toast--top'],
    dialog: ['.smart-dialog.smart-dialog.smart-dialog--duo'],
    'action-sheet': ['.smart-action-sheet.smart-popup--duoBottomPopup'],
  };
  for (const [name, selectors] of Object.entries(expected)) {
    const found = [];
    postcss.parse(read(name, 'css')).walkRules(rule => {
      if (!rule.selector.includes('duo')) return;
      assert.doesNotMatch(rule.selector, unsupported, `${name}: ${rule.selector}`);
      found.push(...rule.selectors);
    });
    for (const selector of selectors) assert.ok(found.includes(selector), `${name} keeps ${selector}`);
  }
});

test('Duo Popup omits rules whose keyboard exclusions cannot be expressed', () => {
  const { styles } = require('../../build/lynx.cjs');
  const css = styles(`
    .popup[class~='duo']:not(:is(.sheet, .calendar)) { margin: auto }
    .popup[class~='duo']:not(:is(.sheet, :has(.keyboard))) { width: 653px }
  `);
  assert.match(css, /\.popup\.duo:not\(\.sheet\):not\(\.calendar\)/);
  assert.doesNotMatch(css, /653px/);
  assert.doesNotMatch(read('popup', 'css'), /duoBottomPopup[^{}]*:not\(\.smart-action-sheet\)/);
});


test('Radio composites only selected indicators disabled by the option or its parent', () => {
  const doc = parseDocument(read('radio', 'wxml'), { xmlMode: true });
  const icon = DomUtils.findOne(node =>
    node.attribs.class?.startsWith('smart-lynx-inline-icon-host '), doc.children);
  const binding = icon.attribs['overlap-ios'];
  const overlap = new Script(binding.slice(2, -2));

  for (const [disabled, parentDisabled, checked, expected] of [
    [false, false, false, false],
    [false, false, true, false],
    [true, false, false, false],
    [true, false, true, true],
    [false, true, false, false],
    [false, true, true, true],
    [true, true, false, false],
    [true, true, true, true],
  ]) {
    assert.equal(overlap.runInNewContext({ disabled, lynxRelationData: { parentDisabled, checked } }),
      expected, `linked: option disabled=${disabled}, parent disabled=${parentDisabled}, selected=${checked}`);
  }
  const beforeLink = {
    disabled: false,
    parentDisabled: false,
    name: 'active',
    value: 'active',
    lynxRelationData: undefined,
    lynxParentProps: { parentDisabled: true, value: 'inactive' },
  };
  assert.equal(overlap.runInNewContext(beforeLink), false, 'initial parent selection wins');
  beforeLink.lynxParentProps.value = 'active';
  assert.equal(overlap.runInNewContext(beforeLink), true, 'initial parent disabled applies');
  assert.equal(overlap.runInNewContext({ ...beforeLink, lynxRelationData: false }), false,
    'after unlink, standalone state wins');
});

test('Button hairlines inherit the same border color as ordinary buttons', () => {
  for (const type of ['default', 'info', 'primary', 'danger', 'warning']) {
    const variant = declarations('button', '.smart-button--' + type);
    assert.equal(variant['--smart-lynx-border-color'],
      variant.border.split(' solid ')[1], type);
  }
  const outline = declarations('button', '.smart-button--hairline > .smart-lynx-after');
  assert.equal(outline['border-color'], 'var(--smart-lynx-border-color, transparent)');
});

test('Plain Tag uses the resolved label color for its inset-free border', () => {
  const outline = declarations('tag', '.smart-tag--plain > .smart-lynx-before');
  assert.equal(outline.border, '1px solid var(--smart-lynx-color, #fff)');
  assert.equal(outline.position, 'absolute');
});

test('Stepper input uses the borderless WebView value field', () => {
  const input = declarations('stepper', '.smart-stepper__input');
  assert.equal(input['border-top-width'], undefined);
  assert.equal(input['border-bottom-width'], undefined);
  assert.equal(input['border-width'], '0');
});

test('Stepper read-only text uses the WebView disabled color directly', () => {
  const webCss = fs.readFileSync(path.join(__dirname, '../../lib/stepper/index.css'), 'utf8');
  let disabledColor;
  postcss.parse(webCss).walkRules('.smart-stepper__input--disabled', rule => {
    rule.walkDecls('color', declaration => { disabledColor = declaration.value; });
  });
  assert.match(disabledColor, /--stepper-input-disabled-text-color.+--app-B6-N7/);
  const doc = parseDocument(read('stepper', 'wxml'), { xmlMode: true });
  const value = DomUtils.findOne(node => node.name === 'text' &&
    /smart-stepper__readonly/.test(node.parent.attribs.class || ''), doc.children);
  assert.match(value.attribs.class, /\bsmart-lynx-text\b/);
  const lynxColor = declarations('stepper', '.smart-stepper__readonly > .smart-lynx-text').color;
  assert.equal(lynxColor?.replace(/\s+/g, '').replace(/0\.1\)/, '.1)'), disabledColor);
});

test('Stepper applies iOS disabled-input opacity to the value glyph alone', () => {
  const doc = parseDocument(read('stepper', 'wxml'), { xmlMode: true });
  const value = DomUtils.findOne(node => node.name === 'text' &&
    /smart-stepper__readonly/.test(node.parent.attribs.class || ''), doc.children);
  assert.match(value.attribs.class, /lynxStepperIOS.*smart-stepper__readonly-text--ios/);
  assert.equal(declarations('stepper', '.smart-stepper__readonly-text--ios').opacity, '0.4');
  assert.equal(declarations('stepper', '.smart-stepper__readonly').opacity, undefined);
});

test('Rate half icons clip a full-size glyph from its left edge', () => {
  const half = declarations('rate', '.smart-rate__icon--half');
  assert.equal(half.width, '0.5em');
  assert.equal(half.overflow, 'hidden');
  assert.equal(half['flex-direction'], 'column');
  assert.equal(half['align-items'], 'flex-start');
  assert.equal(declarations('icon', '.smart-icon').width, '1em');
});

test('Tabbar badges use the icon box without taking space from the label', () => {
  const doc = parseDocument(read('tabbar-item', 'wxml'), { xmlMode: true });
  const badge = DomUtils.findOne(node => node.name === 'smart-info', doc.children);
  const overlay = badge.parent;
  assert.equal(overlay.name, 'view');
  assert.match(overlay.parent.attribs.class, /\bsmart-tabbar-item__icon\b/);
  assert.equal(overlay.parent.children.filter(node => node.type === 'tag').at(-1), overlay);
  assert.equal(declarations('tabbar-item', '.smart-tabbar-item__icon').position, 'relative');
  const style = declarations('tabbar-item', '.smart-tabbar-item__badge-host');
  assert.equal(style.position, 'absolute');
  assert.equal(style.top, '0');
  assert.equal(style.left, '0');
  assert.equal(style.width, '100%');
  assert.equal(style.height, '100%');
  assert.equal(style['z-index'], '0');
  assert.equal(style['pointer-events'], 'none');
});

test('Sidebar pins badges to the intrinsic label box and paints only the left accent', () => {
  const text = declarations('sidebar-item', '.smart-sidebar-item__text');
  assert.equal(text['align-self'], 'flex-start');
  assert.equal(declarations('sidebar-item', '.smart-sidebar-item__badge-host').width, '100%');
  assert.match(read('sidebar-item', 'wxml'), /smart-sidebar-item__badge-host[^>]+>\s*<smart-info/);
  const selected = declarations('sidebar-item', '.smart-sidebar-item--selected');
  assert.equal(selected['border-color'], undefined);
  assert.match(selected['border-left-color'], /sidebar-selected-border-color/);
  assert.equal(declarations('sidebar-item', '.smart-sidebar-item--selected > .smart-lynx-after').display, 'none');
});

test('Icon forwards WebView badge positioning without imposing a second right edge', () => {
  const badge = declarations('icon', '.smart-icon__info');
  assert.equal(badge.right, undefined);
  assert.match(read('icon', 'wxml'), /class="smart-icon__badge-host[^{"]*/);
  assert.equal(declarations('info', '.smart-info')['flex-direction'], 'row');
  assert.equal(declarations('info', '.smart-info > .smart-lynx-text')['flex-shrink'], '0');
  assert.match(read('info', 'wxml'), /badgeStyle\.width\(info, dot, lynxInfoAndroid\)/);
});

test('Info lets Android measure multicharacter labels at their native width', () => {
  const vm = require('node:vm');
  const module = { exports: {} };
  const badge = fs.readFileSync(path.join(__dirname, '../lib/info/badge.wxs'), 'utf8');
  vm.runInNewContext(badge, { module });
  const { width } = module.exports;
  assert.equal(width('99+', false, true), 'width:max-content;');
  assert.equal(width('99+', false, false), 'width:29px;');
  assert.equal(width(20, false, true), 'width:max-content;');
  assert.equal(width(0, false, true), '');
  assert.equal(width('99+', true, true), '');
  assert.equal(declarations('info', '.smart-info__label--android')['white-space'], 'nowrap');
});

test('Icon and Sidebar badges paint above their content in the scroll layer', () => {
  for (const component of ['icon', 'sidebar-item']) {
    const badgeClass = 'smart-' + component + '__badge-host';
    const style = declarations(component, '.' + badgeClass);
    assert.equal(style.position, 'absolute');
    assert.equal(style['z-index'], '0');
    assert.equal(style['pointer-events'], 'none');
    const doc = parseDocument(read(component, 'wxml'), { xmlMode: true });
    const overlay = DomUtils.findOne(node => node.attribs.class?.startsWith(badgeClass + ' '), doc.children);
    assert.equal(overlay.parent.children.filter(node => node.type === 'tag').at(-1), overlay);
  }
  assert.equal(declarations('icon', '.smart-icon__info')['z-index'], '0');
});

test('Picker loading mask covers the toolbar and columns in the scroll layer', () => {
  const style = declarations('picker', '.smart-picker__loading');
  assert.equal(style.position, 'absolute');
  assert.equal(style['z-index'], '0');
  const doc = parseDocument(read('picker', 'wxml'), { xmlMode: true });
  const mask = DomUtils.findOne(node => node.attribs.class?.startsWith('smart-picker__loading '), doc.children);
  assert.equal(mask.parent.children.filter(node => node.type === 'tag').at(-1), mask);
});

test('Field error text fills its alignment box', () => {
  const message = declarations('field', '.smart-field__error-message > .smart-lynx-text');
  assert.equal(message.width, '100%');
  assert.equal(declarations('field', '.smart-field__error-message')['--smart-lynx-text-align'], 'right');
  assert.equal(declarations('field', '.smart-field__error-message--center')['--smart-lynx-text-align'], 'center');
});

test('Field textarea keeps both word-limit values on one line', () => {
  const row = declarations('field', '.smart-field__word-limit');
  assert.equal(row['flex-direction'], 'row');
  assert.equal(row['flex-wrap'], 'nowrap');
  assert.equal(declarations('field', '.smart-field__word-limit > text')['flex-shrink'], '0');
  const source = fs.readFileSync(path.join(__dirname, '../lib/field/cell-textarea.wxml'), 'utf8');
  const doc = parseDocument(source, { xmlMode: true });
  const counter = DomUtils.findOne(node => node.attribs.class?.startsWith('smart-field__word-limit '), doc.children);
  const values = counter.children.filter(node => node.type === 'tag');
  assert.deepEqual(values.map(node => node.name), ['text', 'text']);
  assert.match(values[0].attribs.class, /field__word-num/);
  assert.match(DomUtils.innerText(values[1]), /\/.*maxlength/);
});

test('DropdownItem sizes the Popup host to its positioned wrapper', () => {
  const doc = parseDocument(read('dropdown-item', 'wxml'), { xmlMode: true });
  const popup = DomUtils.findOne(node => node.name === 'smart-popup', doc.children);
  assert.match(popup.attribs.style || '', /width:100%;height:100%;/);
  assert.equal(popup.attribs['overlay-style'], 'position: absolute;');
});

test('Field forwards its icon class without reserving pseudo views in Icon', () => {
  const fieldInput = fs.readFileSync(path.join(__dirname, '../lib/field/cell-input.wxml'), 'utf8');
  assert.match(fieldInput, /class="smart-field__icon-root {{ iconClass }}/);
  assert.doesNotMatch(read('icon', 'wxml'), /class="smart-lynx-(?:before|after)"/);
  const audit = JSON.parse(fs.readFileSync(path.join(__dirname, '../.generated/root-pseudo-audit.json'), 'utf8'));
  const root = audit.find(entry => entry.file === 'icon/index.wxml');
  assert.ok(root.passthrough.some(({ source, prop }) =>
    source.startsWith('field/cell-input.wxml class=') && prop === 'iconClass'
  ));
});

test('Root pseudo views follow the selector subject and only allocate the styled side', () => {
  const { template } = require('../../build/lynx.cjs');
  const { rootPseudoRules } = require('../../build/lynx-pseudo.cjs');
  const selectors = '.wrapper .smart-panel--bordered::after, .smart-panel__title::before';
  const rules = rootPseudoRules(selectors);
  const markup = template(
    `<view class="{{ utils.bem('panel', {bordered}) }}"/><view class="wrapper"/>`,
    rules
  );
  const doc = parseDocument(markup, { xmlMode: true });
  const roots = doc.children.filter(node => node.name === 'view');
  assert.deepEqual(roots.map(view => view.children.map(child => child.attribs.class)), [
    ['smart-lynx-after'], [],
  ]);
});

test('Scrollable native Tabs keeps the indicator track inside the clipping wrapper', () => {
  const viewport = declarations('tabs', '.smart-tabs__wrap--scrollable .smart-tabs__scroll--line');
  assert.equal(viewport.height, '100%');
  assert.equal(declarations('tabs', '.smart-tabs__wrap').overflow, 'hidden');
});

test('Scrollable line Tabs anchor their indicator to the active title', () => {
  const doc = parseDocument(read('tabs', 'wxml'), { xmlMode: true });
  const titleIndicator = DomUtils.findOne(
    node => node.attribs.class?.split(/\s+/).includes('smart-tabs__line--title'), doc.children
  );
  assert.ok(titleIndicator);
  assert.match(titleIndicator.attribs['wx:if'], /type === 'line' && scrollable && index === currentIndex/);
  assert.equal(titleIndicator.attribs.flatten, '{{false}}');
  assert.equal(titleIndicator.parent.attribs['data-index'], '{{ index }}');
  assert.match(titleIndicator.parent.parent.attribs.class, /tabs__nav/);
  assert.match(titleIndicator.parent.parent.parent.attribs['scroll-x'], /scrollable/);
  const ordinaryIndicator = DomUtils.findOne(
    node => node.attribs.class?.split(/\s+/).includes('smart-tabs__line'),
    titleIndicator.parent.parent.children,
    false
  );
  assert.match(ordinaryIndicator.attribs['wx:if'], /type === 'line' && !scrollable/);
  const offset = declarations('tabs', '.smart-tabs__line--title');
  const base = declarations('tabs', '.smart-tabs__line');
  assert.equal(base.position, 'absolute');
  assert.equal(base.bottom, '0');
  assert.equal(base['z-index'], undefined);
  assert.equal(offset['z-index'], undefined);
  assert.equal(declarations('tabs', '.smart-tabs__nav > .smart-tabs__line')['z-index'], '1');
  assert.equal(offset.left, '50%');
  assert.equal(offset.transform, 'translateX(-50%)');
  assert.equal(offset['pointer-events'], 'none');
  assert.match(titleIndicator.attribs.style, /titleRelative: true/);
  assert.match(read('tabs', 'wxs'), /transform: data.titleRelative \? null : 'translateX/);
});

test('Scrollable Tabs size their track and labels using the same measured viewport', () => {
  const tab = declarations('tabs', '.smart-tabs__wrap--scrollable .smart-tab:not(.smart-tab--complete)');
  assert.equal(tab['flex-shrink'], '0');
  assert.match(read('tabs', 'wxml'), /scroll-x="{{ scrollable }}"/);
  assert.match(read('tabs', 'wxml'), /navStyle\(color, type, lynxViewportWidth, swipeThreshold, tabs.length, scrollable && ellipsis\)/);
  assert.match(read('tabs', 'wxs'), /tabWidth\(viewportWidth, swipeThreshold\) \* count/);
});

test('Calendar centers the title with an independent save action', () => {
  const title = declarations('calendar-header', '.smart-calendar__header-title');
  assert.equal(title['align-items'], 'center');
  assert.equal(title['justify-content'], 'center');
  assert.equal(declarations('calendar-header', '.smart-calendar__header-title-save').position, 'absolute');
});

test('Picker positions a single unit at the center', () => {
  assert.match(read('picker-column', 'wxml'), /smart-picker-column__active-unit/);
  const unit = declarations('picker-column', '.smart-picker-column__active-unit');
  assert.equal(unit.position, 'absolute');
  assert.equal(unit.top, '50%');
});

test('Native NavBar reserves the full content height in both safe roots', () => {
  const bar = declarations('nav-bar', '.smart-nav-bar');
  const placeholder = declarations('nav-bar', '.smart-nav-bar__placeholder');
  assert.equal(bar['box-sizing'], 'border-box');
  assert.equal(bar['--smart-lynx-nav-content-height'],
    'var(--nav-bar-height, var(--app-device-navbar-height, 46px))');
  assert.equal(bar.height, 'calc(var(--smart-lynx-nav-content-height) + var(--smart-nav-bar-top-inset, 0px))');
  assert.equal(placeholder.height, bar.height);
  assert.equal(declarations('nav-bar', '.smart-nav-bar__content').height, 'var(--smart-lynx-nav-content-height)');
  assert.equal(bar['--smart-nav-bar-top-inset'], '0px');
  const safe = declarations('nav-bar', '.smart-nav-bar--safe');
  const placeholderSafe = declarations('nav-bar', '.smart-nav-bar__placeholder--safe');
  assert.equal(safe['padding-top'], 'var(--smart-nav-bar-top-inset)');
  assert.equal(safe['--smart-nav-bar-top-inset'], 'var(--app-device-status-height, 20px)');
  assert.equal(placeholderSafe['padding-top'], safe['--smart-nav-bar-top-inset']);
  assert.equal(placeholderSafe['--smart-nav-bar-top-inset'], placeholderSafe['padding-top']);
  for (const selector of ['.smart-nav-bar--round', '.smart-nav-bar__placeholder--round']) {
    assert.equal(declarations('nav-bar', selector)['min-height'],
      'calc(var(--nav-bar-round-min-height, 56px) + var(--smart-nav-bar-top-inset, 0px))');
  }
});

test('Native bottom toolbars add the host inset outside the action height', () => {
  for (const [name, height] of [['goods-action', 48], ['tabbar', 55]]) {
    const rule = declarations(name, `.smart-${name}--safe`);
    assert.equal(rule['padding-bottom'], 'env(safe-area-inset-bottom)');
    assert.equal(rule.height, `calc(var(--${name}-height, ${height}px) + env(safe-area-inset-bottom))`);
  }
});

test('Sticky keeps its in-flow placeholder out of the native stacking layer', () => {
  const vm = require('node:vm');
  const exported = { exports: {} };
  vm.runInNewContext(read('sticky', 'wxs'), {
    module: exported,
    require(name) {
      if (name.endsWith('style.wxs')) {
        return values => Object.fromEntries(
          Object.entries(values).filter(([, value]) => value !== '' && value != null)
        );
      }
      assert.match(name, /add-unit\.wxs$/);
      return value => `${value}px`;
    },
  });
  const { containerStyle, wrapStyle } = exported.exports;
  const props = { height: 46, offsetTop: 50, zIndex: 17 };

  assert.deepEqual(containerStyle({ ...props, fixed: false }), {});
  assert.deepEqual(wrapStyle({ ...props, fixed: false, transform: 0 }), { 'z-index': 0 });

  assert.deepEqual(containerStyle({ ...props, fixed: true }), { height: '46px' });
  assert.deepEqual(wrapStyle({ ...props, fixed: true, transform: 0 }), {
    top: '50px',
    'z-index': 17,
  });

  assert.deepEqual(wrapStyle({ ...props, fixed: false, transform: 20 }), {
    transform: 'translate3d(0, 20px, 0)',
    'z-index': 0,
  });
});

test('Required Field titles occupy one row and card subtitles remain below it', () => {
  const css = declarations('field', '.smart-field__label-row');
  assert.equal(css['flex-direction'], 'row');
  assert.equal(css['flex-wrap'], 'nowrap');
  for (const variant of ['cell-input', 'cell-textarea']) {
    const file = path.join(__dirname, '../lib/field', variant + '.wxml');
    const { children } = parseDocument(fs.readFileSync(file, 'utf8'), { xmlMode: true });
    const row = DomUtils.findOne(node => node.attribs.class?.startsWith('smart-field__label-row'), children);
    const star = DomUtils.findOne(node => node.attribs.class?.startsWith('smart-field__label--required'), row.children);
    assert.equal(DomUtils.innerText(star), '*');
    assert.equal(row.children.find(node => node.name === 'label').attribs.for, '{{ name }}');
    assert.ok(row.children.some(node => node.name === 'slot' && node.attribs.name === 'label'));
    assert.ok(row.parent.children.some(node => node.attribs?.class?.includes('field__label__card__subtitle')));
  }
});

test('ActionSheet rows with a subname stack text inside the tap target', () => {
  assert.equal(declarations('action-sheet', '.smart-action-sheet__item--stacked')['flex-direction'], 'column');
  const doc = parseDocument(read('action-sheet', 'wxml'), { xmlMode: true });
  const item = DomUtils.findOne(node => node.name === 'button' && node.attribs['data-index'], doc.children);
  assert.match(item.attribs.class, /item\.subname \? 'smart-action-sheet__item--stacked'/);
  assert.ok(DomUtils.findOne(node => node.attribs.class?.startsWith('smart-action-sheet__subname'), item.children));
  assert.ok(item.attribs.bindtap);
});

test('Right Popover panels size themselves to their contents in both trigger modes', () => {
  const css = declarations('popover', '.smart-popover-overlay--right');
  assert.equal(css.width, 'max-content');
  assert.equal(css['max-width'], '100vw');
  const doc = parseDocument(read('popover', 'wxml'), { xmlMode: true });
  const panels = DomUtils.findAll(node => node.attribs.class?.startsWith('smart-popover-overlay '), doc.children);
  assert.equal(panels.length, 2);
  for (const panel of panels) {
    assert.match(panel.attribs.class, /placement === 'right' .*placement === 'rightTop' .*placement === 'rightBottom'/);
    assert.match(panel.attribs.style, /customStyle/);
  }
});

test('Search Field places the clear glyph at the end of its layout box', () => {
  const css = declarations('field', '.smart-field__body--search > .smart-field__clear-root');
  assert.equal(css['padding-right'], '0');
  assert.equal(css['margin-right'], '0');
});

test('Popover separates the fixed viewport layer from anchor-relative panel positioning', () => {
  const trigger = declarations('popover', '.smart-popover-button');
  assert.equal(trigger['align-self'], 'flex-start');
  const frame = declarations('popover', '.smart-popover-viewport-frame');
  assert.equal(frame.position, 'fixed');
  assert.equal(frame['z-index'], '102');
  assert.equal(frame['pointer-events'], 'none');
  const panel = declarations('popover', '.smart-popover-overlay');
  assert.equal(panel.position, 'absolute');
  assert.equal(panel['z-index'], undefined);
  assert.equal(panel['pointer-events'], 'auto');
  const doc = parseDocument(read('popover', 'wxml'), { xmlMode: true });
  const panels = DomUtils.findAll(node => node.attribs.class?.startsWith('smart-popover-overlay '), doc.children);
  assert.equal(panels.length, 2);
  for (const node of panels) {
    assert.match(node.parent.attribs.class, /^smart-popover-viewport-frame/);
    const trigger = node.parent.parent;
    assert.match(trigger.attribs.class, /^smart-popover-button/);
    assert.equal(trigger.attribs.flatten, '{{false}}');
    assert.match(node.parent.attribs.style, /lynxPopoverAnchorStyle/);
    assert.ok(node.attribs['catch:tap']);
  }
});
