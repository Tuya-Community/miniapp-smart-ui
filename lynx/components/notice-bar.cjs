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
  change('notice-bar/index.less', source => source + `
.smart-notice-bar__content.smart-ellipsis > .smart-lynx-text {
  width:100%;
  min-width:0;
  text-overflow:ellipsis;
}
`);
  change('notice-bar/index.wxml', source =>
    source.replace(/\{\{ text \}\}\s*(<view\s+wx:if="\{\{ btnText \}\}"[\s\S]+?<\/view>)/,
      (_, button) => {
        const inline = button
          .replace(/^<view/, '<text')
          .replace(/>\s*\{\{ btnText \}\}\s*<\/view>$/, '>{{ btnText }}</text>');
        return '<text wx:if="{{ text && ((wrapable && btnText) || (scrollable === false && !wrapable)) }}" ' +
          'text-maxline="{{ wrapable ? -1 : 1 }}">{{ text }}' + inline + '</text>\n' +
          '<block wx:else>{{ text }}' + button + '</block>';
      }
    )
  );
};
