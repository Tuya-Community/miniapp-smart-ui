import { extend, Options } from '../extend';
import { point, endsTouch, snap, clamp, thumbPattern } from '../model';
import { getRect } from '../../common/utils';
import { setChangedData } from '../refresh';

function normalDisplay(data: Record<string, any>) {
  const value = snap(+data.value, +data.min, +data.max, +data.step);
  const progress = data.max > data.min ? (value - data.min) / (data.max - data.min) : 0;
  const ratio = data.reverse ? 1 - progress : progress;
  const vertical = data.direction === 'vertical';
  const styles: string[] = [];
  const replace = (s: unknown, v: number) =>
    String(s).replace(/\{\{\s*text\s*\}\}|\$value/g, String(v));
  const cssKey = (key: string) => key.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
  Object.entries(data.thumbStyleCalc || {}).forEach(([key, value]) =>
    styles.push(cssKey(key) + ':' + replace(value, +data.value))
  );
  Object.entries(data.thumbStyleRenderFormatter || {}).forEach(([key, pattern]) =>
    styles.push(cssKey(key) + ':' + thumbPattern(String(pattern), value, data))
  );
  const count =
    data.showSteps && data.step > 0
      ? Math.min(1000, Math.floor((data.max - data.min) / data.step))
      : 0;
  const steps =
    count > 0
      ? Array.from({ length: count + 1 }, (_, i) => ({
          position: (100 * i) / count,
          active: data.reverse ? i / count >= ratio : i / count <= ratio,
        }))
      : [];
  const previousSteps = data.normalSteps;
  const sameSteps =
    previousSteps?.length === steps.length &&
    steps.every(
      (step, index) =>
        step.position === previousSteps[index].position && step.active === previousSteps[index].active
    );
  return {
    normalValue: value,
    normalRatio: ratio * 100,
    normalProgress: progress * 100,
    normalVertical: vertical,
    normalStart: data.reverse ? ratio * 100 : 0,
    normalThumbExtra: styles.join(';'),
    normalLabel: data.textTemplate ? replace(data.textTemplate, value) : String(value),
    normalSteps: sameSteps ? previousSteps : steps,
  };
}

export const cancelMethod = 'onNormalCancel';

export function apply(options: Options) {
  extend(options, {
    lifetimes: {
      created() {
        this.refreshNormal();
      },
      destroyed() {
        this._normalDisposed = true;
        this._normalPress = null;
      },
    },
  });
  function updateValue(owner: any, value: number, touch?: boolean) {
    const next = { value, ...(touch ? { normalTouched: true } : {}) };
    owner._normalRenderedValue = value;
    setChangedData(owner, { ...next, ...normalDisplay({ ...owner.data, ...next }) });
  }
  extend(options, {
    methods: {
      add: {
        refreshNormal() {
          this._normalRenderedValue = this.data.value;
          setChangedData(this, normalDisplay(this.data));
        },
        applyNormal() {
          const g = this._normalPress;
          if (!g?.rect || this.data.disable) return;
          const total = this.data.direction === 'vertical' ? g.rect.height : g.rect.width;
          if (!(total > 0)) return;
          const start = this.data.direction === 'vertical' ? g.rect.top : g.rect.left;
          const useAbsolute = this.data.enableTouch && !g.onThumb;
          let ratio = useAbsolute
            ? (g.latest - start) / total
            : g.ratio + (g.latest - g.value) / total;
          ratio = clamp(ratio, 0, 1);
          if (this.data.reverse) ratio = 1 - ratio;
          const value = snap(
            +this.data.min + ratio * (this.data.max - this.data.min),
            +this.data.min,
            +this.data.max,
            +this.data.step
          );
          if (g.started !== true) {
            g.started = true;
            this.$emit('start', { value: g.original });
          }
          if (value !== this.data.normalValue) {
            updateValue(this, value, true);
            this.$emit('change', { value });
          }
          if (g.ended) {
            this._normalPress = null;
            this.$emit('end', { value });
          }
        },
        onNormalStart(event: any) {
          if (this.data.disable || this.data.hidden) return;
          const p = point(event, this.data.direction === 'vertical' ? 'y' : 'x');
          if (!p || p.space !== 'client') return;
          const onThumb = !!event.currentTarget.dataset.thumb;
          if (!onThumb && !this.data.enableTouch && !this.data.enableTouchBar) return;
          const press = {
            ...p,
            onThumb,
            ratio: this.data.normalRatio / 100,
            latest: p.value,
            original: this.data.normalValue,
            started: false,
          };
          this._normalPress = press;
          getRect(this, '.smart-normal-slider__track').then(rect => {
            if (!rect || this._normalDisposed || this._normalPress !== press) return;
            this._normalPress.rect = rect;
            this.applyNormal();
          });
        },
        onNormalMove(event: any) {
          const g = this._normalPress;
          if (!g) return;
          const p = point(event, this.data.direction === 'vertical' ? 'y' : 'x', g.identifier);
          if (!p || p.space !== g.space) return;
          g.latest = p.value;
          this.applyNormal();
        },
        onNormalEnd(event: any) {
          const g = this._normalPress;
          if (!g || !endsTouch(event, g.identifier)) return;
          const p = point(event, this.data.direction === 'vertical' ? 'y' : 'x', g.identifier);
          if (p) g.latest = p.value;
          g.ended = true;
          this.applyNormal();
        },
        onNormalCancel() {
          const g = this._normalPress;
          this._normalPress = null;
          if (!g) return;
          updateValue(this, g.original);
          this.$emit('change', { value: g.original });
          this.$emit('cancel', { value: g.original });
        },
      },
    },
  });
  const observedProps = [
    'value',
    'min',
    'max',
    'step',
    'reverse',
    'direction',
    'showSteps',
    'textTemplate',
    'thumbStyleCalc',
    'thumbStyleRenderFormatter',
    'thumbStyleRenderValueReverse',
    'thumbStyleRenderValueScale',
    'thumbStyleRenderValueStart',
  ];
  extend(options, {
    observers: Object.fromEntries(
      observedProps.map(key => [
        key,
        function (this: any) {
          if (key !== 'value' || !Object.is(this._normalRenderedValue, this.data.value)) {
            this.refreshNormal();
          }
        },
      ])
    ),
  });
}
