const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('assert');
const simulate = require('miniprogram-simulate');
const created = [];
const variants = {
  'action-sheet': 'show="{{true}}" description="Summary"',
  button: 'plain="{{true}}" hairline="{{true}}"',
  'cell-group': 'border="{{true}}"',
  collapse: 'border="{{true}}"',
  col: 'span="12"',
  'custom-keyboard': 'visible="{{true}}"',
  'dropdown-item': '',
  'normal-slider': 'value="{{20}}"',
  notify: '',
  'notice-bar': 'type="{{props.type}}" left-icon="Check" left-icon-color="{{props.leftColor}}" right-icon-color="{{props.rightColor}}" mode="closeable" scrollable="{{false}}" wrapable="{{props.wrapable}}" text="{{props.text || \'Read this in \'}}" btn-text="{{props.btnText}}" btn-text-color="#123456" bind:btn-click="onBtnClick" bind:click="onNoticeBodyClick"',
  radio: 'name="test" value="{{props.value}}"',
  'radio-group': '',
  'grid-item': 'icon="{{props.icon}}" icon-color="{{props.color}}" icon-prefix="{{props.prefix}}" info="{{props.info}}" badge="{{props.badge}}" dot="{{props.dot}}"',
  info: 'info="{{props.info}}" dot="{{props.dot}}" custom-style="{{props.customStyle}}"',
  checkbox: 'value="{{props.value}}"',
  transition: 'show="{{true}}"',

  dialog: 'show="{{true}}" show-confirm-button="{{true}}"',
  divider: 'hairline="{{true}}"',
  grid: 'border="{{true}}"',
  'nav-bar': 'border="{{true}}" title="Navigation" right-text="{{props.rightText}}" side-width="{{props.sideWidth}}"',
  tabbar: 'fixed="{{props.fixed}}" z-index="{{props.zIndex}}"',
  'sidebar-item': 'title="Tab" badge="{{props.badge}}"',
  slider: 'value="{{20}}"',
  tag: 'plain="{{true}}" mark="{{true}}"',
  cell: 'title="{{props.title}}" value="{{props.value}}" label="{{props.label}}" icon="{{props.icon}}" is-link="{{props.isLink}}" lynx-has-default-slot="{{false}}" lynx-slot-names="{{\'\'}}"',
  icon: 'name="{{props.name}}" size="{{props.size}}" color="{{props.color}}" info="{{props.info}}" dot="{{props.dot}}" custom-style="{{props.customStyle}}"',
  loading: 'type="{{props.type}}" size="{{props.size}}" color="{{props.color}}"',
  switch: 'loading="{{true}}" size="{{props.size}}" stop-click-propagation="{{props.stopPropagation}}"',
  search: 'input-align="center" placeholder="Find a device" search-text="{{props.searchText}}" lynx-slot-names=""',
  'picker-column':
    'options="{{props.options}}" value-key="{{props.valueKey}}" item-height="44" visible-item-count="5" active-index="0"',
  picker: 'columns="{{props.columns}}" value-key="{{props.valueKey}}"',
  image:
    'src="{{props.src}}" width="{{props.width}}" height="{{props.height}}" tint-color="{{props.tintColor}}" bind:error="recordImageError"',
  field:
    'value="{{props.value}}" maxlength="{{props.maxlength}}" type="{{props.type}}" clearable="{{props.clearable}}" clear-trigger="always" left-icon="{{props.leftIcon}}" right-icon="{{props.rightIcon}}" hidden-label="{{true}}" extra-event-params="{{true}}"',
  calendar:
    'min-date="{{props.minDate}}" max-date="{{props.maxDate}}" default-date="{{props.defaultDate}}" show-title="{{props.showTitle}}" poppable="{{props.poppable}}" show="{{props.show}}" title="{{props.title}}" show-confirm="{{true}}" confirm-text="Confirm date" lynx-slot-names="{{props.slotNames}}"',
  'index-bar': 'index-list="{{props.indexList}}" scrollable="{{props.scrollable}}" sticky-offset-top="24" sidebar-line-height="{{props.lineHeight}}" sidebar-font-size="{{props.fontSize}}"',
  stepper: 'lynx-slot-names="{{props.slots}}"',
  circle: 'percent="{{props.percent}}" size="{{props.size}}"',
  popup: 'show="{{props.show}}" duration="{{props.duration}}" lynx-position="{{props.position}}" safe-area-inset-bottom="{{props.safeAreaInsetBottom}}" safe-area-inset-bottom-min="{{props.minimum}}"',
  popover: 'placement="{{props.placement}}" trigger="{{props.trigger}}" show="{{props.show}}" duration="{{0}}"',
  toast: 'show="{{props.show}}" message="{{props.message}}"',
  'collapse-item': 'title="{{props.title}}" disabled="{{props.disabled}}"',
  battery: 'in-charging="{{props.inCharging}}" value="{{props.value}}"',
};
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-ui-lynx-render-'));
afterAll(() => fs.rmSync(tempDir, { recursive: true, force: true }));
const root = path.join(tempDir, 'lib');
fs.cpSync(path.resolve(__dirname, '../lib'), root, { recursive: true });
fs.symlinkSync(path.resolve(__dirname, '../../node_modules'), path.join(tempDir, 'node_modules'), 'junction');
const holderDir = path.join(root, '__lynx-test-holder');
fs.mkdirSync(holderDir);
fs.writeFileSync(
  path.join(holderDir, 'index.json'),
  JSON.stringify({
    component: true,
    usingComponents: Object.fromEntries(
      [...Object.keys(variants), 'row', 'grid-item', 'dropdown-menu', 'config-provider', 'tabs', 'tab'].map(name => [
        'smart-' + name, '/' + name + '/index',
      ])
    ),
  })
);
fs.writeFileSync(
  path.join(holderDir, 'index.js'),
  `Component({
    properties: { kind: String, props: Object },
    data: { noticeActions: 0, noticeBodyClicks: 0, sharedInputValue: '' },
    methods: {
      updateSharedInputValue(event) {
        this.setData({ sharedInputValue: event.detail });
      },
      recordImageError(event) {
        this.setData({ imageError: event.detail });
      },
      onBtnClick() {
        this.setData({ noticeActions: this.data.noticeActions + 1 });
      },
      onNoticeBodyClick() {
        this.setData({ noticeBodyClicks: this.data.noticeBodyClicks + 1 });
      },
    },
  });`
);
fs.writeFileSync(
  path.join(holderDir, 'index.wxml'),
  Object.entries(variants)
    .map(([name, attrs]) => `<smart-${name} wx:if="{{kind === '${name}'}}" id="target" ${attrs}/>`)
    .join('') +
    `<view wx:if="{{kind === 'shared-search'}}" id="target">
      <smart-search id="search-primary" value="{{sharedInputValue}}" bind:change="updateSharedInputValue"/>
      <smart-search id="search-mirror" value="{{sharedInputValue}}" bind:change="updateSharedInputValue"/>
    </view>` +
    `<view wx:if="{{kind === 'shared-field'}}" id="target">
      <smart-field id="field-primary" type="text" value="{{sharedInputValue}}" bind:change="updateSharedInputValue"/>
      <smart-field id="field-mirror" type="text" value="{{sharedInputValue}}" bind:change="updateSharedInputValue"/>
    </view>` +
    `<smart-button wx:if="{{kind === 'button-icons'}}" id="target" type="{{props.type}}"
      plain="{{props.plain}}" color="{{props.color}}" custom-style="{{props.style}}"
      icon="check" right-icon="check">Action</smart-button>` +
    `<smart-calendar wx:if="{{kind === 'slotted-calendar'}}" id="target" show-title="{{true}}" title="Default title" lynx-slot-names="{{'title'}}" min-date="{{props.date}}" max-date="{{props.date}}">
      <text slot="title">Custom title</text>
    </smart-calendar>` +
    `<smart-stepper wx:if="{{kind === 'stepper-value'}}" id="target" value="{{props.value}}" disabled="{{props.disabled}}" disable-input="{{props.disableInput}}"/>` +
    `<smart-toast wx:if="{{kind === 'slotted-toast'}}" id="target" show="{{true}}" message="Saved">
      <view id="toast-slot">Extra information</view>
    </smart-toast>` +
    `<smart-stepper wx:if="{{kind === 'slotted-stepper'}}" id="target"><view slot="plus">Custom</view></smart-stepper>` +
    `<view wx:if="{{kind === 'relation-updates'}}" id="target">
      <smart-radio-group id="group" value="selected"><smart-radio id="option" name="selected"/></smart-radio-group>
      <smart-grid id="grid" column-num="{{2}}"><smart-grid-item id="item" text="Tile"/></smart-grid>
    </view>` +
    `<smart-radio-group wx:if="{{kind === 'radio-selection'}}" id="target" value="{{props.value}}">
      <smart-radio id="first" name="{{props.name}}" lynx-parent-props="{{props.initial}}" checked-color="#da5480"/>
      <smart-radio wx:if="{{props.showSecond}}" id="second" name="b"/>
    </smart-radio-group>` +
    `<smart-dropdown-menu wx:if="{{kind === 'sparse-menu'}}" id="target">
      <smart-dropdown-item title="{{props.sibling}}"/>
      <smart-dropdown-item id="sparse-item" options="{{props.options}}" value="{{1}}"/>
    </smart-dropdown-menu>` +
    `<smart-tabs wx:if="{{kind === 'first-tabs-link'}}" id="target" active="{{props.active}}" line-width="{{props.lineWidth || 16}}">
      <smart-tab wx:for="{{props.names}}" wx:key="*this" id="{{item}}" name="{{item}}" title="{{item}}"><text>{{item}}</text></smart-tab>
    </smart-tabs>` +
    `<smart-config-provider wx:if="{{kind === 'scoped-icon' || kind === 'scoped-grid'}}" id="target" theme-vars="{{props.vars}}">
      <smart-icon wx:if="{{kind === 'scoped-icon'}}" name="Check" color="{{props.color}}"/>
      <smart-grid wx:else><smart-grid-item icon="check" icon-color="{{props.color}}"/></smart-grid>
    </smart-config-provider>` +
    `<view wx:if="{{kind === 'columns'}}" id="target">
      <smart-row><smart-col span="12">A</smart-col><smart-col span="12">B</smart-col></smart-row>
      <smart-grid column-num="{{2}}"><smart-grid-item text="C"/><smart-grid-item text="D"/></smart-grid>
    </view>`
);
const fills = [];
const svgEvents = [];
const svgStub = simulate.load({
  properties: {
    source: {
      type: String,
      observer(source) {
        const fill = source && source.match(/\bfill="([^"]+)"/);
        if (fill) {
          fills.push(fill[1]);
          svgEvents.push(fill[1]);
        }
      },
    },
  },
  lifetimes: {
    attached() { svgEvents.push('attached'); },
    detached() { svgEvents.push('detached'); },
  },
  template: '<view />',
});
const inputStub = simulate.load({ properties: { value: null }, template: '<view />' });
const holder = simulate.load(path.join(holderDir, 'index'), 'smart-ui-test-holder', {
  rootPath: root,
  usingComponents: { 'svg-render': svgStub, input: inputStub },
});
function mount(name, props) {
  const parent = simulate.render(holder, { kind: name, props });
  parent.attach(document.createElement('host'));
  created.push(parent);
  return parent.querySelector('#target');
}
let errors;
beforeEach(() => {
  errors = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  while (created.length) created.pop().detach();
  const { calls } = errors.mock;
  errors.mockRestore();
  assert.strictEqual(calls.length, 0, JSON.stringify(calls));
});

