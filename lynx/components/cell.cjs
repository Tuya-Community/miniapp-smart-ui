module.exports = async function ({ change, declared }) {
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
        '    ' + style + '\n    ' + classes + '>{{ title }}</text>\n\n' +
        titleBox.replace('<view', '<view wx:else')
    )
  );
  // Lynx SVG icons need an explicit color. Collapse picks the directional
  // glyph directly because CSS rotation can also apply on the Cell wrapper.
  const rightIconColor = await declared('cell/index.less', '.smart-cell__right-icon-wrap', 'color');
  change('cell/index.ts', s =>
    s.replace(
      '  props: {',
      '  props: {\n    lynxRightIconColor: String,'
    )
  );
  change('cell/index.wxml', s =>
    s.replace(
      'custom-class="smart-cell__right-icon"',
      `custom-class="smart-cell__right-icon"\n    color="{{ lynxRightIconColor || '${rightIconColor}' }}"`
    )
  );
  change(
    'cell/index.less',
    s =>
      s +
      '\n.smart-lynx-required {position:absolute;left:var(--padding-xs, @padding-xs);color:var(--cell-required-color, @cell-required-color);font-size:inherit;}\n'
  );
};
