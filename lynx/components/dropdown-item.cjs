function patch({ change }) {
  change('dropdown-item/index.wxml', source =>
    source.replace(
      'icon="{{ item.icon }}"',
      'icon="{{ item.icon }}"\n        lynx-projected-icon-colors="{{ lynxInlineIconColors }}"'
    )
  );
}

module.exports = { patch, fields: ['lynxInlineIconColors'] };
