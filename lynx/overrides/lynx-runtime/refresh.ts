declare const ty: any;

export function setChangedData(owner: any, next: Record<string, unknown>) {
  const changed = Object.fromEntries(
    Object.entries(next).filter(([key, value]) => !Object.is(value, owner.data[key]))
  );
  if (Object.keys(changed).length) owner.setData(changed);
}

export function batchRefresh(
  options: Record<string, any>,
  method: string,
  derive: (owner: any) => Record<string, unknown> | void
) {
  const pending = new WeakSet<object>();
  const destroyed = options.destroyed;
  options.methods[method] = function (this: any) {
    if (pending.has(this)) return;
    pending.add(this);
    Promise.resolve().then(() => {
      if (!pending.delete(this)) return;
      const next = derive(this);
      if (next) setChangedData(this, next);
    });
  };
  options.destroyed = function (this: any, ...args: any[]) {
    pending.delete(this);
    destroyed?.apply(this, args);
  };
}

const subscribers = new Set<() => void>();
let listening = false;
let version = 0;
const notify = () => {
  version++;
  subscribers.forEach(callback => callback());
};

export function hostThemeVersion() {
  return listening && subscribers.size ? version : undefined;
}

export function subscribeHostTheme(callback: () => void) {
  const host = typeof ty !== 'undefined' ? ty : typeof wx !== 'undefined' ? wx : undefined;
  if (!subscribers.size) version++;
  subscribers.add(callback);
  if (!listening && host?.onThemeChange) {
    listening = true;
    host.onThemeChange(notify);
  }
  return () => {
    subscribers.delete(callback);
    if (listening && !subscribers.size && host?.offThemeChange) {
      host.offThemeChange(notify);
      listening = false;
    }
  };
}
