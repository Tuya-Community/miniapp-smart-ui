const { inlineDecorativeIcons, seedCellArrowColor } = require('../../build/lynx-inline-icon.cjs');

async function patch({ change, declared }) {
  await seedCellArrowColor({ change, declared }, 'field');
  const clearColor = await declared('field/index.less', '.smart-field__clear-root', '--icon-color');
  change('field/index.ts', s =>
    s
      .replace(/^import Xmark from [^\n]+\n/m, '')
      .replace('value: Xmark,', "value: 'xmark',")
      .replace(
        '\n      this.setData({ innerValue: displayValue });',
        '\n      this.setView({ innerValue: displayValue });'
      )
  );
  // Native slot projection must not split a Field's background and input into
  // separate layout hosts. Keep its children in one Field-owned Cell layout.
  change('field/cell-input.wxml', s =>
    s
      .replace(
        /<smart-cell[\s\S]*?>/,
        `<view class="custom-class smart-field {{ utils.bem('cell', [{ borderless: !border, clickable: isLink || clickable }]) }}" style="{{ customStyle }}">
  <smart-icon wx:if="{{ leftIcon }}" name="{{ leftIcon }}" class="smart-cell__left-icon-wrap" custom-class="smart-cell__left-icon" />`
      )
      .replace(
        '</smart-cell>',
        `<view wx:if="{{ isLink }}" class="smart-cell smart-cell--borderless smart-cell--clickable" style="padding:0;width:24px;flex-shrink:0;background-color:transparent;">
  <view class="smart-lynx-inline-icon-host smart-cell__right-icon-wrap">
    <view class="smart-icon smart-lynx-inline-icon-root smart-cell__right-icon">
      <svg-render class="smart-icon__image smart-lynx-inline-icon-image" source="{{ inlineIcon.svg(computed.arrow(arrowDirection), lynxCellArrowColor, lynxInlineIconTheme, lynxInlineIconColors) }}" />
    </view>
  </view>
</view>
</view>`
      )
  );
  change(
    'field/index.less',
    s => s + `
@import '../cell/index.less';
.smart-field { z-index:0; }
.smart-field__label-row { display:flex; flex-direction:row; flex-wrap:nowrap; align-items:flex-start; }
.smart-field__label--required { flex-shrink:0; }
.smart-field__body--search > .smart-field__clear-root { padding-right:0; margin-right:0; }
.smart-field__error-message > .smart-lynx-text { width:100%; }
.smart-field__word-limit { display:flex; flex-direction:row; flex-wrap:nowrap; }
.smart-field__word-limit > text { flex-shrink:0; }
`
  );
  change('field/cell-textarea.wxml', s => s.replace(
    `<view class="{{ utils.bem('field__word-num', { full: value.length >= maxlength }) }}">{{ value.length >= maxlength ? maxlength : value.length }}</view>/{{ maxlength }}`,
    `<text class="{{ utils.bem('field__word-num', { full: value.length >= maxlength }) }}" text-maxline="1">{{ value.length >= maxlength ? maxlength : value.length }}</text><text text-maxline="1">/{{ maxlength }}</text>`
  ));
  // MiniApp uses -1 for unlimited, but Android's native length filter rejects
  // every character for a negative bound. Keep below the 32-bit boundary:
  // INT_MAX is unsafe through the current bridge. JS keeps -1; explicit bounds stay.
  for (const name of ['input', 'textarea']) {
    change(`field/${name}.wxml`, s =>
      s.replace(
        'maxlength="{{ maxlength }}"',
        'maxlength="{{ maxlength === -1 ? 1000000000 : maxlength }}"'
      )
    );
  }
  for (const name of ['cell-input', 'cell-textarea']) {
    change(`field/${name}.wxml`, s =>
      s.replace(
        `<view class="{{ utils.bem('field__control', [inputAlign, 'custom']) }}"`,
        `<view wx:if="{{ smartLynxStyle.slot(lynxSlotNames, 'input', lynxHasDefaultSlot) }}" class="{{ utils.bem('field__control', [inputAlign, 'custom']) }}"`
      ).replace(
        /^( +)(<text wx:if="{{ required }}"[\s\S]*?<slot wx:else name="label" \/>)/m,
        (_, indent, title) => `${indent}<view wx:if="{{ required || label || smartLynxStyle.slot(lynxSlotNames, 'label', lynxHasDefaultSlot) }}" class="smart-field__label-row">\n${title.split('\n').map((line, index) => index ? '  ' + line : indent + '  ' + line).join('\n')}\n${indent}</view>`
      )
    );
  }
  change('field/cell-input.wxml', s =>
    s
      .replace(
        'name="{{ clearIcon }}"',
        `name="{{ clearIcon }}" color="${clearColor}"`
      )
      .replace(
        'class="smart-field__icon-container"',
        `wx:if="{{ rightIcon || icon || smartLynxStyle.slot(lynxSlotNames, 'right-icon', lynxHasDefaultSlot) || smartLynxStyle.slot(lynxSlotNames, 'icon', lynxHasDefaultSlot) }}"
        class="smart-field__icon-container"`
      )
      .replace(
        '<view class="smart-field__button">',
        `<view wx:if="{{ smartLynxStyle.slot(lynxSlotNames, 'button', lynxHasDefaultSlot) }}" class="smart-field__button">`
      )
  );
  const arrows = Object.fromEntries(
    ['Up', 'Down', 'Left', 'Right'].map(name => [
      name.toLowerCase(),
      require('@tuya-miniapp/icons/dist/svg/' + name).default,
    ])
  );
  change('field/index.wxs', s =>
    s.replace(
      'module.exports = {',
      `var arrows = ${JSON.stringify(arrows)};
function arrow(direction) { return arrows[direction || 'right']; }

module.exports = {
  arrow: arrow,`
    )
  );
  change('field/index.json', source => {
    const config = JSON.parse(source.text);
    if (config.usingComponents['smart-cell'] !== '../cell/index')
      throw new Error('Expected the Field Cell registration');
    delete config.usingComponents['smart-cell'];
    return source.fragment(JSON.stringify(config, null, 2) + '\n');
  });
  change('field/index.wxml', s =>
    s.fragment('<wxs src="../lynx-runtime/inline-icon.wxs" module="inlineIcon"/>\n' + s.text)
  );
  inlineDecorativeIcons(
    change,
    'field/cell-input.wxml',
    {
      '{{ leftIcon }}': { fallback: true, attrs: ['custom-class'] },
    },
    3
  );
}

module.exports = {
  patch,
  fields: ['lynxInlineIconTheme', 'lynxInlineIconColors', 'lynxInlineIconDefault'],
};