test.each([
  ['action-sheet', '.smart-action-sheet__description', ['after']],
  ['button', '.smart-button', ['before', 'after']],
  ['cell', '.smart-cell', ['after']],
  ['cell-group', '.smart-cell-group', ['after']],
  ['collapse', '.smart-collapse', ['after']],
  ['collapse-item', '.smart-collapse-item', ['after']],
  ['dialog', '.smart-dialog__footer', ['after']],
  ['divider', '.smart-divider', ['before', 'after']],
  ['field', '.smart-field', []],
  ['grid', '.smart-grid', ['after']],
  ['nav-bar', '.smart-nav-bar', ['after']],
  ['sidebar-item', '.smart-sidebar-item', ['after']],
  ['slider', '.smart-slider', ['before']],
  ['tag', '.smart-tag', ['before', 'after']],
  ['circle', '.smart-progress-circle', [], { className: 'smart-cell--required' }],
  ['col', '.smart-col', ['before', 'after']],
  ['custom-keyboard', '.keyboard-container', ['before', 'after']],
  ['dropdown-item', '.smart-dropdown-item', [], {}, { showWrapper: true, showPopup: true }],
  ['icon', '.smart-icon', []],
  ['normal-slider', '.smart-normal-slider', [], { className: 'smart-cell--required' }],
  ['notify', '.smart-notify', [], {}, { show: true, message: 'Alert' }],
  ['popup', '.smart-popup', ['before', 'after'], { show: true }],
  ['radio', '.smart-radio', []],
  ['radio-group', '.smart-radio-group', []],
  ['stepper', '.smart-stepper', []],
  ['toast', '.smart-toast', [], { show: true, message: 'Alert' }],
  ['transition', '.smart-transition', ['before', 'after']],
])('Lynx %s mounts the root decorations its styles use', async (...args) => {
  const [name, selector, expected, props = {}, data] = args;
  const comp = mount(name, props);
  if (data) comp.setData(data);
  await simulate.sleep(10);
  const root = comp.querySelector(selector);
  expect(root).toBeDefined();
  const { parseDocument } = require('htmlparser2');
  const view = parseDocument(root.dom.outerHTML).children[0];
  const sides = view.children.flatMap(node =>
    ['before', 'after'].filter(side => node.attribs?.class?.includes('smart-lynx-' + side))
  );
  expect(sides).toEqual(expected);
});

test('GridItem draws a separator only while its Grid requests a border', async () => {
  mount('relation-updates');
  const holder = created[created.length - 1];
  const grid = holder.querySelector('#grid');
  const item = holder.querySelector('#item');
  const separators = () => item.querySelector('.smart-grid-item__content')
    .dom.querySelectorAll('[class~="smart-grid-item--smart-grid-item__border"], [class~="smart-grid-item--smart-lynx-after"]').length;
  await simulate.sleep(0);
  expect(separators()).toBe(1);
  grid.setData({ border: false });
  await simulate.sleep(0);
  expect(separators()).toBe(0);
  grid.setData({ border: true, gutter: 8 });
  await simulate.sleep(0);
  expect(separators()).toBe(1);
});

test('Lynx Sidebar passes the complete count to the badge text', async () => {
  const item = mount('sidebar-item', { badge: '99+' });
  await simulate.sleep(0);
  const overlay = item.querySelector('.smart-sidebar-item__badge-host');
  expect(overlay.dom.textContent).toBe('99+');
});

test('Lynx Tabbar only applies the configured stacking level while fixed', async () => {
  const bar = mount('tabbar', { fixed: false, zIndex: 7 });
  const holder = created[created.length - 1];
  const stackingLevel = () => bar.querySelector('.smart-tabbar').dom.style.zIndex;
  await simulate.sleep(0);
  expect(stackingLevel()).toBe('');
  holder.setData({ 'props.fixed': true });
  await simulate.sleep(0);
  expect(stackingLevel()).toBe('7');
  holder.setData({ 'props.fixed': false });
  await simulate.sleep(0);
  expect(stackingLevel()).toBe('');
});

test.each([[65, '65px'], ['72px', '72px'], ['mid', '']])(
  'Lynx NavBar renders Confirm when the side width is %s',
  async (sideWidth, width) => {
    const bar = mount('nav-bar', { rightText: 'Confirm', sideWidth });
    await simulate.sleep(0);
    const side = bar.querySelector('.smart-nav-bar__right').dom;
    expect(side.style.width).toBe(width);
    expect(side.textContent).toBe('Confirm');
  }
);

test('Lynx Cell mounts the required decoration as the property changes', async () => {
  const cell = mount('cell', { title: 'Name' });
  const before = () => cell.querySelectorAll('.smart-lynx-before').length;
  expect(before()).toBe(0);
  cell.setData({ required: true });
  await simulate.sleep(10);
  expect(before()).toBe(1);
  cell.setData({ required: false });
  await simulate.sleep(10);
  expect(before()).toBe(0);
});

test('Lynx Field mounts the optional hairline as border changes', async () => {
  const field = mount('field', { value: 'Sample' });
  const after = () => Array.from(field.querySelector('.smart-field').dom.children)
    .filter(node => node.className.includes('smart-lynx-after')).length;
  expect(after()).toBe(0);
  field.setData({ border: true });
  await simulate.sleep(10);
  expect(after()).toBe(1);
  field.setData({ border: false });
  await simulate.sleep(10);
  expect(after()).toBe(0);
});

test('Lynx Cell flattens a plain title and restores the title box for a label', async () => {
  const cell = mount('cell', { title: 'Name' });
  const title = () => cell.querySelector('.smart-cell__title').dom;
  expect(title().tagName.toLowerCase()).toBe('wx-text');
  expect(title().textContent).toBe('Name');

  cell.setData({ label: 'Details' });
  await simulate.sleep(10);
  expect(title().tagName.toLowerCase()).toBe('wx-view');
  expect(title().textContent).toContain('Name');
  expect(cell.querySelector('.smart-cell__label').dom.textContent).toBe('Details');

  cell.setData({ label: '' });
  await simulate.sleep(10);
  expect(title().tagName.toLowerCase()).toBe('wx-text');
  expect(title().textContent).toBe('Name');
});

test('Lynx Cell renders zero and label in real text nodes', async () => {
  const comp = mount('cell', {
    title: 'Temperature',
    value: 0,
    label: 'Current',
    lynxHasDefaultSlot: false,
    lynxSlotNames: '',
  });
  await simulate.sleep(10);
  expect(comp.dom.textContent).toContain('Temperature');
  expect(comp.dom.textContent).toContain('Current');
  expect(comp.dom.textContent).toContain('0');
  expect(comp.querySelectorAll('.smart-lynx-text').length).toBeGreaterThan(0);
});
test('Lynx Icon applies size and color to the native SVG surface', async () => {
  const comp = mount('icon', { name: 'Left', size: 24, color: '#ff0000' });
  const glyph = () => comp.querySelector('.smart-icon__image');
  expect(glyph().dom.tagName.toLowerCase()).toBe('svg-render');
  expect(glyph().instance.data.source).toContain('#ff0000');
  const root = comp.querySelector('.smart-icon').dom;
  expect(root.style.width).toBe('24px');
  expect(root.style.height).toBe('24px');

  comp.setData({ size: '32px', color: '#00ff00' });
  await simulate.sleep(10);
  expect(root.style.width).toBe('32px');
  expect(root.style.height).toBe('32px');
  expect(glyph().instance.data.source).toContain('#00ff00');
  expect(comp.querySelectorAll('.smart-icon__image')).toHaveLength(1);
});
test('Lynx Icon preserves count and dot badges when its glyph changes', async () => {
  const comp = mount('icon', { name: 'Left', info: '99+' });
  await simulate.sleep(10);
  const badge = () => comp.querySelector('.smart-icon__badge-host');
  expect(badge().dom.textContent).toBe('99+');

  comp.setData({ name: 'Right', dot: true });
  await simulate.sleep(10);
  expect(badge().dom.querySelector('[class*=smart-info--dot]')).not.toBeNull();
  expect(badge().dom.textContent).toBe('');
  expect(comp.querySelector('.smart-icon__image').dom.tagName.toLowerCase()).toBe('svg-render');
});

test('Lynx Info reserves intrinsic width for Android labels and keeps the iOS badge size', async () => {
  const comp = mount('info', { info: '99+' });
  await simulate.sleep(10);
  const badge = () => comp.querySelector('.smart-info').dom;
  const label = () => badge().querySelector('wx-text');
  expect(badge().style.width).toBe('29px');

  comp.setData({ lynxInfoAndroid: true });
  await simulate.sleep(10);
  expect(badge().style.width).toBe('');
  expect(getComputedStyle(label()).whiteSpace).toBe('nowrap');
  expect(label().textContent).toBe('99+');

  comp.setData({ customStyle: 'width:40px;', info: 0 });
  await simulate.sleep(10);
  expect(badge().style.width).toBe('40px');
  expect(label().textContent).toBe('0');

  created.at(-1).setData({ props: { info: 0, dot: true } });
  await simulate.sleep(10);
  expect(badge().style.width).toBe('');
  expect(badge().className).toContain('smart-info--dot');
  expect(label().textContent).toBe('');
});
test('Lynx Icon replaces an SVG with an image and clears the image for unknown names', async () => {
  const comp = mount('icon', { name: 'Left' });
  const glyph = () => comp.querySelector('.smart-icon__image');
  expect(glyph().dom.tagName.toLowerCase()).toBe('svg-render');

  const path = '/assets/icon.png?signature=a+b%2Fc';
  comp.setData({ name: path });
  await simulate.sleep(10);
  expect(glyph().dom.tagName.toLowerCase()).toBe('wx-image');
  expect(comp.querySelectorAll('.smart-icon__image')).toHaveLength(1);

  for (const name of ['not-an-icon', 'constructor']) {
    comp.setData({ name });
    await simulate.sleep(10);
    expect(comp.querySelectorAll('.smart-icon__image')).toHaveLength(0);
  }
});
test('Lynx Icon renders path and SVG URI paints on the initial frame', () => {
  const path = mount('icon', { name: 'M0 0 L1 1 Z', customStyle: 'color: #123abc' });
  expect(path.querySelector('.smart-icon__image').instance.data.source)
    .toContain('d="M0 0 L1 1 Z" fill="#123abc"');

  const svg = '<svg><path fill="#111111"/><path stroke="#222222"/><text fill="currentColor">电</text></svg>';
  const uri = 'data:image/svg+xml,' + encodeURIComponent('<?xml version="1.0"?>' + svg);
  const comp = mount('icon', { name: uri, color: '#abcdef' });
  expect(comp.querySelector('.smart-icon__image').instance.data.source)
    .toBe('<svg fill="#abcdef"><path fill="#111111"/><path stroke="#222222"/><text fill="#abcdef">电</text></svg>');
});

