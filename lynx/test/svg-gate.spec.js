const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const simulate = require('miniprogram-simulate');

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'svg-gate-mount-'));
const root = path.join(scratch, 'lib');
fs.cpSync(path.resolve(__dirname, '../lib'), root, { recursive: true });
fs.symlinkSync(path.resolve(__dirname, '../../node_modules'), path.join(scratch, 'node_modules'), 'junction');

const events = [];
const writes = [];
const mounted = new Set();
const rendered = new Set();
globalThis.captureSvgGateWrite = patch => {
  const keys = ['lynxIconTint', 'lynxIconFrame', 'lynxInlineIconTint', 'lynxGridIconFrame'];
  if (keys.some(key => Object.hasOwn(patch, key))) writes.push(JSON.stringify(patch));
};
const refresh = path.join(root, 'lynx-runtime/refresh.js');
const code = fs.readFileSync(refresh, 'utf8');
if (code.split('owner.setData(changed);').length !== 2) throw Error('Bridge capture point has changed');
fs.writeFileSync(refresh, code.replace('owner.setData(changed);',
  '(globalThis.captureSvgGateWrite(changed), owner.setData(changed));'));

const svg = simulate.load({
  properties: { source: { type: String, observer(source) { events.push({ node: this, source }); } } },
  lifetimes: {
    attached() { events.push({ node: this, lifecycle: 'attached' }); },
    detached() { events.push({ node: this, lifecycle: 'detached' }); },
  },
  template: '<view />',
});

const holder = path.join(root, '__gate');
fs.mkdirSync(holder);
fs.writeFileSync(path.join(holder, 'index.json'), JSON.stringify({
  component: true,
  usingComponents: Object.fromEntries(['icon', 'grid', 'grid-item', 'rate', 'config-provider', 'tabs', 'tab', 'dropdown-menu', 'dropdown-item']
    .map(name => ['smart-' + name, '/' + name + '/index'])),
}));
fs.writeFileSync(path.join(holder, 'index.js'), 'Component({properties:{kind:String,p:Object},methods:{recordRateInput(e){this.setData({rateInput:e.detail});},recordRateChange(e){this.setData({rateChange:e.detail});}}});');
fs.writeFileSync(path.join(holder, 'index.wxml'), `
  <smart-icon wx:if="{{kind === 'icon'}}" id="target" name="{{p.name}}" color="{{p.color}}" custom-style="{{p.style}}"/>
  <smart-grid-item wx:if="{{kind === 'grid'}}" id="target" icon="{{p.name}}" icon-color="{{p.color}}"/>
  <smart-rate wx:if="{{kind === 'rate'}}" id="target" count="{{p.count}}" allow-half="{{p.half}}" value="{{p.value}}" disabled="{{p.disabled}}" bind:input="recordRateInput" bind:change="recordRateChange"/>
  <smart-rate wx:if="{{kind === 'short-rate'}}" id="target" count="{{p.count}}" value="{{p.value}}"
    color="{{p.color}}" void-color="{{p.voidColor}}" icon="{{p.icon}}" void-icon="{{p.voidIcon}}"/>
  <smart-rate wx:if="{{kind === 'bare-rate'}}" id="target"/>
  <smart-rate wx:if="{{kind === 'size-rate'}}" id="target" size="30"/>
  <smart-grid-item wx:if="{{kind === 'bare-slot'}}" id="target"><text slot="icon">Named glyph</text></smart-grid-item>
  <smart-config-provider wx:if="{{kind === 'scoped-icon' || kind === 'scoped-grid' || kind === 'scoped-rate'}}" id="provider" theme-vars="{{p.vars}}">
    <smart-icon wx:if="{{kind === 'scoped-icon' && p.visible !== false}}" id="target" name="{{p.name}}" color="{{p.color}}" />
    <smart-grid wx:if="{{kind === 'scoped-grid'}}"><smart-grid-item id="target" icon="{{p.name}}" icon-color="{{p.color}}" dot="{{p.dot}}" badge="{{p.badge == null ? null : p.badge}}" info="{{p.info == null ? null : p.info}}" icon-prefix="{{p.prefix || 'smart-icon'}}" use-slot="{{p.useSlot}}">
      <text slot="icon">Named glyph</text><text slot="text">Secondary text</text><text>Main content</text>
    </smart-grid-item></smart-grid>
    <smart-rate wx:if="{{kind === 'scoped-rate'}}" id="target" count="{{p.count}}" allow-half="{{p.half}}"
      value="{{p.value}}" color="var(--brand, #abadab)" void-color="var(--app-B3-N7)"/>
  </smart-config-provider>
  <smart-dropdown-menu wx:if="{{kind === 'sparse-menu'}}" id="target">
    <smart-dropdown-item title="{{p.sibling}}"/>
    <smart-dropdown-item id="sparse-item" options="{{p.options}}" value="{{1}}"/>
  </smart-dropdown-menu>
  <smart-tabs wx:if="{{kind === 'tabs'}}" id="target" active="{{p.active}}" ellipsis="{{p.ellipsis}}">
    <smart-tab wx:for="{{p.names}}" wx:key="*this" id="{{item}}" name="{{item}}" title="{{item}}"
      subtitle="{{item === 'A' ? p.subtitle : item === 'B' ? p.second : ''}}"><text>{{item}}</text></smart-tab>
  </smart-tabs>
  <view wx:if="{{kind === 'siblings'}}" id="target">
    <smart-config-provider wx:if="{{p.first}}" theme-vars="{{p.vars}}"><smart-icon name="Check"/></smart-config-provider>
    <smart-icon id="host-icon" name="Check"/><smart-grid-item id="host-grid" icon="Check"/>
    <smart-icon id="direct" name="Check" color="#aa2211"/><smart-rate id="host-rate" value="{{2}}" count="{{5}}"/>
    <smart-config-provider wx:if="{{!p.first}}" theme-vars="{{p.vars}}"><smart-icon name="Check"/></smart-config-provider>
  </view>`);
