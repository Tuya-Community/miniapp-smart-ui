const path = require('path');
const ts = require('typescript');
const { parseDocument } = require('htmlparser2');

const classValuePattern = /\{\{([\s\S]*?)\}\}/g;
const transparent = new Set(['block', 'template']);

function classFacts(value) {
  const classes = new Set();
  const uncertain = new Set();
  const add = text => text.split(/\s+/).filter(Boolean).forEach(token => classes.add(token));

  function readModifiers(node, base, expression) {
    if (!node || node.kind === ts.SyntaxKind.FalseKeyword || node.kind === ts.SyntaxKind.NullKeyword) return;
    if (ts.isParenthesizedExpression(node)) readModifiers(node.expression, base, expression);
    else if (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) add(base + '--' + node.text);
    else if (ts.isArrayLiteralExpression(node))
      node.elements.forEach(item => readModifiers(item, base, expression));
    else if (ts.isObjectLiteralExpression(node)) {
      for (const property of node.properties) {
        const name = property.name;
        if (name && (ts.isIdentifier(name) || ts.isStringLiteralLike(name))) add(base + '--' + name.text);
        else uncertain.add(expression.trim());
      }
    } else if (ts.isConditionalExpression(node)) {
      readModifiers(node.whenTrue, base, expression);
      readModifiers(node.whenFalse, base, expression);
    } else uncertain.add(expression.trim());
  }

  function read(node, expression) {
    if (ts.isParenthesizedExpression(node)) read(node.expression, expression);
    else if (ts.isStringLiteralLike(node)) add(node.text);
    else if (ts.isConditionalExpression(node)) {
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
      classes.add(base);
      readModifiers(node.arguments[1], base, expression);
    } else if (node.kind !== ts.SyntaxKind.FalseKeyword && node.kind !== ts.SyntaxKind.NullKeyword)
      uncertain.add(expression.trim());
  }

  add(value.replace(classValuePattern, ' '));
  for (const { 0: markup, 1: expression, index: start } of value.matchAll(classValuePattern)) {
    // An interpolation embedded inside a token can construct a new class.
    const before = value[start - 1];
    const after = value[start + markup.length];
    if ((before && !/\s/.test(before)) || (after && !/\s/.test(after))) {
      uncertain.add(expression.trim());
      continue;
    }
    const source = ts.createSourceFile('class.ts', '(' + expression + ')', ts.ScriptTarget.Latest, true);
    const statement = source.statements[0];
    if (source.parseDiagnostics.length || !statement || !ts.isExpressionStatement(statement))
      uncertain.add(expression.trim());
    else read(statement.expression, expression);
  }
  return { classes, uncertain };
}

function templateNodes(markup) {
  // Mask class expressions because WXML permits comparison operators and quotes in them.
  const expressions = [];
  const protectedMarkup = markup.replace(classValuePattern, full => 'SMART_UI_CLASS_' + (expressions.push(full) - 1) + '_END');
  const doc = parseDocument(protectedMarkup, { xmlMode: true, decodeEntities: false });
  function* visit(nodes, root) {
    for (const node of nodes) {
      if (!node.name || ['wxs', 'import', 'include'].includes(node.name)) continue;
      const attrs = Object.fromEntries(Object.entries(node.attribs).map(([name,value]) =>
        [name, value.replace(/SMART_UI_CLASS_(\d+)_END/g, (_, index) => expressions[index])]
      ));
      yield { tag: node.name, attrs, root };
      yield* visit(node.children || [], root && transparent.has(node.name));
    }
  }
  return visit(doc.children, true);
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

function classBindings(templates, components) {
  const byTarget = new Map();
  for (const { component, file, markup } of templates) {
    const parent = components.get(component);
    if (!parent) continue;
    for (const node of templateNodes(markup)) {
      const targetPath = parent.usingComponents[node.tag];
      if (typeof targetPath !== 'string' || !/^[./]/.test(targetPath)) continue;
      const local = targetPath.startsWith('/') ? targetPath.slice(1) : path.posix.join(component, targetPath);
      const target = path.posix.normalize(local).split('/')[0];
      if (!components.has(target)) continue;
      const bindings = byTarget.get(target) || [];
      for (const [name, value] of Object.entries(node.attrs)) {
        if (name !== 'class' && name !== 'external-classes' && !components.get(target).external.has(name)) continue;
        bindings.push({ component, file, name, value, facts: classFacts(value) });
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

function possibleRootClasses(component, expression, components, bindings) {
  const evidence = [];
  const visited = new Set();
  const own = classFacts(expression);
  evidence.push({ facts: own, source: 'root class' });
  function receive(target, keys) {
    const targetBindings = bindings.get(target) || [];
    for (const binding of targetBindings) {
      if (!keys.has(binding.name) || visited.has(binding)) continue;
      visited.add(binding);
      const { component: parent, facts, file, name, value } = binding;
      const forwarded = new Set([...facts.classes].filter(token => components.get(parent).external.has(token)));
      if (binding.outerClass) forwarded.add('class');
      evidence.push({ facts, source: file + ' ' + name + '="' + value + '"' });
      receive(parent, forwarded);
    }
  }
  const keys = new Set(['class', 'external-classes']);
  for (const token of own.classes)
    if (components.get(component)?.external.has(token)) keys.add(token);
  receive(component, keys);
  return evidence;
}

module.exports = { classFacts, externalClassNames, classBindings, possibleRootClasses };
