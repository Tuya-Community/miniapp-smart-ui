module.exports = function ({ change }) {
  change('popover/index.wxml', source =>
    source.replaceAll(
      'class="smart-popover-overlay-arrow" name="{{iconSrc}}"',
      'class="smart-popover-overlay-arrow" name="{{iconSrc}}" custom-style="width:100%;height:100%;" color="var(--popover-background-color, var(--app-B4, #ffffff))"',
      2
    )
  );
};
