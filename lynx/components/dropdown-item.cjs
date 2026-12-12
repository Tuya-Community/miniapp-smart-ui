function patch({ change }) {
  change('dropdown-item/index.wxml', source =>
    source
      .replace(
        'icon="{{ item.icon }}"',
        'icon="{{ item.icon }}"\n        lynx-projected-icon-colors="{{ lynxInlineIconColors }}"'
      )
      .replace('<smart-popup', '<smart-popup style="width:100%;height:100%;"')
  );
}

module.exports = { patch, fields: ['lynxInlineIconColors'] };
