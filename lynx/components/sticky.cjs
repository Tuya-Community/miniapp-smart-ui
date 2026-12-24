module.exports = function ({ change }) {
  change('sticky/index.wxs', source =>
    source
      .replace(
        "top: data.fixed ? addUnit(data.offsetTop) : '',\n    'z-index': data.zIndex,",
        "top: data.fixed ? addUnit(data.offsetTop) : '',\n    'z-index': data.fixed ? data.zIndex : 0,"
      )
      .replace("    'z-index': data.zIndex,\n", '')
  );
};
