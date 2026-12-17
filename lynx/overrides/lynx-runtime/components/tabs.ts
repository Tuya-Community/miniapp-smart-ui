import { nextTick } from '../../common/utils';
import { extend, Options } from '../extend';
import { applyTabsLayout } from '../tabs-layout';

type Selection = { name: unknown };
type SyncRequest = { active: unknown };

export function apply(options: Options) {
  const pending = new WeakMap<object, SyncRequest>();
  const selectedNames = new WeakMap<object, unknown>();
  const detached = new WeakSet<object>();

  extend(options, {
    methods: {
      add: {
        requestTabsSync(this: any) {
          if (detached.has(this) || pending.has(this)) return;
          const request = { active: this.data.active };
          pending.set(this, request);
          Promise.resolve().then(() => {
            if (pending.get(this) === request) this.flushTabsSync();
          });
        },
        cancelTabsSync(this: any) {
          const request = pending.get(this);
          pending.delete(this);
          return request;
        },
        flushTabsSync(this: any, selection?: Selection) {
          const request = this.cancelTabsSync();
          if (!request) return;
          const children = this.children;
          this.updateTabs(children, selection, request);
          return children;
        },
        rememberTabsSelection(this: any, child: any, index: number) {
          selectedNames.set(this, child.getComputedName(index));
        },
        resolveTabsIndex(this: any, name: unknown, children: any[], request?: SyncRequest) {
          const find = (candidate: unknown) =>
            children.findIndex((child, index) => child.getComputedName(index) === candidate);
          const selected = find(name);
          if (selected >= 0) return selected;

          const active = children.findIndex(child => child.data.active);
          if (active >= 0) return active;
          if (selectedNames.has(this)) return find(selectedNames.get(this));
          return request ? find(request.active) : -1;
        },
        queueTabEvents(this: any, index: number, child: any, events: string[]) {
          const detail = { index, name: child.getComputedName(index), title: child.data.title };
          nextTick(() => {
            if (detached.has(this) || !this.children.includes(child)) return;
            events.forEach(event => this.$emit(event, { ...detail }));
          });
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
