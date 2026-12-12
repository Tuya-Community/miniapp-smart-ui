const { withStaticIcons } = require('./lynx-static-icons.cjs');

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
          `inlineIcon.check(staticIcons.check, ${expression(icon.color)})`,
          icon['custom-class']
        )}
      </view>`;
    });
    return withStaticIcons(inlined.fragment(wxs + inlined.text));
  });
  removeRegistration(change, name);
  inlineStyles(change, name);
}

function removeRegistration(change, name) {
  change(name + '/index.json', source => {
    const config = JSON.parse(source.text);
    if (config.usingComponents?.['smart-icon'] !== '../icon/index')
      throw new Error('Expected Icon registration in ' + name);
    delete config.usingComponents['smart-icon'];
    return source.fragment(JSON.stringify(config, null, 2) + '\n');
  });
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
        '<smart-icon wx:elif="{{!glyph.pending}}" ' +
        Object.keys(props)
          .map(key => `${key}="{{${key === 'class-prefix' ? 'prefix' : key}}}"`)
          .join(' ') +
        '/>';
      return `<template wx:if="${icon['wx:if']}" is="gridItemIcon"
          data="{{name: ${args.name}, color: ${args.color}, prefix: ${args.prefix}, dot: ${args.dot}, info: ${args.info}, size: ${args.size}, glyph: inlineIcon.gridGlyph(${args.name}, ${args.prefix}, ${args.dot}, ${args.info}, ${args.color}, lynxInlineIconTheme, lynxInlineIconTint)}}"/>`;
    });
    return inlined.fragment(
      wxs +
        inlined.text +
        `
<template name="gridItemIcon">
  <view wx:if="{{glyph.svg}}" class="smart-lynx-inline-icon-host">
    ${drawing('size', "''", 'glyph.svg')}
  </view>
  ${fallback}
</template>
`
    );
  });
  inlineStyles(change, 'grid-item');
}

async function seedCellArrowColor({ change, declared }, component) {
  const color = await declared('cell/index.less', '.smart-cell__right-icon-wrap', 'color');
  change(component + '/index.ts', source =>
    source.replace('  data: {', `  data: {\n    lynxCellArrowColor: ${JSON.stringify(color)},`)
  );
}

function inlineDecorativeIcons(change, file, icons, count = Object.keys(icons).length) {
  change(file, source => {
    const remaining = new Map(Object.entries(icons));
    const inlined = source.replace(
      /<smart-icon\s[^>]+\/>/g,
      tag => {
        const name = tag.match(/\bname="([^"]+)"/)?.[1];
        const plan = icons[name];
        if (!plan) return tag;
        if (!remaining.delete(name)) throw new Error('Duplicate Lynx Icon call in ' + file);
        const icon = attributes(tag, ['wx:if', 'name', 'class', ...(plan.attrs || [])]);
        const size = icon.size ? expression(icon.size) : "''";
        const color = icon.color ? expression(icon.color) : 'lynxInlineIconDefault';
        const colors = plan.colors || 'lynxInlineIconColors';
        const svg = `inlineIcon.svg(${expression(name)}, ${color}, lynxInlineIconTheme, ${colors})`;
        const classes = `smart-lynx-inline-icon-host ${icon.class}`;
        if (!plan.fallback) {
          return `<view wx:if="${icon['wx:if']}" class="${icon.class}">
          ${drawing(size, "''", svg)}
        </view>`;
        }
        const fallback = tag.replace(/wx:if="[^"]+"/, 'wx:else=""');
        return `<block wx:if="${icon['wx:if']}">
        <block wx:for="{{[{key: 0, svg: ${svg}}]}}" wx:for-item="glyph" wx:key="key">
          <view wx:if="{{glyph.svg}}" class="${classes}">
            ${drawing(size, "''", 'glyph.svg', icon['custom-class'])}
          </view>
          ${fallback}
        </block>
      </block>`;
      },
      count
    );
    if (remaining.size)
      throw new Error('Missing Lynx Icon calls in ' + file + ': ' + [...remaining.keys()]);
    return inlined.fragment(wxs + inlined.text);
  });
}

module.exports = {
  inlineCheck,
  inlineGridIcon,
  inlineDecorativeIcons,
  inlineStyles,
  removeRegistration,
  seedCellArrowColor,
};
