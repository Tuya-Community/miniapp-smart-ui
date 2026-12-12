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
        `style="{{ width ? ('width: ' + width + 'px') : '' }}"`,
        `style="{{ type !== 'text' && type !== 'html' && width ? ('width: ' + width + 'px') : '' }}"`
      )
      .replace(
        /    (<!-- text only -->[\s\S]*?    <slot \/>)/,
        (_, content) => `    <view
      class="smart-toast__body {{ type === 'text' || type === 'html' ? 'smart-toast__text-content' : '' }}"
      style="{{ (type === 'text' || type === 'html') && width ? ('width: ' + width + 'px') : '' }}"
    >
      ${content.replace(/\n    /g, '\n      ')}
    </view>`
      )
      .replace(
        "type === 'success' ? success : type === 'fail' ? error : type === 'warn' ? warn : success",
        "type === 'fail' ? 'close' : type === 'warn' ? 'warning' : 'checkmarkcircle'"
      )
  );
  change('toast/index.less', s =>
    s
      .replace('left: 50%;', 'left: 0;')
      .replace('right: -1000px;', 'right: 0;')
      .replace('width: fit-content;', 'display: flex;\n    flex-direction: column;\n    align-items: center;\n    pointer-events: none;')
      .replace('transform: translate(-50%, -50%);', 'transform: translateY(-50%);')
      .replace('transform: translate(0, -30vh) translate(-50%, -50%);', 'transform: translateY(-30vh) translateY(-50%);')
      .replace('transform: translateY(30vh) translate(-50%, -50%);', 'transform: translateY(30vh) translateY(-50%);')
      .replace('display: flex;\n    width: auto;', 'display: flex;\n    flex-direction: row;\n    width: auto;')
      .replace('box-sizing: content-box;', 'box-sizing: content-box;\n  pointer-events: auto;')
      .replace(
        /    (min-width: var\(--toast-text-min-width,[^\n]*\n    max-width: var\(--toast-text-max-width,[^\n]*\n)/,
        `    max-width: 100%;
  }

  &__body {
    display: flex;
    flex-direction: column;
    align-items: center;
    align-self: stretch;
  }

  &__text-content {
$1`
      )
  );
};
