const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const postcss = require('postcss');

test('Toast centers within both viewport edges while preserving its width limit', () => {
  const source = fs.readFileSync(path.join(__dirname, '../lib/toast/index.css'), 'utf8');
  const css = postcss.parse(source);
  const rules = new Map();
  css.walkRules(rule => {
    const style = rules.get(rule.selector) || {};
    rule.walkDecls(declaration => { style[declaration.prop] = declaration.value; });
    rules.set(rule.selector, style);
  });
  const container = rules.get('.smart-toast__container');
  assert.equal(container.left, '0');
  assert.equal(container.right, '0');
  assert.equal(container['flex-direction'], 'column');
  assert.equal(container['align-items'], 'center');
  assert.equal(container.transform, 'translateY(-50%)');
  assert.equal(container['pointer-events'], 'none');
  assert.equal(rules.get('.smart-toast')['pointer-events'], 'auto');
  assert.equal(rules.get('.smart-toast--text')['max-width'], 'var(--toast-text-max-width, 280px)');
});
