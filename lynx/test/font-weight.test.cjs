const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const postcss = require('postcss');
const { styles } = require('../../build/lynx.cjs');

test('Lynx stylesheet conversion normalizes numeric weights and nested fallbacks', () => {
  const css = styles('.sample { font-weight: var(--weight, var(--fallback, 590)) !important; }');
  const values = {};
  postcss.parse(css).walkRules('.sample', rule => {
    rule.walkDecls(decl => { values[decl.prop] = decl.value; });
  });
  assert.deepEqual(values, {
    'font-weight': 'var(--weight, var(--fallback, 600))',
    '--smart-lynx-font-weight': 'var(--weight, var(--fallback, 600))',
  });
});

test('Lynx font weights use CSS search order within the available 100–900 weights', () => {
  const { normalize } = require('../../build/lynx-font-weight.cjs').fontWeightRules(RegExp);
  for (const [value, expected] of [
    ['1', '100'], ['99', '100'], ['100', '100'], ['199', '100'],
    ['299', '200'], ['399', '300'], ['400', '400'], ['400.1', '500'],
    ['450', '500'], ['500', '500'], ['500.1', '600'], ['550', '600'],
    ['590', '600'], ['650', '700'], ['750', '800'], ['899', '900'],
    ['900', '900'], ['901', '900'], ['1000', '900'], ['5.9e2', '600'],
    ['normal', 'normal'], ['bold', 'bold'], ['bolder', 'bolder'], ['lighter', 'lighter'],
    ['var(--weight, clamp(1, 550, 900))', 'var(--weight, clamp(1, 550, 900))'],
    ['inherit', 'inherit'], ['0', '0'], ['1001', '1001'], ['590px', '590px'],
  ]) {
    assert.equal(normalize(value), expected, value);
  }
});

test('generated Lynx decorator normalizes inline weights and sees weight theme variables', () => {
  const file = path.join(__dirname, '../lib/lynx-runtime/style.wxs');
  const context = { module: { exports: {} }, getRegExp: RegExp };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), context);
  const { decorate } = context.module.exports;
  assert.equal(
    decorate(' color:#000; font-weight: var(--local, 550) !important;--battery-text-font-weight:590;gap:590px;'),
    ' color:#000; font-weight: var(--local, 600) !important;--battery-text-font-weight:600;gap:590px;' +
      ';--smart-lynx-color:#000;--smart-lynx-font-weight:var(--local, 600) !important'
  );
});

test('Battery artifacts normalize the fallback only in Lynx', () => {
  for (const [root, expected] of [['lynx/dist', '600'], ['lynx/lib', '600'], ['dist', '590'], ['lib', '590']]) {
    for (const extension of ['css', 'wxss']) {
      const filename = path.join(__dirname, '../..', root, 'battery/index.' + extension);
      const rules = postcss.parse(fs.readFileSync(filename, 'utf8'));
      const weights = [];
      rules.walkRules('.smart-battery-text', rule => {
        rule.walkDecls(/^(?:--smart-lynx-)?font-weight$/, decl => weights.push(decl.value));
      });
      assert.equal(weights.length, root.startsWith('lynx/') ? 2 : 1, filename);
      for (const value of weights) {
        assert.match(value, new RegExp('^var\\(--battery-text-font-weight,\\s*' + expected + '\\)$'), filename);
      }
    }
  }
});
