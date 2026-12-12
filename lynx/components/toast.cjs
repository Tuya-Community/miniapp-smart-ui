module.exports = function ({ change }) {
  change('toast/index.ts', source =>
    source
      .replace(/^import \{ Success, Alarm, Error \} from [^\n]+\n/m, '')
      .replace(/^    (success: Success|error: Error|warn: Alarm),\n/gm, '', 3)
  );
  change('toast/index.wxml', s =>
    s
      .replace('z-index: {{ zIndex }}"', 'z-index: {{ zIndex + 1 }}"')
      .replace(
        "type === 'success' ? success : type === 'fail' ? error : type === 'warn' ? warn : success",
        "type === 'fail' ? 'close' : type === 'warn' ? 'warning' : 'checkmarkcircle'"
      )
  );
  change('toast/index.less', s =>
    s.replace('right: -1000px;', 'right: auto;').replace('width: fit-content;', 'max-width: 90%;')
  );
};
