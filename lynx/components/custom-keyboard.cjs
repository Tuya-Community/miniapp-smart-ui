function keyIcon(svg, condition = '') {
  const artwork = svg.replace(/fill="(?:#333333|\${color})"/g, 'fill="currentColor"');
  const name = 'data:image/svg+xml,' + encodeURIComponent(artwork);
  return `<smart-icon${condition} name="${name}" size="40px" color="var(--app-B6-N2, rgba(0, 0, 0, 0.7))" style="width:40px;height:40px;pointer-events:none;" />`;
}

module.exports = function ({ change }) {
  const artwork = {};
  change('custom-keyboard/index.ts', source =>
    source
      .replace(/^    img_(?:hidden|delete)_light: '',\n/gm, '', 2)
      .replace(/^    this\.setData\(\{\n(?:      img_(?:hidden|delete)_light: [^\n]+\n){2}    \}\);\n/m, '')
      .replace(/^    get(Hidden|Delete)LightSvgNode\(color: string\) \{\n      return `(<svg[^\n]+<\/svg>)`;\n    \},\n/gm, (_, key, svg) => {
        artwork[key] = svg;
        return '';
      }, 2)
      .replace(/^    toSvgCssBackground\(svgString: string\) \{[\s\S]*?^    \},\n/m, '')
  );
  change('custom-keyboard/index.less', source =>
    source.replace(/^  &-hidden-image \{[^}]+\}\n\n/m, '')
  );
  change('custom-keyboard/index.wxml', source =>
    source
      .replace(
        /<view\s+wx:if="{{item === -2}}"\s+class="{{prefix}}-hidden-image"\s+style="{{img_hidden_light}}"\s*\/>/,
        keyIcon(artwork.Hidden, ' wx:if="{{item === -2}}"')
      )
      .replace(
        '<view style="{{img_delete_light}}" class="{{prefix}}-hidden-image" />',
        keyIcon(artwork.Delete)
      )
  );
};
