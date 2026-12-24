const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseDocument, DomUtils } = require('htmlparser2');

test('Popover arrows fill the placement box and use the bubble theme color', () => {
  const source = fs.readFileSync(path.join(__dirname, '../lib/popover/index.wxml'), 'utf8');
  const arrows = DomUtils.findAll(
    node => node.attribs.class?.startsWith('smart-popover-overlay-arrow '),
    parseDocument(source, { xmlMode: true }).children
  );
  assert.equal(arrows.length, 2);
  for (const arrow of arrows) {
    assert.equal(arrow.attribs['custom-style'], 'width:100%;height:100%;');
    assert.equal(arrow.attribs.color, 'var(--popover-background-color, var(--app-B4, #ffffff))');
    assert.match(arrow.attribs.style, /iconStyle/);
  }
});