const input = simulate.load({ properties: { value: null }, template: '<view />' });
const component = simulate.load(path.join(holder, 'index'), 'svg-gate-holder', {
  rootPath: root, usingComponents: { 'svg-render': svg, input },
});

beforeEach(() => { events.length = 0; writes.length = 0; });
afterEach(() => {
  for (const parent of rendered) {
    if (!mounted.has(parent)) attach(parent);
    parent.detach();
  }
  rendered.clear();
  mounted.clear();
  return settle();
});
afterAll(() => {
  delete globalThis.captureSvgGateWrite;
  fs.rmSync(scratch, { recursive: true, force: true });
});

function attach(parent, host = document.createElement('host')) {
  parent.attach(host);
  mounted.add(parent);
  return host;
}
function det(parent) {
  parent.detach();
  mounted.delete(parent);
}
function draw(kind, p = {}) {
  const parent = simulate.render(component, { kind, p });
  rendered.add(parent);
  return parent;
}
function mount(kind, p) {
  const parent = draw(kind, p);
  attach(parent);
  return parent;
}
function set(parent, p) {
  parent.setData({ p: { ...parent.data.p, ...p } });
}
function target(parent) {
  return parent.querySelector('#target');
}
function glyph(component) {
  return component.querySelector('.smart-icon__image');
}
function stars(component) {
  return component.querySelectorAll('.smart-rate__icon').map(glyph);
}
function paint(source) {
  if (!source) return null;
  return [source.match(/\bd="([^"]+)"/)?.[1], source.match(/\bfill="([^"]+)"/)?.[1]];
}
function paints(log = events, node) {
  return log.filter(e => !node || e.node === node).map(e => paint(e.source)).filter(p => p?.[1]);
}
function fills(log = events, node) {
  return paints(log, node).map(([, fill]) => fill);
}
const settle = () => simulate.sleep(5);
const check = 'M0 0 L13 13 Z';
const plus = 'M0 0 L24 24 Z';
const blue = '#1989FA';
const orange = '#FF592A';
const gray = 'rgba(0, 0, 0, 0.1)';
const scoped = { name: check, color: 'var(--brand, #abadab)', vars: { brand: '#123456' } };

test.each([
  [{ color: 'var(--app-M1, #101010)' }, orange],
  [{ style: 'color:var(--app-M1)' }, orange],
  [{ color: 'var(--icon-color, #ff00ff)' }, '#ff00ff'],
])('I01 explicit Icon tint resolves %j', async (input, expected) => {
  mount('icon', { name: check, ...input });
  await settle();
  expect(fills()).toEqual([expected]);
});

test.each(['icon', 'grid'])('I02 %s keeps SVG identity through same-name variable changes', async kind => {
  const parent = mount(kind, { name: check, color: 'var(--app-M1)' });
  await settle();
  const original = glyph(target(parent)).instance;
  events.length = 0;
  set(parent, { color: 'var(--app-M4)' });
  await settle();
  set(parent, { color: 'var(--app-M4, #444444)' });
  await settle();
  set(parent, { color: 'var(--app-M4, #444444)' });
  await settle();
  expect(events.map(e => e.lifecycle || paint(e.source))).toEqual([[check, blue]]);
  expect(glyph(target(parent)).instance).toBe(original);
});

