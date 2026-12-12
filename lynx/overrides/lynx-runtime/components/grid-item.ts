import { Options } from '../extend';
import { useInitialParentProps } from '../relation-props';

export function apply(options: Options) {
  function sync(this: any) {
    if (this.data.lynxParentProps) this.updateStyle();
  }
  useInitialParentProps(options, 'grid', sync, sync, false);
}
