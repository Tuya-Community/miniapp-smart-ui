function patch({ change }) {
  change('rate/index.ts', source =>
    source
      .replace(/      observer\(value: number\) \{\n        this.setData\(\{ innerCountArray: Array.from\(\{ length: value \}\) \}\);\n      \},\n/, '')
      .replace('innerValue: 0,', 'innerValue: null as number | null,')
      .replace('innerCountArray: Array.from({ length: 5 })', 'innerCountArray: [] as unknown[]')
      .replace('  methods: {', `  watch: {
    'value,count,icon,voidIcon,color,voidColor,disabledColor,disabled,allowHalf'() {
      this.syncLynxRateCount();
    },
  },

  created() {
    this.syncLynxRateCount();
  },

  methods: {
    syncLynxRateCount() {
      const { count, innerCountArray } = this.data;
      if (innerCountArray.length !== count) {
        this.setData({ innerCountArray: Array.from({ length: count }) });
      }
    },
`)
  );
  change('rate/index.wxml', source =>
    source
      .replace(/^/, '<wxs src="./icon-request.wxs" module="rateIcon" />\n')
      .replace(/name="{{ index \+ (1|0\.5) <= innerValue \? icon : voidIcon }}"/g,
        (_, step) => `lynx-icon-request="{{rateIcon.request(index + ${step} <= innerValue, icon, voidIcon, disabled, disabledColor, color, voidColor)}}"`, 2)
      .replace(/^\s*color="{{ disabled \? disabledColor : [^"\n]+ }}"\n/gm, '\n', 2)
      .replace(/innerValue/g, '(innerValue === null ? value : innerValue)', 4)
  );
}

module.exports = { patch };
