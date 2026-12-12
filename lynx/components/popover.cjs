module.exports = function ({ change }) {
  change('popover/index.ts', source =>
    source.replace(
      /<svg width="100" height="100" xmlns="http:\/\/www.w3.org\/2000\/svg">[\s\S]*?<\/svg>/,
      '<svg width="18" height="6" viewBox="0 0 18 6" xmlns="http://www.w3.org/2000/svg"><path d="M5 6 L9 0 L13 6 Z" fill="currentColor"/></svg>'
    )
  );
  change('popover/index.wxml', source =>
    source.replaceAll(
      'class="smart-popover-overlay"',
      `class="smart-popover-overlay {{ placement === 'right' || placement === 'rightTop' || placement === 'rightBottom' ? 'smart-popover-overlay--right' : '' }}"`,
      2
    ).replaceAll(
      'class="smart-popover-overlay-arrow" name="{{iconSrc}}"',
      'class="smart-popover-overlay-arrow" name="{{iconSrc}}" custom-style="width:100%;height:100%;" color="var(--popover-background-color, var(--app-B4, #ffffff))"',
      2
    )
  );
  change('popover/index.less', source => source + `
.smart-popover-overlay--right { width:max-content; max-width:100vw; }
`);
};
