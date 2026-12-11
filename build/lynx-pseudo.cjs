const parseSelector = require('postcss-selector-parser');

const hostTags = new Set(['view', 'button', 'scroll-view']);
const sides = ['before', 'after'];

function rootPseudoRules(selector) {
  const rules = [];
  for (const { nodes } of parseSelector().astSync(selector).nodes) {
    const at = nodes.findIndex(
      node => node.type === 'pseudo' && /^::?(before|after)$/.test(node.value)
    );
    if (at < 0) continue;
    const subject = nodes.slice(0, at);
    const boundary = subject.map(node => node.type).lastIndexOf('combinator');
    const compound = subject.slice(boundary + 1);
    rules.push({
      side: nodes[at].value.replace(/^:+/, ''),
      tag: compound.find(node => node.type === 'tag')?.value,
      classes: compound.filter(node => node.type === 'class').map(node => node.value),
      attributes: compound.filter(node => node.type === 'attribute').map(node => node.attribute),
    });
  }
  return rules;
}

function rootPseudoSides(node, classExpression, rules) {
  const tokens = new Set(classExpression.match(/[A-Za-z_][\w-]*/g) || []);
  const bem = Array.from(
    classExpression.matchAll(/\bbem\(\s*['"]([\w-]+)['"]/g),
    match => 'smart-' + match[1]
  );
  const matchesClass = name =>
    tokens.has(name) || bem.some(base => name === base || name.startsWith(base + '--'));
  return sides.filter(side =>
    rules.some(
      rule =>
        rule.side === side &&
        (!rule.tag || rule.tag === node.name) &&
        rule.classes.every(matchesClass) &&
        rule.attributes.every(name => Object.hasOwn(node.attribs, name))
    )
  );
}

module.exports = { hostTags, sides, rootPseudoRules, rootPseudoSides };
