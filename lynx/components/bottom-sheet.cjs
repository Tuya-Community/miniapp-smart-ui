module.exports = function ({ change }) {
  change('bottom-sheet/index.wxml', s =>
    s
      .replace('change:tick="{{computed.init(curInstanceId, currentHeight)}}"', '')
      .replace(
        'bind:touchstart="{{computed.onDragStart(curInstanceId)}}"',
        'bind:touchstart="onLynxDragStart"'
      )
      .replace(
        'catch:touchmove="{{computed.onDrag(curInstanceId, { maxDragHeight, lockMaxDrag })}}"',
        'catch:touchmove="onLynxDragMove"'
      )
      .replace(
        'bind:touchend="{{computed.onDragEnd(curInstanceId, { maxDragHeight, minDragHeight, windowHeight, midDragHeight, closeDragHeight })}}"',
        'bind:touchend="onLynxDragEnd" bind:touchcancel="onLynxDragCancel"'
      )
      .replace(
        'class="smart-bottom-sheet__content"\n      >',
        'class="smart-bottom-sheet__content" style="height:{{currentHeight || windowHeight / 2}}px;"\n      >'
      )
      .replace('<scroll-view wx:else', '<scroll-view scroll-y="{{true}}" wx:else')
  );
  change(
    'bottom-sheet/index.wxs',
    s => s.replace(
      /^function queryComponent\b[\s\S]*$/m,
      '\nmodule.exports={getHeight:getHeight,getCustomStyle:getCustomStyle};\n'
    )
  );
};
