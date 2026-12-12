const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const postcss = require('postcss');

function declarations(component, selector) {
  const source = fs.readFileSync(path.join(__dirname, '../dist', component, 'index.css'), 'utf8');
  const result = {};
  postcss.parse(source).walkRules(rule => {
    if (!rule.selectors.includes(selector)) return;
    rule.walkDecls(declaration => { result[declaration.prop] = declaration.value; });
  });
  return result;
}

test('Switch track and label dimensions include the same inset used for padding', () => {
  const track = declarations('switch', '.smart-switch');
  const inset = 'var(--smart-lynx-switch-inset)';
  assert.equal(track['--smart-lynx-switch-inset'], 'var(--switch-border, var(--switch-padding, 0.067em))');
  assert.equal(track.padding, inset);
  assert.equal(track.width, `calc(var(--switch-width, 1.5338em) + ${inset} * 2)`);
  assert.equal(track.height, `calc(var(--switch-height, 0.867em) + ${inset} * 2)`);
  assert.equal(
    declarations('switch', '.smart-switch--label').width,
    `calc(var(--switch-label-width, 2em) + ${inset} * 2)`
  );
  for (const [state, side] of [['active', 'left'], ['inactive', 'right']]) {
    const label = declarations('switch', '.smart-switch__label_' + state);
    assert.equal(label['padding-' + side], inset);
    assert.equal(label.width, `calc(100% - var(--switch-node-size, 0.867em) + ${inset})`);
  }
});

test('Dialog caps the scrollable message height inside the theme padding', () => {
  const shell = declarations('dialog', '.smart-dialog__message');
  const scroll = declarations('dialog', '.smart-dialog__message-scroll');
  assert.equal(shell.padding, 'var(--dialog-message-padding, 24px)');
  assert.equal(shell['max-height'], undefined);
  assert.equal(shell['overflow-y'], undefined);
  assert.equal(scroll['max-height'], 'var(--dialog-message-max-height, 60vh)');
  assert.equal(scroll.padding, undefined);

  const template = fs.readFileSync(path.join(__dirname, '../lib/dialog/index.wxml'), 'utf8');
  assert.match(template, /<scroll-view scroll-y="\{\{true\}\}" class="smart-dialog__message-scroll [^"]*">\s*<text class="smart-dialog__message-text /);
});

test('NoticeBar gives the content row its full height inside themed padding', () => {
  const surface = declarations('notice-bar', '.smart-notice-bar');
  const row = declarations('notice-bar', '.smart-notice-bar__row');
  assert.equal(surface.padding, 'var(--notice-bar-padding, 0 16px)');
  assert.equal(surface.height, undefined);
  assert.equal(row.height, 'var(--notice-bar-height, 40px)');
  assert.equal(row.padding, undefined);
  assert.equal(declarations('notice-bar', '.smart-notice-bar--wrapable .smart-notice-bar__row').height, 'auto');

  const template = fs.readFileSync(path.join(__dirname, '../lib/notice-bar/index.wxml'), 'utf8');
  assert.match(template, /class="smart-notice-bar__row [^"]*">\s*<smart-icon/);
  assert.match(template, /bind:tap="onClick"/);
  assert.match(template, /catch:tap="onClickIcon"/);
});
