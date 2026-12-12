module.exports = function ({ change }) {
  change('index-bar/index.less', source => source + `
:host { height:100%; max-height:100vh; }
.smart-index-bar, .smart-index-bar__scroll { height:100%; max-height:var(--smart-index-bar-viewport-height, 100vh); }
.smart-index-bar__viewport-end { position:fixed; bottom:0; left:0; width:1px; height:1px; opacity:0; pointer-events:none; }
.smart-index-bar__sidebar { position:absolute; top:50%; height:max-content; min-width:36px; align-items:stretch; }
.smart-index-bar__index { min-width:36px; padding:0; }
.smart-index-bar__label {
  padding:var(--index-anchor-index-padding, @index-anchor-index-padding);
  font-size:var(--index-bar-index-font-size, @index-bar-index-font-size);
  line-height:var(--index-bar-index-line-height, @index-bar-index-line-height);
  font-weight:500;
}
`);
  change('index-anchor/index.less', source =>
    source.replace(
      'var(\n      --index-anchor-active-text-color,\n      @index-anchor-active-text-color\n    )',
      'var(--smart-index-anchor-highlight, var(--index-anchor-active-text-color, @index-anchor-active-text-color))'
    )
  );
  // Native inline style updates can retain declarations absent from the new value.
  change('index-anchor/index.wxml', source =>
    source
      .replace('style="{{ wrapperStyle }}"', 'style="height:auto;{{ wrapperStyle }}"')
      .replace(
        'style="{{ anchorStyle }}"',
        'style="position:relative;top:0;z-index:0;transform:none;--smart-index-anchor-highlight:var(--index-anchor-text-color,var(--app-B6-N1,#000000));{{ anchorStyle }}"'
      )
  );
  // The rail follows the scroller in paint order without a separate native layer.
  change('index-bar/index.wxml', source =>
    source
      .replace('<view class="smart-index-bar">', `<view
  class="smart-index-bar"
  style="{{ lynxViewportHeight ? '--smart-index-bar-viewport-height:' + lynxViewportHeight + 'px;' : '' }}"
>
  <view class="smart-index-bar__viewport-end" flatten="{{false}}" />`)
      .replace('<slot />', `<scroll-view
    class="smart-index-bar__scroll"
    scroll-y="{{true}}"
    scroll-top="{{lynxScrollTop}}"
    bind:scroll="onLynxScroll"
  >
    <view class="smart-index-bar__content"><slot /></view>
  </scroll-view>`)
      .replace('catch:tap="onClick"', 'flatten="{{false}}" bind:touchstart="onLynxRailStart"')
      .replace(
        `;color: {{ activeAnchorIndexData === item ? highlightColor : '' }};font-size: {{ sidebarFontSize }};line-height: {{ sidebarLineHeight }};`,
        ';'
      )
      .replace(
        '{{ item }}\n    </view>',
        `<text class="smart-index-bar__label" style="color: {{ activeAnchorIndexData === item ? highlightColor : '' }};font-size: {{ sidebarFontSize }};line-height: {{ sidebarLineHeight }};">{{ item }}</text>
    </view>`
      )
      .replace('catch:touchmove="onTouchMove"', 'catch:touchmove="onLynxRailMove"')
      .replace('catch:touchend="onTouchStop"', 'bind:touchend="onLynxRailEnd"')
      .replace('catch:touchcancel="onTouchStop"', 'bind:touchcancel="cancelLynxRail"')
      .replace('z-index: {{ zIndex + 1 }};', '')
  );
  change('index-bar/index.ts', source =>
    source
      .replace("import { getRect, isDef } from '../common/utils';\n", '')
      .replace("import { pageScrollMixin } from '../mixins/page-scroll';\n", '')
      .replace(/  mixins: \[\n[\s\S]*?^  \],\n\n/m, '')
      .replace(/  created\(\) \{[\s\S]*\n\}\);/, '});')
  );
  change('index-anchor/index.ts', source =>
    source
      .replace("import { getRect } from '../common/utils';\n", '')
      .replace(/  methods: \{[\s\S]*\n\}\);/, '});')
  );
};