test('Lynx Icon keeps base64 SVG in the image renderer and ignores malformed data', async () => {
  const path = 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=';
  const comp = mount('icon', { name: path });
  expect(comp.querySelector('.smart-icon__image').dom.tagName.toLowerCase()).toBe('wx-image');
  comp.setData({ name: 'data:image/svg+xml,%ED%A0%80' });
  await simulate.sleep(10);
  expect(comp.querySelectorAll('.smart-icon__image')).toHaveLength(0);
});

test.each([
  ['spinner', '0 0 32 32', 8, 'opacity:0.05000000074505806'],
  ['circular', '0 0 24 24', 2, '<linearGradient'],
])('Loading %s fits the WebView artwork inside the requested size', async (type, viewBox, paths, fade) => {
  const comp = mount('loading', { type, size: '24', color: '#ff0000' });
  await simulate.sleep(10);
  const spinner = comp.querySelector('.smart-loading__spinner');
  expect(spinner.dom.style.width).toBe('24px');
  expect(comp.querySelector('.smart-loading__artwork').dom.tagName.toLowerCase()).toBe('svg-render');
  const module = { exports: {} };
  const wxs = fs.readFileSync(path.join(root, 'loading/index.wxs'), 'utf8');
  // The native WXS reader leaves backslashes before SVG attribute quotes intact.
  const artworkLiteral = wxs.match(new RegExp(type + ":\\s*'(<svg[^']+</svg>)'"))?.[1];
  expect(artworkLiteral).toContain(`viewBox="${viewBox}"`);
  expect(artworkLiteral).not.toContain('\\');
  require('node:vm').runInNewContext(wxs, { module, require: () => undefined });
  const source = module.exports.artwork(type, comp.data.lynxLoadingColor);
  expect(source).toContain(`viewBox="${viewBox}"`);
  expect(source.match(/<path /g)).toHaveLength(paths);
  expect(source).toContain(fade);
  expect(source).toContain('#ff0000');
});

test.each([false, true])('Switch sizes its loading artwork to the knob (stop propagation: %s)', async stopPropagation => {
  const comp = mount('switch', { size: '22px', stopPropagation });
  await simulate.sleep(10);
  const knob = comp.querySelector('.smart-switch__node').dom;
  expect(knob.querySelector('[class*="smart-loading__spinner"]').style.width).toBe('100%');
  expect(knob.querySelector('[class*="smart-loading__text"]')).toBeNull();
});

test('Search forwards centered alignment to the actual Field input', async () => {
  const comp = mount('search', {});
  await simulate.sleep(10);
  const input = comp.dom.querySelector('[class*="smart-field__control--center"]');
  expect(input).not.toBeNull();
  expect(input.className).toContain('smart-search__input');
});

test.each(['', 'Find'])('Search reserves Field button space only for a rendered action (%j)', async searchText => {
  const comp = mount('search', { searchText });
  await simulate.sleep(10);
  const button = comp.dom.querySelector('[class*="smart-field__button"]');
  expect(button?.textContent || null).toBe(searchText || null);
  expect(Boolean(button)).toBe(Boolean(searchText));
});

test.each([
  ['info', '', '', '#1989fa', 'rgba(0, 0, 0, 0.2)'],
  ['warning', '', '', '#ffa000', 'rgba(0, 0, 0, 0.2)'],
  ['error', '', '', '#f04c4c', 'rgba(0, 0, 0, 0.2)'],
  ['warning', '#112233', '#445566', '#112233', '#445566'],
])('NoticeBar %s paints its left and right icon with their own colors', async (type, leftColor, rightColor, left, right) => {
  const comp = mount('notice-bar', { type, leftColor, rightColor, wrapable: true, btnText: 'Family Settings' });
  await simulate.sleep(10);
  for (const [side, color] of [['left', left], ['right', right]]) {
    const icon = comp.querySelector('.smart-notice-bar__' + side + '-icon');
    expect(icon.querySelector('.smart-icon__image').instance.data.source).toContain(`fill="${color}"`);
  }
});

test('NoticeBar puts the one-line overflow rule on the visible text', async () => {
  const comp = mount('notice-bar', { type: 'info', wrapable: false });
  await simulate.sleep(0);
  const content = comp.querySelector('.smart-notice-bar__content');
  const text = content.dom.querySelector('wx-text');
  expect(text.textContent.trim()).toBe('Read this in');
  expect(fs.readFileSync(path.join(root, 'notice-bar/index.wxml'), 'utf8'))
    .toMatch(/<text [^>]*text-maxline="{{ scrollable === false && !wrapable \? 1 : -1 }}"/);
  expect(getComputedStyle(text).textOverflow).toBe('ellipsis');
});

// The WebView reference has 120 px of text on the last line in a 307 px content box.
test.each([
  [307, [0, 26, 36], '120px', 'absolute'],
  [160, [0, 13, 26, 36], '', ''],
])('NoticeBar lays out a visible, independently tappable action at width %d', async (width, offsets, left, position) => {
  const bodyText = '如果是家中常住成员，建议您将他设为家庭成员，共享家中所有设备和智能场景。';
  const label = '家庭设置';
  const query = jest.spyOn(wx, 'createSelectorQuery').mockImplementation(() => {
    const selectors = [];
    const measurements = {
      '.smart-notice-bar__content': { width },
      '.smart-notice-bar__last-line': { width: 120 },
      '.smart-notice-bar__content__btn': { width: 48 },
    };
    const chain = {
      in: () => chain,
      select: selector => { selectors.push(selector); return chain; },
      boundingClientRect: () => chain,
      exec: callback => callback(selectors.map(selector => measurements[selector])),
    };
    return chain;
  });
  try {
    const comp = mount('notice-bar', { type: 'info', wrapable: true, text: bodyText, btnText: label });
    const parent = created.at(-1);
    await simulate.sleep(0);
    const content = comp.querySelector('.smart-notice-bar__content');
    const action = comp.querySelector('.smart-notice-bar__content__btn');
    expect(action.dom.textContent.trim()).toBe(label);
    expect(action.dom.parentElement).toBe(content.dom);
    const body = comp.querySelector('.smart-notice-bar__body');
    body.dispatchEvent('layout', {
      detail: {
        lines: offsets.slice(1).map((end, index) => ({ start: offsets[index], end })),
        size: { width, height: (offsets.length - 1) * 14 },
      },
    });
    await simulate.sleep(0);
    expect(comp.querySelector('.smart-notice-bar__last-line').dom.textContent).toBe(bodyText.slice(26));
    expect(action.dom.style.left).toBe(left);
    expect(getComputedStyle(action.dom).position).toBe(position);
    expect(action.dom.textContent.trim()).toBe(label);
    action.dispatchEvent('tap', { bubbles: true, composed: true });
    await simulate.sleep(0);
    expect(parent.data.noticeActions).toBe(1);
    expect(parent.data.noticeBodyClicks).toBe(0);

    content.dispatchEvent('tap', { bubbles: true, composed: true });
    await simulate.sleep(0);
    expect(parent.data.noticeActions).toBe(1);
    expect(parent.data.noticeBodyClicks).toBe(1);
  } finally {
    query.mockRestore();
  }
});

test('NoticeBar measures a wrapped action once per unchanged layout when scrolling is disabled', async () => {
  const layouts = [];
  let width = 307;
  const query = jest.spyOn(wx, 'createSelectorQuery').mockImplementation(() => {
    const selectors = [];
    const measurements = {
      '.smart-notice-bar__content': { width },
      '.smart-notice-bar__last-line': { width: 120 },
      '.smart-notice-bar__content__btn': { width: 48 },
    };
    const chain = {
      in: () => chain,
      select: selector => { selectors.push(selector); return chain; },
      boundingClientRect: () => chain,
      exec: callback => {
        layouts.push(selectors);
        callback(selectors.map(selector => measurements[selector]));
      },
    };
    return chain;
  });
  try {
    const comp = mount('notice-bar', { type: 'info', wrapable: true, text: 'Read this in', btnText: 'Settings' });
    await simulate.sleep(55);
    const initialLayouts = layouts.splice(0);
    const body = comp.querySelector('.smart-notice-bar__body');
    const action = comp.querySelector('.smart-notice-bar__content__btn');
    const layout = () => body.dispatchEvent('layout', {
      detail: { lines: [{ start: 0, end: 12 }], size: { width, height: 14 } },
    });
    for (let repeat = 0; repeat < 5; repeat += 1) {
      layout();
      await simulate.sleep(0);
    }
    expect({ scrolling: initialLayouts, actionBatches: layouts.length }).toEqual({ scrolling: [], actionBatches: 1 });
    expect(layouts[0]).toHaveLength(3);
    expect(action.dom.style.left).toBe('120px');

    width = 160;
    layout();
    await simulate.sleep(0);
    expect(layouts).toHaveLength(2);
    expect(action.dom.style.left).toBe('');

    comp.setData({ btnText: 'Family Settings' });
    await simulate.sleep(50);
    expect(layouts).toHaveLength(3);
    expect(action.dom.textContent.trim()).toBe('Family Settings');
  } finally {
    query.mockRestore();
  }
});

test('Picker column displays option text and preserves get/set value API', async () => {
  const comp = mount('picker-column', {
    options: [{ label: 'One' }, { label: 'Two' }],
    valueKey: 'label',
    itemHeight: 44,
    visibleItemCount: 5,
    activeIndex: 0,
  });
  await simulate.sleep(10);
  expect(comp.dom.textContent).toContain('One');
  expect(comp.dom.textContent).toContain('Two');
  await comp.instance.setValue('Two');
  await simulate.sleep(10);
  expect(comp.instance.getValue().label).toBe('Two');
  expect(comp.data.currentIndex).toBe(1);
});
test('Picker parent preserves linked column APIs', async () => {
  const comp = mount('picker', {
    columns: [{ values: ['A', 'B'] }, { values: ['1', '2'] }],
    valueKey: 'text',
  });
  await simulate.sleep(60);
  expect(comp.instance.getValues()).toEqual(['A', '1']);
  await comp.instance.setIndexes([1, 1]);
  await simulate.sleep(20);
  expect(comp.instance.getValues()).toEqual(['B', '2']);
});
test.each(['text', 'textarea'])(
  'Field %s keeps unlimited Unicode input and explicit limits',
  async type => {
    const comp = mount('field', { value: '', maxlength: -1, type });
    await simulate.sleep(10);
    const value = '𠮷'.repeat(100);
    comp.instance.onInput({ detail: { value, cursor: value.length } });
    await simulate.sleep(10);
    expect(comp.data.maxlength).toBe(-1);
    expect(comp.data.value).toBe(value);
    comp.setData({ maxlength: 3 });
    comp.instance.onInput({ detail: { value: 'abcd', cursor: 4 } });
    expect(comp.data.value).toBe('abc');
  }
);

test.each([{ cursor: -1 }, {}, { cursor: -1, value: '' }])(
  'Field consumes a programmatic input echo once (%j) and accepts native edits',
  async nativeDetail => {
    const comp = mount('field', { value: 'old', maxlength: -1 });
    const changes = [];
    comp.instance.$emit = (name, detail) => { if (name === 'change') changes.push(detail.value); };
    comp.instance.focused = true;
    const value = nativeDetail.value ?? 'external';
    comp.setData({ value });
    await simulate.sleep(0);
    comp.instance.onInput({ detail: { ...nativeDetail, value } });
    expect(changes).toEqual([]);
    comp.instance.onInput({ detail: { ...nativeDetail, value } });
    comp.instance.onInput({ detail: { value: 'typed', cursor: 5 } });
    expect(changes).toEqual([value, 'typed']);
  }
);

