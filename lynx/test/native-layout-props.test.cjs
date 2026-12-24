const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

test('the built manifest lists components that register native-conflicting public props', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../native-layout-props.json'), 'utf8'));
  assert.deepEqual(manifest, [
    'calendar', 'checkbox-group', 'dropdown-menu', 'grid', 'normal-slider', 'popup', 'radio-group', 'toast',
  ]);
});
