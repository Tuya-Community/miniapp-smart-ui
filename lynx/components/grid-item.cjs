function patch({ change }) {
  change('grid-item/index.ts', source =>
    source.replace('this.setData({\n        center,', 'this.setView({\n        center,')
  );
  change('grid-item/index.wxml', source =>
    source.replace('columnNum, index', 'columnNum, index, lynxTrackWidth')
      .replace('size="{{ iconSize }}"', "size=\"{{ iconSize || 'var(--grid-item-icon-size,26px)' }}\"")
  );
  change('grid-item/index.wxs', source =>
    source.replace("100 / data.columnNum + '%'", "data.lynxTrackWidth && data.columnNum ? addUnit(Math.floor(data.lynxTrackWidth / data.columnNum)) : 100 / data.columnNum + '%'")
  );

}

module.exports = { patch, virtualHost: true, fields: ['lynxTrackWidth'] };