test('Field applies programmatic values while unfocused and ignores native acknowledgments', async () => {
  const field = mount('field', { type: 'text', value: 'old', maxlength: -1 });
  const input = field.querySelector('.smart-field__control--text');
  const emit = jest.spyOn(field.instance, '$emit');

  field.setData({ value: 'external' });
  await simulate.sleep(0);
  expect(input.data.value).toBe('external');
  input.dispatchEvent('input', { detail: { value: 'old', cursor: -1 } });
  input.dispatchEvent('input', { detail: { value: 'external', cursor: -1 } });
  input.dispatchEvent('input', { detail: { value: 'old', cursor: -1 } });
  expect(emit).not.toHaveBeenCalled();
  expect(field.data.value).toBe('external');

  field.instance.setValue('assigned');
  await simulate.sleep(0);
  expect(input.data.value).toBe('assigned');
  input.dispatchEvent('input', { detail: { value: 'assigned', cursor: -1 } });
  expect(emit.mock.calls).toEqual([
    ['input', expect.objectContaining({ value: 'assigned' })],
    ['change', expect.objectContaining({ value: 'assigned' })],
  ]);

  input.dispatchEvent('focus', { detail: { value: 'assigned' } });
  input.dispatchEvent('input', { detail: { value: 'typed', cursor: 5 } });
  await simulate.sleep(0);
  expect(emit).toHaveBeenLastCalledWith('change', expect.objectContaining({ value: 'typed' }));
});

test.each(['search', 'field'])('%s preserves first typing when an unfocused sibling echoes a previous controlled value', async component => {
  mount(`shared-${component}`);
  const page = created.at(-1);
  const fields = ['primary', 'mirror'].map(role => {
    const control = page.querySelector(`#${component}-${role}`);
    return component === 'search' ? control.querySelector('.smart-search__field') : control;
  });
  const [field, mirror] = fields;
  const controlClass = `.smart-field__control--${component === 'search' ? 'search' : 'text'}`;
  const input = field.querySelector(controlClass);
  const mirrorInput = mirror.querySelector(controlClass);
  const writes = jest.spyOn(field.instance, 'setData');
  input.dispatchEvent('focus', { detail: { value: '' } });

  let draft = '';
  for (const letter of 'state42') {
    const previous = draft;
    draft += letter;
    input.dispatchEvent('input', { detail: { value: draft, cursor: draft.length, isComposing: true } });
    await simulate.sleep(0);
    expect(page.data.sharedInputValue).toBe(draft);

    // Android can send the old cursorless editor value after the write has been acknowledged.
    mirrorInput.dispatchEvent('input', { detail: { value: draft, cursor: -1 } });
    mirrorInput.dispatchEvent('input', { detail: { value: previous, cursor: -1 } });
    await simulate.sleep(0);

    const editorWrites = writes.mock.calls
      .map(([patch]) => patch)
      .filter(patch => Object.hasOwn(patch, 'innerValue'));
    expect(editorWrites).toEqual([]);
    expect(page.data.sharedInputValue).toBe(draft);
    expect(mirrorInput.data.value).toBe(draft);
  }
});

test('Search clears the editing input even when its bound value stayed empty', async () => {
  const search = mount('search', {});
  const field = search.querySelector('.smart-search__field');
  const writes = jest.spyOn(field.instance, 'setData');
  const emit = jest.spyOn(search.instance, '$emit');
  field.instance.focused = true;
  field.instance.onInput({ detail: { value: 'center123', cursor: 9, keyCode: 49 } });
  await simulate.sleep(0);
  expect(field.data.innerValue).toBe('');
  expect(field.data.value).toBe('center123');
  expect(writes.mock.calls.map(([patch]) => patch).filter(patch => Object.hasOwn(patch, 'innerValue'))).toEqual([]);
  writes.mockClear();
  emit.mockClear();
  field.querySelector('.smart-field__clear-root').dispatchEvent('touchstart', { bubbles: true, composed: true });
  await simulate.sleep(45);
  expect(writes.mock.calls.map(([patch]) => patch).filter(patch => Object.hasOwn(patch, 'innerValue'))).toEqual([
    { innerValue: '' },
  ]);
  expect(field.data.innerValue).toBe('');
  expect(emit.mock.calls.filter(([name]) => ['change', 'clear'].includes(name))).toEqual([
    ['change', ''], ['clear', ''],
  ]);
});

test.each(['text', 'textarea'])('Field %s resets a native draft back to its bound value', async type => {
  const field = mount('field', { type, value: 'Original', maxlength: -1 });
  field.instance.focused = true;
  field.instance.onInput({ detail: { value: 'Edited', cursor: 6, keyCode: 68 } });
  await simulate.sleep(0);
  expect(field.data.innerValue).toBe('Original');
  const writes = jest.spyOn(field.instance, 'setData');
  const emit = jest.spyOn(field.instance, '$emit');
  field.setData({ value: 'Original' });
  await simulate.sleep(0);
  expect(writes.mock.calls.map(([patch]) => patch).filter(patch => Object.hasOwn(patch, 'innerValue'))).toEqual([
    { innerValue: 'Original' },
  ]);
  field.instance.onInput({ detail: { value: 'Original', cursor: -1 } });
  expect(emit).not.toHaveBeenCalled();
  field.instance.onInput({ detail: { value: 'Typed again', cursor: 11, keyCode: 65 } });
  expect(field.data.value).toBe('Typed again');
});

test.each([
  ['only the final echo', [{ value: '', cursor: -1 }]],
  ['no echoes', []],
])('Field accepts the same text after clearing with %s', async (_, echoes) => {
  const field = mount('field', { type: 'text', value: '', maxlength: -1 });
  const changes = [];
  field.instance.$emit = (name, detail) => { if (name === 'change') changes.push(detail.value); };
  field.instance.focused = true;
  field.instance.onInput({ detail: { value: 'x', cursor: 1, keyCode: 88 } });
  field.instance.onClear();
  await simulate.sleep(45);
  for (const detail of echoes) field.instance.onInput({ detail });
  expect(changes).toEqual(['x', '']);
  field.instance.onInput({ detail: { value: 'x', cursor: 1 } });
  expect(changes).toEqual(['x', '', 'x']);
  expect(field.data.value).toBe('x');
});

test.each([-1, 0])('Field preserves fast Android IME input after a clear acknowledgment at cursor %i', async cursor => {
  const field = mount('field', { type: 'text', value: '', maxlength: -1, clearable: true });
  const changes = [];
  field.instance.$emit = (name, detail) => {
    if (name === 'change') changes.push(detail.value);
  };
  const nativeInput = (value, cursor, isComposing) =>
    field.instance.onInput({ detail: { value, cursor, selectionStart: cursor, selectionEnd: cursor, isComposing } });
  field.instance.onFocus({ detail: { value: '' } });
  nativeInput('Echo7q', 6, true);

  await simulate.sleep(0);
  const setData = field.instance.setData.bind(field.instance);
  const commits = [];
  const writes = [];
  jest.spyOn(field.instance, 'setData').mockImplementation((patch, callback) => {
    if (!Object.hasOwn(patch, 'innerValue')) return setData(patch, callback);
    writes.push(patch.innerValue);
    if (callback) commits.push(callback);
    return setData(patch);
  });

  field.querySelector('.smart-field__clear-root').dispatchEvent('touchstart', { bubbles: true, composed: true });
  await simulate.sleep(0);
  expect(field.instance.value).toBe('');
  field.instance.onBlur({ detail: { value: 'Echo7q' } });
  if (cursor === -1) nativeInput('', cursor, false);
  await simulate.sleep(45);
  field.instance.onFocus({ detail: { value: '' } });
  if (cursor === 0) nativeInput('', cursor, false);
  nativeInput('R', 1, false);
  nativeInput('R2', 2, true);
  for (const commit of commits) commit();
  nativeInput('R2new8', 6, true);

  expect(writes).toEqual(['']);
  expect(changes).toEqual(['Echo7q', '', 'R', 'R2', 'R2new8']);
  expect(field.data.value).toBe('R2new8');
  nativeInput('', 0, false);
  expect(changes.at(-1)).toBe('');
  expect(field.data.value).toBe('');
});

test.each([0, false, undefined])(
  'Field emits one change for a focused textarea clear with composition flag %p',
  async isComposing => {
    const field = mount('field', { type: 'textarea', value: '', maxlength: -1 });
    field.instance.onFocus({ detail: { value: '' } });
    field.instance.onInput({ detail: { value: 'Draft', cursor: 5, isComposing: true } });
    const emit = jest.spyOn(field.instance, '$emit');

    field.instance.setValue('');
    field.instance.onInput({
      detail: { value: '', cursor: 0, selectionStart: 0, selectionEnd: 0, isComposing },
    });

    expect(emit.mock.calls.map(([name]) => name)).toEqual(['input', 'change']);
    expect(field.data.value).toBe('');
  }
);

test('Field never uses a same-value composing input as a display acknowledgment', async () => {
  const field = mount('field', { value: 'old', maxlength: -1 });
  field.instance.onFocus({ detail: { value: 'old' } });
  const emit = jest.spyOn(field.instance, '$emit');
  field.setData({ value: 'R2' });
  await simulate.sleep(0);
  field.instance.onInput({ detail: {
    value: 'R2', cursor: 2, selectionStart: 2, selectionEnd: 2, isComposing: true,
  } });
  expect(emit).toHaveBeenCalledWith('change', expect.objectContaining({ value: 'R2' }));
});

test('Field forwards only changed formatted values to the native editor', async () => {
  const comp = mount('field', { value: '42', maxlength: -1 });
  expect(comp.data.innerValue).toBe('42');
  const write = jest.spyOn(comp.instance, 'setData');
  const editorWrites = () => write.mock.calls
    .map(([patch]) => patch)
    .filter(patch => Object.hasOwn(patch, 'innerValue'));

  comp.setData({ numberFormat: true, locale: 'en-US' });
  await simulate.sleep(0);
  expect(editorWrites()).toEqual([]);

  comp.setData({ value: '1234' });
  await simulate.sleep(0);
  expect(editorWrites()).toEqual([{ innerValue: '1,234' }]);
  expect(comp.data.innerValue).toBe('1,234');
});

test('Radio and GridItem forward only changed parent state', async () => {
  mount('relation-updates');
  await simulate.sleep(0);
  const holder = created[created.length - 1];
  const group = holder.querySelector('#group');
  const option = holder.querySelector('#option');
  const grid = holder.querySelector('#grid');
  const item = holder.querySelector('#item');
  expect(option.querySelector('.smart-radio__icon--checked')).toBeTruthy();
  expect(item.data.columnNum).toBe(2);
  const radioWrite = jest.spyOn(option.instance, 'setData');
  const gridWrite = jest.spyOn(item.instance, 'setData');
  group.setData({ disabled: true });
  grid.setData({ gutter: 12 });
  await simulate.sleep(0);
  expect(radioWrite.mock.calls.map(([patch]) => patch)).toEqual([
    { lynxRelationData: expect.objectContaining({ checked: true, parentDisabled: true }) },
  ]);
  expect(gridWrite.mock.calls.map(([patch]) => patch)).toEqual([{ gutter: 12 }]);
  expect(option.querySelector('.smart-radio__icon--disabled')).toBeTruthy();
  expect(item.data.gutter).toBe(12);
});

