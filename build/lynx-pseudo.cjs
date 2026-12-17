const parseSelector = require('postcss-selector-parser');
const { classConditions, couldProduceClass } = require('./lynx-root-classes.cjs');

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
      simpleClass: at === 1 && nodes.length === 2 && subject[0].type === 'class' ? subject[0].value : undefined,
      tag: compound.find(node => node.type === 'tag')?.value,
      classes: compound.filter(node => node.type === 'class').map(node => node.value),
      attributes: compound.filter(node => node.type === 'attribute').map(node => node.attribute),
    });
  }
  return rules;
}

function joinConditions(conditions, operator) {
  return conditions.length < 2 ? conditions[0] : conditions.map(condition => '(' + condition + ')').join(' ' + operator + ' ');
}

function negate(condition) {
  if (/^!?\w+$/.test(condition))
    return condition.startsWith('!') ? condition.slice(1) : '!' + condition;
  return '!(' + condition + ')';
}

function rootPseudoDecision(node, evidence, rules, isRoot = true, component) {
  const uncertain = evidence.flatMap(({ facts, source }) =>
    [...facts.uncertain].map(expression => ({ source, expression }))
  );
  const passthrough = evidence.flatMap(({ facts, source }) =>
    [...facts.passthrough].map(prop => ({ source, prop }))
  );
  const opaque = evidence.filter(({ facts }) => facts.opaque).map(({ source }) => source);
  const own = evidence[0];
  const fallback = isRoot && opaque.length > 0;
  const matches = [];
  for (const rule of rules) {
    if ((rule.tag && rule.tag !== node.name) ||
      !rule.attributes.every(name => Object.hasOwn(node.attribs, name))) continue;
    const localRule = !rule.style || rule.style.split('/', 1)[0] === component;
    const subjects = rule.classes.map(name => evidence.filter(({ facts }) =>
      couldProduceClass(facts, name) || !isRoot && localRule && facts.opaque
    ));
    if (subjects.every(sources => sources.length)) matches.push({ rule, subjects });
  }

  const suppressors = new Map();
  for (const { rule } of matches) {
    if (!rule.hidden || !rule.simpleClass) continue;
    const predicates = own.facts.conditions.get(rule.simpleClass);
    if (predicates && !matches.some(({ rule: other }) =>
      other !== rule && other.style === rule.style && other.selector === rule.selector
    )) suppressors.set(rule, negate(joinConditions([...predicates], '||')));
  }

  const styled = [];
  const guards = {};
  const applicable = new Map();
  for (const [index, { rule, subjects }] of matches.entries()) {
    styled.push({
      selector: rule.selector,
      side: rule.side,
      style: rule.style,
      sources: [...new Set(subjects.flatMap(hits => hits.map(hit => hit.source)))],
    });
    if (suppressors.has(rule)) continue;

    const conditions = [];
    for (const [position, name] of rule.classes.entries()) {
      if (subjects[position].some(hit => hit !== own) || opaque.length) continue;
      const predicates = classConditions(own.facts, name);
      if (predicates) conditions.push(joinConditions([...predicates], '||'));
    }
    // A later bare modifier selector hides the base rule at the same specificity.
    if (rule.simpleClass) {
      for (const { rule: later } of matches.slice(index + 1)) {
        if (suppressors.has(later) && later.style === rule.style && later.side === rule.side &&
          later.simpleClass.startsWith(rule.simpleClass + '--'))
          conditions.push(suppressors.get(later));
      }
    }
    const alternatives = applicable.get(rule.side) || [];
    alternatives.push(joinConditions([...new Set(conditions)], '&&'));
    applicable.set(rule.side, alternatives);
  }
  if (!fallback) for (const [side, conditions] of applicable) {
    if (conditions.every(Boolean)) guards[side] = joinConditions([...new Set(conditions)], '||');
  }
  return {
    sides: fallback ? sides : sides.filter(side => applicable.has(side)),
    guards,
    uncertain,
    ...(passthrough.length ? { passthrough } : {}),
    opaque,
    styled,
  };
}

module.exports = { hostTags, sides, rootPseudoRules, rootPseudoDecision };
