import { Options } from '../extend';
import { syncParentProps, useInitialParentProps } from '../relation-props';

export function apply(options: Options) {
  useInitialParentProps(options, 'checkbox-group', function () {
    if (!this.data.lynxParentProps) return;
    const parent = this.parent;
    if (parent) parent.updateChild(this);
    else syncParentProps(this, null);
  });
}
