module.exports = function ({ change }) {
  change('dropdown-menu/index.ts', source =>
    source.replace(
      'itemListData: this.children.map(child => child.data),',
      `itemListData: this.children.map(({ data }) => {
          const { disabled, titleClass, showPopup, title, options, value } = data;
          const selected = title ? undefined : options.find(option => option != null && option.value === value);
          return { disabled, titleClass, showPopup, title: title || (selected ? selected.text : '') };
        }),`
    )
  );
  change('dropdown-menu/index.wxml', source =>
    source
      .replace('<wxs src="./index.wxs" module="computed" />\n', '')
      .replace('{{ computed.displayTitle(item) }}', '{{ item.title }}')
  );
};
