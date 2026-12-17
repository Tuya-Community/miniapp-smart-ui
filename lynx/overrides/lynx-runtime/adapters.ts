import { components } from './component-registry';
import { extend, Options } from './extend';

type ComponentAdapter = {
  apply(options: Options, consumers: Record<string, string>): void;
  themeMethod?: string;
  cancelMethod?: string;
};
export type ComponentRegistry = Record<
  string,
  {
    adapter?: ComponentAdapter;
    nativePropAliases?: Record<string, string>;
  }
>;

const consumers = Object.fromEntries(
  Object.entries(components).flatMap(([name, { adapter }]) =>
    adapter?.themeMethod ? [['../' + name + '/index', adapter.themeMethod]] : []
  )
);

export function adapt<T>(name: string | undefined, options: T): T {
  const mutable = options as Options;
  const entry = name ? components[name] : undefined;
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
