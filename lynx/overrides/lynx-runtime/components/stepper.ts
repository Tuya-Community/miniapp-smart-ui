import { extend, Options } from '../extend';
import { applyInlineIconColors, seedIconColors } from '../inline-icon';

export { themeMethod } from '../inline-icon';

export function apply(options: Options) {
  const inputs = () => Object.values<string>(options.data.lynxStepperIconColors);
  applyInlineIconColors(options, inputs, [], vars => seedIconColors(inputs(), vars));
  extend(options, {
    methods: {
      wrap: {
        onFocus: previous =>
          function (this: any, event: any) {
            // Keep the native editor in control of its text until it loses focus.
            this.setData({ lynxEditingValue: this.data.currentValue });
            return previous.call(this, event);
          },
        onInput: previous =>
          function (this: any, event: any) {
            const value = event.detail?.value;
            if (!this.data.focus || value === String(this.data.currentValue)) return;
            previous.call(this, event);
            if (value && !this.data.asyncChange && this.format(value) !== value) {
              this.setData({ lynxEditingValue: this.data.currentValue });
            }
          },
        onChange: previous =>
          function (this: any) {
            previous.call(this);
            if (this.data.focus) this.setData({ lynxEditingValue: this.data.currentValue });
          },
      },
    },
  });
}
