module.exports = function ({ change }) {
  change('bottom-sheet/index.wxml', s =>
    s
      .replace('change:tick="{{computed.init}}"', '')
      .replace(
        'bind:touchstart="{{computed.onDragStart}}"',
        'bind:touchstart="onLynxDragStart"'
      )
      .replace(
        'catch:touchmove="{{computed.onDrag}}"',
        'catch:touchmove="onLynxDragMove"'
      )
      .replace(
        'bind:touchend="{{computed.onDragEnd}}"',
        'bind:touchend="onLynxDragEnd"'
      )
      .replace(
        'bind:touchcancel="{{computed.onDragCancel}}"',
        'bind:touchcancel="onLynxDragCancel"'
      )
      .replace(
        'class="smart-bottom-sheet__content"\n      >',
        'class="smart-bottom-sheet__content" style="height:{{currentHeight || windowHeight / 2}}px;"\n      >'
      )
      .replace(
        '<scroll-view wx:else class="smart-bottom-sheet__content">',
        '<scroll-view scroll-y="{{true}}" wx:else class="smart-bottom-sheet__content smart-bottom-sheet__scroll">'
      )
  );
  change('bottom-sheet/index.less', source => source + `
.smart-bottom-sheet__header { flex-shrink: 0; }
.smart-bottom-sheet__scroll { flex-shrink: 1; min-height: 0; }
`);
  change(
    'bottom-sheet/index.wxs',
    s => s.replace(
      /^function getContentNode\b[\s\S]*$/m,
      '\nmodule.exports={getHeight:getHeight,getCustomStyle:getCustomStyle};\n'
    )
  );
};
