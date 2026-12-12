module.exports = function ({ change }) {
  change('tabbar-item/index.less', source => source + '\n' + `.smart-tabbar-item__badge-host {
  position:absolute;
  top:0;
  left:0;
  width:100%;
  height:100%;
  z-index:1;
  pointer-events:none;
}` + '\n');
  change('tabbar-item/index.wxml', source =>
    source.replace(/<smart-info[\s\S]*?\/>/, badge =>
      '<view class="smart-tabbar-item__badge-host" wx:if="{{ info !== null && info !== \'\' || dot }}">' +
      source.fragment(badge) + '</view>'
    )
  );
};
