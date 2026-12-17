module.exports = {
  fields: ['lynxSearchIconColor'],
  async patch({ change, declared }) {
    const color = await declared('search/index.less', '.smart-search__field__left-icon', '--icon-color');
    change('search/index.ts', source =>
      source.replace('  methods: {', '  data: { lynxSearchIconExpression: ' + JSON.stringify(color) + ' },\n\n  methods: {')
    );
    change('search/index.wxml', source =>
      source.replace('name="{{ leftIcon }}"', 'name="{{ leftIcon }}" color="{{ lynxSearchIconColor || lynxSearchIconExpression }}"')
    );
  },
};
