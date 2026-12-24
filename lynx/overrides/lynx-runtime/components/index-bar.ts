import { getAllRect, getRect } from '../../common/utils';
import ty from '../../common/ty';
import { extend, Options, refreshOn } from '../extend';
import { setChangedData } from '../refresh';

type Index = string | number;

type Anchor = {
  data: { index: Index; active: boolean; wrapperStyle: string; anchorStyle: string };
  setData(data: Partial<Anchor['data']>): void;
};

type MeasuredAnchor = { anchor: Anchor; top: number; height: number };
type Touch = { identifier?: number; pageY?: number; clientY?: number; y?: number };
type TouchEvent = { touches?: Touch[]; changedTouches?: Touch[] };
type Coordinate = 'y' | 'clientY' | 'pageY';
type RailGesture = {
  identifier?: number;
  ended: boolean;
  row: number;
  railTop: number;
  rows: { top: number; bottom: number }[];
  coordinate?: Coordinate;
  pendingTouch?: Touch;
  endTouch?: Touch;
};

function readRailY(touch: Touch, coordinate: Coordinate, railTop: number) {
  const value = touch[coordinate];
  return value === undefined || !Number.isFinite(value)
    ? undefined
    : value + (coordinate === 'y' ? railTop : 0);
}

function calibrateRail(touch: Touch, top: number, bottom: number) {
  let closest: { coordinate: Coordinate; y: number; distance: number } | undefined;
  const localY = readRailY(touch, 'y', top);
  // The host can report y relative to the child row or as an alias of pageY.
  if (
    localY !== undefined && localY >= top && localY <= bottom &&
    [touch.clientY, touch.pageY].some(y => y !== undefined && Math.abs(localY - y) <= 1)
  ) {
    return { coordinate: 'y' as const, y: localY };
  }

  for (const coordinate of ['clientY', 'pageY'] as const) {
    const y = readRailY(touch, coordinate, top);
    if (y === undefined) continue;
    const clamped = Math.max(top, Math.min(bottom, y));
    const distance = Math.abs(y - clamped);
    if (distance === 0) return { coordinate, y };
    if (!closest || distance < closest.distance) closest = { coordinate, y: clamped, distance };
  }
  if (closest) console.warn('IndexBar touch start is outside the measured rail');
  return closest;
}

