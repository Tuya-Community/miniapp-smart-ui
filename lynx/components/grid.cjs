module.exports = function ({ change }) {
  change('grid/index.less', source => source + `
.smart-grid {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
}
`);
  change('grid/index.wxml', source =>
    source.replace('rootStyle({ gutter })', 'rootStyle({ gutter, columnNum })')
  );
  change('grid/index.wxs', source =>
    source.replace("'padding-left':", "'--smart-grid-track-width': 100 / data.columnNum + '%',\n    'padding-left':")
  );
};
