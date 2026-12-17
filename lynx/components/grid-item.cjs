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
        .replace("border ? 'smart-hairline--surround' : ''", "border ? 'smart-grid-item__content--bordered' : ''")
        .replace(
          '    </block>\n  </view>',
          '    </block>\n    <view wx:if="{{ border }}" class="smart-grid-item__border" aria-hidden="true" />\n  </view>'
        )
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
      "'100%'"
    )
  );
  change('grid-item/index.less', source =>
    source
      .replace("@import '../common/style/var.less';", "@import '../common/style/mixins/hairline.less';")
      .replace(
        /^ {4}&::after \{/m,
        `    &--bordered {
      position: relative;
    }

    > .smart-grid-item__border {
      .hairline();`
      )
      .replace(
        '    &--surround {\n      &::after {',
        '    &--surround {\n      > .smart-grid-item__border {'
      ) + `
:host {
  width: var(--smart-grid-track-width);
  flex-basis: var(--smart-grid-track-width);
  flex-grow: 0;
  flex-shrink: 0;
  min-width: 0;
  box-sizing: border-box;
}
`
  );
  inlineGridIcon(change);
}

module.exports = {
  patch,
  virtualHost: true,
  fields: [
    'lynxParentProps',
    'lynxRelationData',
    'lynxInlineIconTheme',
    'lynxInlineIconTint',
  ],
};
