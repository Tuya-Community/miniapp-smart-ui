module.exports = function ({ change }) {
  change('sidebar-item/index.less', source => source + '\n' + `.smart-sidebar-item__text { align-self:flex-start; }
.smart-sidebar-item__badge-host { position:absolute; top:0; left:0; width:100%; height:100%; z-index:0; pointer-events:none; }
.smart-sidebar-item--selected::after { display:none; }` + '\n');
  change('sidebar-item/index.wxml', source =>
    source.replace(/    (<smart-info[\s\S]*?\/>)\n([\s\S]*?<slot wx:else name="title" \/>)/, (_, badge, title) =>
      source.fragment(title) + '\n    <view class="smart-sidebar-item__badge-host" wx:if="{{ badge != null || info !== null || dot }}">' +
      source.fragment(badge).replace('wx:if="{{ badge != null || info !== null || dot }}"', '') + '</view>'
    )
  );
  change('sidebar-item/index.less', source =>
    source.replace('border-color: var(', 'border-left-color: var(')
  );
};
