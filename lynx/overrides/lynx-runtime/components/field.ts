import { extend, Options } from '../extend';
import { applyInlineIconColors, decorativeIconColor, seedIconColors } from '../inline-icon';

export { themeMethod } from '../inline-icon';

type InputDetail = {
  value?: string;
  cursor?: number;
  keyCode?: number;
  isComposing?: boolean | 0 | 1;
  selectionStart?: number;
  selectionEnd?: number;
};

export function apply(options: Options) {
  options.data.lynxInlineIconDefault = decorativeIconColor;
  applyInlineIconColors(
    options,
    ({ leftIcon, type, isLink, lynxCellArrowColor }) =>
      type === 'textarea'
        ? []
        : [...(leftIcon ? [decorativeIconColor] : []), ...(isLink ? [lynxCellArrowColor] : [])],
    ['leftIcon', 'type', 'isLink'],
    vars => seedIconColors([decorativeIconColor, options.data.lynxCellArrowColor], vars)
  );
  extend(options, {
    lifetimes: {
      destroyed() {
        this.lynxDisplayWrite = undefined;
        this.lynxNativeDraft = undefined;
      },
    },
    methods: {
      add: {
        writeLynxDisplayValue(display: string) {
          const bound = this.data.innerValue;
          const draft = this.lynxNativeDraft;
          this.lynxNativeDraft = undefined;
          if (display === bound && (draft === undefined || draft === display)) return;

          this.lynxDisplayWrite = { display, replaced: draft ?? bound };
          // setView skips equal data, even when the native editor has a different draft.
          // Send the final value once so no deferred reset can overwrite new typing.
          this.setData({ innerValue: display });
        },
      },
      wrap: {
        onInput: previous =>
          function (this: any, event: { detail?: InputDetail }) {
            const detail = event.detail;
            const value = detail?.value;
            const write = this.lynxDisplayWrite;
            if (
              write &&
              detail &&
              value !== undefined &&
              detail.keyCode == null &&
              !detail.isComposing
            ) {
              const cursorless = detail.cursor == null || detail.cursor === -1;
              // The native editor can acknowledge a clear with a collapsed cursor at zero.
              const cleared =
                value === '' &&
                detail.cursor === 0 &&
                detail.selectionStart === 0 &&
                detail.selectionEnd === 0;
              if (value === write.display && (cursorless || cleared)) {
                this.lynxDisplayWrite = undefined;
                return;
              }
              if (!this.focused && detail.cursor === -1 && value === write.replaced) return;
            }
            // A passive Search can echo its old editor value after the shared value is committed.
            if (
              this.data.type === 'search' &&
              !this.focused &&
              detail?.cursor === -1 &&
              detail.keyCode == null &&
              !detail.isComposing
            ) return;
            this.lynxDisplayWrite = undefined;
            this.lynxNativeDraft = value;
            return previous.call(this, event);
          },
      },
    },
  });
}
