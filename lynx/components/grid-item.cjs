const { inlineGridIcon } = require('../../build/lynx-inline-icon.cjs');
const { initialParentFields } = require('../../build/lynx-relation-template.cjs');

const fields = [
  'center',
  'border',
  'square',
  'gutter',
  'clickable',
  'direction',
  'reverse',
  'iconSize',
  'columnNum',
];

function patch({ change }) {
  change('grid-item/index.ts', source =>
    source
      .replace(
        /^/,
        "import { hasGridGutter, syncParentProps } from '../lynx-runtime/relation-props';\n"
      )
      .replace(
        '      if (!this.parent) {\n        return;\n      }',
        `      const parent = this.parent;
      if (!parent) {
        syncParentProps(this, null);
        return;
      }`
      )
      .replace('const { data, children } = this.parent;', 'const { data } = parent;')
      .replace(
        '      this.setData({\n        center,',
        `      if (this.data.lynxParentProps) {
        const index = hasGridGutter(gutter) ? parent.children.indexOf(this) : undefined;
        syncParentProps(this, { ${fields.join(', ')} }, index);
        return;
      }
      this.setView({
        center,`
      )
      .replace('index: children.indexOf(this),', 'index: parent.children.indexOf(this),')
  );
  change('grid-item/index.wxml', source =>
    initialParentFields(
      source
        .replace('columnNum, index', 'columnNum, index, lynxTrackWidth')
        .replace(
          'size="{{ iconSize }}"',
          'size="{{ iconSize || \'var(--grid-item-icon-size,26px)\' }}"'
        ),
      fields
    )
  );
  change('grid-item/index.wxs', source =>
    source.replace(
      "100 / data.columnNum + '%'",
      "data.lynxTrackWidth && data.columnNum ? addUnit(Math.floor(data.lynxTrackWidth / data.columnNum)) : 100 / data.columnNum + '%'"
    )
  );
  inlineGridIcon(change);
}

module.exports = {
  patch,
  virtualHost: true,
  fields: [
    'lynxTrackWidth',
    'lynxParentProps',
    'lynxRelationData',
    'lynxInlineIconTheme',
    'lynxInlineIconTint',
    'lynxInlineIconScope',
  ],
};
