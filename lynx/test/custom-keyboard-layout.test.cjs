const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseDocument, DomUtils } = require('htmlparser2');

test('Keyboard dismiss key draws its SVG while retaining the themed paint and tap target', () => {
  const source = fs.readFileSync(path.join(__dirname, '../lib/custom-keyboard/index.wxml'), 'utf8');
  const template = parseDocument(source, { xmlMode: true });
  const hide = DomUtils.findOne(node => node.attribs['wx:if'] === '{{item === -2}}', template.children);
  assert.equal(hide.name, 'smart-icon');
  assert.equal(hide.attribs.size, '40px');
  assert.equal(hide.attribs.color, 'var(--app-B6-N2, rgba(0, 0, 0, 0.7))');
  const [, svg] = hide.attribs.name.split(',');
  const artwork = parseDocument(decodeURIComponent(svg), { xmlMode: true });
  assert.equal(DomUtils.findOne(node => node.name === 'svg', artwork.children).attribs.viewBox, '0 0 40 40');
  const shapes = DomUtils.findAll(node => node.name === 'path' || node.name === 'rect', artwork.children);
  assert.equal(shapes.length, 9);
  assert.ok(shapes.every(node => node.attribs.fill === 'currentColor'));
  assert.equal(hide.parent.attribs['bind:tap'], 'changeValue');
  assert.equal(hide.parent.attribs['data-item'], '{{ item }}');
});

test('Keyboard delete key draws the backspace outline and cross with the themed paint', () => {
  const source = fs.readFileSync(path.join(__dirname, '../lib/custom-keyboard/index.wxml'), 'utf8');
  const template = parseDocument(source, { xmlMode: true });
  const key = DomUtils.findOne(
    node => node.name === 'button' && node.attribs['data-item'] === '-1',
    template.children
  );
  assert.equal(key.attribs['bind:tap'], 'changeValue');
  const icon = DomUtils.getChildren(key).find(node => node.name === 'smart-icon');
  assert.ok(icon, 'Delete must render through the native Icon path');
  assert.equal(icon.attribs.size, '40px');
  assert.equal(icon.attribs.color, 'var(--app-B6-N2, rgba(0, 0, 0, 0.7))');
  const [, svg] = icon.attribs.name.split(',');
  const artwork = parseDocument(decodeURIComponent(svg), { xmlMode: true });
  assert.equal(DomUtils.findOne(node => node.name === 'svg', artwork.children).attribs.viewBox, '0 0 40 40');
  const shapes = DomUtils.findAll(node => node.name === 'path', artwork.children);
  assert.equal(shapes.length, 2);
  assert.ok(shapes.every(node => node.attribs.fill === 'currentColor' && node.attribs['fill-rule'] === 'evenodd'));
});