test('Radio redraws a renamed selection and a late option against the current value', async () => {
  const props = {
    value: 'a', name: 'a', showSecond: false,
    initial: { value: 'a', direction: '', parentDisabled: false, preventDefault: false },
  };
  mount('radio-selection', props);
  const host = created[created.length - 1];
  const checked = id => host.querySelector(id)?.querySelector('.smart-radio__icon--checked');
  expect(checked('#first').dom.style.backgroundColor).toBe('rgb(218, 84, 128)');

  host.setData({ props: { ...props, value: 'b', showSecond: true } });
  await simulate.sleep(0);
  expect(checked('#first')).toBeFalsy();
  expect(checked('#second')).toBeTruthy();

  host.setData({ props: { ...props, value: 'b', name: 'b', showSecond: true } });
  await simulate.sleep(0);
  expect(checked('#first')).toBeTruthy();
  expect(checked('#second')).toBeTruthy();
});

test('Image bitmap tint uses its native attribute and preserves load/error API', async () => {
  const comp = mount('image', {
    src: 'https://example.com/icon.png',
    width: 24,
    height: 24,
    tintColor: '#ff0000',
  });
  await simulate.sleep(10);
  expect(comp.data.lynxImageTint).toBe('#ff0000');
  expect(comp.querySelectorAll('.smart-image__tint-color').length).toBe(0);
  const image = comp.dom.querySelector('wx-image');
  // miniprogram-simulate's WeChat Image drops Lynx-only attributes. The emitted
  // tint-color binding is checked in artifact.test.cjs and on the real device.
  expect(image.style.visibility).not.toBe('hidden');
  comp.setData({ tintColor: 'white' });
  await simulate.sleep(10);
  expect(comp.data.lynxImageTint).toBe('white');
  comp.instance.onLoad({ detail: { width: 24, height: 24 } });
  expect(comp.data.loading).toBe(false);
  comp.querySelector('.smart-image__img').dispatchEvent('error', { detail: { errMsg: 'file missing' } });
  await simulate.sleep(10);
  expect(comp.data.error).toBe(true);
  expect(comp.data.loading).toBe(false);
  expect(created.at(-1).data.imageError).toEqual({ errMsg: 'file missing' });
  expect(comp.querySelectorAll('.smart-image__tint-color').length).toBe(0);
  expect(comp.dom.querySelector('wx-image.smart-image__img')).toBeNull();
});
test('Image without tint displays original; SVG XML uses svg-render instead of mask', async () => {
  const plain = mount('image', { src: 'icon.png', width: 24, height: 24 });
  await simulate.sleep(10);
  expect(plain.querySelectorAll('.smart-image__tint-color').length).toBe(0);
  const svg = mount('image', {
    src: 'data:image/svg+xml,' + encodeURIComponent('<svg><path fill="#000"/></svg>'),
    tintColor: 'white',
    width: 24,
    height: 24,
  });
  await simulate.sleep(10);
  expect(svg.data.lynxImageTint).toBe('');
  expect(svg.data.lynxImageSvg).toContain('fill="white"');
  expect(svg.querySelectorAll('.smart-image__tint-color').length).toBe(1);
  expect(svg.dom.querySelector('wx-image.smart-image__img')).toBeNull();
  const colors = '<svg><rect fill="blue"/><rect fill="red"/></svg>';
  svg.setData({ src: 'data:image/svg+xml,' + encodeURIComponent(colors), tintColor: '' });
  await simulate.sleep(10);
  expect(svg.data.lynxImageSvg).toBe(colors);
  expect(svg.dom.querySelector('wx-image.smart-image__img')).toBeNull();
});
test('Column and tile content stays projected into its wrapping row', async () => {
  const comp = mount('columns', {});
  await simulate.sleep(30);
  for (const [parentClass, children, width] of [
    ['smart-row--smart-row', ['A', 'B'], '50%'],
    ['smart-grid--smart-grid', ['C', 'D'], '100%'],
  ]) {
    const row = comp.dom.querySelector('.' + parentClass);
    const items = Array.from(row.children).filter(node => getComputedStyle(node).display !== 'none');
    expect(items.map(node => node.textContent.trim())).toEqual(children);
    for (const item of items) expect(getComputedStyle(item).width).toBe(width);
  }
  // The simulator flattens virtual hosts. Check the track exposed to the native host.
  expect(comp.dom.querySelector('.smart-grid--smart-grid').style.getPropertyValue(
    '--smart-grid-track-width'
  )).toBe('50%');
});

test.each([{ disabled: true }, { disableInput: true }])(
  'Stepper displays its current value without a native editor for %o',
  async disabledProps => {
    const comp = mount('stepper-value', { value: 7, ...disabledProps });
    await simulate.sleep(0);
    const value = comp.querySelector('.smart-stepper__input');
    expect(value.dom.textContent).toBe('7');
    expect(value.dom.tagName).not.toBe('WX-INPUT');
  }
);

test('Stepper preserves numeric button changes across native input echoes', () => {
  const comp = mount('stepper', {});
  const changes = [];
  comp.instance.$emit = (name, detail) => { if (name === 'change') changes.push(detail); };
  comp.setData({ currentValue: 1, min: 1, max: 2, step: 0.5 });
  comp.instance.type = 'plus';
  for (const value of ['1.5', '2']) {
    comp.instance.onChange();
    comp.instance.onInput({ detail: { value } });
  }
  expect(changes).toEqual([1.5, 2]);
  comp.setData({ focus: true });
  comp.instance.onInput({ detail: { value: '1.' } });
  expect(changes[2]).toBe('1.');
});

test('Stepper accepts consecutive native edits without writing each one back to the editor', async () => {
  const comp = mount('stepper', {});
  const changes = [];
  comp.instance.$emit = (name, detail) => { if (name === 'change') changes.push(detail); };
  comp.setData({ currentValue: 1, min: 1, max: 2, step: 0.5 });
  comp.instance.onFocus({ detail: { value: '1' } });
  for (const value of ['1.', '1.7']) {
    comp.instance.onInput({ detail: { value } });
    await simulate.sleep(0);
    expect(String(comp.querySelector('.smart-stepper__input').data.value)).toBe('1');
  }
  comp.instance.onBlur({ detail: { value: '1.7' } });
  await simulate.sleep(0);
  expect(String(comp.querySelector('.smart-stepper__input').data.value)).toBe('1.5');
  expect(changes).toEqual(['1.', '1.7', '1.5']);
});

test('Stepper keeps the rounded blur value when native input delivers an older edit', () => {
  const comp = mount('stepper', {});
  const changes = [];
  comp.instance.$emit = (name, detail) => { if (name === 'change') changes.push(detail); };
  comp.setData({ min: 1, max: 2, step: 0.5, currentValue: 1.5, focus: true });
  comp.instance.onInput({ detail: { value: '1.7' } });
  comp.instance.onBlur({ detail: { value: '1.7' } });
  comp.instance.onInput({ detail: { value: '1.7' } });
  expect(changes).toEqual(['1.7', '1.5']);
  expect(comp.data.currentValue).toBe('1.5');
});

test('Stepper SVG taps reach the original button once with its dataset', async () => {
  const comp = mount('stepper', {});
  const events = [];
  comp.instance.$emit = (name, value) => events.push([name, value]);
  comp.setData({ currentValue: 1, min: 1, max: 2 });
  await simulate.sleep(10);
  const [minus, plus] = comp.querySelectorAll('.smart-icon__image');
  for (const glyph of [minus, plus, plus]) {
    glyph.dispatchEvent('tap', { bubbles: true, composed: true });
    await simulate.sleep(0);
  }
  expect(events).toEqual([['overlimit', 'minus'], ['change', 2], ['plus', 2], ['overlimit', 'plus']]);
});

test('Cell SVGs bubble to the row and a bitmap still uses Icon', async () => {
  const comp = mount('cell', { title: 'Row', icon: 'warning', isLink: true });
  await simulate.sleep(10);
  expect(comp.dom.querySelectorAll('smart-icon')).toHaveLength(0);
  const events = [];
  comp.instance.$emit = name => events.push(name);
  for (const glyph of comp.querySelectorAll('.smart-lynx-inline-icon-image')) {
    glyph.dispatchEvent('tap', { bubbles: true, composed: true });
  }
  await simulate.sleep(0);
  expect(events).toEqual(['click', 'click']);
  comp.setData({ icon: '/assets/example.png' });
  await simulate.sleep(10);
  expect(comp.dom.querySelectorAll('smart-icon')).toHaveLength(1);
  expect(comp.dom.querySelector('smart-icon wx-image')).toBeTruthy();
});

test('Field inlines the left SVG and keeps the right button and clear events', async () => {
  const comp = mount('field', { type: 'text', leftIcon: 'check', rightIcon: 'warning' });
  fills.length = 0;
  comp.setData({ showClear: true });
  await simulate.sleep(10);
  expect(fills).toContain('rgba(0, 0, 0, 0.3)');
  expect(comp.dom.querySelectorAll('smart-icon')).toHaveLength(2);
  expect(comp.querySelectorAll('.smart-lynx-inline-icon-image')).toHaveLength(1);
  const events = [];
  comp.instance.$emit = name => events.push(name);
  comp.querySelector('.smart-field__icon-container').dispatchEvent('tap', { bubbles: true });
  comp.querySelector('.smart-field__clear-root').dispatchEvent('touchstart', { bubbles: true });
  await simulate.sleep(30);
  expect(events).toEqual(['click-icon', 'input', 'change', 'clear']);
});

test('Stepper renders fallback icons only for unoccupied button slots', async () => {
  const comp = mount('stepper', { slots: 'plus-extra' });
  await simulate.sleep(10);
  expect(comp.dom.querySelectorAll('svg-render')).toHaveLength(2);
  comp.setData({ lynxSlotNames: 'plus' });
  await simulate.sleep(10);
  expect(comp.dom.querySelectorAll('svg-render')).toHaveLength(1);
  expect(comp.dom.querySelector('[data-type="minus"] svg-render')).toBeTruthy();
});

test('Raw WXML Stepper slots replace the visible fallback without slot metadata', async () => {
  const comp = mount('slotted-stepper', {});
  await simulate.sleep(10);
  const plus = comp.dom.querySelector('[data-type="plus"]');
  expect(plus.textContent).toContain('Custom');
  expect(getComputedStyle(plus.querySelector('[class*="smart-stepper__plus-icon"]')).display).toBe('none');
  const minus = comp.dom.querySelector('[data-type="minus"] [class*="smart-stepper__minus-icon"]');
  expect(getComputedStyle(minus).display).toBe('flex');
});

