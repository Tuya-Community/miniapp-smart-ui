module.exports = function ({ change }) {
  change('info/index.ts', source =>
    "import { getSystemInfoSync } from '../common/version';\n" +
    source.replace('  props: {', "  data: { lynxInfoAndroid: getSystemInfoSync().platform === 'android' },\n  props: {")
  );
  change('info/index.less', source => source + '\n' + `.smart-info { flex-direction:row; }
.smart-info > .smart-lynx-text { flex-shrink:0; }
.smart-info__label--android { white-space:nowrap; }` + '\n');
  change('info/index.wxml', source =>
    '<wxs src="./badge.wxs" module="badgeStyle" />\n' +
    source
      .replace('style="{{ customStyle }}"', `style="{{ badgeStyle.width(info, dot, lynxInfoAndroid) + (customStyle || '') }}"`)
      .replace("{{ dot ? '' : info }}", `<text text-maxline="1" class="{{ lynxInfoAndroid ? 'smart-info__label--android' : '' }}">{{ dot ? '' : info }}</text>`)
  );
};
