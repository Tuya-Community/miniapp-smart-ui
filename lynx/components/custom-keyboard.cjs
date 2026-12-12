module.exports = function ({ change }) {
  let dismissSvg;
  change('custom-keyboard/index.ts', source =>
    source
      .replace(/^    img_hidden_light: '',\n/m, '')
      .replace(/^      img_hidden_light: this\.toSvgCssBackground\(this\.getHiddenLightSvgNode\('#333'\)\),\n/m, '')
      .replace(/^    getHiddenLightSvgNode\(color: string\) \{\n      return `(<svg[^\n]+<\/svg>)`;\n    \},\n/m, (_, svg) => {
        dismissSvg = svg.replace(/fill="(?:#333333|\$\{color\})"/g, 'fill="currentColor"');
        return '';
      })
  );
  const dismissIcon = 'data:image/svg+xml,' + encodeURIComponent(dismissSvg);
  change('custom-keyboard/index.wxml', source =>
    source.replace(
      /<view\s+wx:if="{{item === -2}}"\s+class="{{prefix}}-hidden-image"\s+style="{{img_hidden_light}}"\s*\/>/,
      `<smart-icon wx:if="{{item === -2}}" name="${dismissIcon}" size="40px" color="var(--app-B6-N2, rgba(0, 0, 0, 0.7))" style="width:40px;height:40px;pointer-events:none;" />`
    )
  );
};
