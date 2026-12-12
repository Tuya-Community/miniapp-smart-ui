module.exports = function ({ change }) {
  change('dropdown-menu/index.ts', source =>
    source
      .replace(
        'itemListData: this.children.map(child => child.data),',
        `itemListData: this.children.map(({ data }) => {
          const { disabled, titleClass, showPopup, title, options, value } = data;
          const selected = title ? undefined : options.find(option => option != null && option.value === value);
          return { disabled, titleClass, showPopup, title: title || (selected ? selected.text : '') };
        }),`
      )
      .replace(
        "return getRect(this, '.smart-dropdown-menu').then(rect => {",
        `return Promise.all([
          getRect(this, '.smart-dropdown-menu'),
          getRect(this, '.smart-dropdown-menu__viewport-origin'),
        ]).then(([rect, viewport]) => {`
      )
      .replace('const { top = 0, bottom = 0 } = rect;', 'const { top = 0, bottom = 0 } = rect || {};')
      .replace(
        "const offset = direction === 'down' ? bottom : top;",
        "const offset = Math.max(0, (direction === 'down' ? bottom : top) - (viewport?.top || 0));"
      )
  );
  change('dropdown-menu/index.wxml', source =>
    source
      .replace('<wxs src="./index.wxs" module="computed" />\n', '')
      .replace('{{ computed.displayTitle(item) }}', '{{ item.title }}')
      .replace(
        '<view class="smart-dropdown-menu smart-dropdown-menu--top-bottom custom-class">',
        '$&\n  <view class="smart-dropdown-menu__viewport-origin" flatten="{{false}}" />'
      )
  );
  change('dropdown-menu/index.less', source => source + `
.smart-dropdown-menu__viewport-origin {
  position: fixed;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
`);
};
