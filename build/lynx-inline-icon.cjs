const wxs = '<wxs src="../lynx-runtime/inline-icon.wxs" module="inlineIcon"/>\n';

function attributes(tag, expected) {
  const body = tag.replace(/^<smart-icon\s+|\s*\/>$/g, '').trim();
  const attrs = /(?:^|\s)([\w:-]+)(?:="([^"]*)")?(?=\s|$)/g;
  const entries = [...body.matchAll(attrs)].map(([, name, value]) => [name, value ?? '']);
  const values = Object.fromEntries(entries);
  const residue = body.replace(attrs, '').trim();
  if (residue || entries.length !== expected.length || expected.some(name => !(name in values))) {
    throw new Error('Review the changed Lynx Icon call: ' + tag);
  }
  return values;
}

function expression(value) {
  return value.startsWith('{{') && value.endsWith('}}')
    ? value.slice(2, -2).trim()
    : "'" + value.replace(/'/g, "\\'") + "'";
}

function drawing(size, style, source, customClass = '') {
  return `<view class="smart-icon smart-lynx-inline-icon-root${
    customClass ? ' ' + customClass : ''
  }" style="{{inlineIcon.rootStyle({size: ${size}, customStyle: ${style}})}}" role="" aria-label="">
          <svg-render class="smart-icon__image smart-lynx-inline-icon-image" source="{{${source}}}"/>
        </view>`;
}

function inlineStyles(change, name) {
  change(name + '/index.less', source =>
    source.fragment(source.text + "\n@import '../lynx-runtime/inline-icon.less';\n")
  );
}

function inlineCheck(change, name) {
  change(name + '/index.wxml', source => {
    const inlined = source.replace(/<smart-icon\s[^>]+\/>/, tag => {
      const icon = attributes(tag, [
        'wx:else',
        'name',
        'size',
        'color',
        'class',
        'style',
        'custom-class',
        'custom-style',
      ]);
      return `<view wx:else="" class="smart-lynx-inline-icon-host ${icon.class}" style="${
        icon.style
      }">
        ${drawing(
          expression(icon.size),
          expression(icon['custom-style']),
          `inlineIcon.check(${expression(icon.name)}, ${expression(icon.color)})`,
          icon['custom-class']
        )}
      </view>`;
    });
    return inlined.fragment(wxs + inlined.text);
  });
  change(name + '/index.json', source => {
    const config = JSON.parse(source.text);
    if (config.usingComponents?.['smart-icon'] !== '../icon/index')
      throw new Error('Expected Icon registration in ' + name);
    delete config.usingComponents['smart-icon'];
    return source.fragment(JSON.stringify(config, null, 2) + '\n');
  });
  inlineStyles(change, name);
}

function inlineGridIcon(change) {
  change('grid-item/index.wxml', source => {
    let fallback;
    const inlined = source.replace(/<smart-icon\s[^>]+\/>/, tag => {
      const icon = attributes(tag, [
        'wx:if',
        'name',
        'color',
        'class-prefix',
        'dot',
        'info',
        'size',
      ]);
      const props = Object.fromEntries(Object.entries(icon).filter(([key]) => key !== 'wx:if'));
      const args = Object.fromEntries(
        Object.entries(props).map(([key, value]) => [
          key === 'class-prefix' ? 'prefix' : key,
          expression(value),
        ])
      );
      fallback =
        '<smart-icon wx:else="" ' +
        Object.keys(props)
          .map(key => `${key}="{{${key === 'class-prefix' ? 'prefix' : key}}}"`)
          .join(' ') +
        '/>';
      return `<template wx:if="${icon['wx:if']}" is="gridItemIcon"
          data="{{name: ${args.name}, color: ${args.color}, prefix: ${args.prefix}, dot: ${args.dot}, info: ${args.info}, size: ${args.size}, svg: inlineIcon.gridSvg(${args.name}, ${args.prefix}, ${args.dot}, ${args.info}, ${args.color}, lynxInlineIconTheme, lynxInlineIconTint, lynxInlineIconScope)}}"/>`;
    });
    return inlined.fragment(
      wxs +
        inlined.text +
        `
<template name="gridItemIcon">
  <view wx:if="{{svg}}" class="smart-lynx-inline-icon-host">
    ${drawing('size', "''", 'svg')}
  </view>
  ${fallback}
</template>
`
    );
  });
  inlineStyles(change, 'grid-item');
}

module.exports = { inlineCheck, inlineGridIcon };
