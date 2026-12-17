import { point, endsTouch, clamp, snap } from '../model';
import { extend, Options } from '../extend';
import { getRect } from '../../common/utils';

export const cancelMethod = 'onLynxCancel';

export function apply(options: Options) {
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
