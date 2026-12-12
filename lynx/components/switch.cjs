module.exports = function ({ change }) {
  // Switch uses a single positioning mechanism and explicit border-box totals.
  change(
    'switch/index.less',
    s =>
      s.replace(
        /  &__loading \{[^}]+\}/,
        '  &__loading { width:100%; height:100%; }'
      ) +
      `
.smart-switch { width:calc(var(--switch-width, @switch-width) + var(--switch-padding, @switch-padding) * 2); height:calc(var(--switch-height, @switch-height) + var(--switch-padding, @switch-padding) * 2); }
.smart-switch--label { width:calc(var(--switch-label-width, @switch-label-width) + var(--switch-padding, @switch-padding) * 2); }
.smart-switch__node { left:0; transform:none; }
.smart-switch--on .smart-switch__node { left:calc(100% - var(--switch-node-size, @switch-node-size)); }
`
  );
  change('switch/index.wxml', source =>
    source
      .replace('\n          size="{{size}}"', '')
      .replace(
        /custom-class="smart-switch__loading"/g,
        'class="smart-switch__loading" custom-class="smart-switch__loading" size="100%"',
        2
      )
  );
};
