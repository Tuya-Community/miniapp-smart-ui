type Callback = (this: any, ...args: any[]) => any;
type Callbacks = Record<string, Callback>;
type Relation = Partial<WechatMiniprogram.Component.RelationOption>;

export type Options = Record<string, any>;

type Extension = {
  lifetimes?: Callbacks;
  methods?: {
    add?: Callbacks;
    wrap?: Record<string, (previous: Callback) => Callback>;
    replace?: Callbacks;
  };
  props?: Options;
  observers?: Callbacks;
  watch?: Callbacks;
  relations?: Record<string, Relation>;
  relationMixin?: ReturnType<typeof Behavior>;
  pageLifetimes?: Callbacks;
};

function chain(previous: Callback | undefined, next: Callback): Callback {
  return function (this: any, ...args: any[]) {
    previous?.apply(this, args);
    return next.apply(this, args);
  };
}

function mergeCallbacks(original: Callbacks | undefined, additions: Callbacks) {
  const merged = { ...original };
  for (const [name, callback] of Object.entries(additions)) {
    merged[name] = chain(merged[name], callback);
  }
  return merged;
}

export function extend(options: Options, extension: Extension) {
  const { lifetimes, methods, props, observers, watch, relations, relationMixin, pageLifetimes } =
    extension;
  for (const [name, callback] of Object.entries(lifetimes || {})) {
    options[name] = chain(options[name], callback);
  }
  if (watch) options.watch = mergeCallbacks(options.watch, watch);
  if (pageLifetimes) options.pageLifetimes = mergeCallbacks(options.pageLifetimes, pageLifetimes);
  if (methods) {
    options.methods ||= {};
    for (const [name, method] of Object.entries(methods.add || {})) {
      if (name in options.methods) throw new Error('Lynx method already exists: ' + name);
      options.methods[name] = method;
    }
    for (const [name, wrap] of Object.entries(methods.wrap || {})) {
      options.methods[name] = wrap(options.methods[name] || (() => undefined));
    }
    Object.assign(options.methods, methods.replace);
  }
  if (props) Object.assign(options.props, props);
  if (observers) {
    for (const [name, observer] of Object.entries(observers)) {
      const prop = options.props[name];
      const definition = prop && typeof prop === 'object' ? { ...prop } : { type: prop };
      const original = definition.observer;
      definition.observer = function (this: any, ...args: any[]) {
        if (typeof original === 'function') original.apply(this, args);
        else if (original) this[original]?.(...args);
        observer.apply(this, args);
      };
      options.props[name] = definition;
    }
  }
  if (relations) {
    const original = options.relation;
    const merged = { ...original?.relations };
    for (const [path, relation] of Object.entries(relations)) {
      const previous = merged[path];
      const entry = { ...previous, ...relation };
      for (const event of ['linked', 'linkChanged', 'unlinked'] as const) {
        const callback = relation[event];
        if (callback) entry[event] = chain(previous?.[event], callback);
      }
      merged[path] = entry;
    }
    const mixin =
      original?.mixin && relationMixin
        ? Behavior({ behaviors: [original.mixin, relationMixin] })
        : original?.mixin || relationMixin;
    options.relation = { relations: merged, mixin };
  }
}

export function refreshOn(keys: string[], method: string): Callbacks {
  const refresh = function (this: any) {
    this[method]?.();
  };
  return Object.fromEntries(keys.map(key => [key, refresh]));
}