test.each(['scoped-icon', 'scoped-grid'])('I03 %s receives only local color on normal link', async kind => {
  mount(kind, scoped);
  await settle();
  expect(paints()).toEqual([[check, '#123456']]);
});

test.each(['scoped-icon', 'scoped-grid'])('I04 %s resolves an explicit default-shaped variable from the provider', async kind => {
  mount(kind, { name: check, vars: { iconColor: '#552233' }, color: 'var(--icon-color, var(--app-B4-N1, #323233))' });
  await settle();
  expect(fills()).toEqual(['#552233']);
});

test.each(['scoped-icon', 'scoped-grid'])('I05 %s reuses its SVG when switching vars and returning to the refreshed scope', async kind => {
  const parent = mount(kind, { ...scoped, vars: { brand: '#123456', second: '#334466' } });
  await settle();
  const original = glyph(target(parent)).instance;
  events.length = 0;
  set(parent, { color: 'var(--second, #abadab)' });
  await settle();
  set(parent, { color: 'var(--second, #fff)' });
  await settle();
  expect(fills()).toEqual(['#334466']);
  set(parent, { color: '#ffffff' });
  await settle();
  set(parent, { vars: { brand: '#dddddd' } });
  await settle();
  events.length = 0;
  set(parent, { color: scoped.color });
  await settle();
  expect(events.map(e => e.lifecycle || paint(e.source))).toEqual([[check, '#dddddd']]);
  expect(glyph(target(parent)).instance).toBe(original);
});

test('I06 late GridItem gets a resolved host variable on its first effective SVG', async () => {
  const parent = mount('grid', { name: '', color: 'var(--app-B4-N2, #abcdef)' });
  await settle();
  set(parent, { name: check });
  await settle();
  expect(fills()).toEqual(['rgba(0, 0, 0, 0.7)']);
});

test.each([
  ['empty', '', false], ['invalid', 'unrecognized_glyph', false],
  ['same-stack empty with queued update', '', true],
])('I07 Icon clears a reused instance with %s input', async (_, name, queued) => {
  const parent = mount('icon', { name: check, color: '#112233' });
  const host = parent.dom.parentNode;
  await settle();
  const instance = target(parent).instance;
  if (queued) set(parent, { name: plus, color: 'var(--app-M4)' });
  det(parent);
  set(parent, { name });
  if (!queued) await settle();
  attach(parent, host);
  await settle();
  expect(target(parent).instance).toBe(instance);
  expect(glyph(target(parent))).toBeFalsy();
});

test.each([
  ['icon', { name: check, color: '#aa2211' }, '#aa2211'],
  ['icon', { name: check, style: 'color:#aa2211' }, '#aa2211'],
  ['icon', { name: check }, 'rgba(0, 0, 0, 0.9)'],
  ['grid', { name: check }, 'rgba(0, 0, 0, 0.9)'],
])('I08 first %s template paints %j before attach', (kind, input, color) => {
  const parent = draw(kind, input);
  expect(paint(glyph(target(parent))?.data.source)).toEqual([check, color]);
});

test('I09 first Icon template selects the bitmap renderer', () => {
  const src = '/signed.png?x=a+b%2Fc';
  const node = glyph(target(draw('icon', { name: src })));
  expect(node?.dom.tagName.toLowerCase()).toBe('wx-image');
});

test('I10 first Icon template has no image for an empty or invalid name', () => {
  for (const name of ['', 'unknown_stamp']) expect(glyph(target(draw('icon', { name })))).toBeFalsy();
});

test.each([true, false])('I11 an unrelated Provider leaves sibling host drawings available (Provider first: %s)', first => {
  const parent = draw('siblings', { first, vars: { iconColor: '#c90080' } });
  const ids = ['host-icon', 'host-grid', 'direct'];
  const initial = ids.map(id => paint(glyph(parent.querySelector('#' + id))?.data.source)?.[1]);
  expect(Object.fromEntries(ids.map((id, i) => [id, initial[i]]))).toEqual({
    'host-icon': 'rgba(0, 0, 0, 0.9)', 'host-grid': 'rgba(0, 0, 0, 0.9)', direct: '#aa2211',
  });
});

test('I12 new SVG under a reused Provider first receives its local color', async () => {
  const parent = mount('scoped-icon', { name: 'Check', color: 'var(--brand,#abcdef)', visible: false, vars: { brand: '#cd0066' } });
  await settle();
  const provider = parent.querySelector('#provider').instance;
  const host = parent.dom.parentNode;
  events.length = 0;
  det(parent);
  parent.setData({ 'p.visible': true });
  attach(parent, host);
  await settle();
  expect(parent.querySelector('#provider').instance).toBe(provider);
  expect(fills()).toEqual(['#cd0066']);
});

