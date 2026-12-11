const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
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

test('NavBar limits each built-in label on the text node that draws it', () => {
  const doc = parseDocument(read('nav-bar', 'wxml'), { xmlMode: true });
  const labels = DomUtils.findAll(node => node.name === 'text' &&
    /smart-nav-bar__label/.test(node.attribs.class || ''), doc.children);
  assert.deepEqual(labels.map(node => DomUtils.textContent(node).trim()).sort(),
    ['{{ leftText }}', '{{ leftText }}', '{{ rightText }}', '{{ title }}']);
  for (const node of labels) assert.equal(node.attribs['text-maxline'], '1');
});

test('IndexBar stacks the fixed sidebar above sticky anchors as one unit', () => {
  const doc = parseDocument(read('index-bar', 'wxml'), { xmlMode: true });
  const sidebar = DomUtils.findOne(node => /\bsmart-index-bar__sidebar\b/.test(node.attribs.class || ''), doc.children);
  assert.match(sidebar.attribs.style, /zIndex\s*\+\s*1/);
  assert.equal(declarations('index-bar', '.smart-index-bar__sidebar').position, 'fixed');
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

test('Row publishes the measured track width to current and newly linked children', async () => {
  const { sourceModule } = require('./helpers.cjs');
  let width = 345;
  const { measureTracks } = sourceModule('lynx-runtime/tracks.ts', {
    '../common/utils': { getRect: async () => ({ width }) },
  });
  const relation = { linked() {} };
  const options = { relation: { relations: { col: relation } } };
  measureTracks(options, '.smart-row');
  const widths = [];
  const child = { setData: patch => widths.push(patch.lynxTrackWidth) };
  const row = { children: [child], ...options.methods };
  await row.measureLynxTracks();
  relation.linked.call(row, child);
  width = 215;
  await row.measureLynxTracks();
  assert.deepEqual(widths, [345, 345, 215]);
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
