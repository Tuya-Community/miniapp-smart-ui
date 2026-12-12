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
    lifetimes: {
      detached() {
        this.lynxDisplayReplay = undefined;
      },
    },
    methods: {
      wrap: {
        updateDisplayValue: previous =>
          function (this: any) {
            const bound = this.data.innerValue;
            const draft = this.lynxNativeDraft;
            this.lynxNativeDraft = undefined;
            this.lynxDisplayReplay = undefined;
            const result = previous.call(this);
            const display = this.data.innerValue;
            this.lynxDisplayWrite = display;
            if (display === bound && draft !== undefined && draft !== display) {
              // Native edits can diverge from the bound value. Give the renderer
              // a real transition without replacing or defocusing the editor.
              const replay = { draft };
              this.lynxDisplayReplay = replay;
              this.setView({ innerValue: draft }, () => {
                if (this.lynxDisplayReplay === replay) {
                  this.setView({ innerValue: display });
                }
              });
            }
            return result;
          },
        onInput: previous =>
          function (this: any, event: { detail?: InputDetail }) {
            const detail = event.detail;
            const isEcho = detail?.cursor === -1 || detail?.keyCode == null;
            const value = detail?.value;
            const replay = this.lynxDisplayReplay;
            if (isEcho && value !== undefined && replay?.draft === value) {
              replay.draft = undefined;
              return;
            }
            if (isEcho && value !== undefined && value === this.lynxDisplayWrite) {
              this.lynxDisplayWrite = undefined;
              return;
            }
            // An unfocused native editor can echo an older or rejected value with no cursor.
            if (detail?.cursor === -1 && !this.focused) return;
            this.lynxDisplayReplay = undefined;
            this.lynxNativeDraft = value;
            return previous.call(this, event);
          },
      },
    },
  });
}
