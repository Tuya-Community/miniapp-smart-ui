import { components } from './component-registry';
import { extend, Options } from './extend';
import { setChangedData } from './refresh';
import { subscribePopupInset } from './popup-insets';
import { getRect } from '../common/utils';

type ComponentAdapter = {
  apply(options: Options, consumers: Record<string, string>): void;
  themeMethod?: string;
  cancelMethod?: string;
};
export type ComponentRegistry = Record<string, {
  adapter?: ComponentAdapter;
  nativePropAliases?: Record<string, string>;
}>;

const consumers = Object.fromEntries(Object.entries(components).flatMap(([name, { adapter }]) =>
  adapter?.themeMethod ? [['../' + name + '/index', adapter.themeMethod]] : []
));

function hook(options: Options, name: string, callback: (this: any, ...args: any[]) => void) {
  const previous = options[name];
  options[name] = function (this: any, ...args: any[]) {
    previous?.apply(this, args);
    callback.apply(this, args);
  };
}
function observe(options: Options, keys: string[], refresh: string) {
  keys.forEach(key => {
    const prop = options.props[key];
    const definition = typeof prop === 'object' && prop !== null ? { ...prop } : { type: prop };
    const old = definition.observer;
    definition.observer = function (this: any, ...args: any[]) {
      if (typeof old === 'function') old.apply(this, args);
      else if (old) this[old]?.(...args);
      this[refresh]?.();
    };
    options.props[key] = definition;
  });
}

function popup(options: Options) {
  options.data = { ...options.data, lynxProbeBottomInset: false, lynxSafeBottomOffset: null };
  options.methods.refreshLynxPopupInsets = function (this: any) {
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
        setChangedData(this, { lynxSafeBottomOffset: Math.max(this._lynxPopupInset + 16, minimum) });
      }
      return;
    }
    if (this.data.lynxProbeBottomInset) return;
    this.setData({ lynxProbeBottomInset: true }, () => {
      if (!this._lynxPopupMounted || !this.data.lynxProbeBottomInset || this._unsubscribeLynxPopupInset) return;
      this._unsubscribeLynxPopupInset = subscribePopupInset({
        measure: async () => (await getRect(this, '.smart-popup__inset-probe'))?.height,
        update: inset => {
          this._lynxPopupInset = inset;
          setChangedData(this, {
            lynxSafeBottomOffset: Math.max(inset + 16, Number(this.data.safeAreaInsetBottomMin)),
          });
        },
      });
    });
  };
  // `show` belongs to the transition Behavior. Do not shadow its observer.
  observe(options, ['safeAreaInsetBottom', 'safeAreaInsetBottomMin'], 'refreshLynxPopupInsets');
  hook(options, 'mounted', function (this: any) {
    this._lynxPopupMounted = true;
    this.refreshLynxPopupInsets();
  });
  hook(options, 'destroyed', function (this: any) {
    this._lynxPopupMounted = false;
    this._unsubscribeLynxPopupInset?.();
    this._unsubscribeLynxPopupInset = null;
  });
}

export function adapt<T>(name: string | undefined, options: T): T {
  const mutable = options as Options;
  const entry = name ? components[name] : undefined;
  if (name === 'popup') popup(mutable);
  entry?.adapter?.apply(mutable, consumers);
  for (const [key, alias] of Object.entries(entry?.nativePropAliases || {})) {
    if (!mutable.props || !(key in mutable.props)) continue;
    const original = mutable.props[key];
    const definition = typeof original === 'function' ? { type: original } : original;
    mutable.props[alias] = {
      type: definition.type,
      value: definition.value,
      observer(this: any, value: unknown) {
        if (this.data[key] !== value) this.setData({ [key]: value });
      },
    };
  }
  const cancel = entry?.adapter?.cancelMethod;
  if (cancel)
    extend(mutable, {
      pageLifetimes: {
        hide() {
          this[cancel]?.();
          this._lynxGeneration = (this._lynxGeneration || 0) + 1;
        },
      },
    });
  return options;
}
