module.exports = function ({ change }) {
  change('slider/index.wxml', s =>
    s.replace(/bind:touchcancel="onTouchEnd"/g, 'bind:touchcancel="onLynxCancel"', 3)
  );
};
