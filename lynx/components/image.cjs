module.exports = function ({ change }) {
  change('image/index.ts', source =>
    source.replace(/^import Loading from [^\n]+\n/m, '').replace(/^    loadingSvg: Loading,\n/m, '')
  );
  change('image/index.wxml', s =>
    s
      .replace('wx:if="{{ !error }}"', 'wx:if="{{ !error && lynxBitmapSrc }}"')
      .replace('name="{{ loadingSvg }}"', 'name="loading"')
      .replace('src="{{ src }}"', 'src="{{ lynxBitmapSrc }}" tint-color="{{ lynxImageTint }}"')
      .replace("style=\"visibility:{{ tintColor ? 'hidden' : '' }};\"", '')
      .replace(/  <view\s+wx:if="{{ tintColor }}"[\s\S]*?<\/view>/, '')
      .replace(
        '  <view\n    wx:if="{{ loading && showLoading }}"',
        '  <svg-render wx:if="{{lynxImageSvg && !error}}" source="{{lynxImageSvg}}" bind:load="onLoad" bind:error="onError" class="image-class smart-image__img smart-image__tint-color" />\n  <view\n    wx:if="{{ loading && showLoading }}"'
      )
  );
  change('image/index.wxs', s =>
    s.replace(/function maskStyle[\s\S]*?return str\n}/, '').replace('  maskStyle: maskStyle', '')
  );
  change(
    'image/index.less',
    s =>
      s +
      '\n.smart-image {z-index:0;}\n.smart-image__tint-color {z-index:1;pointer-events:none;}\n.smart-image__loading,.smart-image__error {z-index:2;}\n'
  );
};
