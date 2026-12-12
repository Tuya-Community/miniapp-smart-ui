const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const postcss = require('postcss');
const { parseDocument, DomUtils } = require('htmlparser2');

const generated = path.join(__dirname, '../lib/bottom-sheet');
const read = extension => fs.readFileSync(path.join(generated, 'index.' + extension), 'utf8');

test('A capped BottomSheet reserves the header and shrinks only the scrollable body', () => {
  const document = parseDocument(read('wxml'), { xmlMode: true });
  const viewport = DomUtils.findOne(node => node.name === 'scroll-view' && Object.hasOwn(node.attribs, 'wx:else'), document.children);
  assert.match(viewport.attribs.class, /\bsmart-bottom-sheet__scroll\b/);
  assert.equal(viewport.attribs['scroll-y'], '{{true}}');
  assert.equal(DomUtils.findAll(node => node.attribs.class?.includes('smart-bottom-sheet__scroll'),
    document.children).length, 1);

  const rules = {};
  postcss.parse(read('css')).walkRules(rule => {
    rules[rule.selector] ||= {};
    rule.walkDecls(decl => { rules[rule.selector][decl.prop] = decl.value; });
  });
  assert.equal(rules['.smart-bottom-sheet__header']['flex-shrink'], '0');
  assert.equal(rules['.smart-bottom-sheet__scroll']['flex-shrink'], '1');
  assert.equal(rules['.smart-bottom-sheet__scroll']['min-height'], '0');
});
