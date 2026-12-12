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
  radio: 'name="test" value="{{props.value}}"',
  'radio-group': '',
  'grid-item': 'icon="{{props.icon}}" icon-color="{{props.color}}" icon-prefix="{{props.prefix}}" info="{{props.info}}" badge="{{props.badge}}" dot="{{props.dot}}"',
  checkbox: 'value="{{props.value}}"',
  transition: 'show="{{true}}"',

  dialog: 'show="{{true}}" show-confirm-button="{{true}}"',
  divider: 'hairline="{{true}}"',
  grid: 'border="{{true}}"',
  'nav-bar': 'border="{{true}}" title="Navigation"',
  'sidebar-item': 'title="Tab"',
  slider: 'value="{{20}}"',
  tag: 'plain="{{true}}" mark="{{true}}"',
  cell: 'title="{{props.title}}" value="{{props.value}}" label="{{props.label}}" icon="{{props.icon}}" is-link="{{props.isLink}}" lynx-has-default-slot="{{false}}" lynx-slot-names="{{\'\'}}"',
  icon: 'name="{{props.name}}" size="{{props.size}}" color="{{props.color}}" info="{{props.info}}" dot="{{props.dot}}" custom-style="{{props.customStyle}}"',
  rate: 'value="{{props.value}}" icon="{{props.icon}}" void-icon="{{props.voidIcon}}" color="{{props.color || \'var(--app-M4)\'}}" void-color="{{props.voidColor || \'var(--app-B3-N7)\'}}" count="{{props.count}}" allow-half="{{props.allowHalf}}" disabled="{{props.disabled}}" bind:change="recordRateChange" bind:input="recordRateInput"',
  loading: 'type="{{props.type}}" size="{{props.size}}" color="{{props.color}}"',
  'picker-column':
    'options="{{props.options}}" value-key="{{props.valueKey}}" item-height="44" visible-item-count="5" active-index="0"',
  picker: 'columns="{{props.columns}}" value-key="{{props.valueKey}}"',
  image:
    'src="{{props.src}}" width="{{props.width}}" height="{{props.height}}" tint-color="{{props.tintColor}}" bind:error="recordImageError"',
  field:
    'value="{{props.value}}" maxlength="{{props.maxlength}}" type="{{props.type}}" left-icon="{{props.leftIcon}}" right-icon="{{props.rightIcon}}" hidden-label="{{true}}" extra-event-params="{{true}}"',
  calendar:
    'min-date="{{props.minDate}}" max-date="{{props.maxDate}}" default-date="{{props.defaultDate}}" show-title="{{props.showTitle}}" poppable="{{props.poppable}}" show="{{props.show}}" title="{{props.title}}" show-confirm="{{true}}" confirm-text="Confirm date" lynx-slot-names="{{props.slotNames}}"',
  'index-bar': 'index-list="{{props.indexList}}" scrollable="{{props.scrollable}}" sticky-offset-top="24"',
  stepper: 'lynx-slot-names="{{props.slots}}"',
  circle: 'percent="{{props.percent}}" size="{{props.size}}"',
  popup: 'show="{{props.show}}" duration="{{props.duration}}" lynx-position="{{props.position}}" safe-area-inset-bottom="{{props.safeAreaInsetBottom}}" safe-area-inset-bottom-min="{{props.minimum}}"',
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
  'Component({properties:{kind:String,props:Object},methods:{recordImageError(event){this.setData({imageError:event.detail});},recordRateChange(event){this.setData({rateChange:event.detail});},recordRateInput(event){this.setData({rateInput:event.detail});}}});'
);
fs.writeFileSync(
  path.join(holderDir, 'index.wxml'),
  Object.entries(variants)
    .map(([name, attrs]) => `<smart-${name} wx:if="{{kind === '${name}'}}" id="target" ${attrs}/>`)
    .join('') +
    `<smart-grid-item wx:if="{{kind === 'default-grid-slot'}}" id="target"><text slot="icon">Unbound icon slot</text></smart-grid-item>` +
    `<smart-rate wx:if="{{kind === 'default-rate'}}" id="target" value="{{props.value}}" allow-half="{{props.allowHalf}}" />` +
    `<smart-calendar wx:if="{{kind === 'slotted-calendar'}}" id="target" show-title="{{true}}" title="Default title" lynx-slot-names="{{'title'}}" min-date="{{props.date}}" max-date="{{props.date}}">
      <text slot="title">Custom title</text>
    </smart-calendar>` +
    `<smart-stepper wx:if="{{kind === 'slotted-stepper'}}" id="target"><view slot="plus">Custom</view></smart-stepper>` +
    `<view wx:if="{{kind === 'relation-updates'}}" id="target">
      <smart-radio-group id="group" value="selected"><smart-radio id="option" name="selected"/></smart-radio-group>
      <smart-grid id="grid" column-num="{{2}}"><smart-grid-item id="item" text="Tile"/></smart-grid>
    </view>` +
    `<smart-dropdown-menu wx:if="{{kind === 'sparse-menu'}}" id="target">
      <smart-dropdown-item title="{{props.sibling}}"/>
      <smart-dropdown-item id="sparse-item" options="{{props.options}}" value="{{1}}"/>
    </smart-dropdown-menu>` +
    `<smart-tabs wx:if="{{kind === 'first-tabs-link'}}" id="target" active="{{props.active}}">
      <smart-tab wx:for="{{props.names}}" wx:key="*this" id="{{item}}" name="{{item}}" title="{{item}}"><text>{{item}}</text></smart-tab>
    </smart-tabs>` +
    `<smart-config-provider wx:if="{{kind === 'scoped-icon' || kind === 'scoped-grid'}}" id="target" theme-vars="{{props.vars}}">
      <smart-icon wx:if="{{kind === 'scoped-icon'}}" name="{{props.name || 'Check'}}" color="{{props.color}}"/>
      <smart-grid wx:else><smart-grid-item id="scoped-tile" icon="{{props.icon}}" icon-color="{{props.color}}" dot="{{props.dot}}" badge="{{props.badge == null ? null : props.badge}}" info="{{props.info == null ? null : props.info}}" icon-prefix="{{props.prefix || 'smart-icon'}}" use-slot="{{props.useSlot}}">
        <text slot="icon">Business glyph</text><text slot="text">Business text</text><text>Business content</text>
      </smart-grid-item></smart-grid>
    </smart-config-provider>` +
    `<view wx:if="{{kind === 'columns'}}" id="target">
      <smart-row><smart-col span="12">A</smart-col><smart-col span="12">B</smart-col></smart-row>
      <smart-grid column-num="{{2}}"><smart-grid-item text="C"/><smart-grid-item text="D"/></smart-grid>
    </view>`
);
const fills = [];
const svgEvents = [];
const svgSourceEvents = [];
function svgDelivery(instance, source) {
  svgSourceEvents.push({ instance, source });
}
function paintSequence(events) {
  return events.map(({ source }) => {
    if (!source || source === 'attached' || source === 'detached') return source;
    return [source.match(/\bd="([^"]+)"/)?.[1], source.match(/\bfill="([^"]+)"/)?.[1]];
  });
}
const svgStub = simulate.load({
  properties: {
    source: {
      type: String,
      observer(source) {
        svgDelivery(this, source);
        const fill = source && source.match(/\bfill="([^"]+)"/);
        if (fill) {
          fills.push(fill[1]);
          svgEvents.push(fill[1]);
        }
      },
    },
  },
  lifetimes: {
    attached() { svgEvents.push('attached'); svgDelivery(this, 'attached'); },
    detached() { svgEvents.push('detached'); svgDelivery(this, 'detached'); },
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
test('Lynx Icon replaces an SVG with an image and clears the image for unknown names', async () => {
  const comp = mount('icon', { name: 'Left', color: '#323233' });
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

test('Loading spinner uses eight real spokes and no mask rendering', async () => {
  const comp = mount('loading', { type: 'spinner', size: '24', color: '#ff0000' });
  await simulate.sleep(10);
  expect(comp.querySelectorAll('.smart-loading__spoke').length).toBe(8);
  expect(comp.data.lynxLoadingColor).toBe('#ff0000');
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

test.each([{ cursor: -1 }, { cursor: 8 }, {}, { cursor: -1, value: '' }])(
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

test('Field ignores stale cursorless echoes from an unfocused native editor', async () => {
  const comp = mount('field', { value: 'old', maxlength: -1 });
  const emit = jest.spyOn(comp.instance, '$emit');
  comp.setData({ value: 'new' });
  await simulate.sleep(0);
  comp.instance.onInput({ detail: { value: '', cursor: -1 } });
  comp.instance.onInput({ detail: { value: 'old', cursor: -1 } });
  expect(emit).not.toHaveBeenCalled();
  expect(comp.data.value).toBe('new');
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
  expect(option.data.value).toBe('selected');
  expect(item.data.columnNum).toBe(2);
  const radioWrite = jest.spyOn(option.instance, 'setData');
  const gridWrite = jest.spyOn(item.instance, 'setData');
  group.setData({ disabled: true });
  grid.setData({ gutter: 12 });
  await simulate.sleep(0);
  expect(radioWrite.mock.calls.map(([patch]) => patch)).toEqual([{ parentDisabled: true }]);
  expect(gridWrite.mock.calls.map(([patch]) => patch)).toEqual([{ gutter: 12 }]);
  expect(option.data.parentDisabled).toBe(true);
  expect(item.data.gutter).toBe(12);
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
  comp.setData({ showClear: true });
  await simulate.sleep(10);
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
  mount(kind, { icon: 'Check', vars: { brand: '#123456' }, color: 'var(--brand, #abadab)' });
  await simulate.sleep(5);
  expect(fills).toEqual(['#123456']);
});

test.each(['scoped-icon', 'scoped-grid'])('an explicit default-shaped %s color still waits for its scope', async kind => {
  fills.length = 0;
  mount(kind, {
    icon: 'Check',
    vars: { iconColor: '#552233' },
    color: 'var(--icon-color, var(--app-B4-N1, #323233))',
  });
  await simulate.sleep(5);
  expect(fills).toEqual(['#552233']);
});

test.each(['scoped-icon', 'scoped-grid'])('a %s stays mounted while switching variables or returning to a previously used expression', async kind => {
  mount(kind, { icon: 'Check', vars: { brand: '#123456', second: '#334466' }, color: 'var(--brand, #abadab)' });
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

const checkPath = 'M0 0 L13 13 Z';
const plusPath = 'M0 0 L24 24 Z';

test.each([['icon', 'name'], ['grid-item', 'icon']])('%s sends one complete SVG when the shape and expression change together', async (kind, name) => {
  mount(kind, { [name]: checkPath, color: 'var(--app-M1)', prefix: 'smart-icon' });
  await simulate.sleep(5);
  const offset = svgSourceEvents.length;
  const instance = svgSourceEvents.at(-1).instance;
  created.at(-1).setData({ ['props.' + name]: plusPath, 'props.color': 'var(--app-M4)' });
  await simulate.sleep(5);
  const updates = svgSourceEvents.slice(offset);
  expect(paintSequence(updates)).toEqual([[plusPath, '#1989FA']]);
  expect(updates[0].instance).toBe(instance);
});

test.each([['icon', 'name'], ['grid-item', 'icon']])('%s retains SVG content and identity as a literal tint becomes a variable', async (kind, name) => {
  mount(kind, { [name]: checkPath, color: '#223344', prefix: 'smart-icon' });
  await simulate.sleep(5);
  const offset = svgSourceEvents.length;
  const instance = svgSourceEvents.at(-1).instance;
  const parent = created.at(-1);
  parent.setData({ 'props.color': 'var(--app-M4)' });
  await simulate.sleep(5);
  parent.setData({ 'props.color': '#223344' });
  await simulate.sleep(5);
  const updates = svgSourceEvents.slice(offset);
  expect(paintSequence(updates)).toEqual([[checkPath, '#1989FA'], [checkPath, '#223344']]);
  expect(updates.every(update => update.instance === instance)).toBe(true);
});

test.each([
  ['var(--app-M4)', 'var(--app-B3-N7)', '#1989FA', 'rgba(0, 0, 0, 0.1)'],
  ['#1989FA', '#aabbcc', '#1989FA', '#aabbcc'],
])('Rate publishes its first and updated drawings directly (%s, %s)', async (color, voidColor, painted, idle) => {
  const props = { value: 2, count: 5, icon: plusPath, voidIcon: checkPath, color, voidColor };
  const start = svgSourceEvents.length;
  mount('rate', props);
  await simulate.sleep(5);
  const initial = svgSourceEvents.slice(start);
  const stars = initial.filter(event => event.source === 'attached').map(event => event.instance);
  expect(stars).toHaveLength(5);
  expect(stars.map(star => paintSequence(initial.filter(event => event.instance === star)))).toEqual([
    [[plusPath, painted], 'attached'],
    [[plusPath, painted], 'attached'],
    [[checkPath, idle], 'attached'],
    [[checkPath, idle], 'attached'],
    [[checkPath, idle], 'attached'],
  ]);
  const offset = svgSourceEvents.length;
  const parent = created.at(-1);
  parent.setData({ 'props.value': 3 });
  await simulate.sleep(5);
  parent.setData({ 'props.value': 2 });
  await simulate.sleep(5);
  const updates = svgSourceEvents.slice(offset);
  expect(paintSequence(updates)).toEqual([[plusPath, painted], [checkPath, idle]]);
  expect(updates.every(event => event.instance === stars[2])).toBe(true);
});

test.each([
  ['clearing the icon', { icon: '' }],
  ['a dot badge', { dot: true }],
  ['a bitmap', { icon: '/photo.png' }],
  ['a badge', { badge: 9 }],
  ['an info value of zero', { info: 0 }],
  ['a custom prefix', { prefix: 'business-icon' }],
  ['the content slot', { useSlot: true }],
])('GridItem restores the current local tint after %s', async (_, exit) => {
  const props = { icon: checkPath, color: 'var(--brand, #ababab)', vars: { brand: '#123456' } };
  const tile = mount('scoped-grid', props);
  await simulate.sleep(5);
  const parent = created.at(-1);
  parent.setData({ props: { ...props, ...exit } });
  await simulate.sleep(5);
  expect(tile.dom.querySelector('.smart-lynx-inline-icon-host')).toBeNull();
  if (exit.useSlot) expect(tile.dom.textContent).toContain('Business content');
  else if (!exit.icon && Object.hasOwn(exit, 'icon')) expect(tile.dom.textContent).toContain('Business glyph');
  else expect(tile.dom.querySelectorAll('smart-icon')).toHaveLength(1);
  parent.setData({ 'props.vars': { brand: '#dddddd' } });
  await simulate.sleep(5);
  const offset = svgSourceEvents.length;
  parent.setData({ props: { ...props, vars: { brand: '#dddddd' } } });
  await simulate.sleep(5);
  expect(paintSequence(svgSourceEvents.slice(offset).filter(event => event.source !== 'detached')))
    .toEqual([[checkPath, '#dddddd'], 'attached']);
  expect(tile.dom.querySelectorAll('svg-render')).toHaveLength(1);
});

test.each(['scoped-icon', 'scoped-grid'])('%s first receives a complete scoped drawing', async kind => {
  const offset = svgSourceEvents.length;
  mount(kind, { name: checkPath, icon: checkPath, vars: { brand: '#123456' }, color: 'var(--brand, #abadab)' });
  await simulate.sleep(5);
  expect(paintSequence(svgSourceEvents.slice(offset))).toEqual([[checkPath, '#123456'], 'attached']);
});


test('Rate preserves half-score taps, disabled colors, and retained stars when count changes', async () => {
  const props = { value: 2.5, count: 5, allowHalf: true, icon: plusPath, voidIcon: checkPath };
  const rate = mount('rate', props);
  await simulate.sleep(5);
  const parent = created.at(-1);
  expect(rate.querySelectorAll('.smart-rate__icon')).toHaveLength(10);
  const thirdHalf = rate.querySelectorAll('.smart-rate__icon')[5];
  const halfGlyph = thirdHalf.querySelector('.smart-icon__image');
  expect(halfGlyph.data.source).toContain(plusPath);
  halfGlyph.dispatchEvent('tap', {bubbles: true, composed: true});
  await simulate.sleep(5);
  expect([parent.data.rateInput, parent.data.rateChange]).toEqual([2.5, 2.5]);

  parent.setData({ 'props.disabled': true, 'props.count': 3 });
  await simulate.sleep(5);
  expect(rate.querySelectorAll('.smart-rate__icon')).toHaveLength(6);
  const remainingHalf = rate.querySelectorAll('.smart-rate__icon')[5];
  expect(remainingHalf.instance).toBe(thirdHalf.instance);
  expect(remainingHalf.querySelector('.smart-icon__image').data.source).toContain('rgba(0, 0, 0, 0.1)');
  rate.querySelectorAll('.smart-rate__icon')[0].querySelector('.smart-icon__image')
    .dispatchEvent('tap', {bubbles: true, composed: true});
  await simulate.sleep(5);
  expect([parent.data.rateInput, parent.data.rateChange]).toEqual([2.5, 2.5]);
});

test('an Icon instance reused with an empty or invalid name discards its previous drawing', async () => {
  const parent = simulate.render(holder, {kind: 'icon', props: {name: 'Check', color: '#112233'}});
  const host = document.createElement('host');
  parent.attach(host);
  await simulate.sleep(5);
  const icon = parent.querySelector('#target').instance;
  parent.detach();
  parent.setData({'props.name': ''});
  expect(parent.querySelector('#target').querySelector('.smart-icon__image')).toBeFalsy();
  parent.attach(host);
  created.push(parent);
  await simulate.sleep(5);
  expect(parent.querySelector('#target').instance).toBe(icon);
  expect(parent.querySelector('#target').querySelector('.smart-icon__image')).toBeFalsy();
  parent.setData({'props.name': 'Plus'});
  await simulate.sleep(5);
  expect(parent.querySelector('#target').querySelector('.smart-icon__image')).toBeTruthy();
  parent.detach();
  parent.setData({'props.name': 'unrecognized_glyph'});
  parent.attach(host);
  await simulate.sleep(5);
  expect(parent.querySelector('#target').querySelector('.smart-icon__image')).toBeFalsy();
});

test.each([
  ['icon', {name: 'Check', color: '#aa2211'}, 'svg-render', '#aa2211'],
  ['icon', {name: 'Check', customStyle: 'color:#aa2211'}, 'svg-render', '#aa2211'],
  ['icon', {name: '/signed.png?x=a+b%2Fc'}, 'image', '/signed.png?x=a+b%2Fc'],
  ['icon', {name: 'Check'}, 'svg-render', 'rgba(0, 0, 0, 0.9)'],
  ['grid-item', {icon: 'Check', prefix: 'smart-icon', info: null, badge: null}, 'svg-render', 'rgba(0, 0, 0, 0.9)'],
])('%s publishes its first %j drawing in the property batch', (kind, props, node, content) => {
  const parent = simulate.render(holder, {kind, props});
  const glyph = parent.querySelector('#target').querySelector('.smart-icon__image');
  expect(glyph).toBeTruthy();
  if (node === 'svg-render') expect(glyph.instance.data.source).toContain(content);
  else {
    expect(glyph.dom.tagName.toLowerCase()).toBe('wx-image');
    expect(parent.querySelector('#target').data.lynxIconFrame.name).toBe(content);
  }
});

test.each([
  [true, 'Business content', 'Business text'],
  [false, 'Business glyph', 'Business content'],
])('GridItem selects its slot before attachment (useSlot: %s)', (useSlot, expected, excluded) => {
  const parent = simulate.render(holder, { kind: 'scoped-grid', props: { useSlot } });
  expect(parent.dom.textContent).toContain(expected);
  expect(parent.dom.textContent).not.toContain(excluded);
  parent.attach(document.createElement('host'));
  created.push(parent);
});


test.each([[2, false, 5], [2.5, true, 10]])(
  'default Rate uses compact drawings from its initial property batch (%s, half %s)',
  async (value, allowHalf, count) => {
    const parent = simulate.render(holder, { kind: 'default-rate', props: { value, allowHalf } });
    const icons = parent.querySelector('#target').querySelectorAll('.smart-rate__icon');
    expect(icons).toHaveLength(count);
    const keys = icons.map(icon => icon.data.lynxIconFrame.name);
    expect(keys).toEqual(allowHalf
      ? ['checkmarkcircle','checkmarkcircle','checkmarkcircle','checkmarkcircle',
        'checkmarkcirclevoid','checkmarkcircle','checkmarkcirclevoid','checkmarkcirclevoid',
        'checkmarkcirclevoid','checkmarkcirclevoid']
      : ['checkmarkcircle','checkmarkcircle','checkmarkcirclevoid','checkmarkcirclevoid','checkmarkcirclevoid']);
    const first = icons.map(icon => ({lynxIconFrame:icon.data.lynxIconFrame}));
    const bytes = first.reduce((total, patch) => total + Buffer.byteLength(JSON.stringify(patch)), 0);
    expect(bytes).toBe(allowHalf ? 695 : 355);
    parent.attach(document.createElement('host'));
    created.push(parent);
    await simulate.sleep(5);
    const selected = icons[allowHalf ? 4 : 2];
    const bridge = jest.spyOn(selected.instance, 'setData');
    parent.setData({'props.value': 3});
    await simulate.sleep(5);
    const writes = bridge.mock.calls.filter(([patch]) => 'lynxIconFrame' in patch);
    expect(writes).toHaveLength(1);
    expect(writes[0][0].lynxIconFrame.name).toBe('checkmarkcircle');
    expect(Buffer.byteLength(JSON.stringify(writes[0][0]))).toBe(62);
  }
);


test('an unbound GridItem shows its named icon slot in the initial template', () => {
  const parent = simulate.render(holder, {kind:'default-grid-slot'});
  expect(parent.dom.textContent).toContain('Unbound icon slot');
});

test('a reused GridItem drops its old projection and uses the new scoped drawing', async () => {
  const props = {icon:checkPath, color:'var(--brand,#abadab)', vars:{brand:'#112233'}};
  const parent = simulate.render(holder, {kind:'scoped-grid', props});
  const host = document.createElement('host');
  parent.attach(host);
  await simulate.sleep(5);
  const tile = parent.querySelector('#scoped-tile');
  const instance = tile.instance;
  expect(tile.querySelector('.smart-icon__image').instance.data.source).toContain('#112233');
  parent.detach();
  parent.setData({props:{...props, icon:plusPath, vars:{brand:'#cc2233'}}});
  const offset = svgSourceEvents.length;
  parent.attach(host);
  created.push(parent);
  await simulate.sleep(5);
  expect(parent.querySelector('#scoped-tile').instance).toBe(instance);
  expect(paintSequence(svgSourceEvents.slice(offset))).toEqual([[plusPath, '#cc2233'], 'attached']);
});

test('Rate keeps custom SVG URIs intact and restores the short default key', async () => {
  const rate = mount('default-rate', { value: 2, allowHalf: false });
  const original = rate.data.icon;
  const custom = 'data:image/svg+xml,' + encodeURIComponent('<svg><path d="M0 0 L6 6 Z" /></svg>');
  const first = rate.querySelector('.smart-rate__icon');
  expect(first.data.lynxIconFrame.name).toBe('checkmarkcircle');
  rate.setData({icon:custom});
  await simulate.sleep(5);
  expect(first.data.lynxIconFrame.name).toBe(custom);
  expect(first.querySelector('.smart-icon__image').instance.data.source).toContain('M0 0 L6 6 Z');
  rate.setData({icon:original});
  await simulate.sleep(5);
  expect(first.data.lynxIconFrame.name).toBe('checkmarkcircle');
});