test('G01 first GridItem template selects both valid slot routes', () => {
  const slotted = draw('scoped-grid', { useSlot: true });
  expect(slotted.dom.textContent).toContain('Main content');
  expect(slotted.dom.textContent).not.toContain('Secondary text');
  expect(draw('scoped-grid', {}).dom.textContent).toContain('Named glyph');
  expect(draw('bare-slot').dom.textContent).toContain('Named glyph');
});

test('G02 a reused GridItem uses the current scope on reattach', async () => {
  const parent = mount('scoped-grid', scoped);
  await settle();
  const instance = target(parent).instance;
  const host = parent.dom.parentNode;
  det(parent);
  set(parent, { name: plus, vars: { brand: '#cc2233' } });
  attach(parent, host);
  await settle();
  expect(target(parent).instance).toBe(instance);
  expect(paint(glyph(target(parent)).data.source)).toEqual([plus, '#cc2233']);
});

const gridExits = [
  ['empty name', { name: '' }], ['dot', { dot: true }], ['bitmap', { name: '/photo.png' }],
  ['badge', { badge: 9 }], ['zero info', { info: 0 }], ['custom prefix', { prefix: 'business-icon' }],
  ['whole-item slot', { useSlot: true }],
];

async function cycleGrid(exit) {
  const parent = mount('scoped-grid', scoped);
  const provider = parent.querySelector('#provider');
  await settle();
  set(parent, exit);
  await settle();
  expect(provider.dom.querySelector('.smart-lynx-inline-icon-host')).toBeNull();
  if (exit.useSlot) expect(provider.dom.textContent).toContain('Main content');
  else if (exit.name === '') expect(provider.dom.textContent).toContain('Named glyph');
  else expect(provider.dom.querySelectorAll('smart-icon')).toHaveLength(1);
  set(parent, { vars: { brand: '#dddddd' } });
  await settle();
  events.length = 0;
  parent.setData({ p: { ...scoped, vars: { brand: '#dddddd' } } });
  await settle();
  return parent;
}
test.each(gridExits)('G03 GridItem renders the updated final drawing after %s', async (_, exit) => {
  const parent = await cycleGrid(exit);
  expect(paint(glyph(target(parent)).data.source)).toEqual([check, '#dddddd']);
  expect(parent.querySelector('#provider').dom.querySelectorAll('svg-render')).toHaveLength(1);
});

test.each(['bare-rate', 'size-rate'])('R01 %s has all five star positions before attach', kind => {
  expect(target(draw(kind)).querySelectorAll('.smart-rate__icon')).toHaveLength(5);
});

test.each([[2, false, 5], [2.5, true, 10]])('R02 Rate seeds the final positions and default shapes (%s, half %s)', async (value, half, count) => {
  const parent = mount('rate', { value, half, count: 5 });
  await settle();
  const icons = stars(target(parent));
  expect(icons).toHaveLength(count);
  expect(icons.map(icon => paint(icon.data.source)?.[0]?.split(' ')[0])).toEqual(half
    ? ['M639.232','M639.232','M639.232','M639.232','M511.658667','M639.232','M511.658667','M511.658667','M511.658667','M511.658667']
    : ['M639.232','M639.232','M511.658667','M511.658667','M511.658667']);
});

test.each([
  ['expanding count', { value: 1, count: 2 }, { value: 4, count: 5 }, [[2, 'M639.232'], [3, 'M639.232'], [4, 'M511.658667']]],
  ['enabling half stars while increasing', { value: 1, count: 5 }, { value: 4.5, half: true }, [[3, 'M639.232']]],
  ['enabling half stars while decreasing', { value: 5, count: 5 }, { value: 2.5, half: true }, [[7, 'M511.658667'], [9, 'M511.658667']]],
])('R03 Rate gives each new position only its new drawing when %s', async (_, before, after, positions) => {
  const parent = mount('rate', before);
  await settle();
  const old = stars(target(parent)).map(s => s.instance);
  events.length = 0;
  set(parent, after);
  await settle();
  const icons = stars(target(parent));
  for (const [index, shape] of positions) {
    const star = icons[index].instance;
    expect(old).not.toContain(star);
    expect(paints(events, star).map(([d, tint]) => [d.split(' ')[0], tint]))
      .toEqual([[shape, shape === 'M639.232' ? blue : gray]]);
  }
});