export function apply(options: Options) {
  options.data = { ...options.data, lynxScrollTop: 0, lynxViewportHeight: 0 };

  extend(options, {
    lifetimes: {
      created() {
        this.scrollTop = 0;
        this.lynxAnchors = [];
      },
      mounted() {
        this.updateData();
      },
      destroyed() {
        clearTimeout(this.lynxMeasureTimer);
        this.lynxLayoutRevision++;
        this.lynxScrollRevision++;
        this.lynxRailGesture = undefined;
      },
    },
    pageLifetimes: {
      resize() {
        this.updateData();
      },
    },
    watch: refreshOn(['indexList', 'sticky', 'stickyPush', 'stickyOffsetTop', 'highlightColor', 'zIndex'], 'updateData'),
    methods: {
      add: {
        updateData() {
          this.lynxLayoutRevision = (this.lynxLayoutRevision || 0) + 1;
          this.lynxMeasureAttempts = 0;
          const showSidebar = this.children.length > 0;
          if (showSidebar !== this.data.showSidebar) this.setData({ showSidebar });
          this.queueLynxMeasurement();
        },

        queueLynxMeasurement(delay = 0) {
          clearTimeout(this.lynxMeasureTimer);
          this.lynxMeasureTimer = setTimeout(() => this.measureLynxLayout(), delay);
        },

        async measureLynxLayout() {
          const revision = this.lynxLayoutRevision;
          const children: Anchor[] = this.children;
          const [viewport, content, boundary, ...rects] = await Promise.all([
            getRect(this, '.smart-index-bar__scroll'),
            getRect(this, '.smart-index-bar__content'),
            getRect(this, '.smart-index-bar__viewport-end'),
            ...children.map(anchor => getRect(anchor as any, '.smart-index-anchor-wrapper')),
          ]);
          if (revision !== this.lynxLayoutRevision) return;
          if (!viewport?.height || !content || rects.some(rect => !rect)) {
            if (++this.lynxMeasureAttempts < 10) this.queueLynxMeasurement(50);
            return;
          }

          // Native 100vh includes the space before the component, such as a tab strip.
          const availableHeight = boundary ? Math.floor(boundary.bottom - viewport.top) : 0;
          if (
            availableHeight > 0 &&
            (viewport.height > availableHeight || this.data.lynxViewportHeight) &&
            this.data.lynxViewportHeight !== availableHeight
          ) {
            this.setData({ lynxViewportHeight: availableHeight }, () => {
              if (revision === this.lynxLayoutRevision) this.queueLynxMeasurement();
            });
            return;
          }

          // A native geometry read can still report the height from before the cap was applied.
          const scrollHeight = Math.min(viewport.height, this.data.lynxViewportHeight || viewport.height);
          this.lynxMaxScrollTop = Math.max(0, content.height - scrollHeight);
          this.lynxAnchors = children.map((anchor, i) => ({
            anchor,
            top: rects[i].top - content.top,
            height: rects[i].height,
          }));
          this.updateLynxActiveAnchor();
        },

        onLynxScroll(event: { detail: { scrollTop: number } }) {
          const position = event.detail?.scrollTop;
          if (!Number.isFinite(position)) return;
          this.scrollTop = Math.max(0, position);
          this.updateLynxActiveAnchor();
        },

        updateLynxActiveAnchor() {
          const anchors: MeasuredAnchor[] = this.lynxAnchors;
          const { sticky, stickyPush, stickyOffsetTop, zIndex, highlightColor, indexList } = this.data;
          const offset = sticky ? stickyOffsetTop : 0;
          const scrollTop = this.scrollTop;
          const last = anchors.findIndex(item => item.top > scrollTop + offset + 1);
          const activeIndex = (last < 0 ? anchors.length : last) - 1;
          const active = anchors[activeIndex];
          const activeValue = active?.anchor.data.index;
          const selected = active
            ? indexList.find((item: Index) => String(item) === String(activeValue)) ?? null
            : null;
          if (this.data.activeAnchorIndexData !== selected) {
            this.setData({ activeAnchorIndexData: selected });
          }

          const previous: MeasuredAnchor | undefined = this.lynxStickyAnchor;
          if (previous && (!sticky || previous.anchor !== active?.anchor)) {
            setChangedData(previous.anchor, { active: false, anchorStyle: '', wrapperStyle: '' });
          }
          this.lynxStickyAnchor = sticky ? active : undefined;
          if (!sticky || !active) return;

          const next = anchors[activeIndex + 1];
          const top = stickyPush && next ? Math.min(offset, next.top - scrollTop - active.height) : offset;
          // A nonzero z-index puts the title on a layer outside the native scroll offset.
          const localTop = top - active.top + (zIndex === 0 ? scrollTop : 0);
          const anchorStyle = `position:absolute;top:${localTop}px;left:0;right:0;z-index:${zIndex};--smart-index-anchor-highlight:${highlightColor};`;
          const wrapperStyle = `height:${active.height}px;`;
          const { anchor } = active;
          if (!anchor.data.active || anchor.data.anchorStyle !== anchorStyle || anchor.data.wrapperStyle !== wrapperStyle) {
            anchor.setData({ active: true, anchorStyle, wrapperStyle });
          }
        },

        getChildrenIndexList() {
          return this.children.map((anchor: Anchor) => anchor.data.index);
        },

        scrollToAnchor(index: Index) {
          const anchor = (this.lynxAnchors as MeasuredAnchor[]).find(
            item => String(item.anchor.data.index) === String(index)
          );
          if (!anchor) return;
          const offset = this.data.sticky ? this.data.stickyOffsetTop : 0;
          // Round subpixel measurements before the native scroll-top conversion.
          const target = Math.max(0, Math.min(this.lynxMaxScrollTop, Math.round(anchor.top - offset)));
          const revision = this.lynxScrollRevision = (this.lynxScrollRevision || 0) + 1;
          if (this.data.lynxScrollTop !== target) {
            this.setData({ lynxScrollTop: target });
          } else if (Math.abs(this.scrollTop - target) >= 1) {
            // Reissue a target after manual scrolling without waiting for a native scroll event.
            this.setData({ lynxScrollTop: this.scrollTop }, () => {
              if (revision === this.lynxScrollRevision) this.setData({ lynxScrollTop: target });
            });
          }
          this.$emit('select', anchor.anchor.data.index);
        },

        async onLynxRailStart(event: TouchEvent) {
          if (this.lynxRailGesture && !this.lynxRailGesture.ended) return;
          const touch = event.touches?.[0] ?? event.changedTouches?.[0];
          if (!touch) return;

          const gesture: RailGesture = {
            identifier: touch.identifier,
            ended: false,
            row: -1,
            railTop: 0,
            rows: [],
          };
          this.lynxRailGesture = gesture;
          const [rail, rows] = await Promise.all([
            getRect(this, '.smart-index-bar__sidebar'),
            getAllRect(this, '.smart-index-bar__index'),
          ]);
          if (this.lynxRailGesture !== gesture) return;
          if (!rail?.height || rows.length !== this.data.indexList.length || rows.length === 0) {
            this.cancelLynxRail();
            return;
          }

          const origin = calibrateRail(touch, rail.top, rail.top + rail.height);
          if (!origin) {
            this.cancelLynxRail();
            return;
          }

          gesture.railTop = rail.top;
          gesture.rows = rows;
          gesture.coordinate = origin.coordinate;
          this.selectLynxRailRow(gesture, origin.y, false);
          if (gesture.ended) {
            const lastTouch = gesture.endTouch ?? gesture.pendingTouch;
            if (lastTouch) this.selectLynxRailTouch(gesture, lastTouch, false);
            this.cancelLynxRail();
          } else if (gesture.pendingTouch) {
            this.selectLynxRailTouch(gesture, gesture.pendingTouch, true);
          }
        },

        onLynxRailMove(event: TouchEvent) {
          const gesture: RailGesture | undefined = this.lynxRailGesture;
          if (!this.data.scrollable || !gesture || gesture.ended) return;
          const touch = event.touches?.find(item => item.identifier === gesture.identifier);
          if (!touch) return;

          if (gesture.coordinate) this.selectLynxRailTouch(gesture, touch, true);
          else gesture.pendingTouch = touch;
        },

        selectLynxRailTouch(gesture: RailGesture, touch: Touch, showTip: boolean) {
          if (!gesture.coordinate) return;
          const y = readRailY(touch, gesture.coordinate, gesture.railTop);
          if (y !== undefined) this.selectLynxRailRow(gesture, y, showTip);
        },

        selectLynxRailRow(gesture: RailGesture, y: number, showTip: boolean) {
          const match = gesture.rows.findIndex(row => y < row.bottom);
          const index = match < 0 ? gesture.rows.length - 1 : match;
          const item = this.data.indexList[index];
          if (item === undefined) return;

          if (showTip && this.data.showMoveTip && (!this.data.showMoveIcon || gesture.row !== index)) {
            const { top, bottom } = gesture.rows[index];
            setChangedData(this, {
              showMoveIcon: true,
              moveTipTop: (top + bottom) / 2 - gesture.railTop,
              currentMoveIconText: item,
            });
          }
          if (gesture.row === index) return;
          if (gesture.row === -1) ty.vibrateShort({ type: 'light' });
          gesture.row = index;
          this.scrollToAnchor(item);
        },

        onLynxRailEnd(event: TouchEvent) {
          const gesture: RailGesture | undefined = this.lynxRailGesture;
          if (!gesture || gesture.ended) return;
          const touch = event.changedTouches?.find(item => item.identifier === gesture.identifier);
          if (event.changedTouches?.length && !touch) return;

          gesture.ended = true;
          gesture.endTouch = this.data.scrollable ? touch : undefined;
          if (!gesture.coordinate) return;
          if (gesture.endTouch) this.selectLynxRailTouch(gesture, gesture.endTouch, false);
          this.cancelLynxRail();
        },

        cancelLynxRail() {
          this.lynxRailGesture = undefined;
          if (this.data.showMoveIcon) this.setData({ showMoveIcon: false });
        },
      },
    },
  });
}
