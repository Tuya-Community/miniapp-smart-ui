const { test } = require('node:test');
const assert = require('node:assert/strict');
const { classBindings, possibleRootClasses } = require('../../build/lynx-root-classes.cjs');
const { rootPseudoRules, rootPseudoDecision } = require('../../build/lynx-pseudo.cjs');

const components = new Map([
  ['outer', { usingComponents: { middle: '../middle/index' }, external: new Set(['custom-class']) }],
  ['middle', {
    usingComponents: { leaf: '../leaf/index' },
    external: new Set(['custom-class', 'line-class']),
  }],
  ['leaf', { usingComponents: {}, external: new Set(['custom-class']) }],
]);
const root = { name: 'view', attribs: {} };

test('a parent decoration can reach a leaf through another component external class', () => {
  const binding = classBindings([
    { component: 'outer', file: 'outer/index.wxml', markup: '<middle line-class="{{ border ? \'edge\' : \'\' }}" />' },
    { component: 'middle', file: 'middle/index.wxml', markup: '<leaf custom-class="line-class" />' },
  ], components);
  const facts = possibleRootClasses('leaf', 'leaf custom-class', components, binding);
  const rules = rootPseudoRules('.edge::after, .unrelated::before');
  const result = rootPseudoDecision(root, facts, rules);
  assert.deepEqual(result.sides, ['after']);
  assert.deepEqual(result.styled[0].sources, ['outer/index.wxml line-class="{{ border ? \'edge\' : \'\' }}"']);
  const withoutAlias = possibleRootClasses('leaf', 'leaf', components, binding);
  assert.deepEqual(rootPseudoDecision(root, withoutAlias, rules).sides, []);
});

test('an unresolved class handed down by a wrapper preserves both slots', () => {
  const binding = classBindings([
    { component: 'outer', file: 'outer/index.wxml', markup: '<middle class="{{ callerClass }}" />' },
    { component: 'middle', file: 'middle/index.wxml', markup: '<leaf />' },
  ], components);
  const facts = possibleRootClasses('leaf', 'leaf', components, binding);
  const result = rootPseudoDecision(root, facts, rootPseudoRules('.edge::after'));
  assert.deepEqual(result.sides, ['before', 'after']);
  assert.deepEqual(result.uncertain, [{ source: 'outer/index.wxml class="{{ callerClass }}"', expression: 'callerClass' }]);
});

test('adjacent interpolations can concatenate into a decoration class', () => {
  const facts = possibleRootClasses('leaf', "{{ 'decor' }}{{ 'ation' }}", components, new Map());
  assert.deepEqual(rootPseudoDecision(root, facts, rootPseudoRules('.decoration::before')).sides, ['before', 'after']);
});
