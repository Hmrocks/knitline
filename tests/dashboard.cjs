// A small DOM stub keeps the rendering and filter checks dependency-free.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const elements = {};
const document = {
  querySelectorAll:()=>[],
  querySelector:key=>elements[key] ??= {showModal(){}}
};
const source = ['docs/data.js','docs/app.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
vm.runInNewContext(source + `
for (brand of ['All brands',...brands]) {
  for (month of months) {
    render('production');
    assert(selected.length>0);
    assert(!/NaN|undefined|Infinity/.test($('#app').innerHTML));
    assert.equal(buckets.flatMap(x=>x.g).length, selected.length);
    periodDetail(0);
    assert(detailRows.length>0);
  }
}
for (modelBrand of ['All brands',...unique(test,'brand')]) {
  render('forecast');
  assert(!/NaN|undefined|Infinity/.test($('#app').innerHTML));
  forecastDetail(0);
}
render('quality');
assert.equal(flagged('Missing brand').length,950);
assert.equal(flagged('Reject above output').length,12);
`,{document,assert});
console.log('32 production filters, 7 forecast views, and quality checks passed');
