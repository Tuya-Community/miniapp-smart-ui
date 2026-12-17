import { extend, Options } from '../extend';
import { useInitialParentProps } from '../relation-props';

export function apply(options: Options) {
  useInitialParentProps(options, 'radio-group', function () {
    if (this.data.lynxParentProps) this.updateFromParent();
  });
  extend(options, {
    methods: {
      replace: {
        updateFromParent() {
          const { parent, data } = this;
          const { lynxParentProps: initial, lynxRelationData: related, name } = data;
          if (!parent) {
            if (related || (initial && related !== false)) this.setView({ lynxRelationData: false });
            return;
          }

          const { value, direction, disabled: parentDisabled, preventDefault } = parent.data;
          const checked = value === name;
          const current = related || (related !== false && initial);
          const currentChecked = related ? related.checked : initial?.value === name;
          if (
            !current || currentChecked !== checked || current.direction !== direction ||
            current.parentDisabled !== parentDisabled || current.preventDefault !== preventDefault
          ) {
            this.setView({ lynxRelationData: { checked, direction, parentDisabled, preventDefault } });
          }
        },
      },
    },
    observers: {
      name() {
        if (this.parent) this.updateFromParent();
      },
    },
  });
}
