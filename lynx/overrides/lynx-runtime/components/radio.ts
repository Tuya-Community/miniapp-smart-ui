import { Options } from '../extend';
import { useInitialParentProps } from '../relation-props';

export function apply(options: Options) {
  useInitialParentProps(options, 'radio-group', function () {
    if (this.data.lynxParentProps) this.updateFromParent();
  });
}
