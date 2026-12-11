module.exports = function ({ change }) {
  change('popup/popup.wxml', s =>
    s
      .replace('zIndex, currentDuration', 'zIndex: zIndex + 1, currentDuration')
      .replace(
        /\bsafeAreaInsetBottomMin\b(?=\s*[,}])/,
        'safeAreaInsetBottomMin, safeAreaTabBar, lynxSafeBottomOffset'
      )
  );
};
