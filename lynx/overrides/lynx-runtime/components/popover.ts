import { getRect, nextTick } from '../../common/utils';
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
          nextTick(async () => {
            if (this.lynxPopoverLayoutRequest !== request) return;
            const [anchor, origin] = await Promise.all([
              getRect(this, '.smart-popover-button'),
              getRect(this, '.smart-popover-viewport-origin'),
            ]);
            if (this.lynxPopoverLayoutRequest !== request || !this.data.currentShow || !anchor || !origin)
              return;

            // Selector rects and fixed views can use different origins in a scroll view.
            const left = anchor.left - origin.left;
            const top = anchor.top - origin.top;
            this.setData({
              lynxPopoverAnchorStyle: `left:${left}px;top:${top}px;width:${anchor.width}px;height:${anchor.height}px;`,
            });
          });
        },
      },
      wrap: {
        onOpen: previous => function () {
          if (!this.data.currentShow) this.setData({ lynxPopoverAnchorStyle: '' });
          if (this.lynxPopoverMounted) this.measureLynxPopover();
          previous.call(this);
        },
        onClose: previous => function () {
          this.lynxPopoverLayoutRequest = null;
          previous.call(this);
        },
      },
    },
  });
}
