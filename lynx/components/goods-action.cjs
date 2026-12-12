module.exports = function ({ change }) {
  change('goods-action/index.ts', source =>
    source.replace('  props: {', '  props: {\n    lynxRootStyle: String,')
  );
  change('goods-action/index.wxml', source =>
    source.replace('<view class=', '<view style="{{ lynxRootStyle }}" class=')
  );
  change('goods-action/index.less', source => source + '\n' + `.smart-goods-action--safe {
  height:calc(var(--goods-action-height, @goods-action-height) + env(safe-area-inset-bottom));
}` + '\n');
};
