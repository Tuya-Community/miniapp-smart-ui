module.exports = function ({ change }) {
  change('action-sheet/index.wxml', source =>
    source.replace(
      `{{ item.className || '' }}"`,
      `{{ item.className || '' }} {{ item.subname ? 'smart-action-sheet__item--stacked' : '' }}"`
    )
  );
  change('action-sheet/index.less', source => source + `
.smart-action-sheet__item--stacked { flex-direction:column; align-items:center; }
`);
};
