module.exports = function ({ change }) {
  change('popup/index.ts', source =>
    source
      .replace(/^import closeIcon from [^\n]+\n/m, '')
      .replace('value: closeIcon,', "value: 'xmark',")
      .replace(/^    closeIcon,\n/m, '')
  );
  change('popup/popup.wxml', s =>
    s
      .replace('zIndex, currentDuration', 'zIndex: zIndex + 1, currentDuration')
      .replace(
        /\bsafeAreaInsetBottomMin\b(?=\s*[,}])/,
        'safeAreaInsetBottomMin, safeAreaTabBar, lynxSafeBottomOffset'
      )
  );
};
