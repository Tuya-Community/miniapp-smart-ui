function patch({ change }) {
  change('popover/index.ts', source =>
    source.replace(
      /<svg width="100" height="100" xmlns="http:\/\/www.w3.org\/2000\/svg">[\s\S]*?<\/svg>/,
      '<svg width="18" height="6" viewBox="0 0 18 6" xmlns="http://www.w3.org/2000/svg"><path d="M5 6 L9 0 L13 6 Z" fill="currentColor"/></svg>'
    )
  );
  change('popover/index.wxml', source =>
    source
      .replace('show="{{ currentShow }}"', 'show="{{ currentShow && !!lynxPopoverAnchorStyle }}"')
      .replace('<view class="smart-popover custom-class">', `<view class="smart-popover custom-class" flatten="{{false}}">
  <view class="smart-popover-viewport-origin" flatten="{{false}}" />`)
      .replaceAll('class="smart-popover-button"', 'class="smart-popover-button" flatten="{{false}}"', 2)
      .replace(
        /(<view catch:tap="noop" )wx:if="{{currentShow}}" (class="smart-popover-overlay"[\s\S]*?<\/smart-icon>\n    <\/view>)/g,
        (_, open, content) => `<view wx:if="{{ currentShow && lynxPopoverAnchorStyle }}" class="smart-popover-viewport-frame" style="{{ lynxPopoverAnchorStyle }}">
      ${(open + content).replaceAll('\n', '\n  ')}
    </view>`,
        2
      )
      .replaceAll(
        'class="smart-popover-overlay"',
        `class="smart-popover-overlay {{ placement === 'right' || placement === 'rightTop' || placement === 'rightBottom' ? 'smart-popover-overlay--right' : '' }}"`,
        2
      )
      .replaceAll(
        'class="smart-popover-overlay-arrow" name="{{iconSrc}}"',
        'class="smart-popover-overlay-arrow" name="{{iconSrc}}" custom-style="width:100%;height:100%;" color="var(--popover-background-color, var(--app-B4, #ffffff))"',
        2
      )
  );
  change('popover/index.less', source => source.replace('    z-index: 102;', '    pointer-events: auto;') + `
.smart-popover-button { align-self: flex-start; }
.smart-popover-viewport-origin {
  position: fixed;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
.smart-popover-viewport-frame {
  position: fixed;
  z-index: 102;
  pointer-events: none;
}
.smart-popover-overlay--right { width:max-content; max-width:100vw; }
`);
}

module.exports = { patch, fields: ['lynxPopoverAnchorStyle'] };
