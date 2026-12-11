import {
  pickerRows,
  pickerTextColor,
  pickerTextWeight,
  pickerEdges,
  point,
  endsTouch,
  selectIndex,
  resolveColor,
  imageVisual,
  snap,
  clamp,
  calendarParts,
} from './model';
import { iconColorInput } from './icon-visual';
import { batchRefresh, setChangedData, subscribeHostTheme } from './refresh';
import { themeVars, paletteConsumer, configProvider } from './palette';
import { popupBottomInset, subscribePopupResize } from './popup-insets';
import { normalSlider } from './normal-slider';
import { measureTracks } from './tracks';
import { getRect } from '../common/utils';

import { extend, refreshOn, Options } from './extend';

function theme(options: Options, method: string) {
  paletteConsumer(options, method);
  extend(options, {
    lifetimes: {
      created() {
        this._unsubscribeLynxTheme = subscribeHostTheme(() => this[method]?.());
        this[method]();
      },
      destroyed() {
        this._unsubscribeLynxTheme?.();
      },
    },
  });
}
function color(owner: any, value: string, fallback?: string) {
  return resolveColor(value, themeVars(owner), fallback);
}

function icon(options: Options) {
  // The template can resolve the host palette immediately. A provider may link later.
  const initialTheme = themeVars(null);
  options.data = { ...options.data, lynxIconTheme: initialTheme, lynxIconTint: null };
  batchRefresh(options, 'refreshLynxIcon', owner => {
    const { color: explicit, customStyle, lynxIconTint } = owner.data;
    const input = iconColorInput(explicit, customStyle);
    if (input.indexOf('var(') !== 0) return;
    const tint = color(owner, input);
    const shown =
      lynxIconTint?.input === input ? lynxIconTint.value : resolveColor(input, initialTheme);
    if (shown !== tint) return { lynxIconTint: { input, value: tint } };
  });
  extend(options, { observers: refreshOn(['color', 'customStyle'], 'refreshLynxIcon') });
  theme(options, 'refreshLynxIcon');
}

function image(options: Options) {
  options.data = { ...options.data, lynxBitmapSrc: '', lynxImageTint: '', lynxImageSvg: '' };
  const visualData = (owner: any) => {
    const { src, tintColor } = owner.data;
    const tint = tintColor ? color(owner, tintColor) : '';
    const visual = imageVisual(src, tint);
    return {
      lynxBitmapSrc: visual.svg ? '' : src || '',
      lynxImageTint: visual.tint,
      lynxImageSvg: visual.svg,
    };
  };
  batchRefresh(options, 'refreshLynxImage', visualData);
  extend(options, {
    // The source observer combines the loading reset and new visual in one write.
    props: {
      src: {
        ...options.props.src,
        observer(this: any) {
          this.setData({ error: false, loading: true, ...visualData(this) });
        },
      },
    },
  });
  extend(options, { observers: refreshOn(['tintColor'], 'refreshLynxImage') });
  theme(options, 'refreshLynxImage');
}

function calendar(options: Options) {
  extend(options, {
    methods: {
      add: {
        refreshLynxCalendar() {
          const { type, originCurrentDateMonthly, months, visibleIndex } = this.data;
          this.setData({
            lynxCalendarDate: calendarParts(
              type === 'month' ? originCurrentDateMonthly : months?.[visibleIndex]
            ),
          });
        },
      },
    },
  });
  extend(options, {
    watch: refreshOn(
      ['type', 'months', 'visibleIndex', 'originCurrentDateMonthly'],
      'refreshLynxCalendar'
    ),
  });
  extend(options, {
    lifetimes: {
      created() {
        this.refreshLynxCalendar();
      },
    },
  });
}

function calendarMonth(options: Options) {
  extend(options, {
    methods: {
      add: {
        refreshLynxCalendarMonth() {
          this.setData({ lynxMonthDate: calendarParts(this.data.date) });
        },
      },
    },
  });
  extend(options, { observers: refreshOn(['date'], 'refreshLynxCalendarMonth') });
  extend(options, {
    lifetimes: {
      created() {
        this.refreshLynxCalendarMonth();
      },
    },
  });
}

