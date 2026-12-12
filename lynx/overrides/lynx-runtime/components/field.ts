import { extend, Options } from '../extend';
import { resolveColor } from '../icon-visual';
import { applyInlineIconColors, decorativeIconColor } from '../inline-icon';

export { themeMethod } from '../inline-icon';

type InputDetail = { value?: string; cursor?: number; keyCode?: number };

export function apply(options: Options) {
  options.data.lynxInlineIconDefault = decorativeIconColor;
  applyInlineIconColors(
    options,
    ({ leftIcon, type, isLink, lynxCellArrowColor }) =>
      type === 'textarea'
        ? []
        : [...(leftIcon ? [decorativeIconColor] : []), ...(isLink ? [lynxCellArrowColor] : [])],
    ['leftIcon', 'type', 'isLink'],
    vars => ({ '--icon-color': resolveColor(decorativeIconColor, vars) })
  );
  extend(options, {
    methods: {
      wrap: {
        updateDisplayValue: previous =>
          function (this: any) {
            const result = previous.call(this);
            this.lynxDisplayWrite = this.data.innerValue;
            return result;
          },
        onInput: previous =>
          function (this: any, event: { detail?: InputDetail }) {
            const detail = event.detail;
            const isEcho = detail?.cursor === -1 || detail?.keyCode == null;
            if (isEcho && detail?.value !== undefined && detail.value === this.lynxDisplayWrite) {
              this.lynxDisplayWrite = undefined;
              return;
            }
            // An unfocused native editor can echo an older or rejected value with no cursor.
            if (detail?.cursor === -1 && !this.focused) return;
            return previous.call(this, event);
          },
      },
    },
  });
}
