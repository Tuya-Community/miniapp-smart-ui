module.exports = function ({ change }) {
  change('datetime-picker/index.wxml', s =>
    s.replace('<smart-picker', '<smart-picker lynx-datetime="{{true}}"')
  );
};
