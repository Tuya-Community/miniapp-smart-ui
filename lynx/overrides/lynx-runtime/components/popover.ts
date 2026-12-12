import { getRect, nextTick, requestAnimationFrame } from '../../common/utils';
import { extend, Options } from '../extend';

export function apply(options: Options) {
  options.data.lynxPopoverAnchorStyle = '';
  extend(options, {
    lifetimes: {
      mounted() {
        this.lynxPopoverMounted = true;
        if (this.data.currentShow) this.measureLynxPopover();
      },
      destroyed() {
        this.lynxPopoverMounted = false;
        this.lynxPopoverLayoutRequest = null;
      },
    },
    methods: {
      add: {
        measureLynxPopover() {
          const request = {};
          this.lynxPopoverLayoutRequest = request;
          const isCurrent = () => this.lynxPopoverLayoutRequest === request && this.data.currentShow;
          let attempts = 0;
          const measure = async () => {
            if (!isCurrent()) return;
            attempts += 1;
            const [anchor, origin] = await Promise.all([
              getRect(this, '.smart-popover-button'),
              getRect(this, '.smart-popover-viewport-origin'),
            ]);
            if (!isCurrent()) return;

            // Selector rects and fixed views can use different origins in a scroll view.
            const left = anchor?.left - origin?.left;
            const top = anchor?.top - origin?.top;
            const width = anchor?.width;
            const height = anchor?.height;
            if ([left, top, width, height].every(Number.isFinite) && width > 0 && height > 0) {
              this.lynxPopoverLayoutRequest = null;
              this.setData({
                lynxPopoverAnchorStyle: `left:${left}px;top:${top}px;width:${width}px;height:${height}px;`,
              });
            } else if (attempts < 4) {
              requestAnimationFrame(measure);
            } else {
              this.lynxPopoverLayoutRequest = null;
            }
          };
          nextTick(measure);
        },
      },
      wrap: {
        onOpen: previous => function () {
          if (!this.data.currentShow) this.setData({ lynxPopoverAnchorStyle: '' });
          previous.call(this);
          if (this.lynxPopoverMounted && this.data.currentShow) this.measureLynxPopover();
        },
        onClose: previous => function () {
          this.lynxPopoverLayoutRequest = null;
          previous.call(this);
        },
      },
    },
  });
}