test('R04 Rate changes only the third SVG and preserves all nodes during 2 to 3 to 2', async () => {
  const parent = mount('rate', { value: 2, count: 5 });
  await settle();
  const original = stars(target(parent)).map(s => s.instance);
  for (const [value, expected] of [[3, 'M639.232'], [2, 'M511.658667']]) {
    events.length = 0;
    set(parent, { value });
    await settle();
    expect(stars(target(parent)).map(s => s.instance)).toEqual(original);
    const final = paints(events, original[2]).at(-1);
    expect(final?.[0]?.split(' ')[0]).toBe(expected);
    expect(final?.[1]).toBe(value === 3 ? blue : gray);
    expect(events.every(e => e.node === original[2] && !e.lifecycle)).toBe(true);
  }
});

test.each([[2, false, 355], [2.5, true, 695]])('R05 default Rate avoids sending static SVGs in mount paint patches (%s, half %s)', async (value, half, maxBytes) => {
  mount('rate', { value, half, count: 5 });
  await settle();
  expect(writes).toHaveLength(half ? 10 : 5);
  expect(writes.join('')).not.toMatch(/data:image|%3Csvg|<svg/i);
  expect(writes.reduce((bytes, patch) => bytes + Buffer.byteLength(patch), 0)).toBeLessThanOrEqual(maxBytes);
});

test('R06 default Rate uses at most 62 paint bytes for 2 to 3', async () => {
  const parent = mount('rate', { value: 2, count: 5 });
  await settle();
  writes.length = 0;
  set(parent, { value: 3 });
  await settle();
  expect(writes).toHaveLength(1);
  expect(Buffer.byteLength(writes[0])).toBeLessThanOrEqual(62);
});

test('R07 Rate preserves a custom URI and can restore the default drawing', async () => {
  const parent = mount('rate', { value: 2, count: 5 });
  await settle();
  const rate = target(parent);
  const original = rate.data.icon;
  const custom = 'data:image/svg+xml,' + encodeURIComponent('<svg><path d="M0 0 L6 6 Z" /></svg>');
  rate.setData({ icon: custom });
  await settle();
  expect(paint(stars(rate)[0].data.source)?.[0]).toBe('M0 0 L6 6 Z');
  rate.setData({ icon: original });
  await settle();
  expect(paint(stars(rate)[0].data.source)?.[0]).toMatch(/^M639\.232/);
});

test.each(['icon', 'grid'])('K01 %s changes shape and variable without a mixed drawing', async kind => {
  const parent = mount(kind, { name: check, color: 'var(--app-M1)' });
  await settle();
  const original = glyph(target(parent)).instance;
  events.length = 0;
  set(parent, { name: plus, color: 'var(--app-M4)' });
  await settle();
  expect(events.map(e => e.lifecycle || paint(e.source))).toEqual([[plus, blue]]);
  expect(events.every(e => e.node === original)).toBe(true);
});

test.each(['icon', 'grid'])('K02 %s stays painted from direct to variable color', async kind => {
  const parent = mount(kind, { name: check, color: '#223344' });
  await settle();
  const original = glyph(target(parent)).instance;
  events.length = 0;
  set(parent, { color: 'var(--app-M4)' });
  await settle();
  expect(events.map(e => e.lifecycle || paint(e.source))).toEqual([[check, blue]]);
  expect(events.every(e => e.node === original)).toBe(true);
});

test.each(gridExits)('K03 GridItem first paints the current scope after %s', async (_, exit) => {
  const parent = await cycleGrid(exit);
  const node = glyph(target(parent)).instance;
  const resumed = events.filter(e => e.lifecycle !== 'detached');
  expect(resumed.every(e => e.node === node)).toBe(true);
  const sequence = resumed.map(e => e.lifecycle || paint(e.source));
  expect(sequence.filter(step => Array.isArray(step))).toEqual([[check, '#dddddd']]);
  expect(sequence.filter(step => step === 'attached')).toHaveLength(1);
  expect(sequence.slice(sequence.findIndex(step => Array.isArray(step)) + 1)).not.toContain(null);
});

test('K04 Rate changes the third shape directly to its new color', async () => {
  const parent = mount('rate', { value: 2, count: 5 });
  await settle();
  const original = stars(target(parent)).map(star => star.instance);
  events.length = 0;
  set(parent, { value: 3 });
  await settle();
  expect(stars(target(parent)).map(star => star.instance)).toEqual(original);
  expect(events.every(e => e.node === original[2])).toBe(true);
  const sequence = events.map(event => {
    const drawing = paint(event.source);
    return event.lifecycle || (drawing && [drawing[0].split(' ')[0], drawing[1]]);
  });
  expect(sequence).toEqual([['M639.232', blue]]);
});

