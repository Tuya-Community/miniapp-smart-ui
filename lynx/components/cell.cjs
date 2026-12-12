const {
  inlineDecorativeIcons,
  inlineStyles,
  seedCellArrowColor,
} = require('../../build/lynx-inline-icon.cjs');
const { withStaticIcons } = require('../../build/lynx-static-icons.cjs');

const arrows =
  "{{ !arrowDirection || arrowDirection === 'right' ? staticIcons.right " +
  ": arrowDirection === 'up' ? staticIcons.up : arrowDirection === 'down' ? staticIcons.down " +
  ": arrowDirection === 'left' ? staticIcons.left : '' }}";

async function patch({ change, declared }) {
  change('cell/index.ts', source =>
    source
      .replace(/^import (upIcon|downIcon|leftIcon|rightIcon) from [^\n]+\n/gm, '', 4)
      .replace(/^    arrowIcons: \{[\s\S]*?^    arrowIcon: rightIcon,\n/m, '')
  );
  change('cell/index.wxml', s =>
    s.replace(
      /  <smart-icon\n    wx:if="{{ icon }}"/,
      '  <text wx:if="{{required}}" class="smart-lynx-required">*</text>\n$&'
    )
  );
  change('cell/index.wxml', s =>
    s.replace(
      /  <view\n    (style="{{ computed\.titleStyle\(\{ titleWidth, titleStyle \}\) }}")\n    (class="smart-cell__title title-class")\n  >/,
      (titleBox, style, classes) =>
        '  <text wx:if="{{ title && !label && !useLabelSlot && !smartLynxStyle.slot(lynxSlotNames, \'title\', false) }}"\n' +
        '    ' +
        style +
        '\n    ' +
        classes +
        '>{{ title }}</text>\n\n' +
        titleBox.replace('<view', '<view wx:else')
    )
  );
  await seedCellArrowColor({ change, declared }, 'cell');
  change('cell/index.ts', s =>
    s.replace('  props: {', '  props: {\n    lynxProjectedIconColors: Object,')
  );
  change('cell/index.wxml', source =>
    withStaticIcons(
      source
        .replace('{{ arrowDirection ? arrowIcons[arrowDirection] : arrowIcons.right }}', arrows)
        .replace(
          'custom-class="smart-cell__right-icon"',
          'custom-class="smart-cell__right-icon"\n    color="{{ lynxCellArrowColor }}"'
        )
    )
  );
  change(
    'cell/index.less',
    s =>
      s +
      '\n.smart-lynx-required {position:absolute;left:var(--padding-xs, @padding-xs);color:var(--cell-required-color, @cell-required-color);font-size:inherit;}\n'
  );
  const colors = 'lynxProjectedIconColors || lynxInlineIconColors';
  inlineDecorativeIcons(change, 'cell/index.wxml', {
    '{{ icon }}': { fallback: true, attrs: ['custom-class'], colors },
    [arrows]: {
      fallback: true,
      attrs: ['custom-class', 'color'],
      colors,
    },
  });
  inlineStyles(change, 'cell');
}

module.exports = {
  patch,
  staticIcons: ['up', 'down', 'left', 'right'],
  fields: ['lynxInlineIconTheme', 'lynxInlineIconColors', 'lynxInlineIconDefault'],
};
