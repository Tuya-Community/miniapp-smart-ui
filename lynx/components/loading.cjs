module.exports = function ({ change }) {
  change('loading/index.ts', s =>
    s.replace(
      /^  data: \{\n    spinner: '',\n    circular: '',\n  \},\n  created\(\) \{[\s\S]+?^  \},\n  methods: \{[\s\S]+?^  \},\n(?=\}\);)/m,
      ''
    )
  );
};
