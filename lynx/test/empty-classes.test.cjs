const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { collectEmptyClasses } = require('../../build/lynx-empty.cjs');

test('empty selectors contribute subjects independently of ancestors, siblings and nested selectors', () => {
  const classes = collectEmptyClasses(
    '.parent .label:not(:empty) + .sibling, .menu:has(> .action:empty), .empty:empty.extra'
  );
  assert.deepEqual([...classes], ['label', 'action', 'empty', 'extra']);
});

test('NavBar empty markers follow title text, centered left text, icons and forwarded slots', () => {
  const dir = path.join(__dirname, '../lib/nav-bar');
  const markup = fs.readFileSync(path.join(dir, 'index.wxml'), 'utf8');
  const title = markup.split('\n').find(line => line.includes('class="smart-nav-bar__title '));
  const right = markup.split('\n').find(line => line.includes('class="{{ computed.rightClass('));
  const css = fs.readFileSync(path.join(dir, 'index.css'), 'utf8');
  assert.match(css, /\.smart-nav-bar--avoidMenu .smart-nav-bar__left--home ~ \.smart-nav-bar__title\.smart-lynx-empty/);
  assert.match(css, /\.smart-nav-bar--avoidMenu .smart-nav-bar__left--home ~ \.smart-nav-bar__right\.smart-lynx-empty/);
  assert.match(css, /\.smart-nav-bar--duoCenteredTitle .smart-nav-bar__title\.smart-lynx-empty/);
  const smartLynxStyle = {
    content: value => value !== null && value !== undefined && value !== '',
    slot: (slots, name) => slots.includes(name),
  };
  const isEmpty = (node, state) => {
    const expression = [...node.matchAll(/\{\{([\s\S]*?)\}\}/g)]
      .find(([, body]) => body.includes("'smart-lynx-empty'"))?.[1];
    assert.ok(expression);
    return vm.runInNewContext(expression, {
      title: '', duoCenteredTitle: false, leftText: '', leftTextType: '', rightIcon: '', rightText: '',
      lynxSlotNames: [], lynxHasDefaultSlot: false, smartLynxStyle, ...state,
    }) === 'smart-lynx-empty';
  };
  assert.equal(isEmpty(title, {}), true);
  assert.equal(isEmpty(title, { title: 'Title' }), false);
  assert.equal(isEmpty(title, { duoCenteredTitle: true, leftText: 'Title', leftTextType: 'title' }), false);
  assert.equal(isEmpty(title, { lynxSlotNames: ['title'] }), false);
  assert.equal(isEmpty(right, {}), true);
  assert.equal(isEmpty(right, { rightIcon: 'right' }), false);
  assert.equal(isEmpty(right, { rightText: 'More' }), false);
  assert.equal(isEmpty(right, { lynxSlotNames: ['right'] }), false);
});
