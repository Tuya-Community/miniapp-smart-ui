import { extend, Options } from '../extend';

type InputDetail = { value?: string; cursor?: number; keyCode?: number };

export function apply(options: Options) {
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
