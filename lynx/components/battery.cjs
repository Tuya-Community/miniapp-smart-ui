module.exports = function ({ change }) {
  // Lynx does not decode SVG data URIs in background-image; draw the charging
  // bolt with the same native SVG surface as Icon.
  change('battery/index.wxml', s =>
    s.replace(
      '<view class="smart-battery-icon" wx:if="{{ inCharging }}" style="{{chargingSvg}}"></view>',
      '<svg-render class="smart-battery-icon" wx:if="{{ inCharging }}" source="{{ lynxChargingSvg }}" />'
    )
  );
  change('battery/index.ts', s =>
    s.replace("    chargingSvg: '',", "    chargingSvg: '',\n    lynxChargingSvg: chargingSvg,")
  );
};
