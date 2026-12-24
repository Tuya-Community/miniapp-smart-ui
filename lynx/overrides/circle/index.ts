import { SmartComponent } from '../common/component';
import { themeVars } from '../lynx-runtime/palette';
import { circleSvg, resolveColor } from '../lynx-runtime/model';
import { svgSource } from '../lynx-runtime/icon-visual';

SmartComponent({
  props: {
    className: String,
    customStyle: String,
    size: { type: String, value: '100px' },
    trackWidth: { type: Number, value: 10 },
    trackColor: { type: String, value: '#d3d3d3' },
    fillColor: { type: String, value: '#007AFF' },
    maskColor: { type: String, value: 'transparent' },
    fillColorStops: null,
    angleOffset: { type: Number, value: -1 },
    percent: { type: Number, value: 0 },
    mode: { type: String, value: 'basic' },
    round: { type: Boolean, value: true },
  },
  watch: {
    'size,percent,mode,angleOffset,trackWidth,trackColor,fillColor,maskColor,fillColorStops,round'() {
      this.refresh();
    },
  },
  methods: {
    getLynxCircleData() {
      const vars = themeVars(this);
      const data = { ...this.data };
      ['trackColor', 'fillColor', 'maskColor'].forEach(key => {
        data[key] = resolveColor(data[key], vars);
      });
      if (data.fillColorStops)
        data.fillColorStops = Object.fromEntries(
          Object.entries(data.fillColorStops).map(([at, value]) => [
            at,
            resolveColor(String(value), vars),
          ])
        );
      const uri = circleSvg(data);
      return { lynxCircleSvg: svgSource(uri) };
    },
  },
});
