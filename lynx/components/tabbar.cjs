module.exports = function ({ change }) {
  change('tabbar/index.wxml', source =>
    source.replace("zIndex ? 'z-index: ' + zIndex", "fixed && zIndex ? 'z-index: ' + zIndex")
  );
  change('tabbar/index.less', source => source + '\n' + `.smart-tabbar--safe {
  height:calc(var(--tabbar-height, @tabbar-height) + env(safe-area-inset-bottom));
}` + '\n');
};
