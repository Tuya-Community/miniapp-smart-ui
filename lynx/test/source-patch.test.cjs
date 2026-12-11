const assert = require('node:assert/strict');
const test = require('node:test');
const { SourcePatch } = require('../../build/lynx-source-patch.cjs');

test('a staged patch rejects missing and duplicated anchors before changing text', () => {
  for (const [text, found] of [['untouched', 0], ['anchor anchor', 2]]) {
    const patch = new SourcePatch('popup/popup.wxml', text);
    assert.throws(
      () => patch.replace('anchor', 'replacement'),
      new RegExp(`popup/popup\\.wxml: expected 1 match\\(es\\) for "anchor", found ${found}`)
    );
    assert.equal(patch.text, text);
  }
});

test('a repeated patch replaces every expected match', () => {
  const patch = new SourcePatch('slider/index.wxml', 'cancel one cancel two');
  assert.equal(patch.replace(/cancel/g, 'end', 2).text, 'end one end two');
  assert.equal(patch.replaceAll('cancel', 'end', 2).text, 'end one end two');
});