test('R08 Rate handles half-score taps, disabled taps and retained star positions', async () => {
  const parent = mount('rate', { value: 2.5, half: true, count: 5 });
  await settle();
  const original = stars(target(parent));
  expect(original).toHaveLength(10);
  expect(paint(original[5].data.source)?.[0]).toMatch(/^M639\.232/);
  original[5].dispatchEvent('tap', { bubbles: true, composed: true });
  await settle();
  expect([parent.data.rateInput, parent.data.rateChange]).toEqual([2.5, 2.5]);
  set(parent, { disabled: true, count: 3 });
  await settle();
  const remaining = stars(target(parent));
  expect(remaining).toHaveLength(6);
  expect(remaining[5].instance).toBe(original[5].instance);
  expect(paint(remaining[5].data.source)?.[1]).toBe(gray);
  remaining[0].dispatchEvent('tap', { bubbles: true, composed: true });
  await settle();
  expect([parent.data.rateInput, parent.data.rateChange]).toEqual([2.5, 2.5]);
});

test.each([true, false])('R09 a bound default Rate keeps the same initial nodes beside a Provider (first: %s)', first => {
  const standalone = target(draw('rate', { value: 2, count: 5 }));
  const sibling = draw('siblings', { first, vars: { iconColor: '#c90080' } }).querySelector('#host-rate');
  expect(stars(sibling)).toHaveLength(5);
  expect(stars(sibling).filter(Boolean)).toHaveLength(stars(standalone).filter(Boolean).length);
});

test.each(['icon', 'grid'])('I13 %s keeps its shape and confirms the final direct-to-variable tint', async kind => {
  const parent = mount(kind, { name: check, color: '#223344' });
  await settle();
  const original = glyph(target(parent)).instance;
  set(parent, { color: 'var(--app-M4)' });
  await settle();
  expect(glyph(target(parent)).instance).toBe(original);
  expect(paint(glyph(target(parent)).data.source)).toEqual([check, blue]);
});

test.each(['icon', 'grid'])('I14 %s confirms final shape and tint together without remounting', async kind => {
  const parent = mount(kind, { name: check, color: 'var(--app-M1)' });
  await settle();
  const original = glyph(target(parent)).instance;
  set(parent, { name: plus, color: 'var(--app-M4)' });
  await settle();
  expect(glyph(target(parent)).instance).toBe(original);
  expect(paint(glyph(target(parent)).data.source)).toEqual([plus, blue]);
});

test('I15 an attached Icon paints each final variable and skips repeated physical writes', async () => {
  const parent = mount('icon', { name: check, color: 'var(--app-M1)' });
  await settle();
  writes.length = 0;
  set(parent, { color: 'var(--app-M1)' });
  await settle();
  expect(writes).toEqual([]);
  set(parent, { color: 'var(--app-M1, #444444)' });
  await settle();
  expect(writes.length).toBeLessThanOrEqual(1);
  writes.length = 0;
  set(parent, { color: 'var(--app-M1, #444444)' });
  await settle();
  expect(writes).toEqual([]);
  expect(paint(glyph(target(parent)).data.source)).toEqual([check, orange]);
});

test.each(['scoped-icon', 'scoped-grid'])('I16 a %s has an SVG node by attach return even when variable paint is pending', kind => {
  const parent = mount(kind, scoped);
  expect(glyph(target(parent))?.dom.tagName.toLowerCase()).toBe('svg-render');
});

test.each([[2, false, 5], [2.5, true, 10]])('R10 scoped Rate attaches the final number of SVG nodes (%s, half %s)', (value, half, count) => {
  const parent = mount('scoped-rate', { value, half, count: 5, vars: { brand: '#cd0066' } });
  expect(stars(target(parent)).filter(Boolean)).toHaveLength(count);
});

test('G04 badge delegation keeps the Icon fallback scope and restores local color on inline return', async () => {
  const parent = mount('scoped-grid', scoped);
  await settle();
  set(parent, { badge: 9 });
  await settle();
  const provider = parent.querySelector('#provider');
  expect(provider.dom.querySelectorAll('smart-icon')).toHaveLength(1);
  const delegated = events.slice().reverse().find(event => paint(event.source)?.[1] === '#abadab');
  expect(delegated).toBeTruthy();
  set(parent, { vars: { brand: '#7755ff' } });
  await settle();
  expect(paints(events, delegated.node).at(-1)).toEqual([check, '#abadab']);
  set(parent, { badge: null });
  await settle();
  expect(paint(glyph(target(parent)).data.source)).toEqual([check, '#7755ff']);
});

