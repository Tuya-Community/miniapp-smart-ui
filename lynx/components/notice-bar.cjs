module.exports = async function ({ change, declared }) {
  const variants = ['warning', 'error', 'info'];
  const colors = await Promise.all(variants.map(type =>
    declared('notice-bar/index.less', '.smart-notice-bar--' + type, '--icon-color')
  ));
  const right = await declared('notice-bar/index.less', '.smart-notice-bar__right-icon', '--icon-color');
  const left = variants.map((type, index) =>
    "type === '" + type + "' ? '" + colors[index] + "' : "
  ).join('') + "''";
  change('notice-bar/index.wxml', source =>
    source
      .replace('color="{{ leftIconColor }}"', 'color="{{ leftIconColor || (' + left + ') }}"')
      .replace(/color=" \{\{ rightIconColor \}\} "/g, 'color="{{ rightIconColor || \'' + right + '\' }}"', 2)
  );
  change('notice-bar/index.less', source => source + `
.smart-notice-bar__content.smart-ellipsis > .smart-notice-bar__body {
  width:100%;
  min-width:0;
  overflow:hidden;
  text-overflow:ellipsis;
}
.smart-notice-bar__content--row {
  display:flex;
  flex-direction:row;
  align-items:center;
}
.smart-notice-bar__content--row.smart-ellipsis > .smart-notice-bar__body {
  width:auto;
}
.smart-notice-bar--wrapable .smart-notice-bar__content {
  display:flex;
  flex-direction:column;
  width:100%;
}
.smart-notice-bar__content__btn {
  display:flex;
  flex-shrink:0;
  align-self:flex-start;
  width:max-content;
  max-width:100%;
}
.smart-notice-bar__content__btn--on-last-line {
  position:absolute;
  bottom:0;
}
.smart-notice-bar__last-line {
  position:absolute;
  left:0;
  top:0;
  width:max-content;
  white-space:nowrap;
  opacity:0;
  pointer-events:none;
}
`);
  change('notice-bar/index.wxml', source =>
    source
      .replace('smart-notice-bar__content {{', "smart-notice-bar__content {{ !wrapable && btnText ? 'smart-notice-bar__content--row' : '' }} {{")
      .replace('{{ text }}', `<text wx:if="{{ wrapable && text && btnText }}" class="smart-notice-bar__body" bind:layout="onNoticeBodyLayout">{{ text }}</text>
      <text wx:elif="{{ text }}" class="smart-notice-bar__body" text-maxline="{{ scrollable === false && !wrapable ? 1 : -1 }}">{{ text }}</text>
      <text wx:if="{{ wrapable && btnText && lynxNoticeLastLine }}" class="smart-notice-bar__last-line" aria-hidden="true">{{ lynxNoticeLastLine }}</text>`)
      .replace('class="smart-notice-bar__content__btn"', `class="smart-notice-bar__content__btn {{ wrapable && lynxNoticeActionLeft !== null ? 'smart-notice-bar__content__btn--on-last-line' : '' }}"`)
      .replace("style=\"{{ btnTextColor ? 'color: ' + btnTextColor : ''}}\"", `style="{{ (btnTextColor ? 'color:' + btnTextColor + ';' : '') + (wrapable && lynxNoticeActionLeft !== null ? 'left:' + lynxNoticeActionLeft + 'px;' : '') }}"`)
  );
  change('notice-bar/index.ts', source =>
    source
      .replace(/(text: \{\n[^\n]+\n[^\n]+\n\s*)observer: 'init',/, "$1observer: 'onNoticeBodyChange',")
      .replace(/(btnText: \{\n[^\n]+\n[^\n]+\n\s*)observer: 'init',/, "$1observer: 'onNoticeActionChange',")
      .replace('    wrapable: Boolean,', "    wrapable: { type: Boolean, observer: 'onNoticeBodyChange' },")
      .replace('    show: true,', "    show: true,\n    lynxNoticeLastLine: '',\n    lynxNoticeActionLeft: null as number | null,")
      .replace('  destroyed() {', '  destroyed() {\n    this.lynxNoticeMeasurement = null;')
      .replace('  methods: {', `  methods: {
    onNoticeBodyChange() {
      if (this.data.lynxNoticeLastLine || this.data.lynxNoticeActionLeft !== null) {
        this.setData({ lynxNoticeLastLine: '', lynxNoticeActionLeft: null });
      }
      this.init();
    },

    onNoticeActionChange() {
      this.init();
      if (this.data.btnText && this.data.lynxNoticeLastLine) {
        requestAnimationFrame(() => this.measureNoticeAction());
      }
    },

    onNoticeBodyLayout(event: { detail?: { lines?: { start: number; end: number }[] } }) {
      const { text, wrapable, btnText } = this.data;
      const lines = event.detail?.lines;
      const last = lines && lines[lines.length - 1];
      if (!wrapable || !text || !btnText || !last) return;

      const line = text.slice(last.start, last.end).replace(/^[ \\t\\n\\r]+|[ \\t\\n\\r]+$/g, '');
      if (line === this.data.lynxNoticeLastLine) {
        this.measureNoticeAction();
      } else {
        this.setData({ lynxNoticeLastLine: line }, () => this.measureNoticeAction());
      }
    },

    measureNoticeAction() {
      const { text, wrapable, btnText, lynxNoticeLastLine: line } = this.data;
      const request = this.lynxNoticeMeasurement = {};
      if (!wrapable || !text || !btnText || !line) {
        if (this.data.lynxNoticeActionLeft !== null) this.setData({ lynxNoticeActionLeft: null });
        return;
      }

      // Measure the last native line at its intrinsic width while the action remains a separate view.
      const query = wx.createSelectorQuery().in(this);
      query.select('.smart-notice-bar__content').boundingClientRect();
      query.select('.smart-notice-bar__last-line').boundingClientRect();
      query.select('.smart-notice-bar__content__btn').boundingClientRect();
      query.exec(rects => {
        if (this.lynxNoticeMeasurement !== request || this.data.text !== text ||
            this.data.btnText !== btnText || this.data.lynxNoticeLastLine !== line || !this.data.wrapable) return;
        const [content, tail, action] = rects || [];
        const left = content?.width && tail?.width && action?.width &&
          tail.width + action.width <= content.width ? tail.width : null;
        if (this.data.lynxNoticeActionLeft !== left) this.setData({ lynxNoticeActionLeft: left });
      });
    },
`)
  );
};
