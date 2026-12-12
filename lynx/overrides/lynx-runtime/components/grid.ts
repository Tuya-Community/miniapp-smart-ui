import { extend, Options } from '../extend';
import { hasGridGutter } from '../relation-props';
import { measureTracks } from '../tracks';

const relation = '../grid-item/index';
const pending = new WeakSet<object>();

function updateIndices(this: any) {
  if (!hasGridGutter(this.data.gutter) || pending.has(this)) return;
  pending.add(this);
  // Relation callbacks can fire while the sibling list is still being updated.
  Promise.resolve().then(() => {
    if (!pending.delete(this) || !hasGridGutter(this.data.gutter)) return;
    for (const child of this.children) {
      if (child.data.lynxParentProps) child.updateStyle();
    }
  });
}

export function apply(options: Options) {
  measureTracks(options, '.smart-grid', relation);
  extend(options, {
    lifetimes: {
      destroyed() {
        pending.delete(this);
      },
    },
    relations: {
      [relation]: { linked: updateIndices, linkChanged: updateIndices, unlinked: updateIndices },
    },
  });
}