function mockIndexBarLayout(component, anchors, rectForAnchor, getLayout = () => ({})) {
  jest.spyOn(component.instance, 'getRelationNodes').mockReturnValue(anchors);
  return jest.spyOn(wx, 'createSelectorQuery').mockImplementation(() => {
    let selector;
    let scope;
    const query = {
      in: value => ((scope = value), query),
      select: value => ((selector = value), query),
      selectAll: value => ((selector = value), query),
      boundingClientRect: () => query,
      exec: callback => {
        const rect = {
          '.smart-index-bar__scroll': { top: 88, height: 280 },
          '.smart-index-bar__content': { top: 88, height: 600 },
          '.smart-index-bar__sidebar': { top: 180, height: 70 },
          '.smart-index-bar__index': [{ top: 180, bottom: 200 }, { top: 200, bottom: 250 }],
          ...getLayout(),
        }[selector];
        callback([selector === '.smart-index-anchor-wrapper' ? rectForAnchor(scope) : rect]);
      },
    };
    return query;
  });
}

function indexAnchor(index) {
  const data = { index, active: false, anchorStyle: '', wrapperStyle: '' };
  return { data, setData: values => Object.assign(data, values) };
}

test.each([
  ['unbounded parent below the tabs', 120, 724, 808],
  ['fixed parent', 89, 620, 880],
])('IndexBar clamps the last anchor to the visible scroll range with a %s', async (_, top, height, target) => {
  const comp = mount('index-bar', { indexList: ['A', 'B'] });
  const first = indexAnchor('A');
  const last = indexAnchor('B');
  const query = mockIndexBarLayout(comp, [first, last], anchor => ({
    top: anchor === first ? top : top + 1200,
    height: 30,
  }), () => ({
    '.smart-index-bar__scroll': { top, height },
    '.smart-index-bar__content': { top, height: 1500 },
    '.smart-index-bar__viewport-end': { bottom: 812 },
  }));
  try {
    await comp.instance.measureLynxLayout();
    await simulate.sleep(30);
    comp.instance.scrollToAnchor('B');
    expect(comp.data.lynxScrollTop).toBe(target);
  } finally {
    query.mockRestore();
  }
});

test('IndexBar applies custom rail typography to the native text node', async () => {
  const comp = mount('index-bar', { indexList: ['A', 'B'], lineHeight: '20px', fontSize: '16px' });
  comp.setData({ showSidebar: true });
  await simulate.sleep(30);
  const label = comp.dom.querySelector('[data-item="A"] wx-text');
  expect(label.getAttribute('style') || '').toMatch(/font-size:\s*16px/);
  expect(label.getAttribute('style') || '').toMatch(/line-height:\s*20px/);
});

test('IndexBar handles a first tap in page coordinates and clamps the latest drag target', async () => {
  const comp = mount('index-bar', { indexList: [1, 2], scrollable: true });
  const first = indexAnchor(1);
  const last = indexAnchor(2);
  const query = mockIndexBarLayout(comp, [first, last], anchor => ({
    top: anchor === first ? 140 : 500,
    height: 30,
  }));
  try {
    await comp.instance.measureLynxLayout();
    const emit = jest.spyOn(comp.instance, '$emit');
    const touch = pageY => ({ identifier: 1, pageY, clientY: pageY - 88 });
    await comp.instance.onLynxRailStart({ touches: [touch(195)] });
    expect(comp.instance.data.lynxScrollTop).toBe(28);
    comp.instance.onLynxRailMove({ touches: [touch(250)] });
    comp.instance.onLynxRailMove({ touches: [touch(280)] });
    comp.instance.onLynxRailEnd({ changedTouches: [touch(280)] });
    expect(comp.instance.data.lynxScrollTop).toBe(320);
    expect(emit.mock.calls).toEqual([['select', 1], ['select', 2]]);
    expect(comp.instance.data.activeAnchorIndexData).toBeNull();
  } finally {
    query.mockRestore();
  }
});

test.each([
  ['client coordinates', { clientY: 195, pageY: 107 }, { clientY: 230, pageY: 142 }],
  ['page coordinates', { clientY: 107, pageY: 195 }, { clientY: 142, pageY: 230 }],
  ['client coordinates when both fit', { clientY: 195, pageY: 220 }, { clientY: 230, pageY: 255 }],
  ['rail-local coordinates', { y: 15, clientY: 220, pageY: 195 }, { y: 50, clientY: 220 }],
  ['client coordinates past a child-local y', { y: 6, clientY: 195 }, { y: 6, clientY: 230 }],
])('IndexBar calibrates %s and selects the release row before measurement completes', async (_, down, up) => {
  const comp = mount('index-bar', { indexList: ['A', 'B'], scrollable: true });
  const first = indexAnchor('A');
  const second = indexAnchor('B');
  const query = mockIndexBarLayout(comp, [first, second], anchor => ({
    top: anchor === first ? 140 : 300, height: 30,
  }));
  try {
    await comp.instance.measureLynxLayout();
    const emit = jest.spyOn(comp.instance, '$emit');
    const start = comp.instance.onLynxRailStart({ touches: [{ ...down, identifier: 1 }] });
    comp.instance.onLynxRailEnd({ changedTouches: [{ ...up, identifier: 1 }] });
    await start;
    expect(emit.mock.calls).toEqual([['select', 'A'], ['select', 'B']]);
    expect(comp.data.lynxScrollTop).toBe(188);
  } finally {
    query.mockRestore();
  }
});

test('IndexBar activates the target when native scrolling stops within one CSS pixel', async () => {
  const comp = mount('index-bar', { indexList: ['A', 'B'], stickyOffsetTop: 24 });
  const first = indexAnchor('A');
  const second = indexAnchor('B');
  const query = mockIndexBarLayout(comp, [first, second], anchor => ({
    top: anchor === first ? 140 : 299.9995, height: 30,
  }));
  try {
    await comp.instance.measureLynxLayout();
    comp.instance.scrollToAnchor('B');
    expect(comp.data.lynxScrollTop).toBe(188);
    comp.instance.onLynxScroll({ detail: { scrollTop: 186.9 } });
    expect(comp.data.activeAnchorIndexData).toBe('A');
    comp.instance.onLynxScroll({ detail: { scrollTop: 187.3 } });
    expect(comp.data.activeAnchorIndexData).toBe('B');
  } finally {
    query.mockRestore();
  }
});

test('IndexBar retries unlaid anchors and clears their sticky style after scrolling to zero', async () => {
  const comp = mount('index-bar', { indexList: ['A', 'B'] });
  const first = indexAnchor('A');
  const second = indexAnchor('B');
  let missing = true;
  const query = mockIndexBarLayout(comp, [first, second], anchor => {
    if (missing) return null;
    return { top: anchor === first ? 140 : 300, height: 30 };
  });
  try {
    await comp.instance.measureLynxLayout();
    comp.instance.scrollToAnchor('B');
    expect(comp.instance.data.lynxScrollTop).toBe(0);
    missing = false;
    await simulate.sleep(100);
    comp.instance.scrollToAnchor('B');
    expect(comp.instance.data.lynxScrollTop).toBe(188);
    expect(second.data.active).toBe(false);
    comp.instance.onLynxScroll({ detail: { scrollTop: 188 } });
    expect(second.data.active).toBe(true);
    comp.instance.onLynxScroll({ detail: { scrollTop: 0 } });
    expect(second.data).toEqual({
      index: 'B', active: false, anchorStyle: '', wrapperStyle: '',
    });
    expect(comp.instance.data.activeAnchorIndexData).toBeNull();
  } finally {
    query.mockRestore();
  }
});

test('Charging Battery draws its bolt on a native SVG surface', async () => {
  const comp = mount('battery', { inCharging: true, value: 60 });
  await simulate.sleep(10);
  const bolt = comp.querySelector('.smart-battery-icon');
  expect(bolt.dom.tagName.toLowerCase()).toBe('svg-render');
  expect(bolt.instance.data.source).toMatch(/^<svg[\s\S]*fill="#FFFFFF"[\s\S]*<\/svg>$/);
  expect(bolt.dom.getAttribute('style') || '').not.toContain('background-image');
});

test('Collapse draws a downward arrow when closed and an upward arrow when expanded', async () => {
  const comp = mount('collapse-item', { title: 'Title', disabled: false });
  await simulate.sleep(10);
  const cell = comp.querySelector('.smart-collapse-item__title');
  const source = () => cell.querySelector('.smart-icon__image').instance.data.source;
  const pathOf = name => decodeURIComponent(name.slice(name.indexOf(',') + 1)).match(/ d="([^"]+)"/)[1];
  expect(source()).toContain('rgba(0, 0, 0, 0.2)');
  expect(pathOf(source())).toBe(pathOf(require('@tuya-miniapp/icons/dist/svg/Down').default));
  comp.setData({ expanded: true });
  await simulate.sleep(10);
  expect(pathOf(source())).toBe(pathOf(require('@tuya-miniapp/icons/dist/svg/Up').default));
  const css = fs.readFileSync(path.join(__dirname, '../dist/collapse-item/index.css'), 'utf8');
  expect(css).not.toMatch(/transform:\s*rotate\(/);
  comp.setData({ disabled: true });
  await simulate.sleep(10);
  expect(source()).toContain('rgba(0, 0, 0, 0.2)');
});

function mockPopoverRects(rectForTrigger, origin = { left: 0, top: 0 }) {
  return jest.spyOn(wx, 'createSelectorQuery').mockImplementation(() => {
    let selector;
    const query = {
      in: () => query,
      select: value => ((selector = value), query),
      boundingClientRect: () => query,
      exec: callback => {
        const rects = {
          '.smart-popover': () => ({ width: 367 }),
          '.smart-popover-button': rectForTrigger,
          '.smart-popover-viewport-origin': () => origin,
        };
        callback([rects[selector]?.()]);
      },
    };
    return query;
  });
}

test('Popover keeps the mask hidden until the first usable anchor layout', async () => {
  let anchor;
  const measure = jest.fn(() => anchor);
  const query = mockPopoverRects(measure);
  try {
    const popover = mount('popover', { show: true });
    const visibleMask = () => Boolean(popover.dom.querySelector(
      '[class~="smart-overlay"], [class*="--smart-overlay "]'
    ));
    const frame = () => popover.querySelector('.smart-popover-viewport-frame');
    await simulate.sleep(50);
    expect(measure).toHaveBeenCalled();
    expect(visibleMask()).toBe(false);
    expect(frame()).toBeFalsy();

    anchor = { left: 26, top: 100, width: 0, height: 48 };
    await simulate.sleep(32);
    expect(visibleMask()).toBe(false);
    expect(frame()).toBeFalsy();

    anchor = { left: 26, top: 100, width: 92, height: 48 };
    await simulate.sleep(80);
    expect(frame().dom.style.left).toBe('26px');
    expect(frame().dom.style.width).toBe('92px');
    expect(visibleMask()).toBe(true);
  } finally {
    query.mockRestore();
  }
});