function loading(options: Options) {
  options.data = {
    ...options.data,
    lynxLoadingSpokes: Array.from({ length: 8 }, (_, i) => i),
  };
  batchRefresh(options, 'refreshLynxLoading', owner => ({
    lynxLoadingColor: color(
      owner,
      owner.data.iconColor || owner.data.color || 'var(--loading-spinner-color, #1989FA)'
    ),
  }));
  extend(options, { observers: refreshOn(['color', 'iconColor'], 'refreshLynxLoading') });
  theme(options, 'refreshLynxLoading');
}

function stepper(options: Options) {
  extend(options, {
    methods: {
      wrap: {
        onFocus: previous =>
          function (this: any, event: any) {
            // Keep the native editor in control of its text until it loses focus.
            this.setData({ lynxEditingValue: this.data.currentValue });
            return previous.call(this, event);
          },
        onInput: previous =>
          function (this: any, event: any) {
            const value = event.detail?.value;
            if (!this.data.focus || value === String(this.data.currentValue)) return;
            previous.call(this, event);
            if (value && !this.data.asyncChange && this.format(value) !== value) {
              this.setData({ lynxEditingValue: this.data.currentValue });
            }
          },
        onChange: previous =>
          function (this: any) {
            previous.call(this);
            if (this.data.focus) this.setData({ lynxEditingValue: this.data.currentValue });
          },
      },
    },
  });
}

function picker(options: Options) {
  options.props.lynxDatetime = {
    type: Boolean,
    value: false,
    observer: 'refreshLynxPicker',
  };
  batchRefresh(options, 'refreshLynxPicker', owner => {
    const edge = pickerEdges(themeVars(owner), owner.data.lynxDatetime);
    return { lynxPickerEdgeColor: edge.color, lynxPickerEdgeImage: edge.image };
  });
  theme(options, 'refreshLynxPicker');
}

function samePickerRows(previous: any[], next: Record<string, unknown>[]) {
  return (
    previous?.length === next.length &&
    next.every((row, index) =>
      Object.entries(row).every(([key, value]) => Object.is(value, previous[index][key]))
    )
  );
}

function pickerColumn(options: Options) {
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
          this.setData({ lynxDragging: true });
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
          this.setData({ lynxDragging: false });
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
          this.setData({ lynxDragging: false });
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
  batchRefresh(options, 'refreshLynxPickerTheme', owner => {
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
      'refreshLynxPickerTheme'
    ),
  });
  theme(options, 'refreshLynxPickerTheme');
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

