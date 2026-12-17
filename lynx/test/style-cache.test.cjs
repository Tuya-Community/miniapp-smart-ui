const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createStyleCache } = require('../../build/lynx-style-cache.cjs');

test('Lynx style cache reuses transformed CSS and invalidates source and transitive import edits', async t => {
  const root = mkdtempSync(join(tmpdir(), 'lynx-styles-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, 'component');
  mkdirSync(dir);
  const source = join(dir, 'index.less');
  const colors = join(root, 'colors.less');
  writeFileSync(join(dir, 'import.less'), '@import "../colors.less";');
  writeFileSync(source, '@import "import.less"; .view { color: @shade; }');
  writeFileSync(colors, '@shade: red;');
  let transforms = 0;
  const cache = createStyleCache(css => {
    transforms++;
    return css.toUpperCase();
  });
  assert.match(await cache.less(source), /color: red/);
  assert.match(await cache.css(source), /COLOR: RED/);
  await cache.css(source);
  assert.equal(transforms, 1);

  writeFileSync(colors, '@shade: blue;');
  assert.match(await cache.less(source), /color: blue/);
  assert.match(await cache.css(source), /COLOR: BLUE/);
  assert.equal(transforms, 2);

  writeFileSync(source, '@import "import.less"; .view { border-color: @shade; }');
  assert.match(await cache.css(source), /BORDER-COLOR: BLUE/);
  assert.equal(transforms, 3);
});
