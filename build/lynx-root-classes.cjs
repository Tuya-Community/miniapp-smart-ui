const { componentTarget } = require('./lynx-component-units.cjs');
const ts = require('typescript');
const { parseDocument } = require('htmlparser2');

const classValuePattern = /\{\{([\s\S]*?)\}\}/g;
const escapePattern = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const transparent = new Set(['block', 'template']);

function isBooleanCondition(node) {
  if (ts.isIdentifier(node)) return true;
  if (ts.isParenthesizedExpression(node)) return isBooleanCondition(node.expression);
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken)
    return isBooleanCondition(node.operand);
  return ts.isBinaryExpression(node) &&
    [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind) &&
    isBooleanCondition(node.left) && isBooleanCondition(node.right);
}

function parseClassExpression(expression) {
  const source = ts.createSourceFile('class.ts', '(' + expression + ')', ts.ScriptTarget.Latest, true);
  const statement = source.statements[0];
  if (source.parseDiagnostics.length || !statement || !ts.isExpressionStatement(statement)) return;
  return statement.expression;
}

function literalClassChoices(node) {
  if (!node) return;
  if (ts.isParenthesizedExpression(node)) return literalClassChoices(node.expression);
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isConditionalExpression(node)) {
    const whenTrue = literalClassChoices(node.whenTrue);
    const whenFalse = literalClassChoices(node.whenFalse);
    if (whenTrue && whenFalse) return [...whenTrue, ...whenFalse];
  }
}

function classFacts(value, classCalls = new Map(), publicProps = new Set()) {
  const classes = new Set();
  const uncertain = new Set();
  const prefixes = new Set();
  const patterns = [];
  const conditions = new Map();
  const unconditional = new Set();
  const passthrough = new Set();
  let opaque = false;
  function add(text, condition) {
    for (const token of text.split(/\s+/).filter(Boolean)) {
      classes.add(token);
      if (condition) {
        const predicates = conditions.get(token) || new Set();
        predicates.add(condition);
        conditions.set(token, predicates);
      } else unconditional.add(token);
    }
  }

  function unknownModifier(base, expression) {
    prefixes.add(base + '--');
    uncertain.add(expression.trim());
  }

  function unknownClass(expression) {
    opaque = true;
    uncertain.add(expression.trim());
  }

  function readModifiers(node, base, expression, direct) {
    if (!node || node.kind === ts.SyntaxKind.FalseKeyword || node.kind === ts.SyntaxKind.NullKeyword) return;
    if (ts.isParenthesizedExpression(node)) readModifiers(node.expression, base, expression, direct);
    else if (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) add(base + '--' + node.text);
    else if (ts.isArrayLiteralExpression(node))
      node.elements.forEach(item => readModifiers(item, base, expression, direct));
    else if (ts.isObjectLiteralExpression(node)) {
      for (const property of node.properties) {
        const name = property.name;
        if (!name || !ts.isIdentifier(name) && !ts.isStringLiteralLike(name)) {
          unknownModifier(base, expression);
          continue;
        }
        const predicate = ts.isShorthandPropertyAssignment(property) ? name :
          ts.isPropertyAssignment(property) ? property.initializer : undefined;
        add(base + '--' + name.text, direct && predicate && isBooleanCondition(predicate)
          ? predicate.getText() : undefined);
      }
    } else if (ts.isConditionalExpression(node)) {
      readModifiers(node.whenTrue, base, expression);
      readModifiers(node.whenFalse, base, expression);
    } else unknownModifier(base, expression);
  }

  function addPattern(pieces, expression) {
    const pattern = pieces.map(piece => piece === null ? '.*' : escapePattern(piece)).join('');
    patterns.push(new RegExp('^' + pattern + '$'));
    uncertain.add(expression.trim());
  }

  function read(node, expression, direct = false) {
    if (ts.isParenthesizedExpression(node)) read(node.expression, expression, direct);
    else if (ts.isIdentifier(node) && publicProps.has(node.text)) passthrough.add(node.text);
    else if (ts.isStringLiteralLike(node)) add(node.text);
    else if (ts.isTemplateExpression(node)) {
      const pieces = [node.head.text, ...node.templateSpans.flatMap(span => [null, span.literal.text])];
      if (pieces.some(piece => piece && /\s/.test(piece)) || !pieces.some(Boolean))
        unknownClass(expression);
      else addPattern(pieces, expression);
    } else if (ts.isConditionalExpression(node)) {
      read(node.whenTrue, expression);
      read(node.whenFalse, expression);
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken)
      read(node.right, expression);
    else if (ts.isBinaryExpression(node) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) {
      read(node.left, expression);
      read(node.right, expression);
    } else if (ts.isCallExpression(node) && /^(?:\w+\.)?bem$/.test(node.expression.getText()) &&
      node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
      const base = 'smart-' + node.arguments[0].text;
      add(base);
      readModifiers(node.arguments[1], base, expression, direct);
    } else if (ts.isCallExpression(node) && classCalls.has(node.expression.getText())) {
      const base = classCalls.get(node.expression.getText());
      add(base);
      unknownModifier(base, expression);
    } else if (node.kind !== ts.SyntaxKind.FalseKeyword && node.kind !== ts.SyntaxKind.NullKeyword)
      unknownClass(expression);
  }

  const expressions = [];
  const tokens = value.replace(classValuePattern, (_, expression) => {
    expressions.push(expression);
    return `\u0000${expressions.length - 1}\u0000`;
  }).split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    const template = /\u0000(\d+)\u0000/g;
    const parts = [...token.matchAll(template)];
    if (!parts.length) {
      add(token);
      continue;
    }
    const [part] = parts;
    const expression = expressions[Number(part[1])];
    if (part[0] !== token) {
      const mixed = parts.map(entry => expressions[Number(entry[1])]);
      const alternatives = mixed.map(value => literalClassChoices(parseClassExpression(value)));
      const pieces = token.split(template);
      if (alternatives.every(Boolean)) {
        let expanded = [pieces[0]];
        for (const [index, choices] of alternatives.entries())
          expanded = expanded.flatMap(head => choices.map(choice => head + choice + pieces[2 * index + 2]));
        expanded.forEach(text => add(text));
      } else if (alternatives.some(choices => choices?.some(text => /\s/.test(text)))) {
        unknownClass(mixed.join(' '));
      } else {
        addPattern(pieces.map((piece, index) => index % 2 ? null : piece), mixed.join(' '));
      }
      continue;
    }
    const node = parseClassExpression(expression);
    if (node) read(node, expression, true);
    else unknownClass(expression);
  }
  return { classes, uncertain, prefixes, patterns, opaque, conditions, unconditional, passthrough };
}

