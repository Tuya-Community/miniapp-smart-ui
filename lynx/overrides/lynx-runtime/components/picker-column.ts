import { pickerRows, pickerTextColor, pickerTextWeight, selectIndex, point, endsTouch, clamp } from '../model';
import { batchRefresh, setChangedData } from '../refresh';
import { theme, themeVars } from '../palette';
import { extend, refreshOn, Options } from '../extend';

export const themeMethod = 'refreshLynxPickerTheme';
export const cancelMethod = 'onLynxCancel';

function samePickerRows(previous: any[], next: Record<string, unknown>[]) {
  return (
    previous?.length === next.length &&
    next.every((row, index) =>
      Object.entries(row).every(([key, value]) => Object.is(value, previous[index][key]))
    )
  );
}

export function apply(options: Options) {
  extend(options, {
    methods: {
      add: {
        refreshLynxRows(patch: Record<string, any> = {}) {
          if (this._lynxDisposed) return;
          const data = { ...this.data, ...patch };
          const visible = Math.max(1, data.visibleItemCount || 5);
          const height = Math.max(1, data.itemHeight || 44);
          const position = data.animationIndex || 0;
          const center = Math.round(position);
          const first = center - (Math.ceil(visible / 2) + 1);
          const offset = data.options.length
            ? ((data.loop ? first : Math.max(0, first)) - position + (visible - 1) / 2) * height
            : 0;
          // Fractional movement keeps the same native row window and resolved styles.
          const key = [
            data.options,
            center,
            data.currentIndex,
            height,
            visible,
            data.valueKey,
            data.fontStyle,
            data.activeStyle,
            data.loop,
          ];
          const changed =
            !this._lynxRowsKey || key.some((value, i) => value !== this._lynxRowsKey[i]);
          const update: Record<string, any> = { ...patch };
          if (offset !== this.data.lynxOffset) update.lynxOffset = offset;
          if (changed) {
            this._lynxRowsKey = key;
            const vars = themeVars(this);
            const normalColor = pickerTextColor(data, vars, false);
            const normalWeight = pickerTextWeight(data, vars, false);
            const selectedColor = pickerTextColor(data, vars, true);
            const selectedWeight = pickerTextWeight(data, vars, true);
            update.lynxTextColor = normalColor;
            update.lynxTextWeight = normalWeight;
            const rows = pickerRows(data).map(row => ({
              index: row.index,
              virtual: row.virtual,
              text: row.text,
              disabled: row.disabled,
              selected: row.selected,
              textColor: row.selected ? selectedColor : normalColor,
              textWeight: row.selected ? selectedWeight : normalWeight,
            }));
            if (!samePickerRows(this.data.lynxRows, rows)) update.lynxRows = rows;
          }
          setChangedData(this, update);
        },
        onLynxStart(event: any) {
          if (this.data.disabled || !this.data.options.length) return;
          const p = point(event, 'y');
          if (!p) return;
          setChangedData(this, { lynxDragging: true });
          this._lynxTouch = {
            ...p,
            start: this.data.animationIndex || 0,
            last: p.value,
            time: Date.now(),
            velocity: 0,
          };
          this.animationStart();
        },
        onLynxMove(event: any) {
          const gesture = this._lynxTouch;
          if (!gesture || this.data.disabled) return;
          const p = point(event, 'y', gesture.identifier);
          if (!p || p.space !== gesture.space) return;
          const now = Date.now();
          gesture.velocity = (gesture.last - p.value) / Math.max(1, now - gesture.time);
          gesture.last = p.value;
          gesture.time = now;
          const height = Math.max(1, this.data.itemHeight || 44);
          const value = gesture.start + (gesture.value - p.value) / height;
          this.refreshLynxRows({
            animationIndex: this.data.loop
              ? value
              : clamp(value, 0, Math.max(0, this.data.options.length - 1)),
          });
        },
        settleLynx(virtual: number) {
          const old = this.data.currentIndex;
          const index = selectIndex(this.data.options, virtual, this.data.loop);
          this.setIndex(virtual);
          if (index >= 0 && old !== index) {
            this.$emit('change', this.data.animationIndex);
            this.vibrateShort();
          }
          this.animationEnd();
        },
        onLynxEnd(event: any) {
          const gesture = this._lynxTouch;
          if (!gesture || !endsTouch(event, gesture.identifier)) return;
          this._lynxTouch = null;
          setChangedData(this, { lynxDragging: false });
          const momentum =
            Date.now() - gesture.time < 80
              ? clamp((gesture.velocity * 120) / Math.max(1, this.data.itemHeight || 44), -8, 8)
              : 0;
          this.settleLynx(Math.round(this.data.animationIndex + momentum));
        },
        onLynxCancel() {
          if (!this._lynxTouch) return;
          const { start } = this._lynxTouch;
          this._lynxTouch = null;
          setChangedData(this, { lynxDragging: false });
          this.setIndex(start);
          this.animationEnd();
        },
        onLynxTap(event: any) {
          if (this.data.disabled) return;
          const { virtual } = event.currentTarget.dataset;
          const row = this.data.lynxRows.find((item: any) => item.virtual === Number(virtual));
          if (row && !row.disabled) this.settleLynx(row.virtual);
        },
      },
      replace: {
        updateVisibleOptions() {
          this.refreshLynxRows();
        },
        // Empty data and out-of-bounds updates must keep both indices finite.
        setIndex(virtual: number) {
          const index = selectIndex(this.data.options, virtual, this.data.loop);
          this.refreshLynxRows({
            currentIndex: Math.max(0, index),
            animationIndex:
              this.data.loop && index >= 0
                ? virtual +
                  index -
                  (((virtual % this.data.options.length) + this.data.options.length) %
                    this.data.options.length)
                : Math.max(0, index),
          });
          return Promise.resolve();
        },
      },
    },
  });
  batchRefresh(options, themeMethod, owner => {
    owner._lynxRowsKey = null;
    owner.refreshLynxRows();
  });
  const refreshAfter = (previous: (this: any, ...args: any[]) => any) =>
    function (this: any, ...args: any[]) {
      const result = previous.apply(this, args);
      this.refreshLynxRows();
      return result;
    };
  extend(options, {
    methods: {
      wrap: {
        updateCurrentIndex: refreshAfter,
        animationIndexChange: refreshAfter,
        activeIndexChange: refreshAfter,
      },
    },
  });
  extend(options, {
    observers: refreshOn(
      [
        'options',
        'activeIndex',
        'itemHeight',
        'visibleItemCount',
        'valueKey',
        'fontStyle',
        'activeStyle',
        'loop',
      ],
      themeMethod
    ),
  });
  theme(options, themeMethod);
  extend(options, {
    lifetimes: {
      destroyed() {
        this._lynxDisposed = true;
        this._lynxTouch = null;
        clearInterval(this.data.vibrateTimer);
      },
    },
  });
}
