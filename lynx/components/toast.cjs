module.exports = function ({ change }) {
  change('toast/index.wxml', s =>
    s.replace('z-index: {{ zIndex }}"', 'z-index: {{ zIndex + 1 }}"')
  );
  change('toast/index.less', s =>
    s.replace('right: -1000px;', 'right: auto;').replace('width: fit-content;', 'max-width: 90%;')
  );
};
