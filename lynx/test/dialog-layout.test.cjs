const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseDocument, DomUtils } = require('htmlparser2');
const postcss = require('postcss');

function template(component) {
  const source = fs.readFileSync(path.join(__dirname, '../lib', component, 'index.wxml'), 'utf8');
  return parseDocument(source, { xmlMode: true }).children;
}

test('Round Dialog insets the entire GoodsAction projection host', () => {
  const footer = DomUtils.findOne(node => node.name === 'smart-goods-action', template('dialog'));
  assert.equal(footer.attribs['safe-area-inset-bottom'], '{{false}}');
  const style = Object.fromEntries(
    footer.attribs['lynx-root-style'].split(';').filter(Boolean).map(rule => rule.split(':'))
  );
  assert.equal(style.position, 'relative');
  assert.equal(style.height, 'auto');
  assert.equal(style.padding, undefined);
  assert.equal(footer.parent.name, 'view');
  assert.equal(footer.parent.attribs['wx:if'], "{{ theme === 'round-button' }}");
  assert.match(footer.parent.attribs.style, /padding:8px 20px 16px;--hairline-right-width:0;/);
  assert.equal(
    DomUtils.findAll(node => node.name === 'smart-goods-action-button', footer.children).length,
    2
  );

  const root = DomUtils.findOne(node => node.name === 'view', template('goods-action'));
  assert.match(root.attribs.style, /lynxRootStyle/);
});

test('Round Dialog reserves six pixels on each inner edge only when both buttons show', () => {
  const footer = DomUtils.findOne(node => node.name === 'smart-goods-action', template('dialog'));
  const buttons = DomUtils.findAll(node => node.name === 'smart-goods-action-button', footer.children);
  const css = postcss.parse(fs.readFileSync(path.join(__dirname, '../lib/dialog/index.css'), 'utf8'));

  for (const [button, sibling, edge, event] of [
    [buttons[0], 'showConfirmButton', 'right', 'Cancel'],
    [buttons[1], 'showCancelButton', 'left', 'Confirm'],
  ]) {
    const name = 'smart-dialog__round-button-margin-' + edge;
    assert.ok(button.attribs.class.includes(`${sibling} ? '${name}' : ''`));
    const margins = [];
    css.walkRules('.' + name, rule => rule.walkDecls(declaration => {
      margins.push([declaration.prop, declaration.value]);
    }));
    assert.deepEqual(margins, [['margin-' + edge, '6px']]);
    assert.equal(button.attribs['bind:click'], 'on' + event);
    assert.equal(button.attribs['is-first'], undefined);
    assert.equal(button.attribs['is-last'], undefined);
  }
});
