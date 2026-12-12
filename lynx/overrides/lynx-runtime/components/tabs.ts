import { extend, Options } from '../extend';
import { applyTabsLayout } from '../tabs-layout';

type Selection = { name: unknown };

export function apply(options: Options) {
  const pending = new WeakMap<object, object>();
  const detached = new WeakSet<object>();

  extend(options, {
    methods: {
      add: {
        requestTabsSync(this: any) {
          if (detached.has(this) || pending.has(this)) return;
          const request = {};
          pending.set(this, request);
          Promise.resolve().then(() => {
            if (pending.get(this) === request) this.flushTabsSync();
          });
        },
        cancelTabsSync(this: any) {
          return pending.delete(this);
        },
        flushTabsSync(this: any, selection?: Selection) {
          if (!this.cancelTabsSync()) return;
          const children = this.children;
          this.updateTabs(children, selection);
          return children;
        },
        changeTabWhenApproved(this: any, index: number, tapped: boolean, children = this.children) {
          const child = children[index];
          if (!child) return;
          return this.onBeforeChange(index)
            .then(() => {
              if (detached.has(this)) return;
              const current = this.flushTabsSync() || this.children;
              const next = current.indexOf(child);
              if (next < 0 || child.data.disabled) return;
              this.setApprovedTab(next, tapped, current);
            })
            .catch(() => {});
        },
      },
    },
    lifetimes: {
      destroyed(this: any) {
        detached.add(this);
        this.cancelTabsSync();
      },
    },
  });
  applyTabsLayout(options);
}
