import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import ts from 'typescript';
const source=fs.readFileSync(new URL('../src/notation.ts',import.meta.url),'utf8');const api={};new Function('exports',ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText)(api);
test('Two independent variants and scripture references retain their exact source ranges',()=>{const text='קבוע [אָב] [[בֵּן]] {{scripture: תהילים 145:1-21}}';const markers=api.textMarkers(text);assert.deepEqual(markers.map(m=>m.kind),['variant-one','variant-two','scripture']);assert.deepEqual(markers.map(m=>text.slice(m.from,m.to)),['[אָב]','[[בֵּן]]','{{scripture: תהילים 145:1-21}}']);assert.equal(markers[2].reference,'תהילים 145:1-21');});
test('Nested and unfinished variants are invalid; escaped brackets and Markdown links are untouched',()=>{for(const text of ['[א [ב]]','[א [[ב]]]','[[א [ב]]]','[[א [[ב]]]]','[לא סגור','[[א] ב]'])assert.equal(api.textMarkers(text)[0]?.kind,'invalid',text);for(const text of ['\\[רגיל\\]','[קישור](https://example.com)','[קישור][יעד]'])assert.deepEqual(api.textMarkers(text),[],text);});
test('Optional remarks precede content for all three marker kinds',()=>{
 const text='["הערה" | אָב] [["אחרת" | בֵּן]] {{scripture: "אשרי" | תהילים 145:1-21}}';
 const markers=api.textMarkers(text);assert.deepEqual(markers.map(m=>m.remark),['הערה','אחרת','אשרי']);assert.deepEqual(markers.map(m=>m.content),['אָב','בֵּן','תהילים 145:1-21']);assert.equal(markers[2].reference,'תהילים 145:1-21');assert.deepEqual(markers.map(m=>m.kind),['variant-one','variant-two','scripture']);
});
test('Quoted remarks permit delimiter characters and escaped quotes; malformed remarks are invalid',()=>{
 const remark='מנהג [א] | "ב" }}';const quoted=JSON.stringify(remark);
 for(const text of ['['+quoted+' | תוכן]','[['+quoted+' | תוכן]]','{{scripture: '+quoted+' | תהילים 1:1}}'])assert.equal(api.textMarkers(text)[0].remark,remark);
 for(const text of ['["הערה" תוכן]','[["הערה" | ]]','{{scripture: "הערה" | }}'])assert.equal(api.textMarkers(text)[0].kind,'invalid');
});
