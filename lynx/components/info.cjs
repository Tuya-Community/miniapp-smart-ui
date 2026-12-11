module.exports = function ({ change }) {
  change('info/index.less', source => source + '\n' + `.smart-info { flex-direction:row; }
.smart-info > .smart-lynx-text { flex-shrink:0; }` + '\n');
  change('info/index.wxml', source =>
    '<wxs src="./badge.wxs" module="badgeStyle" />\n' +
    source
      .replace('style="{{ customStyle }}"', `style="{{ badgeStyle.minWidth(info, dot) + (customStyle || '') }}"`)
      .replace("{{ dot ? '' : info }}", "<text text-maxline=\"1\">{{ dot ? '' : info }}</text>")
  );
};
