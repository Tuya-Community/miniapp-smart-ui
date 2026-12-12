const { inlineDecorativeIcons, seedCellArrowColor } = require('../../build/lynx-inline-icon.cjs');

async function patch({ change, declared }) {
  await seedCellArrowColor({ change, declared }, 'field');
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
  // separate layout hosts. Keep its children in one Field-owned Cell layout;
  // an empty optional Cell is used only for the unchanged trailing arrow.
  change('field/cell-input.wxml', s =>
    s
      .replace(
        /<smart-cell[\s\S]*?>/,
        `<view class="custom-class smart-field {{ utils.bem('cell', [{ borderless: !border, clickable: isLink || clickable }]) }}" style="{{ customStyle }}">
  <smart-icon wx:if="{{ leftIcon }}" name="{{ leftIcon }}" class="smart-cell__left-icon-wrap" custom-class="smart-cell__left-icon" />`
      )
      .replace(
        '</smart-cell>',
        `<smart-cell wx:if="{{ isLink }}" is-link="{{true}}" border="{{false}}" arrow-direction="{{ arrowDirection }}" lynx-projected-icon-colors="{{ lynxInlineIconColors }}" custom-style="padding:0;width:24px;flex-shrink:0;background-color:transparent;" />
</view>`
      )
  );
  change(
    'field/index.less',
    s => s + "\n@import '../cell/index.less';\n.smart-field { z-index:0; }\n"
  );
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
      )
    );
  }
  change('field/cell-input.wxml', s =>
    s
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
