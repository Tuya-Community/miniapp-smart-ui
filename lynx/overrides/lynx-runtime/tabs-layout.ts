import { nextTick, requestAnimationFrame } from '../common/utils';
import { extend, Options } from './extend';
import { setChangedData } from './refresh';

type Rect = WechatMiniprogram.BoundingClientRectCallbackResult;
type Request = { titles: boolean; line: boolean; viewport: boolean; nav: boolean };
type Layout = {
  revision: number;
  queued: boolean;
  scroll: boolean;
  hidden: boolean;
  detached: boolean;
  animationQueued?: boolean;
  scrollOffset?: number;
  viewportLayoutWidth?: number;
  pendingViewportWidth?: number;
  geometry?: { start: number; end: number; viewport: number };
  transition?: ReturnType<typeof setTimeout>;
};

function measure(owner: any, { titles, line, viewport, nav }: Request) {
  return new Promise<{ tabs?: Rect[]; lineRect?: Rect; viewportRect?: Rect; navRect?: Rect }>(resolve => {
    const query = wx.createSelectorQuery().in(owner);
    if (titles) query.selectAll('.smart-tab').boundingClientRect();
    if (line) query.select('.smart-tabs__line').boundingClientRect();
    if (viewport) query.select('.smart-tabs__scroll').boundingClientRect();
    if (nav) query.select('.smart-tabs__nav').boundingClientRect();
    query.exec((results = []) => {
      let index = 0;
      resolve({
        tabs: titles ? results?.[index++] : undefined,
        lineRect: line ? results?.[index++] : undefined,
        viewportRect: viewport ? results?.[index++] : undefined,
        navRect: nav ? results?.[index] : undefined,
      });
    });
  });
}

function hasPercentageLine({ type, scrollable, lineWidth }: Options) {
  return type === 'line' && scrollable && typeof lineWidth === 'string' && lineWidth.trim().endsWith('%');
}

function measureLayout(owner: any, layout: Layout) {
  const { currentIndex, ellipsis, scrollable, type, lynxViewportWidth, swipeThreshold } =
    owner.data;
  if (!owner.data.tabs[currentIndex]) return;
  const revision = layout.revision;
  const fixedTabs = scrollable && ellipsis;
  const line = type === 'line';
  const titleLine = line && scrollable;
  const navRelative = hasPercentageLine(owner.data);
  if (!line || !fixedTabs) layout.pendingViewportWidth = undefined;
  const current = () =>
    !layout.detached && !layout.hidden && layout.revision === revision &&
    owner.data.currentIndex === currentIndex;

  const read = async (appliedViewport?: Rect, retry = true) => {
    if (!current()) return;
    const needsWidth = fixedTabs && !appliedViewport && !lynxViewportWidth;
    const result = await measure(owner, {
      titles: !needsWidth,
      line: line && !titleLine,
      viewport: !appliedViewport && scrollable,
      nav: navRelative && !needsWidth,
    });
    if (!current()) return;

    const viewport = appliedViewport || result.viewportRect;
    if (fixedTabs && viewport?.width && viewport.width !== owner.data.lynxViewportWidth) {
      if (line) layout.pendingViewportWidth = viewport.width;
      owner.setData({ lynxViewportWidth: viewport.width }, () => read(viewport, retry));
      return;
    }

    const selected = result.tabs?.[currentIndex];
    const preceding = result.tabs?.slice(0, currentIndex);
    const ready = !!selected?.width && !!preceding?.every(tab => tab?.width > 0);
    const fixedReady = !fixedTabs || !!viewport?.width;
    if (ready && viewport?.width && layout.pendingViewportWidth === viewport.width) {
      // The setter can complete before the native widths defined in tabs/index.wxs.
      const expected = viewport.width * 0.88 / swipeThreshold;
      const stale = Number.isFinite(expected) && expected > 0 &&
        [...preceding!, selected!].some(tab => Math.abs(tab.width - expected) > 1);
      if (stale && retry) {
        requestAnimationFrame(() => { void read(viewport, false); });
        return;
      }
      layout.pendingViewportWidth = undefined;
    }
    const navWidth = result.navRect?.width;
    const lineReady = titleLine
      ? !navRelative || (navWidth !== undefined && Number.isFinite(navWidth) && navWidth > 0)
      : result.lineRect && (result.lineRect.width > 0 || !retry);
    const canPlaceIndicator = ready && fixedReady && (!line || lineReady);
    const canScroll = ready && !!viewport?.width;
    const patch: Record<string, unknown> = {};

    if (ready && fixedReady) {
      const start = preceding!.reduce((sum, tab) => sum + tab.width, 0);
      if (canPlaceIndicator) {
        patch.inited = true;
        if (titleLine) {
          if (navRelative) patch.lynxNavWidth = navWidth;
        } else {
          const offset = line ? (selected!.width - result.lineRect!.width) / 2 + (ellipsis ? 0 : 8) : 0;
          Object.assign(patch, {
            lineOffsetLeft: start + offset,
            cardWidth: selected!.width,
            cardHeight: selected!.height,
          });
        }
      }
      if (scrollable && canScroll) {
        const end = start + selected!.width;
        const width = viewport!.width;
        const before = layout.geometry;
        const changed = !before || start !== before.start || end !== before.end || width !== before.viewport;
        const left = Math.max(0, layout.scrollOffset ?? owner.data.scrollLeft);
        if (layout.scroll || (changed && (start < left || end > left + width))) {
          const scrollLeft = start - (width - selected!.width) / 2;
          patch.scrollLeft = scrollLeft;
          layout.scrollOffset = scrollLeft;
        }
        layout.geometry = { start, end, viewport: width };
        layout.scroll = false;
      }
    }

    setChangedData(owner, patch);
    if (canPlaceIndicator || canScroll) owner.swiping = true;
    if ('scrollLeft' in patch && !owner.data.scrollWithAnimation && !layout.animationQueued) {
      layout.animationQueued = true;
      nextTick(() => {
        layout.animationQueued = false;
        if (!layout.detached && !layout.hidden) setChangedData(owner, { scrollWithAnimation: true });
      });
    }
    if (canPlaceIndicator && owner.data.skipTransition && layout.transition === undefined) {
      layout.transition = setTimeout(() => {
        layout.transition = undefined;
        if (!layout.detached) setChangedData(owner, { skipTransition: false });
      }, owner.data.duration * 1000);
    }
    if (retry && (!canPlaceIndicator || (scrollable && !canScroll))) {
      requestAnimationFrame(() => { void read(appliedViewport, false); });
    }
  };

  void read();
}

