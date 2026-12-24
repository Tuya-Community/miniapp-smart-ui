const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const postcss = require('postcss');
const { parseDocument, DomUtils } = require('htmlparser2');

function toastStyles() {
  const source = fs.readFileSync(path.join(__dirname, '../lib/toast/index.css'), 'utf8');
  const css = postcss.parse(source);
  const rules = new Map();
  css.walkRules(rule => {
    const style = rules.get(rule.selector) || {};
    rule.walkDecls(declaration => { style[declaration.prop] = declaration.value; });
    rules.set(rule.selector, style);
  });
  return rules;
}

test('Toast centers within both viewport edges without intercepting the page', () => {
  const rules = toastStyles();
  const container = rules.get('.smart-toast__container');
  assert.equal(container.left, '0');
  assert.equal(container.right, '0');
  assert.equal(container['flex-direction'], 'column');
  assert.equal(container['align-items'], 'center');
  assert.equal(container.transform, 'translateY(-50%)');
  assert.equal(container['pointer-events'], 'none');
  assert.equal(rules.get('.smart-toast')['pointer-events'], 'auto');
});

test('Toast text width excludes surface padding and border', () => {
  const styles = toastStyles();
  const surface = styles.get('.smart-toast--text');
  assert.equal(surface.padding, 'var(--toast-text-padding, 14px 16px)');
  assert.equal(surface['min-width'], undefined);
  assert.equal(surface['max-width'], '100%');
  const content = styles.get('.smart-toast__text-content');
  assert.equal(content['min-width'], 'var(--toast-text-min-width, 124px)');
  assert.equal(content['max-width'], 'var(--toast-text-max-width, 280px)');
  assert.equal(content.padding, undefined);
  assert.equal(content.border, undefined);

  const source = fs.readFileSync(path.join(__dirname, '../lib/toast/index.wxml'), 'utf8');
  const tree = parseDocument(source, { xmlMode: true }).children;
  const body = DomUtils.findOne(node => node.attribs.class?.startsWith('smart-toast__body '), tree);
  assert.match(body.attribs.class, /type === 'text' \|\| type === 'html' \? 'smart-toast__text-content'/);
  assert.match(body.attribs.style, /width \? \('width: ' \+ width \+ 'px'\)/);
  assert.match(body.parent.attribs.style, /type !== 'text' && type !== 'html' && width/);
  for (const tag of ['text', 'rich-text', 'slot']) {
    assert.ok(DomUtils.findOne(node => node.name === tag, body.children), tag);
  }
  assert.equal(DomUtils.findAll(node => node.name === 'slot', tree).length, 1);
  assert.equal(styles.get('.smart-toast')['font-size'], 'var(--toast-font-size, 14px)');
  assert.equal(styles.get('.smart-toast')['line-height'], 'var(--toast-line-height, 16px)');
});