function slider(options: Options) {
  extend(options, {
    methods: {
      replace: {
        format(value: number) {
          return snap(+value || 0, +this.data.min, +this.data.max, +this.data.step);
        },
        getOffsetWidth(current: number, min: number) {
          return `${
            this.getScope() > 0 ? Math.max(0, ((current - min) * 100) / this.getScope()) : 0
          }%`;
        },
        onTouchStart(event: any) {
          if (this.data.disabled) return;
          const p = point(event, this.data.vertical ? 'y' : 'x');
          if (!p) return;
          this.buttonIndex = Number(event.currentTarget.dataset.index || 0);
          const token = (this._lynxGeneration || 0) + 1;
          this._lynxGeneration = token;
          this._lynxDrag = {
            ...p,
            origin: Array.isArray(this.value) ? this.value.slice() : this.value,
            latest: p.value,
            token,
            moving: false,
          };
          getRect(this, '.smart-slider').then(rect => {
            if (!rect || this._lynxDisposed || this._lynxDrag?.token !== token) return;
            this._lynxDrag.rect = rect;
            this.applyLynxDrag();
          });
        },
        onTouchMove(event: any) {
          const g = this._lynxDrag;
          if (!g || this.data.disabled) return;
          const p = point(event, this.data.vertical ? 'y' : 'x', g.identifier);
          if (!p || p.space !== g.space) return;
          if (!g.moving) this.$emit('drag-start');
          g.moving = true;
          g.latest = p.value;
          this.applyLynxDrag();
        },
        onTouchEnd(event: any) {
          const g = this._lynxDrag;
          if (!g || !endsTouch(event, g.identifier)) return;
          const final =
            event &&
            point(
              { changedTouches: event.changedTouches },
              this.data.vertical ? 'y' : 'x',
              g.identifier
            );
          if (final && final.space === g.space) g.latest = final.value;
          this.applyLynxDrag();
          this._lynxDrag = null;
          if (g.moving && g.rect) {
            this._lynxSuppressTap = Date.now() + 300;
            this.updateValue(this.value, true);
          }
          if (g.moving) this.$emit('drag-end');
        },
        onClick(event: any) {
          if (this.data.disabled || Date.now() < (this._lynxSuppressTap || 0)) return;
          const token = (this._lynxGeneration || 0) + 1;
          this._lynxGeneration = token;
          getRect(this, '.smart-slider').then(rect => {
            if (!rect || this._lynxDisposed || token !== this._lynxGeneration) return;
            const touch = point(event, this.data.vertical ? 'y' : 'x');
            const coordinate =
              touch?.value ?? (this.data.vertical ? event.detail?.y : event.detail?.x);
            if (!Number.isFinite(coordinate) || touch?.space === 'page') return;
            const total = this.data.vertical ? rect.height : rect.width;
            if (!(total > 0)) return;
            const value =
              +this.data.min +
              ((coordinate - (this.data.vertical ? rect.top : rect.left)) / total) *
                this.getRange();
            if (this.isRange(this.value)) {
              const next = this.value.slice();
              next[value <= (next[0] + next[1]) / 2 ? 0 : 1] = value;
              this.updateValue(next, true);
            } else this.updateValue(value, true);
          });
        },
      },
      add: {
        applyLynxDrag() {
          const g = this._lynxDrag;
          if (!g?.rect || !g.moving) return;
          const total = this.data.vertical ? g.rect.height : g.rect.width;
          if (!(total > 0)) return;
          const diff = ((g.latest - g.value) / total) * this.getRange();
          const next = Array.isArray(g.origin) ? g.origin.slice() : g.origin + diff;
          if (Array.isArray(next)) next[this.buttonIndex] += diff;
          this.newValue = next;
          this.updateValue(next, false, true);
        },
        onLynxCancel() {
          const g = this._lynxDrag;
          this._lynxDrag = null;
          if (g) this.updateValue(g.origin, false, true);
          if (g?.moving) this.$emit('drag-end');
        },
      },
    },
  });
  extend(options, {
    methods: {
      wrap: {
        calcOffset: previous =>
          function (this: any) {
            return this.getScope() > 0 ? previous.call(this) : '0%';
          },
      },
    },
  });
  extend(options, {
    lifetimes: {
      destroyed() {
        this._lynxDisposed = true;
        this._lynxDrag = null;
        this._lynxGeneration = (this._lynxGeneration || 0) + 1;
      },
    },
  });
}

function bottomSheet(options: Options) {
  extend(options, {
    methods: {
      add: {
        onLynxDragStart(event: any) {
          const p = point(event, 'y');
          if (!p) return;
          this._lynxSheetDrag = {
            ...p,
            height:
              this.data.currentHeight || this.data.midDragHeight || this.data.windowHeight / 2,
          };
        },
        onLynxDragMove(event: any) {
          const g = this._lynxSheetDrag;
          if (!g) return;
          const p = point(event, 'y', g.identifier);
          if (!p || p.space !== g.space) return;
          const max = this.data.lockMaxDrag ? this.data.maxDragHeight : this.data.windowHeight;
          this.setData({
            currentHeight: clamp(g.height + g.value - p.value, 0, max || this.data.windowHeight),
          });
        },
        onLynxDragEnd() {
          if (!this._lynxSheetDrag) return;
          this._lynxSheetDrag = null;
          const value = this.data.currentHeight;
          if (this.data.closeDragHeight && value < this.data.closeDragHeight) return this.onClose();
          const positions = ['min', 'mid', 'max'];
          const h = this.data.windowHeight;
          const values = [
            this.data.minDragHeight || h * 0.1,
            this.data.midDragHeight || h * 0.5,
            this.data.maxDragHeight || h * 0.8,
          ].map(Number);
          let at = 0;
          values.forEach((v, i) => {
            if (Math.abs(v - value) < Math.abs(values[at] - value)) at = i;
          });
          this.setData({ currentHeight: values[at] });
          this.$emit('drag-position', positions[at]);
        },
        onLynxDragCancel() {
          if (this._lynxSheetDrag) this.setData({ currentHeight: this._lynxSheetDrag.height });
          this._lynxSheetDrag = null;
        },
      },
    },
  });
  extend(options, {
    lifetimes: {
      destroyed() {
        this._lynxSheetDrag = null;
      },
    },
  });
}

