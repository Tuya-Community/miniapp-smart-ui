import { getRect } from '../../common/utils';
import { extend, Options, refreshOn } from '../extend';
import { subscribePopupInset } from '../popup-insets';
import { setChangedData } from '../refresh';

export function apply(options: Options) {
  options.data = { ...options.data, lynxProbeBottomInset: false, lynxSafeBottomOffset: null };
  extend(options, {
    methods: {
      replace: {
        observeClass() {
          const { transition, position, duration } = this.data;
          const patch: Record<string, unknown> = { name: transition || position };
          if (transition === 'none') {
            if (duration !== 0 || this.originDuration == null) this.originDuration = duration;
            patch.duration = 0;
          } else if (this.originDuration != null) {
            patch.duration = this.originDuration;
            this.originDuration = undefined;
          }
          setChangedData(this, patch);
        },
      },
      add: {
        refreshLynxPopupInsets() {
          if (!this._lynxPopupMounted) return;
          const minimum = Number(this.data.safeAreaInsetBottomMin);
          if (!this.data.safeAreaInsetBottom || !(minimum > 16)) {
            this._unsubscribeLynxPopupInset?.();
            this._unsubscribeLynxPopupInset = null;
            this._lynxPopupInset = undefined;
            setChangedData(this, { lynxProbeBottomInset: false, lynxSafeBottomOffset: null });
            return;
          }
          if (this._unsubscribeLynxPopupInset) {
            if (this._lynxPopupInset !== undefined) {
              setChangedData(this, {
                lynxSafeBottomOffset: Math.max(this._lynxPopupInset + 16, minimum),
              });
            }
            return;
          }
          if (this.data.lynxProbeBottomInset) return;
          this.setData({ lynxProbeBottomInset: true }, () => {
            if (
              !this._lynxPopupMounted ||
              !this.data.lynxProbeBottomInset ||
              this._unsubscribeLynxPopupInset
            )
              return;
            this._unsubscribeLynxPopupInset = subscribePopupInset({
              measure: async () => (await getRect(this, '.smart-popup__inset-probe'))?.height,
              update: inset => {
                this._lynxPopupInset = inset;
                setChangedData(this, {
                  lynxSafeBottomOffset: Math.max(
                    inset + 16,
                    Number(this.data.safeAreaInsetBottomMin)
                  ),
                });
              },
            });
          });
        },
      },
    },
    // The transition Behavior owns the show observer.
    observers: refreshOn(
      ['safeAreaInsetBottom', 'safeAreaInsetBottomMin'],
      'refreshLynxPopupInsets'
    ),
    lifetimes: {
      mounted() {
        this._lynxPopupMounted = true;
        this.refreshLynxPopupInsets();
      },
      destroyed() {
        this._lynxPopupMounted = false;
        this._unsubscribeLynxPopupInset?.();
        this._unsubscribeLynxPopupInset = null;
      },
    },
  });
}
