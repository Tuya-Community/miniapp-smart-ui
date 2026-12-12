const ts = require('typescript');

function initialParentFields(source, fields, includeUnseeded = false) {
  const names = new Set(fields);
  return source.fragment(
    source.text.replace(/\{\{([\s\S]*?)\}\}/g, (_, binding) => {
      const tree = ts.createSourceFile(
        'binding.js',
        '(' + binding + ')',
        ts.ScriptTarget.Latest,
        true
      );
      const replacements = [];

      function visit(node) {
        if (ts.isIdentifier(node) && names.has(node.text)) {
          const { parent, text: name } = node;
          const memberName = ts.isPropertyAccessExpression(parent) && parent.name === node;
          const propertyName = ts.isPropertyAssignment(parent) && parent.name === node;
          if (!memberName && !propertyName) {
            const prefix = ts.isShorthandPropertyAssignment(parent) ? name + ': ' : '';
            const selected = `(lynxRelationData ? lynxRelationData.${name} : lynxParentProps.${name})`;
            const value = includeUnseeded
              ? `(lynxRelationData ? lynxRelationData.${name} : ((lynxRelationData !== false && lynxParentProps) ? lynxParentProps.${name} : ${name}))`
              : `((lynxRelationData === false || !lynxParentProps) ? ${name} : ${selected})`;
            replacements.push([node.getStart(tree) - 1, node.end - 1, prefix + value]);
          }
        }
        ts.forEachChild(node, visit);
      }

      visit(tree);
      for (const [start, end, value] of replacements.reverse()) {
        binding = binding.slice(0, start) + value + binding.slice(end);
      }
      return '{{' + binding + '}}';
    })
  );
}

module.exports = { initialParentFields };