test('D01 Lynx sparse title scan retains the sibling and selects the first strict match', async () => {
  const parent = mount('sparse-menu', { sibling: 'Before', options: [{ value: 1, text: 'Old' }] });
  await settle();
  set(parent, {
    sibling: 'Updated',
    options: [
      { value: 0, text: 'Zero' }, , null, { value: '1', text: 'String' },
      { value: 1, text: 'First' }, { value: 1, text: 'Duplicate' },
    ],
  });
  await settle();
  expect(target(parent).data.itemListData.map(item => item.title)).toEqual(['Updated', 'First']);
});

test('D02 Lynx sparse options retain the shared empty row and null tap', async () => {
  const parent = mount('sparse-menu', {
    sibling: 'Sibling', options: [{ value: 0, text: 'zero' }, , null, { value: 1, text: 'one' }],
  });
  const item = parent.querySelector('#sparse-item');
  target(parent).instance.getChildWrapperStyle = async () => 'top:10px';
  item.instance.toggle(true);
  await simulate.sleep(20);
  const rows = item.querySelectorAll('.smart-dropdown-item__option');
  expect(rows).toHaveLength(4);
  const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    rows[2].dispatchEvent('tap');
    await settle();
    expect(errors.mock.calls).toEqual([[expect.stringContaining("Cannot read properties of null (reading 'value')")]]);
  } finally {
    errors.mockRestore();
  }
});

test.each([false, true])('T01 first Tabs relation batch retains B when missing arrives (initially empty: %s)', async initiallyEmpty => {
  const names = ['A', 'B', 'C'];
  const parent = mount('tabs', { names: initiallyEmpty ? [] : names, active: 'B', ellipsis: true });
  if (initiallyEmpty) {
    await settle();
    parent.setData({ 'p.names': names });
  }
  parent.setData({ 'p.active': 'missing' });
  await simulate.sleep(20);
  const tabs = target(parent);
  expect(tabs.data.tabs[tabs.data.currentIndex].title).toBe('B');
  expect(tabs.instance.children.map(child => [child.data.title, !!child.data.active, !!child.data.shouldShow]))
    .toEqual([['A', false, false], ['B', true, true], ['C', false, false]]);
});

test('T02 Lynx ellipsis and subtitle changes retain the shared flags until a related update', async () => {
  const parent = mount('tabs', { names: ['A', 'B'], active: 'A', ellipsis: true, second: 'Second' });
  await simulate.sleep(20);
  const tabs = target(parent);
  set(parent, { ellipsis: false });
  await settle();
  expect(tabs.data.scrollable).toBe(false);
  set(parent, { subtitle: 'First' });
  await settle();
  expect(tabs.data.hasSubTitle).toBe(false);
  set(parent, { active: 'B' });
  await settle();
  expect(tabs.data.hasSubTitle).toBe(true);
});

test('a name-only change reads the current Provider version before painting the new shape', async () => {
  const parent = mount('scoped-icon', scoped);
  await settle();
  const original = glyph(target(parent)).instance;
  events.length = 0;
  parent.querySelector('#provider').setData({ themeVars: { brand: '#777777' } });
  target(parent).setData({ name: plus });
  await settle();
  expect(events.map(e => e.lifecycle || paint(e.source))).toEqual([[plus, '#777777']]);
  expect(events.every(e => e.node === original)).toBe(true);
});

test.each([false, true])('GridItem reads the new brand on a same-stack return (same batch: %s)', async sameBatch => {
  const parent = mount('scoped-grid', scoped);
  await settle();
  set(parent, { name: '' });
  events.length = 0;
  if (sameBatch) {
    set(parent, { vars: { brand: '#dddddd' }, name: plus });
  } else {
    set(parent, { vars: { brand: '#dddddd' } });
    set(parent, { name: plus });
  }
  await settle();
  const node = glyph(target(parent)).instance;
  const resumed = events.filter(e => e.lifecycle !== 'detached');
  expect(resumed.every(e => e.node === node)).toBe(true);
  expect(paints(resumed)).toEqual([[plus, '#dddddd']]);
  expect(resumed.filter(e => e.lifecycle === 'attached')).toHaveLength(1);
});

test.each(['scoped-icon', 'scoped-grid'])('%s reattaches with only the current effective drawing', async kind => {
  const parent = mount(kind, { ...scoped, vars: { brand: '#2288ff' } });
  await settle();
  const original = target(parent).instance;
  const host = parent.dom.parentNode;
  events.length = 0;
  set(parent, { vars: { brand: '#aa2211' } });
  det(parent);
  set(parent, { name: plus, vars: { brand: '#ee5599' } });
  expect(paints()).toEqual([]);
  const reattachOffset = events.length;
  attach(parent, host);
  await settle();
  expect(target(parent).instance).toBe(original);
  const drawing = glyph(target(parent)).instance;
  const attached = events.slice(reattachOffset);
  expect(attached.every(e => e.node === drawing)).toBe(true);
  expect(attached.filter(e => e.lifecycle).map(e => e.lifecycle)).toEqual(['attached']);
  expect(attached.filter(e => !e.lifecycle).map(e => paint(e.source))).toEqual([[plus, '#ee5599']]);
});