function hook(options: Options, name: string, callback: (this: any, ...args: any[]) => void) {
  const previous = options[name];
  options[name] = function (this: any, ...args: any[]) {
    previous?.apply(this, args);
    callback.apply(this, args);
  };
}
function observe(options: Options, keys: string[], refresh: string) {
  keys.forEach(key => {
    const prop = options.props[key];
    const definition = typeof prop === 'object' && prop !== null ? { ...prop } : { type: prop };
    const old = definition.observer;
    definition.observer = function (this: any, ...args: any[]) {
      if (typeof old === 'function') old.apply(this, args);
      else if (old) this[old]?.(...args);
      this[refresh]?.();
    };
    options.props[key] = definition;
  });
}

function popup(options: Options) {
  options.data = { ...options.data, lynxSafeBottomOffset: 16 };
  options.methods.refreshLynxPopupInsets = function (this: any) {
    const minimum = Number(this.data.safeAreaInsetBottomMin) || 0;
    setChangedData(this, { lynxSafeBottomOffset: Math.max(popupBottomInset() + 16, minimum) });
  };
  // `show` belongs to the transition Behavior. Do not shadow its observer.
  observe(options, ['safeAreaInsetBottom', 'safeAreaInsetBottomMin'], 'refreshLynxPopupInsets');
  hook(options, 'created', function (this: any) {
    this._unsubscribeLynxPopupResize = subscribePopupResize(() => this.refreshLynxPopupInsets());
    this.refreshLynxPopupInsets();
  });
  hook(options, 'destroyed', function (this: any) {
    this._unsubscribeLynxPopupResize?.();
    this._unsubscribeLynxPopupResize = null;
  });
}

export function adapt<T>(name: string | undefined, options: T): T {
  const adapters: Record<string, (options: Options) => void> = {
    row: options => measureTracks(options, '.smart-row', '../col/index'),
    grid: options => measureTracks(options, '.smart-grid', '../grid-item/index'),
    icon,
    image,
    calendar,
    'calendar-month': calendarMonth,
    loading,
    circle: options => {
      batchRefresh(options, 'refresh', owner => owner.getLynxCircleData());
      theme(options, 'refresh');
    },
    'config-provider': configProvider,
    slider,
    'normal-slider': normalSlider,
    'picker-column': pickerColumn,
    picker,
    stepper,
    'bottom-sheet': bottomSheet,
    popup,
  };
  const mutable = options as Options;
  if (name) adapters[name]?.(mutable);
  for (const [key, alias] of [
    ['position', 'lynxPosition'],
    ['direction', 'lynxDirection'],
  ]) {
    if (!mutable.props || !(key in mutable.props)) continue;
    const original = mutable.props[key];
    const definition = typeof original === 'function' ? { type: original } : original;
    mutable.props[alias] = {
      type: definition.type,
      value: definition.value,
      observer(this: any, value: unknown) {
        if (this.data[key] !== value) this.setData({ [key]: value });
      },
    };
  }
  if (name && ['slider', 'normal-slider', 'picker-column', 'bottom-sheet'].includes(name))
    extend(mutable, {
      pageLifetimes: {
        hide() {
          this.onLynxCancel?.();
          this.onNormalCancel?.();
          this.onLynxDragCancel?.();
          this._lynxGeneration = (this._lynxGeneration || 0) + 1;
        },
      },
    });
  return options;
}
