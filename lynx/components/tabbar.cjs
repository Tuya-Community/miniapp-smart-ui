module.exports = function ({ change }) {
  change('tabbar/index.less', source => source + '\n' + `.smart-tabbar--safe {
  height:calc(var(--tabbar-height, @tabbar-height) + env(safe-area-inset-bottom));
}` + '\n');
};
