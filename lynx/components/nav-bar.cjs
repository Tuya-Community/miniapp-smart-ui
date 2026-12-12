module.exports = function ({ change }) {
  change('nav-bar/index.less', source => source + '\n' + `.smart-nav-bar, .smart-nav-bar__placeholder {
  --smart-lynx-nav-content-height:var(--nav-bar-height, var(--app-device-navbar-height, @nav-bar-height));
  height:calc(var(--smart-lynx-nav-content-height) + var(--smart-nav-bar-top-inset, 0px));
}
.smart-nav-bar__placeholder--safe { --smart-nav-bar-top-inset:var(--app-device-status-height, 20px); }
.smart-nav-bar--round, .smart-nav-bar__placeholder--round {
  min-height:calc(var(--nav-bar-round-min-height, @nav-bar-round-min-height) + var(--smart-nav-bar-top-inset, 0px));
}
.smart-nav-bar__content { height:var(--smart-lynx-nav-content-height); }
.smart-nav-bar__content, .smart-nav-bar__left { flex-direction:row; }
.smart-nav-bar__title, .smart-nav-bar__text, .smart-nav-bar__centered-left-text { min-width:0; flex-shrink:1; overflow:hidden; }
.smart-nav-bar__left--title { flex-shrink:0; }
.smart-nav-bar__label--android-left-title { width:max-content; white-space:nowrap; overflow:hidden; }
.smart-nav-bar__label { max-width:100%; text-overflow:ellipsis; }` + '\n');
  change('nav-bar/index.ts', source =>
    "import { getSystemInfoSync } from '../common/version';\n" +
    source.replace('    duo: false,', "    lynxAndroid: getSystemInfoSync().platform === 'android',\n    duo: false,")
  );
  change('nav-bar/index.wxs', source =>
    source
      .replace("['min', 'max', 'mid'].includes(data.sideWidth)", "['min', 'max', 'mid'].indexOf(data.sideWidth) >= 0")
      .replace("data.sideWidth.includes('px')", "data.sideWidth.indexOf('px') >= 0")
  );
  change('nav-bar/index.wxml', source => {
    let seenLeftLabel = false;
    return source.replace(/>(\s*)({{ (?:title|leftText|rightText) }})(\s*)</g, (_, before, value, after) => {
      // The second leftText label belongs to the centered duo title.
      const androidLeftTitle = value === '{{ leftText }}' && !seenLeftLabel;
      if (androidLeftTitle) seenLeftLabel = true;
      const condition = "lynxAndroid && leftTextType === 'title'";
      const lineLimit = androidLeftTitle ? `{{ ${condition} ? -1 : 1 }}` : '1';
      const extraClass = androidLeftTitle
        ? ` {{ ${condition} ? 'smart-nav-bar__label--android-left-title' : '' }}`
        : '';
      const present = value === '{{ title }}' ? ' wx:if="{{ smartLynxStyle.content(title) }}"' : '';
      return `>${before}<text${present} text-maxline="${lineLimit}" class="smart-nav-bar__label${extraClass}">${value}</text>${after}<`;
    }, 4);
  });
};
