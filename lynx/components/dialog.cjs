module.exports = function ({ change }) {
  change('dialog/index.ts', source =>
    source.replace(/^import warningIcon from [^\n]+\n/m, '').replace(/^    warningIcon,\n/m, '')
  );
  change('dialog/index.wxml', source =>
    source
      .replace('icon === true ? warningIcon : icon', "icon === true ? 'warning' : icon")
      .replace(
        '<smart-goods-action wx:if="{{ theme === \'round-button\' }}" custom-class="smart-dialog__footer--round-button">',
        `<view wx:if="{{ theme === 'round-button' }}" style="padding:8px 20px 16px;--hairline-right-width:0;">
    <smart-goods-action safe-area-inset-bottom="{{false}}" lynx-root-style="position:relative;left:auto;right:auto;bottom:auto;height:auto;">`
      )
      .replace(
        'is-first\n      class="smart-dialog__button smart-hairline--right"',
        `class="smart-dialog__button smart-hairline--right {{ showConfirmButton ? 'smart-dialog__round-button-margin-right' : '' }}"`
      )
      .replace(
        'class="smart-dialog__button"\n      loading="{{ loading.confirm }}"\n      is-last',
        `class="smart-dialog__button {{ showCancelButton ? 'smart-dialog__round-button-margin-left' : '' }}"\n      loading="{{ loading.confirm }}"`
      )
      .replace('</smart-goods-action>', '</smart-goods-action>\n  </view>')
  );
  change('dialog/index.less', source => source + `
.smart-dialog__round-button-margin-right {
  margin-right: 6px;
}

.smart-dialog__round-button-margin-left {
  margin-left: 6px;
}
`);
};
