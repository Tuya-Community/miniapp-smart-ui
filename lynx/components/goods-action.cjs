module.exports = function ({ change }) {
  change('goods-action/index.less', source => source + '\n' + `.smart-goods-action--safe {
  height:calc(var(--goods-action-height, @goods-action-height) + env(safe-area-inset-bottom));
}` + '\n');
};