function templateNodes(markup, includeModules = false) {
  // Mask class expressions because WXML permits comparison operators and quotes in them.
  const expressions = [];
  const protectedMarkup = markup.replace(classValuePattern, full => 'SMART_UI_CLASS_' + (expressions.push(full) - 1) + '_END');
  const doc = parseDocument(protectedMarkup, { xmlMode: true, decodeEntities: false });
  function* visit(nodes, root) {
    for (const node of nodes) {
      if (!node.name || ['import', 'include'].includes(node.name) || (node.name === 'wxs' && !includeModules)) continue;
      const attrs = Object.fromEntries(Object.entries(node.attribs).map(([name,value]) =>
        [name, value.replace(/SMART_UI_CLASS_(\d+)_END/g, (_, index) => expressions[index])]
      ));
      yield { tag: node.name, attrs, root };
      if (node.name !== 'wxs') yield* visit(node.children || [], root && transparent.has(node.name));
    }
  }
  return visit(doc.children, true);
}

function templateClassFacts(markup, readModule, publicProps) {
  const classCalls = new Map();
  for (const { tag, attrs } of templateNodes(markup, true)) {
    if (tag !== 'wxs' || !attrs.src || !attrs.module) continue;
    const script = readModule(attrs.src);
    if (!script) continue;
    const source = ts.createSourceFile(attrs.src, script, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const functions = new Map();
    let exports;
    for (const statement of source.statements) {
      if (ts.isFunctionDeclaration(statement) && statement.name && statement.body) {
        const returns = [];
        const scan = node => {
          if (ts.isReturnStatement(node)) returns.push(node.expression);
          else ts.forEachChild(node, scan);
        };
        scan(statement.body);
        const [value] = returns;
        if (returns.length === 1 && value && ts.isCallExpression(value) &&
          /^\w+\.bem$/.test(value.expression.getText()) &&
          value.arguments[0] && ts.isStringLiteralLike(value.arguments[0])) {
          functions.set(statement.name.text, 'smart-' + value.arguments[0].text);
        }
      } else if (ts.isExpressionStatement(statement)) {
        const expression = statement.expression;
        if (ts.isBinaryExpression(expression) &&
          expression.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
          expression.left.getText() === 'module.exports' && ts.isObjectLiteralExpression(expression.right)) {
          exports = expression.right;
        }
      }
    }
    for (const property of exports?.properties || []) {
      if (!ts.isPropertyAssignment(property) || !ts.isIdentifier(property.initializer)) continue;
      const base = functions.get(property.initializer.text);
      if (base) classCalls.set(attrs.module + '.' + property.name.getText(), base);
    }
  }
  return value => classFacts(value, classCalls, publicProps);
}

function externalClassNames(script, config) {
  const names = new Set(['custom-class', ...((config && config.externalClasses) || [])]);
  const source = ts.createSourceFile('component.ts', script, ts.ScriptTarget.Latest, true);
  function scan(node) {
    if (ts.isPropertyAssignment(node) && ['classes', 'externalClasses'].includes(node.name.getText().replace(/['"]/g, '')) &&
      ts.isArrayLiteralExpression(node.initializer)) {
      for (const item of node.initializer.elements)
        if (ts.isStringLiteralLike(item)) names.add(item.text);
    }
    ts.forEachChild(node, scan);
  }
  scan(source);
  return names;
}

function couldProduceClass(facts, name) {
  return facts.classes.has(name) || matchesClassPattern(facts, name);
}

function matchesClassPattern(facts, name) {
  return [...facts.prefixes].some(prefix => name.startsWith(prefix)) ||
    facts.patterns.some(pattern => pattern.test(name));
}

function classConditions(facts, name) {
  if (!facts.unconditional.has(name) && !matchesClassPattern(facts, name))
    return facts.conditions.get(name);
}

function classBindings(templates, components) {
  const byTarget = new Map();
  for (const { component, file, markup, queryClasses = classFacts } of templates) {
    const parent = components.get(component);
    if (!parent) continue;
    for (const node of templateNodes(markup)) {
      const target = componentTarget(component, parent.usingComponents[node.tag]);
      if (!components.has(target)) continue;
      const bindings = byTarget.get(target) || [];
      for (const [name, value] of Object.entries(node.attrs)) {
        if (name !== 'class' && name !== 'external-classes' && !components.get(target).external.has(name)) continue;
        bindings.push({ component, file, name, value, facts: queryClasses(value) });
      }
      if (node.root) bindings.push({
        component, file, name: 'class', value: '[outer class]',
        facts: classFacts(''), outerClass: true,
      });
      byTarget.set(target, bindings);
    }
  }
  return byTarget;
}

function possibleRootClasses(
  component, own, components, bindings, isRoot = true
) {
  const evidence = [];
  const visited = new Set();
  evidence.push({ facts: own, source: isRoot ? 'root class' : 'nested class' });
  function receive(target, keys) {
    const targetBindings = bindings.get(target) || [];
    for (const binding of targetBindings) {
      if (!keys.has(binding.name) || visited.has(binding)) continue;
      visited.add(binding);
      const { component: parent, facts, file, name, value } = binding;
      const forwarded = new Set([...components.get(parent).external].filter(token => couldProduceClass(facts, token)));
      if (binding.outerClass) forwarded.add('class');
      evidence.push({ facts, source: file + ' ' + name + '="' + value + '"' });
      receive(parent, forwarded);
    }
  }
  const keys = new Set(isRoot ? ['class', 'external-classes'] : []);
  for (const token of components.get(component)?.external || [])
    if (couldProduceClass(own, token)) keys.add(token);
  receive(component, keys);
  return evidence;
}

module.exports = { classFacts, classConditions, couldProduceClass, templateClassFacts, externalClassNames, classBindings, possibleRootClasses };
