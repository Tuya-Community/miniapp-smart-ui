module.exports = function ({ change }) {
  change('radio/index.ts', source =>
    source.replace(
      'this.setData({\n        value,\n        direction,',
      'this.setView({\n        value,\n        direction,'
    )
  );
};
