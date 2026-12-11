module.exports = function ({ change }) {
  change('index-bar/index.less', source => source + '\n' + '.smart-index-bar__sidebar { top:50vh; min-width:36px; align-items:stretch; }' + '\n');
  change('index-bar/index.wxml', source =>
    source
      .replace('catch:tap="onClick"', '')
      .replace('data-item="{{ item }}"', 'data-item="{{ item }}" catch:tap="onClick"')
      .replace('class="smart-index-bar__sidebar"', 'class="smart-index-bar__sidebar" style="z-index:{{ zIndex + 1 }}"')
  );
  // Lynx can link an anchor before its root node is laid out, so the first
  // measurement may be null. Skip it and measure again shortly afterwards.
  change('index-bar/index.ts', source =>
    source
      .replace('event.target.dataset.item', 'event.currentTarget.dataset.item')
      .replace(
        "getRect(anchor, '.smart-index-anchor-wrapper').then(rect => {\n            Object.assign(anchor, {",
        "getRect(anchor, '.smart-index-anchor-wrapper').then(rect => {\n            if (!isDef(rect)) {\n              this.remeasureLynxAnchors();\n              return;\n            }\n            Object.assign(anchor, {"
      )
      .replace(
        "getRect(anchor, '.smart-index-anchor-wrapper').then(rect => ({",
        "getRect(anchor, '.smart-index-anchor-wrapper').then(rect => isDef(rect) && ({"
      )
      .replace(
        '    getPageHeight() {',
        `    remeasureLynxAnchors() {
      if (this.lynxAnchorTimer || (this.lynxAnchorRetries || 0) >= 10) return;
      this.lynxAnchorRetries = (this.lynxAnchorRetries || 0) + 1;
      this.lynxAnchorTimer = setTimeout(() => {
        this.lynxAnchorTimer = null;
        this.setRect().then(() => {
          this.computeLowestActiveIndex();
          this.onScroll();
        });
      }, 50);
    },

    getPageHeight() {`
      )
      .replace(
        '  created() {\n    this.scrollTop = 0;\n  },',
        '  created() {\n    this.scrollTop = 0;\n  },\n\n  destroyed() {\n    clearTimeout(this.lynxAnchorTimer);\n    this.lynxAnchorTimer = null;\n  },'
      )
  );
};
