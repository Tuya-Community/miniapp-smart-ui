import { extend, Options } from '../extend';
import { applyInlineIconColors, decorativeIconColor, seedIconColors } from '../inline-icon';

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
    vars => seedIconColors([decorativeIconColor, options.data.lynxCellArrowColor], vars)
  );
  extend(options, {
    lifetimes: {
      destroyed() {
        this.lynxDisplayReplay = undefined;
        this.lynxDisplayWrite = undefined;
        this.lynxLateReplayDraft = undefined;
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
            this.lynxDisplayWrite = undefined;
            this.lynxLateReplayDraft = undefined;
            const result = previous.call(this);
            const display = this.data.innerValue;
            if (display === bound && draft !== undefined && draft !== display) {
              // Native edits can diverge from the bound value. Give the renderer
              // a real transition without replacing or defocusing the editor.
              const replay = { draft, display };
              this.lynxDisplayReplay = replay;
              this.setView({ innerValue: draft }, () => {
                if (this.lynxDisplayReplay === replay) {
                  this.lynxDisplayWrite = display;
                  this.setView({ innerValue: display });
                }
              });
            } else {
              this.lynxDisplayWrite = display;
            }
            return result;
          },
        onInput: previous =>
          function (this: any, event: { detail?: InputDetail }) {
            const detail = event.detail;
            const isEcho = detail?.cursor === -1 || detail?.keyCode == null;
            const value = detail?.value;
            const replay = this.lynxDisplayReplay;
            if (isEcho && value !== undefined && value === this.lynxDisplayWrite) {
              this.lynxDisplayWrite = undefined;
              this.lynxLateReplayDraft = replay?.draft;
              this.lynxDisplayReplay = undefined;
              return;
            }
            if (isEcho && value !== undefined && replay?.display === value) return;
            // A cursor-bearing edit can retype the draft even if the host omits keyCode.
            const cursorlessEcho = detail?.cursor === -1 || (detail?.cursor == null && isEcho);
            if (cursorlessEcho && value !== undefined) {
              if (replay?.draft === value) {
                replay.draft = undefined;
                return;
              }
              if (this.lynxLateReplayDraft === value) {
                this.lynxLateReplayDraft = undefined;
                return;
              }
            }
            // An unfocused native editor can echo an older or rejected value with no cursor.
            if (detail?.cursor === -1 && !this.focused) return;
            this.lynxDisplayReplay = undefined;
            this.lynxDisplayWrite = undefined;
            this.lynxLateReplayDraft = undefined;
            this.lynxNativeDraft = value;
            return previous.call(this, event);
          },
      },
    },
  });
}
