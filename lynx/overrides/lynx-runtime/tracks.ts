import { getRect } from '../common/utils';
import { setChangedData } from './refresh';

import { extend, Options } from './extend';

declare const ty: any;

type Measurement = {
  viewport: number;
  fromReady: boolean;
  initial: boolean;
  width: Promise<number>;
};
let readyViewport: number | undefined;

function currentViewport() {
  if (readyViewport === undefined) {
    const host = typeof ty !== 'undefined' ? ty : wx;
    readyViewport = host.getSystemInfoSync?.()?.windowWidth || 0;
    Promise.resolve().then(() => {
      readyViewport = undefined;
    });
  }
  return readyViewport;
}

export function measureTracks(options: Options, selector: string, relation: string) {
  const measurements = new WeakMap<object, Measurement>();
  extend(options, {
    methods: {
      add: {
        async measureLynxTracks(this: any, viewport: number, fromReady: boolean) {
          const previous = measurements.get(this);
          if (
            previous?.initial &&
            previous.fromReady !== fromReady &&
            viewport > 0 &&
            previous.viewport === viewport
          ) {
            previous.initial = false;
            if ((await previous.width) || measurements.get(this) !== previous) return;
          }
          const measurement = {
            viewport,
            fromReady,
            initial: !previous,
            width: getRect(this, selector).then(rect => rect?.width || 0),
          };
          measurements.set(this, measurement);
          const width = await measurement.width;
          if (width <= 0 || measurements.get(this) !== measurement) return;
          this.lynxTrackWidth = width;
          for (const child of this.children) {
            setChangedData(child, { lynxTrackWidth: width });
          }
        },
      },
    },
    lifetimes: {
      mounted() {
        this.measureLynxTracks(currentViewport(), true);
      },
    },
    pageLifetimes: {
      resize(size) {
        this.measureLynxTracks(size?.size?.windowWidth || 0, false);
      },
    },
    relations: {
      [relation]: {
        linked(this: any, child) {
          if (this.lynxTrackWidth) setChangedData(child, { lynxTrackWidth: this.lynxTrackWidth });
        },
      },
    },
  });
}