test.each(['unusable coordinates', 'close', 'detach'])(
  'Popover bounds or cancels pending measurements on %s',
  async outcome => {
    const measure = jest.fn(() => ({ left: NaN, top: 100, width: 92, height: 48 }));
    const query = mockPopoverRects(measure);
    try {
      const popover = mount('popover', { show: true });
      const visibleMask = () => Boolean(popover.dom.querySelector(
        '[class~="smart-overlay"], [class*="--smart-overlay "]'
      ));
      await simulate.sleep(16);
      expect(measure).toHaveBeenCalledTimes(1);
      if (outcome === 'close') popover.setData({ show: false });
      if (outcome === 'detach') created.pop().detach();
      await simulate.sleep(210);
      expect(measure).toHaveBeenCalledTimes(outcome === 'unusable coordinates' ? 4 : 1);
      if (outcome !== 'detach') {
        expect(visibleMask()).toBe(false);
        expect(popover.querySelector('.smart-popover-viewport-frame')).toBeFalsy();
      }
    } finally {
      query.mockRestore();
    }
  }
);

test('Popover does not start measuring if an open listener closes it synchronously', async () => {
  const measure = jest.fn(() => ({ left: 26, top: 100, width: 92, height: 48 }));
  const query = mockPopoverRects(measure);
  try {
    const popover = mount('popover', {});
    const emit = popover.instance.$emit.bind(popover.instance);
    jest.spyOn(popover.instance, '$emit').mockImplementation((name, value) => {
      if (name === 'show-change' && value) popover.instance.onClose();
      return emit(name, value);
    });
    popover.querySelector('.smart-popover-button').dispatchEvent('tap', { bubbles: true });
    await simulate.sleep(65);
    expect(measure).not.toHaveBeenCalled();
    expect(popover.querySelector('.smart-popover-viewport-frame')).toBeFalsy();
  } finally {
    query.mockRestore();
  }
});

test('Popover matches the trigger width inside a stretched root and repositions on reopen', async () => {
  let anchorTop = 580;
  const query = mockPopoverRects(() => ({ top: anchorTop, left: 26, width: 88, height: 48 }), {
    left: 2, top: 40,
  });
  try {
    const popover = mount('popover', { placement: 'right', trigger: 'tap' });
    const frame = () => popover.querySelector('.smart-popover-viewport-frame');
    popover.setData({ show: true });
    await simulate.sleep(15);
    expect(frame().dom.style.cssText).toMatch(/left: 24px; top: 540px; width: 88px; height: 48px/);
    popover.setData({ show: false });
    await simulate.sleep(310);
    expect(frame()).toBeFalsy();
    anchorTop = 280;
    popover.setData({ show: true });
    await simulate.sleep(15);
    expect(frame().dom.style.top).toBe('240px');
  } finally {
    query.mockRestore();
  }
});

test.each([
  ['bottomLeft', 'tap'],
  ['top', 'longpress'],
  ['right', 'tap'],
])('Popover delivers an in-bounds arrow to the renderer (%s, %s)', async (placement, trigger) => {
  const query = mockPopoverRects(() => ({ top: 100, left: 26, width: 92, height: 48 }));
  try {
    const initiallyShown = trigger === 'longpress';
    const popover = mount('popover', { placement, trigger, show: initiallyShown });
    if (!initiallyShown) popover.setData({ show: true });
    await simulate.sleep(15);
    const source = popover.querySelector('.smart-popover-overlay-arrow')
      .querySelector('.smart-icon__image').instance.data.source;
    expect(source).toContain('viewBox="0 0 18 6"');
    expect(source).toContain('d="M5 6 L9 0 L13 6 Z"');
    expect(source).not.toContain('stroke="purple"');
  } finally {
    query.mockRestore();
  }
});

test('Toast preserves projected text while switching between text and icon modes', async () => {
  const comp = mount('slotted-toast');
  const content = () => comp.dom.querySelector('.smart-toast--smart-toast__body');
  const count = () => (content().textContent.match(/Extra information/g) || []).length;
  const hasTextLimits = () => content().classList.contains('smart-toast--smart-toast__text-content');
  await simulate.sleep(40);
  expect(count()).toBe(1);
  expect(hasTextLimits()).toBe(true);

  comp.setData({ type: 'loading' });
  await simulate.sleep(15);
  expect(count()).toBe(1);
  expect(hasTextLimits()).toBe(false);
});

test('Duo Toast applies its rewritten class selector rules', async () => {
  const comp = mount('toast', { show: true, message: 'Saved' });
  await simulate.sleep(40);
  // The simulator prefixes component classes with the component name.
  const toast = () => ({ dom: comp.dom.querySelector('.smart-toast--smart-toast') });
  expect(getComputedStyle(toast().dom).margin).not.toBe('auto');
  comp.setData({ duo: true });
  await simulate.sleep(10);
  expect(toast().dom.className).toContain('smart-toast--duo');
  expect(getComputedStyle(toast().dom).margin).toBe('auto');
});

test('Circle resizes its SVG viewport with the component', async () => {
  const comp = mount('circle', { percent: 25, size: '80px' });
  await simulate.sleep(10);
  expect(comp.data.lynxCircleSvg).toContain('viewBox="0 0 80 80"');
  comp.setData({ size: '140px' });
  await simulate.sleep(10);
  expect(comp.data.lynxCircleSvg).toContain('width="140" height="140"');
  comp.setData({ lynxCircleSvg: '' });
  await simulate.sleep(10);
  expect(comp.dom.querySelector('svg-render')).toBeNull();
});

test('Circle changes are reflected by SVG without creating an RJS canvas', async () => {
  const comp = mount('circle', { percent: 25, size: '100px' });
  await simulate.sleep(10);
  const original = comp.data.lynxCircleSvg;
  comp.setData({ percent: 75 });
  await simulate.sleep(10);
  expect(comp.data.lynxCircleSvg).not.toBe(original);
  expect(comp.querySelectorAll('canvas').length).toBe(0);
});
test('poppable Calendar exposes its title and confirms from the visible header', async () => {
  const date = new Date(2024, 1, 28).getTime();
  const comp = mount('calendar', {
    minDate: date, maxDate: date, defaultDate: date, showTitle: true,
    poppable: true, show: true, title: 'Test calendar', slotNames: '',
  });
  await simulate.sleep(50);
  const save = comp.dom.querySelector('.header--smart-calendar__header-title-save');
  const title = save.parentElement;
  expect(title.textContent).toContain('Test calendar');
  expect(getComputedStyle(title).display).not.toBe('none');
  expect(save.textContent).toBe('Confirm date');
  const emit = jest.spyOn(comp.instance, '$emit');
  const touch = { pageX: 1, pageY: 1 };
  save.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [touch] }));
  save.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [touch] }));
  await simulate.sleep(30);
  expect(emit.mock.calls.filter(([name]) => name === 'confirm')).toHaveLength(1);
});

test('Calendar keeps the supplied title slot in place of the default header', async () => {
  const comp = mount('slotted-calendar', { date: new Date(2024, 1, 28).getTime() });
  await simulate.sleep(30);
  const rows = Array.from(comp.dom.querySelectorAll('.header--smart-calendar__header-title'));
  expect(rows.filter(row => getComputedStyle(row).display !== 'none').map(row => row.textContent))
    .toEqual(['Custom title']);
});

test('Calendar renders dates and month title, and refreshes both when changing month', async () => {
  const comp = mount('calendar', {
    minDate: new Date(2026, 9, 28).getTime(),
    maxDate: new Date(2026, 10, 4).getTime(),
    defaultDate: new Date(2026, 9, 28).getTime(),
  });
  await simulate.sleep(30);
  expect(comp.dom.textContent).toContain('2026-10');
  expect(comp.querySelector('.month').querySelectorAll('.smart-calendar__day').length).toBe(31);
  comp.instance.onNext();
  await simulate.sleep(30);
  expect(comp.dom.textContent).toContain('2026-11');
  expect(comp.querySelector('.month').querySelectorAll('.smart-calendar__day').length).toBe(30);
  comp.instance.onNext();
  expect(comp.data.visibleIndex).toBe(1);
  comp.instance.onPrev();
  await simulate.sleep(30);
  expect(comp.dom.textContent).toContain('2026-10');
});
test('Popup renders a measured custom minimum through its registered native adapter', async () => {
  const measure = jest.fn();
  const query = jest.spyOn(wx, 'createSelectorQuery').mockImplementation(() => {
    const chain = {
      in: () => chain,
      select: selector => {
        measure(selector);
        return chain;
      },
      boundingClientRect: () => chain,
      exec: callback => callback([{ height: 34 }]),
    };
    return chain;
  });
  try {
    const popup = mount('popup', { show: true, duration: 0, position: 'bottom', safeAreaInsetBottom: true, minimum: 64 });
    await simulate.sleep(50);
    expect(popup.querySelector('.smart-popup').dom.style.marginBottom).toBe('64px');
    expect(measure).toHaveBeenCalledWith('.smart-popup__inset-probe');
    popup.setData({ safeAreaInsetBottomMin: 16 });
    await simulate.sleep(20);
    expect(popup.querySelector('.smart-popup__inset-probe')).toBeUndefined();
    expect(measure).toHaveBeenCalledTimes(1);
  } finally {
    query.mockRestore();
  }
});

test('Popup mask is removed after controlled close', async () => {
  const comp = mount('popup', { show: true, duration: 0 });
  await simulate.sleep(50);
  expect(comp.data.display).toBe(true);
  comp.setData({ show: false });
  await simulate.sleep(50);
  expect(comp.data.display).toBe(false);
  expect(comp.data.isShowed).toBe(false);
});

test('initially hidden Toast does not flash an empty container', async () => {
  const comp = mount('toast', { show: false, message: '' });
  await simulate.sleep(10);
  expect(comp.dom.querySelector('.smart-toast')).toBeNull();
  comp.setData({ show: true, message: 'Saved' });
  await simulate.sleep(40);
  expect(comp.dom.textContent).toContain('Saved');
  comp.setData({ show: false });
  await simulate.sleep(360);
  expect(comp.dom.querySelector('.smart-toast')).toBeNull();
});

test.each([['radio', {name: 'test', value: 'test'}], ['checkbox', {value: true}]])(
  '%s draws its built-in check inside the existing icon box without an Icon instance',
  async (kind, props) => {
    const comp = mount(kind, props);
    await simulate.sleep(10);
    expect(comp.dom.querySelector('smart-icon')).toBeNull();
    const box = comp.querySelector('.smart-lynx-inline-icon-host').dom;
    expect(box.className).toContain('smart-' + kind + '__icon--checked');
    const glyph = comp.querySelector('.smart-icon__image');
    expect(glyph.dom.tagName.toLowerCase()).toBe('svg-render');

    const emit = jest.spyOn(comp.instance, '$emit');
    glyph.dispatchEvent('tap', {bubbles: true, composed: true});
    await simulate.sleep(10);
    const value = kind === 'radio' ? 'test' : false;
    expect(emit.mock.calls).toEqual([['input', value], ['change', value]]);
  }
);

