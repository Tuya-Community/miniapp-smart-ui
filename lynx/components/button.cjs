module.exports = async function ({ change, declared }) {
  const file = 'button/index.less';
  const types = ['default', 'primary', 'info', 'danger', 'warning'];
  const normal = Object.fromEntries(await Promise.all(types.map(async type => [
    type, await declared(file, '.smart-button--' + type, 'color'),
  ])));
  const plain = Object.fromEntries(await Promise.all(types.map(async type => [
    type,
    await declared(file, '.smart-button--plain' + (type === 'default' ? '' : '.smart-button--' + type), 'color'),
  ])));
  change('button/index.wxs', source =>
    source.replace('module.exports = {', () => `var buttonIconColors = ${JSON.stringify({ normal, plain })};

function iconColor(data) {
  var declarations = (data.customStyle || '').split(';');
  var foreground = '';
  var important = false;
  var suffix = '!important';
  for (var i = 0; i < declarations.length; i++) {
    var colon = declarations[i].indexOf(':');
    if (colon < 0 || declarations[i].slice(0, colon).trim().toLowerCase() !== 'color') continue;
    var value = declarations[i].slice(colon + 1).trim();
    var nextImportant = value.slice(-suffix.length).toLowerCase() === suffix;
    if (nextImportant) value = value.slice(0, -suffix.length).trim();
    if (value && (!important || nextImportant)) {
      foreground = value;
      important = nextImportant;
    }
  }
  if (foreground && foreground !== 'inherit' && foreground !== 'currentColor') return foreground;
  if (data.color) return data.plain ? data.color : '#fff';
  var colors = data.plain ? buttonIconColors.plain : buttonIconColors.normal;
  return colors[data.type] || colors['default'];
}

module.exports = {
  iconColor: iconColor,`)
  );
  change('button/index.wxml', source =>
    source.replaceAll(
      'custom-style="line-height: inherit;"',
      'custom-style="line-height: inherit;" color="{{ computed.iconColor({ type, plain, color, customStyle }) }}"',
      2
    )
  );
  change('button/index.less', source => source.replace(
    /(border:\s*var\(--button-border-width, @button-border-width\) solid\s+(var\(--button-[a-z]+-border-color, @button-[a-z]+-border-color\));)/g,
    '$1\n    border-color: $2;',
    5
  ) + '\n' + `.smart-button { flex-direction:row; align-self:flex-start; }
.smart-button--large, .smart-button--block { align-self:stretch; }` + '\n');
  change('button/index.wxs', source =>
    source.replace('properties.border = 0;', "properties.border = 0;\n    properties['border-color'] = 'transparent';")
  );
};
