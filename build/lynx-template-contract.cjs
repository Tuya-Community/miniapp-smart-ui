const ts = require('typescript');
const { parseDocument } = require('htmlparser2');

const fieldPattern = /^(?:lynx|onLynx)[A-Z]\w*$/;
const sections = new Set(['data', 'props', 'properties', 'methods']);
const unwrap = node => node && (ts.isAsExpression(node) || ts.isParenthesizedExpression(node))
  ? unwrap(node.expression) : node;
const script = (text, extension = 'ts') => ts.createSourceFile(
  'component.' + extension, text, ts.ScriptTarget.Latest, true
);
const key = node => node && (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) ? node.text : undefined;
function walk(node, visit) {
  visit(node);
  ts.forEachChild(node, child => walk(child, visit));
}
function addKeys(fields, value) {
  const object = unwrap(value);
  if (object && ts.isObjectLiteralExpression(object)) {
    for (const property of object.properties) {
      const name = key(property.name);
      if (name) fields.add(name);
    }
  }
}
function assignment(node) {
  return ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken;
}

function componentDefinition(text) {
  const fields = new Set();
  const props = new Set();
  let kind;
  walk(script(text), node => {
    if (!ts.isCallExpression(node) || !['SmartComponent', 'Component'].includes(node.expression.getText())) return;
    const [options, adapter] = node.arguments;
    if (!options || !ts.isObjectLiteralExpression(options)) return;
    if (adapter && ts.isStringLiteralLike(adapter)) kind = adapter.text;
    for (const property of options.properties) {
      const section = key(property.name);
      if (!sections.has(section) || !ts.isPropertyAssignment(property)) continue;
      addKeys(fields, property.initializer);
      if (section === 'props' || section === 'properties') addKeys(props, property.initializer);
    }
    walk(options, child => {
      if (ts.isCallExpression(child) && child.expression.getText() === 'this.setData')
        addKeys(fields, child.arguments[0]);
    });
  });
  return { fields, props, kind };
}

function commonFields(text) {
  const fields = new Set();
  walk(script(text), node => {
    if (assignment(node) && /^options\.(data|properties|methods)$/.test(node.left.getText()))
      addKeys(fields, node.right);
  });
  return fields;
}

function adapterFields(text) {
  const source = script(text);
  const functions = new Map();
  let adapters;
  for (const statement of source.statements) {
    if (!ts.isFunctionDeclaration(statement) || !statement.name || !statement.body) continue;
    functions.set(statement.name.text, statement.body);
    if (statement.name.text === 'adapt') {
      for (const item of statement.body.statements) {
        if (!ts.isVariableStatement(item)) continue;
        adapters = item.declarationList.declarations.find(declaration =>
          key(declaration.name) === 'adapters'
        )?.initializer || adapters;
      }
    }
  }

  const byKind = new Map();
  if (!adapters || !ts.isObjectLiteralExpression(adapters)) throw new Error('Missing Lynx adapter registry');
  for (const entry of adapters.properties) {
    const kind = key(entry.name);
    const value = ts.isShorthandPropertyAssignment(entry) ? entry.name
      : ts.isPropertyAssignment(entry) ? entry.initializer : undefined;
    const implementation = value && ts.isIdentifier(value) ? functions.get(value.text) : value;
    const fields = new Set();
    byKind.set(kind, fields);
    if (!implementation) continue;
    walk(implementation, node => {
      if (assignment(node)) {
        const target = /^(?:options\.(data|props|methods)|methods)(?:\.(\w+))?$/.exec(node.left.getText());
        if (target?.[2]) fields.add(target[2]);
        else if (target) addKeys(fields, node.right);
      }
      if (!ts.isCallExpression(node)) return;
      if (node.expression.getText() === 'this.setData') addKeys(fields, node.arguments[0]);
      if (node.expression.getText() === 'extend' && ts.isObjectLiteralExpression(node.arguments[1])) {
        const methods = node.arguments[1].properties.find(property => key(property.name) === 'methods');
        if (methods && ts.isObjectLiteralExpression(methods.initializer)) {
          for (const group of methods.initializer.properties) addKeys(fields, group.initializer);
        }
      }
      if (node.expression.getText() !== 'batchRefresh') return;
      const callback = node.arguments[2];
      if (!callback || !ts.isArrowFunction(callback)) return;
      addKeys(fields, callback.body);
      walk(callback.body, child => {
        if (ts.isReturnStatement(child)) addKeys(fields, child.expression);
      });
    });
  }
  return byKind;
}

// These fields are written through a shared refresh callback or a parent relation.
const dynamicFields = {
  circle: ['lynxCircleSvg'],
  'picker-column': ['lynxOffset', 'lynxRows', 'lynxTextColor', 'lynxTextWeight'],
  col: ['lynxTrackWidth'],
  'grid-item': ['lynxTrackWidth'],
};

function templateFields(markup) {
  const fields = new Set();
  const expressions = [];
  const masked = markup.replace(/\{\{([\s\S]*?)\}\}/g, (_, value) =>
    'SMART_UI_CONTRACT_' + (expressions.push(value) - 1) + '_END'
  );
  function inspect(value) {
    for (const [, index] of value.matchAll(/SMART_UI_CONTRACT_(\d+)_END/g)) {
      walk(script('(' + expressions[+index] + ')', 'js'), node => {
        if (ts.isIdentifier(node) && fieldPattern.test(node.text)) fields.add(node.text);
      });
    }
  }
  function visit(node) {
    if (node.name === 'wxs' || node.type === 'comment') return;
    if (node.type === 'text') inspect(node.data);
    for (const [name, value] of Object.entries(node.attribs || {})) {
      inspect(value);
      if (/^(?:capture-)?(?:bind|catch)/.test(name) && fieldPattern.test(value)) fields.add(value);
    }
    for (const child of node.children || []) visit(child);
  }
  visit(parseDocument(masked, { xmlMode: true, decodeEntities: false }));
  return fields;
}

function verifyTemplateContract(file, markup, definition, shared, adapters) {
  const available = new Set([
    ...shared,
    ...definition.fields,
    ...(adapters.get(definition.kind) || []),
    ...(Object.hasOwn(dynamicFields, definition.kind) ? dynamicFields[definition.kind] : []),
  ]);
  const missing = [...templateFields(markup)].filter(name => !available.has(name)).sort();
  if (missing.length) {
    throw new Error(`${file}: Lynx template references undeclared component fields: ${missing.join(', ')}`);
  }
}

module.exports = { componentDefinition, commonFields, adapterFields, verifyTemplateContract };
