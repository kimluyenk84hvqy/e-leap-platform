import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const js=fs.readFileSync('assets/js/authoring/presentation-fit.js','utf8');
const studio=fs.readFileSync('assets/js/authoring-studio.js','utf8');
const css=fs.readFileSync('assets/css/studio-template-contracts.css','utf8');
test('fit runs only in Presentation, caps zoom, leaves overflowing slides alone',()=>{
 assert.match(js,/role!=='presentation'/);assert.match(js,/FIT_MAX=1\.8/);assert.match(js,/scrollHeight>body\.clientHeight\+1/);
});
test('fit is called after drawing and after combo step change',()=>{
 assert.ok((studio.match(/fitPresentationContent\(root,previewRole,lesson\.decorTheme\)/g)||[]).length>=2);
});
test('a combo step with one block spans the full width',()=>{
 assert.match(css,/combo-step-nav\+\.block\[data-slot\]:last-child\{grid-column:1\/-1\}/);
});
test('leftover blank space gets a decorative band and tab changes re-fit',()=>{
 assert.match(js,/fit-decor/);assert.match(js,/MutationObserver/);assert.match(css,/\.fit-decor\{/);
});
test('transport theme uses the colourful scene',()=>{assert.match(js,/fit-decor--transport/);assert.match(css,/transport-scene\.svg/);assert.ok(fs.existsSync('assets/img/decor/transport-scene.svg'))});
