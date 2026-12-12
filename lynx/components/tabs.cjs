module.exports = function ({ change }) {
  change('tabs/index.less', source =>
    source.replace('    z-index: 1;\n    opacity: 0;', '    opacity: 0;') + '\n' + `.smart-tabs__scroll { flex:1; min-width:0; }
.smart-tabs__wrap--scrollable .smart-tabs__scroll--line { height:100%; }
.smart-tabs__nav { flex-direction:row; min-width:100%; }
.smart-tabs__nav > .smart-tabs__line { z-index:1; }
.smart-tabs__line--title { left:50%; transform:translateX(-50%); pointer-events:none; }
.smart-tabs__wrap--scrollable .smart-tab:not(.smart-tab--complete) { flex-grow:0; flex-shrink:0; }
.smart-tabs__track--animated { flex-direction:row; }` + '\n'
  );
  change('tabs/index.wxml', source =>
    source
      .replace(
        `wx:if="{{ type === 'line' }}" class="smart-tabs__line"`,
        `wx:if="{{ type === 'line' && !scrollable }}" class="smart-tabs__line"`
      )
      .replace(
        '<view class="smart-tab-content">',
        `<view
              wx:if="{{ type === 'line' && scrollable && index === currentIndex }}"
              class="smart-tabs__line smart-tabs__line--title"
              flatten="{{false}}"
              style="{{ computed.lineStyle({ color, lineHeight, skipTransition, duration, lineWidth, inited, titleRelative: true, navWidth: lynxNavWidth }) }}"
            />
            <view class="smart-tab-content">`
      )
      .replace(
        'scroll-left="{{ scrollLeft }}"',
        'scroll-left="{{ scrollLeft }}" bind:layoutchange="onTabsViewportLayout"'
      )
      .replace('navStyle(color, type)', 'navStyle(color, type, lynxViewportWidth, swipeThreshold, tabs.length, scrollable && ellipsis)')
      .replace('swipeThreshold, scrollable })', 'swipeThreshold, scrollable, lynxViewportWidth })')
  );
  change('tabs/index.wxs', source =>
    source
      .replace(
        `    transform: 'translateX(' + data.lineOffsetLeft + 'px)',
    '-webkit-transform': 'translateX(' + data.lineOffsetLeft + 'px)',`,
        `    transform: data.titleRelative ? null : 'translateX(' + data.lineOffsetLeft + 'px)',
    '-webkit-transform': data.titleRelative ? null : 'translateX(' + data.lineOffsetLeft + 'px)',`
      )
      .replace(
        "function lineStyle(data) {\n  return style({\n    width: utils.addUnit(data.lineWidth),",
        () => `var percentageWidth = getRegExp('^[+-]?([0-9]+([.][0-9]+)?|[.][0-9]+)([eE][+-]?[0-9]+)?%$');

function lineStyle(data) {
  var width = data.lineWidth;
  if (data.titleRelative && typeof width === 'string' && percentageWidth.test(width.trim())) {
    width = parseFloat(width) / 100 * data.navWidth;
  }
  return style({
    width: utils.addUnit(width),`
      )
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
      .replace('    this.updateTabs();', '    this.requestTabsSync();')
      .replace('        if (name !== this.getCurrentName()) {', `        if (this.flushTabsSync({ name })) return;
        if (name !== this.getCurrentName()) {`)
      .replace(
        /    updateTabs\(\) \{[\s\S]*?\n    \},/,
        `    updateTabs(
      this: TrivialInstance,
      children = this.children,
      selection?: { name: unknown },
      request = this.cancelTabsSync()
    ) {
      const { data } = this;
      const name = selection ? selection.name : data.active || this.getCurrentName(children);
      const selected = this.resolveTabsIndex(name, children, request);
      this.setData({
        tabs: children.map((child: TrivialInstance) => child.data),
        scrollable: children.length > data.swipeThreshold || !data.ellipsis,
      });

      this.setCurrentIndex(selected, children);
    },`
      )
      .replace(
        /    onTap\(event: WechatMiniprogram\.TouchEvent\) \{[\s\S]*?\n    \},/,
        `    onTap(event: WechatMiniprogram.TouchEvent) {
      const { index } = event.currentTarget.dataset;
      const children = this.flushTabsSync() || this.children;
      const child = children[index];
      if (!child) return;

      if (child.data.disabled) {
        this.trigger('disabled', child);
        return;
      }

      this.changeTabWhenApproved(index, true, children);
    },

    setApprovedTab(index, tapped, children) {
      if (tapped) tyApi.selectionVibrate();
      this.setCurrentIndex(index, children);
      if (tapped) this.queueTabEvents(index, children[index], ['click']);
    },`
      )
      .replace(
        /    setCurrentIndexByName\(name\) \{[\s\S]*?\n    \},/,
        `    setCurrentIndexByName(this: TrivialInstance, name, children = this.children) {
      const index = children.findIndex(
        (child: TrivialInstance, index: number) => child.getComputedName(index) === name
      );
      if (index >= 0) this.setCurrentIndex(index, children);
    },`
      )
      .replace(
        '    setCurrentIndex(currentIndex) {\n      const { data, children = [] } = this;',
        '    setCurrentIndex(this: TrivialInstance, currentIndex, children = this.children) {\n      const { data } = this;'
      )
      .replace(
        '      let hasSubTitle = false;',
        '      this.rememberTabsSelection(children[currentIndex], currentIndex);\n      let hasSubTitle = false;'
      )
      .replace(
        /      nextTick\(\(\) => \{\n        this\.trigger\('input'\);[\s\S]*?\n      \}\);/,
        `      this.queueTabEvents(currentIndex, children[currentIndex], shouldEmitChange ? ['input', 'change'] : ['input']);`
      )
      .replace(
        '    getCurrentName() {\n      const activeTab = this.children[this.data.currentIndex];',
        '    getCurrentName(this: TrivialInstance, children = this.children) {\n      const activeTab = children[this.data.currentIndex];'
      )
      .replace('return activeTab.getComputedName();', 'return activeTab.getComputedName(this.data.currentIndex);')
      .replace('        const index = this.getAvaiableTab(deltaX);', `        const children = this.flushTabsSync() || this.children;
        const index = this.getAvaiableTab(deltaX);`)
      .replace(
        /          this.onBeforeChange\(index\)\n            .then\(\(\) => this.setCurrentIndex\(index\)\)\n            .catch\(err => \{\}\);/,
        '          this.changeTabWhenApproved(index, false, children);'
      )
      .replace('    scrollLeft: 0,', '    scrollLeft: 0,\n    lynxViewportWidth: 0,\n    lynxNavWidth: 0,')
      .replace(/^  (getAllRect|getRect|nextTick),\n/gm, '', 3)
      .replace(
        /    requestAnimationFrame\(\(\) => \{\n      this.swiping = true;[\s\S]+?\n    \}\);/,
        `    this.swiping = true;
    this.setData({
      container: () => this.createSelectorQuery().select('.smart-tabs'),
    });
    this.requestTabsLayout(true);`
      )
      .replace(
        '          this.resize();\n          this.scrollIntoView();',
        '          this.requestTabsLayout(true);'
      )
      .replace(
        '      requestAnimationFrame(() => {\n        this.resize();\n        this.scrollIntoView();\n      });',
        '      this.requestTabsLayout(true);'
      )
      .replace(
        '      this.setCurrentIndex(selected, children);\n    },',
        '      this.setCurrentIndex(selected, children);\n      this.requestTabsLayout();\n    },'
      )
      .replace("      this.$emit('scroll', event.detail);", "      this.recordTabsScroll(event.detail?.scrollLeft);\n      this.$emit('scroll', event.detail);")
      .replace(
        /    resize\(\) \{[\s\S]*?(?=    onTouchScroll\()/,
        `    resize() {
      this.requestTabsLayout();
    },

    scrollIntoView() {
      this.requestTabsLayout(true);
    },

`
      )
  );
};
