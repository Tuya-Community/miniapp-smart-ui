import { Options } from '../extend';
import { applyGridIcon, themeMethod } from '../grid-icon';
import { useInitialParentProps } from '../relation-props';

export { themeMethod };

export function apply(options: Options) {
  function sync(this: any) {
    if (this.data.lynxParentProps) this.updateStyle();
  }
  useInitialParentProps(options, 'grid', sync, sync, false);
  applyGridIcon(options);
}
