// Adjust the staged MiniApp templates and styles before the Lynx compiler runs.
module.exports = function applyLayout(change) {
  const styles = {
    grid: '.smart-grid { display:flex; flex-direction:row; flex-wrap:wrap; }',
    button: `.smart-button { flex-direction:row; align-self:flex-start; }
.smart-button--large, .smart-button--block { align-self:stretch; }`,
    tag: '.smart-tag { flex-direction:row; align-self:flex-start; }',
    'nav-bar': `.smart-nav-bar, .smart-nav-bar__placeholder {
  --smart-lynx-nav-content-height:var(--nav-bar-height, var(--app-device-navbar-height, @nav-bar-height));
  height:calc(var(--smart-lynx-nav-content-height) + var(--smart-nav-bar-top-inset, 0px));
}
.smart-nav-bar__placeholder--safe { --smart-nav-bar-top-inset:var(--app-device-status-height, 20px); }
.smart-nav-bar--round, .smart-nav-bar__placeholder--round {
  min-height:calc(var(--nav-bar-round-min-height, @nav-bar-round-min-height) + var(--smart-nav-bar-top-inset, 0px));
}
.smart-nav-bar__content { height:var(--smart-lynx-nav-content-height); }
.smart-nav-bar__content, .smart-nav-bar__left { flex-direction:row; }
.smart-nav-bar__title, .smart-nav-bar__text, .smart-nav-bar__centered-left-text { min-width:0; flex-shrink:1; overflow:hidden; }
.smart-nav-bar__left--title { flex-shrink:0; }
.smart-nav-bar__label--android-left-title { width:max-content; white-space:nowrap; overflow:hidden; }
.smart-nav-bar__label { max-width:100%; text-overflow:ellipsis; }`,
    'goods-action': `.smart-goods-action--safe {
  height:calc(var(--goods-action-height, @goods-action-height) + env(safe-area-inset-bottom));
}`,
    tabbar: `.smart-tabbar--safe {
  height:calc(var(--tabbar-height, @tabbar-height) + env(safe-area-inset-bottom));
}`,
    info: `.smart-info { flex-direction:row; }
.smart-info > .smart-lynx-text { flex-shrink:0; }`,
    'sidebar-item': `.smart-sidebar-item__text { align-self:flex-start; }
.smart-sidebar-item__badge-host { position:absolute; top:0; left:0; width:100%; height:100%; z-index:1; pointer-events:none; }
.smart-sidebar-item--selected::after { display:none; }`,
    'tabs': `.smart-tabs__scroll { flex:1; min-width:0; }
.smart-tabs__nav { flex-direction:row; min-width:100%; }
.smart-tabs__wrap--scrollable .smart-tab:not(.smart-tab--complete) { flex-grow:0; flex-shrink:0; }
.smart-tabs__track--animated { flex-direction:row; }`,
    'calendar-header': '.smart-calendar__header-title { align-items:center; justify-content:center; }',
    'index-bar': '.smart-index-bar__sidebar { top:50vh; min-width:36px; align-items:stretch; }',
    stepper: `.smart-stepper { flex-direction:row; align-self:flex-start; }
.smart-stepper__minus > .smart-stepper__minus-icon,
.smart-stepper__plus > .smart-stepper__plus-icon { display:flex; }
.smart-stepper__minus > * + .smart-stepper__minus-icon,
.smart-stepper__plus > * + .smart-stepper__plus-icon { display:none; }`,
  };
  for (const [component, rules] of Object.entries(styles))
    change(component + '/index.less', source => source + '\n' + rules + '\n');

  change('col/index.wxml', source =>
    source.replace('rootStyle({ gutter })', 'rootStyle({ gutter, span, offset, lynxTrackWidth })')
  );
  change('col/index.wxs', source =>
    source.replace('if (!data.gutter)', 'if (!data.gutter && !data.lynxTrackWidth)')
      .replace("'padding-right':", "width: data.lynxTrackWidth && data.span ? addUnit(Math.floor(data.lynxTrackWidth * data.span / 24)) : null,\n    'margin-left': data.lynxTrackWidth && data.offset ? addUnit(Math.floor(data.lynxTrackWidth * data.offset / 24)) : null,\n    'padding-right':")
  );
  change('grid-item/index.wxml', source =>
    source.replace('columnNum, index', 'columnNum, index, lynxTrackWidth')
      .replace('size="{{ iconSize }}"', "size=\"{{ iconSize || 'var(--grid-item-icon-size,26px)' }}\"")
  );
  change('grid-item/index.wxs', source =>
    source.replace("100 / data.columnNum + '%'", "data.lynxTrackWidth && data.columnNum ? addUnit(Math.floor(data.lynxTrackWidth / data.columnNum)) : 100 / data.columnNum + '%'")
  );

  change('nav-bar/index.ts', source =>
    "import { getSystemInfoSync } from '../common/version';\n" +
    source.replace('    duo: false,', "    lynxAndroid: getSystemInfoSync().platform === 'android',\n    duo: false,")
  );
  change('nav-bar/index.wxml', source => {
    let seenLeftLabel = false;
    return source.replace(/>(\s*)({{ (?:title|leftText|rightText) }})(\s*)</g, (_, before, value, after) => {
      // The second leftText label belongs to the centered duo title.
      const androidLeftTitle = value === '{{ leftText }}' && !seenLeftLabel;
      if (androidLeftTitle) seenLeftLabel = true;
      const condition = "lynxAndroid && leftTextType === 'title'";
      const lineLimit = androidLeftTitle ? `{{ ${condition} ? -1 : 1 }}` : '1';
      const extraClass = androidLeftTitle
        ? ` {{ ${condition} ? 'smart-nav-bar__label--android-left-title' : '' }}`
        : '';
      const present = value === '{{ title }}' ? ' wx:if="{{ smartLynxStyle.content(title) }}"' : '';
      return `>${before}<text${present} text-maxline="${lineLimit}" class="smart-nav-bar__label${extraClass}">${value}</text>${after}<`;
    }, 4);
  });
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
  change('stepper/index.less', source => source.replace('border-width: 1px 0;', 'border-width: 0;'));
  change('info/index.wxml', source =>
    '<wxs src="./badge.wxs" module="badgeStyle" />\n' +
    source
      .replace('style="{{ customStyle }}"', `style="{{ badgeStyle.minWidth(info, dot) + (customStyle || '') }}"`)
      .replace("{{ dot ? '' : info }}", "<text text-maxline=\"1\">{{ dot ? '' : info }}</text>")
  );
  change('sidebar-item/index.wxml', source =>
    source.replace(/<smart-info[\s\S]*?\/>/, badge =>
      '<view class="smart-sidebar-item__badge-host" wx:if="{{ badge != null || info !== null || dot }}">' +
      source.fragment(badge).replace('wx:if="{{ badge != null || info !== null || dot }}"', '') + '</view>'
    )
  );
  change('sidebar-item/index.less', source =>
    source.replace('border-color: var(', 'border-left-color: var(')
  );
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
  change('stepper/index.wxml', source =>
    '<wxs src="./icon.wxs" module="nativeIcon" />\n' + source.replace(/<smart-icon name="{{ (Minus|Plus) }}"/g, (tag, icon) => {
      const slot = icon.toLowerCase();
      const disabled = icon === 'Minus'
        ? 'computed.checkMin({ min, currentValue, disabled, disableMinus })'
        : 'computed.checkMax({ max, currentValue, disabled, disablePlus })';
      return tag + ` color="{{ nativeIcon.color(theme, ${disabled}, ${icon === 'Plus'}) }}" wx:if="{{ !lynxSlotNames || !smartLynxStyle.slot(lynxSlotNames, '${slot}', false) }}" size="var(--stepper-button-icon-font-size, 27px)"`;
    }, 2)
  );
};
