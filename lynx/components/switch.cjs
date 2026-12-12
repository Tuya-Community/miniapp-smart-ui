module.exports = function ({ change }) {
  // Switch uses a single positioning mechanism and explicit border-box totals.
  change(
    'switch/index.less',
    s =>
      s.replace(
        /  &__loading \{[^}]+\}/,
        '  &__loading { width:100%; height:100%; }'
      )
      .replaceAll('var(--switch-border, var(--switch-padding, @switch-padding))', 'var(--smart-lynx-switch-inset)', 3) +
      `
.smart-switch {
  --smart-lynx-switch-inset: var(--switch-border, var(--switch-padding, @switch-padding));
  width: calc(var(--switch-width, @switch-width) + var(--smart-lynx-switch-inset) * 2);
  height: calc(var(--switch-height, @switch-height) + var(--smart-lynx-switch-inset) * 2);
}
.smart-switch--label {
  width: calc(var(--switch-label-width, @switch-label-width) + var(--smart-lynx-switch-inset) * 2);
}
.smart-switch__label_active, .smart-switch__label_inactive {
  width: calc(100% - var(--switch-node-size, @switch-node-size) + var(--smart-lynx-switch-inset));
}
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