export function applyTabsLayout(options: Options) {
  const layouts = new WeakMap<object, Layout>();
  function state(owner: object): Layout {
    let layout = layouts.get(owner);
    if (!layout) {
      layout = { revision: 0, queued: false, scroll: false, hidden: false, detached: false };
      layouts.set(owner, layout);
    }
    return layout;
  }

  extend(options, {
    methods: {
      add: {
        onTabsViewportLayout(this: any, event: { detail?: { width?: number } }) {
          const width = event.detail?.width;
          if (typeof width !== 'number' || !Number.isFinite(width) || width <= 0) return;

          const layout = state(this);
          const previous = layout.viewportLayoutWidth ?? layout.geometry?.viewport;
          layout.viewportLayoutWidth = width;
          if (width !== previous && hasPercentageLine(this.data)) this.requestTabsLayout();
        },
        recordTabsScroll(this: any, scrollLeft: number) {
          if (Number.isFinite(scrollLeft)) state(this).scrollOffset = scrollLeft;
        },
        requestTabsLayout(this: any, scroll = false) {
          const layout = state(this);
          if (layout.detached) return;
          layout.revision++;
          layout.scroll ||= scroll;
          if (layout.queued || layout.hidden) return;
          layout.queued = true;
          requestAnimationFrame(() => {
            layout.queued = false;
            if (!layout.detached && !layout.hidden) measureLayout(this, layout);
          });
        },
      },
    },
    watch: {
      'type,ellipsis,swipeThreshold,lineHeight,animated'() {
        this.requestTabsLayout(true);
      },
    },
    pageLifetimes: {
      hide() {
        const layout = state(this);
        layout.hidden = true;
        layout.revision++;
      },
      show() {
        state(this).hidden = false;
        this.requestTabsLayout(true);
      },
      resize() {
        this.requestTabsLayout(true);
      },
    },
    lifetimes: {
      destroyed() {
        const layout = state(this);
        layout.detached = true;
        clearTimeout(layout.transition);
      },
    },
  });
}
