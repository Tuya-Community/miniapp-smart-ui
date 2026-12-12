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
.smart-notice-bar__action {
  width:max-content;
  height:var(--notice-bar-line-height, @notice-bar-line-height);
  justify-content:center;
  vertical-align:middle;
}
.smart-notice-bar__action-label {
  white-space:nowrap;
  font-size:var(--notice-bar-font-size, @notice-bar-font-size);
  line-height:var(--notice-bar-line-height, @notice-bar-line-height);
  color:var(--notice-bar-btn-color, @notice-bar-btn-color);
}
`);
  change('notice-bar/index.wxml', source =>
    source.replace(/\{\{ text \}\}\s*(<view\s+wx:if="\{\{ btnText \}\}"[\s\S]+?<\/view>)/,
      (_, button) => {
        const inline = button
          .replace('<view', '<view flatten="{{false}}"')
          .replace('smart-notice-bar__content__btn"', 'smart-notice-bar__content__btn smart-notice-bar__action"')
          .replace(/\s+(style="[^"]*")\s*>\s*\{\{ btnText \}\}/,
            '><text text-maxline="1" class="smart-notice-bar__action-label" $1>{{ btnText }}</text>');
        return '<text wx:if="{{ text && ((wrapable && btnText) || (scrollable === false && !wrapable)) }}" ' +
          'text-maxline="{{ wrapable ? -1 : 1 }}">{{ text }}' + inline + '</text>\n' +
          '<block wx:else>{{ text }}' + button + '</block>';
      }
    )
  );
};