test('Rate updates only the third short-path star to its new drawing and color', async () => {
  const parent = mount('short-rate', {
    count: 5, value: 2, icon: plus, voidIcon: check,
    color: 'var(--app-M4,#c000b2)', voidColor: 'var(--app-M1,#c000b2)',
  });
  await settle();
  const original = stars(target(parent)).map(star => star.instance);
  expect(paint(stars(target(parent))[2].data.source)).toEqual([check, orange]);
  events.length = 0;
  set(parent, { value: 3 });
  await settle();
  expect(stars(target(parent)).map(star => star.instance)).toEqual(original);
  expect(events.map(e => e.lifecycle || paint(e.source))).toEqual([[plus, blue]]);
  expect(events.every(e => e.node === original[2])).toBe(true);
});

test('Rate enables and lowers the score in one update', async () => {
  const p = mount('rate', { count: 5, value: 3, disabled: true });
  await settle();
  const third = stars(target(p))[2].instance;
  events.length = 0;
  set(p, { value: 2, disabled: false });
  await settle();
  expect(stars(target(p))[2].instance).toBe(third);
  const seq = events.filter(e => e.node === third).map(e => {
    const v = paint(e.source);
    return e.lifecycle || (v && [v[0].split(' ')[0], v[1]]);
  });
  expect(seq).toEqual([['M511.658667', gray]]);
});

test.each(['icon', 'grid'])('%s stays painted on reattach and replay', async kind => {
  const p = mount(kind, { name: check, color: 'var(--app-M4)' });
  await settle();
  const host = p.dom.parentNode;
  const node = glyph(target(p)).instance;
  events.length = 0;
  det(p);
  attach(p, host);
  target(p).setData(kind === 'icon' ? { customStyle: 'width:30px' } : { dot: false });
  await settle();
  expect(glyph(target(p)).instance).toBe(node);
  expect(events.map(e => e.lifecycle || e.source)).toEqual(['detached', 'attached']);
});

test.each(['', '/one.png'])('Icon ignores a pending tint from %j', async name => {
  const p = mount('icon', { name, color: '' });
  await settle();
  events.length = 0;
  set(p, { color: 'var(--app-M4)' });
  set(p, { name: check, color: '' });
  await settle();
  const sources = events.filter(e => !e.lifecycle).map(e => paint(e.source));
  expect(sources).toEqual([[check, 'rgba(0, 0, 0, 0.9)']]);
});

test('Rate does not send the new void color to a star selected in the same update', async () => {
  const parent = mount('short-rate', {
    count: 5, value: 2, icon: check, voidIcon: check,
    color: 'var(--app-M4)', voidColor: 'var(--app-M1)',
  });
  await settle();
  const third = stars(target(parent))[2].instance;
  events.length = 0;
  set(parent, { value: 3, voidColor: 'var(--missing,#128866)' });
  await settle();
  expect(stars(target(parent))[2].instance).toBe(third);
  expect(events.filter(e => e.node === third).map(e => e.lifecycle || paint(e.source))).toEqual([[check, blue]]);
});

test.each(['data:image/svg+xml;base64,PHN2Zz4=', 'unknown_stamp'])(
  'Icon ignores a variable tint from %s before drawing a default-color SVG',
  async name => {
    const parent = mount('icon', { name, color: '' });
    await settle();
    events.length = 0;
    set(parent, { color: 'var(--app-M4)' });
    set(parent, { name: check, color: '' });
    await settle();
    expect(events.filter(e => !e.lifecycle).map(e => paint(e.source))).toEqual([[check, 'rgba(0, 0, 0, 0.9)']]);
  }
);

test.each(['icon', 'grid'])('%s stays painted when its variable changes just after reattach', async kind => {
  const parent = mount(kind, { name: check, color: 'var(--app-M4)' });
  await settle();
  const host = parent.dom.parentNode;
  const original = glyph(target(parent)).instance;
  events.length = 0;
  det(parent);
  attach(parent, host);
  target(parent).setData(kind === 'icon' ? { color: 'var(--app-M1)' } : { iconColor: 'var(--app-M1)' });
  await settle();
  expect(glyph(target(parent)).instance).toBe(original);
  expect(events.map(e => e.lifecycle || paint(e.source))).toEqual(['detached', 'attached', [check, orange]]);
});
