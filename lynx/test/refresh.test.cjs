const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sourceModule } = require('./helpers.cjs');

test('active theme consumers share one host listener and may detach independently', () => {
  const calls = [];
  let listener;
  const ty = {
    onThemeChange(callback) {
      listener = callback;
      calls.push('registered');
    },
    offThemeChange(callback) {
      assert.equal(callback, listener);
      listener = null;
      calls.push('removed');
    },
  };
  const { subscribeHostTheme } = sourceModule('lynx-runtime/refresh.ts', {}, { ty });
  const detachImage = subscribeHostTheme(() => calls.push('image'));
  const detachPicker = subscribeHostTheme(() => calls.push('picker'));
  assert.deepEqual(calls, ['registered']);
  listener();
  detachImage();
  listener();
  detachPicker();
  assert.deepEqual(calls, ['registered', 'image', 'picker', 'picker', 'removed']);
  assert.equal(listener, null);
});
