module.exports = function ({ change }) {
  change('dialog/index.ts', source =>
    source.replace(/^import warningIcon from [^\n]+\n/m, '').replace(/^    warningIcon,\n/m, '')
  );
  change('dialog/index.wxml', source =>
    source.replace('icon === true ? warningIcon : icon', "icon === true ? 'warning' : icon")
  );
};
