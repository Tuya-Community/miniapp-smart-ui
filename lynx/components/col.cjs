function patch({ change }) {
  change('col/index.wxml', source =>
    source.replace('rootStyle({ gutter })', 'rootStyle({ gutter, span, offset, lynxTrackWidth })')
  );
  change('col/index.wxs', source =>
    source.replace('if (!data.gutter)', 'if (!data.gutter && !data.lynxTrackWidth)')
      .replace("'padding-right':", "width: data.lynxTrackWidth && data.span ? addUnit(Math.floor(data.lynxTrackWidth * data.span / 24)) : null,\n    'margin-left': data.lynxTrackWidth && data.offset ? addUnit(Math.floor(data.lynxTrackWidth * data.offset / 24)) : null,\n    'padding-right':")
  );
}

module.exports = { patch, virtualHost: true, fields: ['lynxTrackWidth'] };
