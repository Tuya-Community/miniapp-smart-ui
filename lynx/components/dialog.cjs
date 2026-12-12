module.exports = function ({ change }) {
  change('dialog/index.ts', source =>
    source.replace(/^import warningIcon from [^\n]+\n/m, '').replace(/^    warningIcon,\n/m, '')
  );
  change('dialog/index.wxml', source =>
    source
      .replace('icon === true ? warningIcon : icon', "icon === true ? 'warning' : icon")
      .replace(
        'custom-class="smart-dialog__footer--round-button"',
        'custom-class="smart-dialog__footer--round-button" safe-area-inset-bottom="{{false}}" lynx-root-style="position:relative;left:auto;right:auto;bottom:auto;height:auto;padding:8px 20px 16px;"'
      )
  );
};
