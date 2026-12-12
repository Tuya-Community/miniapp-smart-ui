import { point, clamp } from '../model';
import { extend, Options } from '../extend';
import { setChangedData } from '../refresh';

export const cancelMethod = 'onLynxDragCancel';

export function apply(options: Options) {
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
          setChangedData(this, {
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
          setChangedData(this, { currentHeight: values[at] });
          this.$emit('drag-position', positions[at]);
        },
        onLynxDragCancel() {
          if (this._lynxSheetDrag) {
            setChangedData(this, { currentHeight: this._lynxSheetDrag.height });
          }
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
