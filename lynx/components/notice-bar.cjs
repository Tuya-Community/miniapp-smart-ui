module.exports = async function ({ change, declared }) {
  const variants = ['warning', 'error', 'info'];
  const colors = await Promise.all(variants.map(type =>
    declared('notice-bar/index.less', '.smart-notice-bar--' + type, '--icon-color')
  ));
  const right = await declared('notice-bar/index.less', '.smart-notice-bar__right-icon', '--icon-color');
  const left = variants.map((type, index) =>
    "type === '" + type + "' ? '" + colors[index] + "' : "
  ).join('') + "''";
  change('notice-bar/index.wxml', source =>
    source
      .replace('color="{{ leftIconColor }}"', 'color="{{ leftIconColor || (' + left + ') }}"')
      .replace(/color=" \{\{ rightIconColor \}\} "/g, 'color="{{ rightIconColor || \'' + right + '\' }}"', 2)
  );
  change('notice-bar/index.wxml', source =>
    source.replace(/\{\{ text \}\}\s*(<view\s+wx:if="\{\{ btnText \}\}"[\s\S]+?<\/view>)/,
      (_, button) => {
        const inline = button
          .replace(/^<view\s+wx:if="\{\{ btnText \}\}"/, '<text')
          .replace(/>\s*\{\{ btnText \}\}\s*<\/view>$/, '>{{ btnText }}</text>');
        return '<text wx:if="{{ wrapable && text && btnText }}">{{ text }}' + inline + '</text>\n' +
          '<block wx:else>{{ text }}' + button + '</block>';
      }
    )
  );
  change('notice-bar/index.wxml', source => source.replace(
    /(^>\n)([\s\S]*?)(\n<\/view>\s*$)/m,
    (_, open, content, close) =>
      open + '  <view class="smart-notice-bar__row">\n' +
      content.replace(/^  /gm, '    ') + '\n  </view>' + close
  ));
  change('notice-bar/index.less', source => source
    .replace('  height: var(--notice-bar-height, @notice-bar-height);\n', '')
    .replace('  &--wrapable {\n    height: auto;\n', '  &--wrapable {\n')
    .replace(/^  &__wrap {/m, `  &__row {
    display: flex;
    flex-direction: row;
    align-items: center;
    width: 100%;
    height: var(--notice-bar-height, @notice-bar-height);
  }

  &--wrapable &__row {
    height: auto;
  }

  &__wrap {`)
  );
};
