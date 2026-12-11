module.exports = function ({ change }) {
  change('tabs/index.less', source => source + '\n' + `.smart-tabs__scroll { flex:1; min-width:0; }
.smart-tabs__nav { flex-direction:row; min-width:100%; }
.smart-tabs__wrap--scrollable .smart-tab:not(.smart-tab--complete) { flex-grow:0; flex-shrink:0; }
.smart-tabs__track--animated { flex-direction:row; }` + '\n');
  change('tabs/index.wxml', source =>
    source
      .replace('navStyle(color, type)', 'navStyle(color, type, lynxViewportWidth, swipeThreshold, tabs.length, scrollable && ellipsis)')
      .replace('swipeThreshold, scrollable })', 'swipeThreshold, scrollable, lynxViewportWidth })')
  );
  change('tabs/index.wxs', source =>
    source
      .replace('function tabStyle(data) {', `function tabWidth(viewportWidth, swipeThreshold) {
  return viewportWidth * 0.88 / swipeThreshold;
}

function tabStyle(data) {`)
      .replace("var ellipsis = data.scrollable && data.ellipsis;", `var ellipsis = data.scrollable && data.ellipsis;
  var width = data.lynxViewportWidth
    ? utils.addUnit(tabWidth(data.lynxViewportWidth, data.swipeThreshold))
    : 88 / data.swipeThreshold + '%';`)
      .replaceAll(
        "'flex-basis': ellipsis ? 88 / data.swipeThreshold + '%' : null,",
        "'flex-basis': ellipsis ? width : null,\n    width: ellipsis ? width : null,",
        2
      )
      .replace('function navStyle(color, type) {\n  return style({', `function navStyle(color, type, viewportWidth, swipeThreshold, count, fixedTabs) {
  return style({
    width: viewportWidth && fixedTabs ? utils.addUnit(tabWidth(viewportWidth, swipeThreshold) * count) : null,`)
  );
  change('tabs/index.ts', source =>
    source
      .replace('    scrollLeft: 0,', '    scrollLeft: 0,\n    lynxViewportWidth: 0,')
      .replace('    resize() {', `    resize() {
      this.measureLynxTabs();
    },

    measureLynxTabs(viewportApplied = false) {`)
      .replace('const { currentIndex, ellipsis, skipTransition, type } = this.data;',
        'const { currentIndex, ellipsis, skipTransition, type, scrollable } = this.data;')
      .replace(']).then(([rects = [], lineRect]) => {', `  !viewportApplied && scrollable && ellipsis ? getRect(this, '.smart-tabs__scroll') : Promise.resolve(null),
      ]).then(([rects = [], lineRect, viewport]) => {
        if (viewport?.width && viewport.width !== this.data.lynxViewportWidth) {
          this.setData({ lynxViewportWidth: viewport.width }, () => this.measureLynxTabs(true));
          return;
        }
`)
      .replace("getRect(this, '.smart-tabs__nav')]).then", "getRect(this, '.smart-tabs__scroll')]).then")
  );
};
