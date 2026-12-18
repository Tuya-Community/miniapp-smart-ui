module.exports = function ({ change }) {
  change('picker/index.wxml', s =>
    s
      .replace(
        /  (<view wx:if="{{ loading }}"[\s\S]*?<\/view>)\n\n([\s\S]*?toolbarPosition === 'bottom'[^>]*>)/,
        '$2\n  $1'
      )
      .replace(
        /<view\s+class="smart-picker__columns"/,
        '<view class="smart-picker__viewport" style="{{ computed.columnsStyle({ itemHeight, visibleItemCount, fullHeight }) }}">\n  <view class="smart-picker__columns"'
      )
      .replace(
        '  <include wx:if="{{ toolbarPosition === \'bottom\' }}"',
        '  </view>\n\n  <include wx:if="{{ toolbarPosition === \'bottom\' }}"'
      )
      .replace(
        /(<view\s+class="smart-picker__frame[\s\S]*?)\/>/,
        '$1><view class="smart-picker__edge-top" style="background-color:{{lynxPickerEdgeColor}};background-image:{{lynxPickerEdgeImage}};"/><view class="smart-picker__edge-bottom" style="background-color:{{lynxPickerEdgeColor}};background-image:{{lynxPickerEdgeImage}};"/></view>'
      )
      .replace(
        'style="{{ computed.frameStyle({ itemHeight }) }}"',
        'style="{{ computed.frameStyle({ itemHeight }) }};border-top-width:0;border-bottom-width:0;"'
      )
  );
  // Keep this public class so consumers can exclude Lynx from their own WebView mask resets.
  // Android hosts can paint an explicit mask-image:none as an empty mask.
  change('picker/index.wxml', s =>
    s.replace(
      'class="smart-picker__columns"',
      'class="smart-picker__columns smart-lynx-picker-columns"'
    )
  );
  change(
    'picker/index.less',
    s =>
      s +
      `
.smart-picker__loading {z-index:0;}
.smart-picker__frame > .smart-lynx-after {display:none;}
.smart-picker__viewport {position:relative;width:100%;z-index:0;}
.smart-picker__columns {position:absolute;top:0;left:0;right:0;z-index:2;}
.smart-picker__frame {display:flex;flex-direction:column;justify-content:space-between;}
.smart-picker__edge-top,.smart-picker__edge-bottom {position:relative;width:100%;height:0.5px;flex-shrink:0;background-color:var(--hairline-color, @hairline-color);pointer-events:none;}
:root[data-a11y='true'] .smart-picker__edge-top,:root[data-a11y='true'] .smart-picker__edge-bottom {display:none;}
`
  );
};
