const parseSelector = require('postcss-selector-parser');

const hostTags = new Set(['view', 'button', 'scroll-view']);
const sides = ['before', 'after'];

function rootPseudoRules(selector) {
  const rules = [];
  for (const branch of parseSelector().astSync(selector).nodes) {
    const { nodes } = branch;
    const at = nodes.findIndex(
      node => node.type === 'pseudo' && /^::?(before|after)$/.test(node.value)
    );
    if (at < 0) continue;
    const subject = nodes.slice(0, at);
    const boundary = subject.map(node => node.type).lastIndexOf('combinator');
    const compound = subject.slice(boundary + 1);
    rules.push({
      side: nodes[at].value.replace(/^:+/, ''),
      selector: branch.toString().trim(),
      tag: compound.find(node => node.type === 'tag')?.value,
      classes: compound.filter(node => node.type === 'class').map(node => node.value),
      attributes: compound.filter(node => node.type === 'attribute').map(node => node.attribute),
    });
  }
  return rules;
}

function rootPseudoDecision(node, evidence, rules) {
  const uncertain = evidence.flatMap(({ facts, source }) =>
    [...facts.uncertain].map(expression => ({ source, expression }))
  );
  const matches = name => evidence.filter(({ facts }) => facts.classes.has(name));
  const styled = [];
  for (const rule of rules) {
    if ((rule.tag && rule.tag !== node.name) ||
      !rule.attributes.every(name => Object.hasOwn(node.attribs, name)) ||
      !rule.classes.every(name => matches(name).length)) continue;
    styled.push({
      selector: rule.selector,
      side: rule.side,
      style: rule.style,
      sources: [...new Set(rule.classes.flatMap(name => matches(name).map(hit => hit.source)))],
    });
  }
  return {
    sides: uncertain.length ? sides : sides.filter(side => styled.some(rule => rule.side === side)),
    uncertain,
    styled,
  };
}

module.exports = { hostTags, sides, rootPseudoRules, rootPseudoDecision };
