const { test } = require('node:test');
const assert = require('node:assert/strict');
const { classBindings, classFacts, possibleRootClasses, templateClassFacts } = require('../../build/lynx-root-classes.cjs');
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
  const facts = possibleRootClasses('leaf', classFacts('leaf custom-class'), components, binding);
  const rules = rootPseudoRules('.edge::after, .unrelated::before');
  const result = rootPseudoDecision(root, facts, rules);
  assert.deepEqual(result.sides, ['after']);
  assert.deepEqual(result.styled[0].sources, ['outer/index.wxml line-class="{{ border ? \'edge\' : \'\' }}"']);
  const withoutAlias = possibleRootClasses('leaf', classFacts('leaf'), components, binding);
  assert.deepEqual(rootPseudoDecision(root, withoutAlias, rules).sides, []);
});

test('an unresolved class handed down by a wrapper preserves both slots', () => {
  const binding = classBindings([
    { component: 'outer', file: 'outer/index.wxml', markup: '<middle class="{{ callerClass }}" />' },
    { component: 'middle', file: 'middle/index.wxml', markup: '<leaf />' },
  ], components);
  const facts = possibleRootClasses('leaf', classFacts('leaf'), components, binding);
  const result = rootPseudoDecision(root, facts, rootPseudoRules('.edge::after'));
  assert.deepEqual(result.sides, ['before', 'after']);
  assert.deepEqual(result.uncertain, [{ source: 'outer/index.wxml class="{{ callerClass }}"', expression: 'callerClass' }]);
});

test('a public class prop does not reserve a pseudo view through a wrapper', () => {
  const markup = '<middle class="{{ direct ? callerClass : \'edge\' }}" />';
  const queryClasses = templateClassFacts(markup, () => null, new Set(['callerClass']));
  const binding = classBindings([
    { component: 'outer', file: 'outer/index.wxml', markup, queryClasses },
    { component: 'middle', file: 'middle/index.wxml', markup: '<leaf />' },
  ], components);
  const facts = possibleRootClasses('leaf', classFacts('leaf'), components, binding);
  const result = rootPseudoDecision(root, facts, rootPseudoRules('.edge::after, .unrelated::before'));
  assert.deepEqual(result.sides, ['after']);
  assert.deepEqual(result.styled.map(entry => entry.selector), ['.edge::after']);
});

test('adjacent interpolations can concatenate into a decoration class', () => {
  const facts = possibleRootClasses('leaf', classFacts("{{ 'decor' }}{{ 'ation' }}"), components, new Map());
  assert.deepEqual(rootPseudoDecision(root, facts, rootPseudoRules('.decoration::before')).sides, ['before']);
});

test('nested pseudo views use selector subjects and only allocate the possible side', () => {
  const { template } = require('../../build/lynx.cjs');
  const { parseDocument } = require('htmlparser2');
  const rules = rootPseudoRules(
    '.short::after, .outer .inner::before, .smart-edge--active::after, ' +
    'button.marked::after, view[data-divider].marked::before'
  );
  const markup = template(`
    <view class="outer">
      <view class="shorter"/>
      <view class="inner"/>
      <view class="{{ utils.bem('edge', [state]) }}"/>
      <view class="marked"/>
      <view class="marked" data-divider="true"/>
    </view>
  `, rules);
  const root = parseDocument(markup, { xmlMode: true }).children.find(node => node.name === 'view');
  const children = root.children.filter(node => node.name === 'view');
  assert.deepEqual(children.map(node => node.children.map(child => child.attribs.class)), [
    [], ['smart-lynx-before'], ['smart-lynx-after'], [], ['smart-lynx-before'],
  ]);
});

test('nested opaque classes can activate component styles without allocating unrelated sides', () => {
  const { template } = require('../../build/lynx.cjs');
  const local = rootPseudoRules('.smart-widget--underline::after').map(rule =>
    ({ ...rule, style: 'widget/index.less' })
  );
  const foreign = rootPseudoRules('.smart-other--marker::before').map(rule =>
    ({ ...rule, style: 'other/index.less' })
  );
  const markup = template('<view><view class="{{ dataClass }}"/></view>',
    [...local, ...foreign], { component: 'widget' });
  assert.match(markup, /smart-lynx-after/);
  assert.doesNotMatch(markup, /smart-lynx-before/);
});

test('root BEM matching reserves only a side with a possible selector subject', () => {
  const rules = rootPseudoRules(
    '.smart-group--horizontal::after, .smart-group__label::before, .smart-choice--disabled::before'
  );
  for (const [value, sides] of [
    ["{{ utils.bem('group', [direction]) }}", ['after']],
    ["{{ utils.bem('group', [state ? 'vertical' : 'compact']) }}", []],
    ["{{ utils.bem('choice', [{ disabled }, 'round']) }}", ['before']],
    ["{{ utils.bem('choice', [{ checked }, 'round']) }}", []],
  ]) {
    const evidence = possibleRootClasses('leaf', classFacts(value), components, new Map());
    assert.deepEqual(rootPseudoDecision(root, evidence, rules).sides, sides, value);
  }
});

test('an external alias forwards bounded BEM, ternary and template classes to a leaf', () => {
  const binding = classBindings([
    {
      component: 'outer',
      file: 'outer/index.wxml',
      markup: '<middle line-class="{{ useLine ? utils.bem(\'edge\', [direction]) : `marker-${position}` }}"/>',
    },
    { component: 'middle', file: 'middle/index.wxml', markup: '<leaf custom-class="line-class"/>' },
  ], components);
  const evidence = possibleRootClasses('leaf', classFacts('leaf custom-class'), components, binding);
  for (const selector of ['.smart-edge--upper::after', '.marker-left::after']) {
    const result = rootPseudoDecision(root, evidence, rootPseudoRules(selector + ', .unrelated::before'));
    assert.deepEqual(result.sides, ['after']);
    assert.deepEqual(result.styled.map(entry => entry.selector), [selector]);
    assert.ok(result.styled[0].sources[0].startsWith('outer/index.wxml line-class='));
  }
});

test('a fixed class followed by a ternary can emit a separate decoration class', () => {
  const evidence = possibleRootClasses('leaf', classFacts("base{{ active ? ' decoration' : '' }}"), components, new Map());
  const rules = rootPseudoRules('.decoration::after, .other::before');
  assert.deepEqual(rootPseudoDecision(root, evidence, rules).sides, ['after']);
});

test('a forwarded decoration keeps the side mounted independently of the local modifier', () => {
  const binding = classBindings([
    { component: 'outer', file: 'outer/index.wxml', markup: '<middle class="external-marker"/>' },
    { component: 'middle', file: 'middle/index.wxml', markup: '<leaf/>' },
  ], components);
  const facts = possibleRootClasses('leaf', classFacts("{{ utils.bem('widget', { required }) }}"), components, binding);
  const rules = rootPseudoRules('.smart-widget--required::before, .external-marker::before');
  const result = rootPseudoDecision(root, facts, rules);
  assert.deepEqual(result.sides, ['before']);
  assert.deepEqual(result.guards, {});
});