test('GridItem swaps one native glyph for the original Icon on fallback and back', async () => {
  const parent = simulate.render(holder, { kind: 'grid-item', props: {} });
  parent.attach(document.createElement('host'));
  created.push(parent);
  const cases = [
    [{ icon: 'Check_Mark' }, true],
    [{ icon: 'M0 0 L22 22 Z' }, true],
    [{ icon: 'data:image/svg+xml,%3Csvg%3E%3Cpath%20d%3D%22M0%200%22%2F%3E%3C%2Fsvg%3E' }, true],
    [{ icon: 'data:image/svg+xml;utf8,%3Csvg%3E%3Cpath%20d%3D%22M0%200%22%2F%3E%3C%2Fsvg%3E' }, true],
    [{ icon: 'data:image/svg+xml,%ZZ' }, false],
    [{ icon: '/public/a.svg' }, false],
    [{ icon: 'data:image/svg+xml;base64,PHN2Zz4=' }, false],
    [{ icon: 'missing_shape' }, false],
    [{ icon: 'check', prefix: 'business' }, false],
    [{ icon: 'check', dot: true }, false],
    [{ icon: 'check', info: '' }, false],
    [{ icon: 'check', info: 0 }, false],
    [{ icon: 'check', badge: 8, info: 9 }, false],
    [{ icon: 'check', badge: 0, info: null }, true],
  ];
  for (const [props, inline] of cases) {
    parent.setData({props: {prefix:'smart-icon', dot:false, info:null, badge:null, ...props}});
    await simulate.sleep(10);
    expect(parent.dom.querySelectorAll('[class*="smart-lynx-inline-icon-host"] svg-render')).toHaveLength(inline ? 1 : 0);
    expect(parent.dom.querySelectorAll('smart-icon')).toHaveLength(inline ? 0 : 1);
  }
  const tile = parent.querySelector('#target');
  const emit = jest.spyOn(tile.instance, '$emit');
  tile.querySelector('.smart-icon__image').dispatchEvent('tap', {bubbles: true, composed: true});
  await simulate.sleep(10);
  expect(emit.mock.calls).toEqual([['click']]);
});

test.each([
  [{ color: 'var(--app-M1, #101010)' }, '#FF592A'],
  [{ customStyle: 'color:var(--app-M1)' }, '#FF592A'],
  [{ color: 'var(--icon-color, #ff00ff)' }, '#ff00ff'],
])('the first SVG paint uses the resolved explicit Icon value %j', async (props, color) => {
  fills.length = 0;
  mount('icon', { name: 'Check', ...props });
  await simulate.sleep(5);
  expect(fills).toEqual([color]);
});

test('changing an attached Icon variable sends only the new paints to its SVG', async () => {
  mount('icon', { name: 'Check', color: '#442233' });
  fills.length = 0;
  const parent = created.at(-1);
  parent.setData({ 'props.color': 'var(--app-M1)' });
  await simulate.sleep(5);
  parent.setData({ 'props.color': 'var(--app-M4)' });
  await simulate.sleep(5);
  expect(fills).toEqual(['#FF592A', '#1989FA']);
});

test.each(['scoped-icon', 'scoped-grid'])('a %s first receives the local palette color', async kind => {
  fills.length = 0;
  mount(kind, { vars: { brand: '#123456' }, color: 'var(--brand, #abadab)' });
  await simulate.sleep(5);
  expect(fills).toEqual(['#123456']);
});

test.each(['scoped-icon', 'scoped-grid'])('an explicit default-shaped %s color still waits for its scope', async kind => {
  fills.length = 0;
  mount(kind, {
    vars: { iconColor: '#552233' },
    color: 'var(--icon-color, var(--app-B4-N1, #323233))',
  });
  await simulate.sleep(5);
  expect(fills).toEqual(['#552233']);
});

test.each(['scoped-icon', 'scoped-grid'])('a %s stays mounted while switching variables or returning to a previously used expression', async kind => {
  mount(kind, { vars: { brand: '#123456', second: '#334466' }, color: 'var(--brand, #abadab)' });
  await simulate.sleep(5);
  svgEvents.length = 0;
  const parent = created.at(-1);
  parent.setData({ 'props.color': 'var(--second, #abadab)' });
  await simulate.sleep(5);
  parent.setData({ 'props.color': 'var(--second, #fff)' });
  await simulate.sleep(5);
  expect(svgEvents).toEqual(['#334466']);

  parent.setData({ 'props.color': '#ffffff' });
  await simulate.sleep(5);
  parent.setData({ 'props.vars': { brand: '#dddddd' } });
  await simulate.sleep(5);
  svgEvents.length = 0;
  parent.setData({ 'props.color': 'var(--brand, #abadab)' });
  await simulate.sleep(5);
  expect(svgEvents).toEqual(['#dddddd']);
});

test('a late GridItem SVG starts with the variable color already resolved', async () => {
  mount('grid-item', { icon: '', color: 'var(--app-B4-N2, #abcdef)', prefix: 'smart-icon' });
  await simulate.sleep(10);
  fills.length = 0;
  created.at(-1).setData({ 'props.icon': 'check' });
  await simulate.sleep(5);
  expect(fills).toEqual(['rgba(0, 0, 0, 0.7)']);
});

test.each([
  ['down', 88, 'z-index: 10;top: 100px;'],
  ['up', 88, 'z-index: 10;top: 0;height: 54px'],
  ['down', 0, 'z-index: 10;top: 188px;'],
  ['up', undefined, 'z-index: 10;top: 0;height: 142px'],
])('DropdownMenu anchors %s within the fixed viewport (origin %s)', async (direction, origin, style) => {
  const menu = mount('sparse-menu', { sibling: 'Filter', options: [] });
  menu.setData({ direction });
  const query = jest.spyOn(wx, 'createSelectorQuery').mockImplementation(() => {
    let selector;
    const chain = {
      in: () => chain,
      select: value => ((selector = value), chain),
      boundingClientRect: () => chain,
      exec: callback => callback([selector === '.smart-dropdown-menu' ? { top: 142, bottom: 188 } : { top: origin }]),
    };
    return chain;
  });
  try {
    expect(await menu.instance.getChildWrapperStyle()).toBe(style);
    expect(menu.querySelector('.smart-dropdown-menu__viewport-origin')).toBeDefined();
  } finally {
    query.mockRestore();
  }
});

test('sparse option refresh keeps the other dropdown title and selects the first exact value', async () => {
  const menu = mount('sparse-menu', { sibling: 'Before', options: [{ value: 1, text: 'Old' }] });
  await simulate.sleep(10);
  const options = [
    { value: 0, text: 'Zero' }, , null, { value: '1', text: 'String' },
    { value: 1, text: 'First' }, { value: 1, text: 'Duplicate' },
  ];
  created.at(-1).setData({ props: { sibling: 'Updated', options } });
  await simulate.sleep(10);
  expect(menu.data.itemListData.map(item => item.title)).toEqual(['Updated', 'First']);
});

test('sparse dropdown rendering reproduces the shared null-option tap behavior', async () => {
  const menu = mount('sparse-menu', {
    sibling: 'Filter', options: [{ value: 0, text: 'zero' }, , null, { value: 1, text: 'one' }],
  });
  const item = created.at(-1).querySelector('#sparse-item');
  menu.instance.getChildWrapperStyle = async () => 'top:10px';
  item.instance.toggle(true);
  await simulate.sleep(20);
  const rows = item.querySelectorAll('.smart-dropdown-item__option');
  expect(rows).toHaveLength(4);
  rows[2].dispatchEvent('tap');
  await simulate.sleep(5);
  expect(errors.mock.calls).toEqual([[expect.stringContaining("Cannot read properties of null (reading 'value')")]]);
  errors.mockClear();
});

test.each([false, true])('the first Tabs batch keeps its pane before the microtask (empty: %s)', async initiallyEmpty => {
  const names = ['A', 'B', 'C'];
  const tabs = mount('first-tabs-link', { active: 'B', names: initiallyEmpty ? [] : names });
  const parent = created.at(-1);
  if (initiallyEmpty) {
    await simulate.sleep(5);
    parent.setData({ 'props.names': names });
  }
  parent.setData({ 'props.active': 'missing' });
  await simulate.sleep(20);
  expect(tabs.data.active).toBe('missing');
  expect(tabs.data.tabs[tabs.data.currentIndex].title).toBe('B');
  expect(tabs.instance.children.map(child => [
    child.data.title, !!child.data.active, !!child.data.shouldShow,
  ])).toEqual([['A', false, false], ['B', true, true], ['C', false, false]]);
});

test('the visible scrollable Tabs line uses the navigation width across selection and resize', async () => {
  let viewport = 345;
  let nav = 364.32;
  let title = 60.72;
  const measured = [];
  const query = jest.spyOn(wx, 'createSelectorQuery').mockImplementation(() => {
    const selectors = [];
    const chain = {
      in: () => chain,
      select: selector => { selectors.push(selector); return chain; },
      selectAll: selector => { selectors.push(selector); return chain; },
      boundingClientRect: () => chain,
      exec: callback => {
        const rects = {
          '.smart-tabs__scroll': { width: viewport },
          '.smart-tabs__nav': { width: nav },
          '.smart-tab': Array.from({ length: 6 }, () => ({ width: title, height: 32 })),
          '.smart-tabs__line': { width: 12.14 },
        };
        measured.push(...selectors);
        callback(selectors.map(selector => rects[selector]));
      },
    };
    return chain;
  });

  try {
    const tabs = mount('first-tabs-link', { active: 'B', names: ['A', 'B', 'C', 'D', 'E', 'F'], lineWidth: '20%' });
    const expectIndicator = (label, width) => {
      const lines = tabs.querySelectorAll('.smart-tabs__line');
      expect(lines).toHaveLength(1);
      const { dom } = lines[0];
      const style = getComputedStyle(dom);
      expect(dom.parentElement.textContent.trim()).toBe(label);
      expect(style.opacity).toBe('1');
      expect(style.width).toMatch(/px$/);
      expect(parseFloat(style.width)).toBeCloseTo(width, 3);
      expect(style.left).toBe('50%');
      expect(style.transform).toBe('translateX(-50%)');
    };
    await simulate.sleep(60);
    expectIndicator('B', 72.864);

    tabs.querySelectorAll('.smart-tab')[4].dispatchEvent('tap');
    await simulate.sleep(60);
    expectIndicator('E', 72.864);

    viewport = 420;
    nav = 443.52;
    title = 73.92;
    tabs.instance.resize();
    await simulate.sleep(60);
    expectIndicator('E', 88.704);
    expect(measured).toContain('.smart-tabs__nav');

    const parent = created.at(-1);
    parent.setData({ 'props.lineWidth': '25%' });
    await simulate.sleep(60);
    expectIndicator('E', 110.88);

    expect(measured).not.toContain('.smart-tabs__line');
    measured.length = 0;
    parent.setData({ 'props.lineWidth': 16 });
    await simulate.sleep(60);
    expectIndicator('E', 16);
    expect(measured).not.toContain('.smart-tabs__nav');
    expect(measured).not.toContain('.smart-tabs__line');
  } finally {
    query.mockRestore();
  }
});

test.each([
  [{ type: 'primary' }, '#ffffff'],
  [{ type: 'info', plain: true, color: '#186649' }, '#186649'],
  [{ type: 'primary', color: '#207744', style: 'color:#655096; border-color:#123456; color:#462989' }, '#462989'],
])('Button paints leading and trailing icons with its foreground (%j)', async (props, expected) => {
  fills.length = 0;
  mount('button-icons', props);
  await simulate.sleep(0);
  expect(fills.slice(-2).map(color => color === '#fff' ? '#ffffff' : color)).toEqual([expected, expected]);
});
