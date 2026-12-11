import { getRect } from '../common/utils';
import { setChangedData } from './refresh';

declare const ty: any;

type Options = Record<string, any>;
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

export function measureTracks(options: Options, selector: string) {
  const mounted = options.mounted;
  const resized = options.pageLifetimes?.resize;
  const measurements = new WeakMap<object, Measurement>();
  options.methods = {
    ...options.methods,
    async measureLynxTracks(this: any, viewport: number, fromReady: boolean) {
      const previous = measurements.get(this);
      if (previous?.initial && previous.fromReady !== fromReady && viewport > 0 &&
          previous.viewport === viewport) {
        previous.initial = false;
        if (await previous.width || measurements.get(this) !== previous) return;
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
  };
  options.mounted = function (this: any) {
    mounted?.call(this);
    this.measureLynxTracks(currentViewport(), true);
  };
  options.pageLifetimes = {
    ...options.pageLifetimes,
    resize(this: any, size: any) {
      resized?.call(this, size);
      this.measureLynxTracks(size?.size?.windowWidth || 0, false);
    },
  };
  const relation: any = Object.values(options.relation.relations)[0];
  const linked = relation.linked;
  relation.linked = function (this: any, child: any) {
    linked?.call(this, child);
    if (this.lynxTrackWidth) setChangedData(child, { lynxTrackWidth: this.lynxTrackWidth });
  };
}
