import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import ts from 'typescript';
const defaultSource=fs.readFileSync(new URL('../entities.md',import.meta.url),'utf8');
const source=fs.readFileSync(new URL('../src/document.ts',import.meta.url),'utf8').replace("import defaultEntities from '../entities.md?raw';",'const defaultEntities='+JSON.stringify(defaultSource)+';');
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const api={};new Function('exports',js)(api);
const {parseEntities,createDocument,completeDocument,findHeading,replaceBody}=api;
test('Bundled structure has all 53 elements and supports CRLF',()=>{const parsed=parseEntities(defaultSource.replace(/\n/g,'\r\n'));assert.equal(parsed.length,9);assert.equal(parsed.reduce((n,s)=>n+s.elements.length,0),53);});
test('Custom entity lists drive new documents in their own order',()=>{const sections=parseEntities('- פרק שני\n  - חדש\n- פרק ראשון\n  - אחר\n');const doc=createDocument(sections);assert.equal(doc,'# פרק שני\n\n## חדש\n\n# פרק ראשון\n\n## אחר\n\n');});
test('Invalid, duplicate, empty and unsupported structures are rejected',()=>{for(const source of ['', '- פרק', '  - רכיב', '- פרק\n  - א\n  - א','- פרק\n  - א\n- פרק\n  - ב','- פרק\n    - עמוק','טקסט רגיל','- פרק\n  - פרק'])assert.throws(()=>parseEntities(source));});
test('Switching structures preserves removed, renamed and unknown prayer text',()=>{const before='# ישן\n\n## מוכר\n\nבָּרוּךְ\n\n## לא מוכר\n\nטקסט נוסף\n';const custom=parseEntities('- חדש\n  - רכיב חדש\n');const next=completeDocument(before,custom);assert(next.startsWith(before));const h=findHeading(next,'חדש','רכיב חדש');assert(h);const edited=replaceBody(next,h,'שָׁלוֹם ');assert(edited.startsWith(before));assert(edited.includes('שָׁלוֹם '));assert.equal(completeDocument(next,custom),next);});
test('Switching back recovers the original text without duplication',()=>{const old=parseEntities('- ישן\n  - רכיב\n'),next=parseEntities('- חדש\n  - אחר\n');let doc=createDocument(old);doc=replaceBody(doc,findHeading(doc,'ישן','רכיב'),'תוכן');const restored=completeDocument(completeDocument(doc,next),old);const heading=findHeading(restored,'ישן','רכיב');assert.equal(restored.slice(heading.body,heading.end).trim(),'תוכן');assert.equal((restored.match(/^## רכיב$/gm)||[]).length,1);});
test('Saved structure is restored; corrupt stored settings fall back safely',()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');Object.defineProperty(globalThis,'localStorage',{configurable:true,writable:true,value:undefined});
 try{globalThis.localStorage={getItem:()=>'- פרק מותאם\n  - תפילה\n'};assert.equal(api.readEntitiesPreference(),'- פרק מותאם\n  - תפילה\n');globalThis.localStorage={getItem:()=>'- ריק'};assert.equal(api.readEntitiesPreference(),defaultSource);globalThis.localStorage={getItem:()=>{throw new Error('storage unavailable');}};assert.equal(api.readEntitiesPreference(),defaultSource);}finally{if(previous===undefined)delete globalThis.localStorage;else Object.defineProperty(globalThis,'localStorage',previous);}
});
test('Hebrew editing preserves niqqud, spaces and terminal newlines exactly',()=>{
 const sample='מוֹדֶה אֲנִי לְפָנֶיךָ מֶלֶךְ חַי וְקַיָּם שֶהֶחֱזַרְתָּ בִּי נִשְׁמָתִי בְחֶמְלָה, רַבָּה אֱמוּנָתֶךָ';const sections=parseEntities('- פרק\n  - תפילה\n');
 for(const ending of ['', ' ', '\n', '\n\n', '\\\n']){
  let doc=createDocument(sections);const expected=sample+ending;doc=replaceBody(doc,findHeading(doc,'פרק','תפילה'),expected);const h=findHeading(doc,'פרק','תפילה');assert.equal(doc.slice(h.body,h.end).replace(/^\r?\n/,'').replace(/\r?\n\r?\n$/,''),expected);
 }
});
test('Legacy sections and bundled sections default to mandatory; checkbox metadata is not part of the name',()=>{
 assert(parseEntities(defaultSource).every(s=>s.mandatory));
 const sections=parseEntities('- ישן\n  - א\n- [x] חובה\n  - ב\n- [ ] רשות\n  - ג');
 assert.deepEqual(sections.map(s=>[s.name,s.mandatory]),[['ישן',true],['חובה',true],['רשות',false]]);
 const doc=createDocument(sections);assert(findHeading(doc,'חובה'));assert(!findHeading(doc,'רשות'));assert(!findHeading(completeDocument(doc,sections),'רשות'));
});
test('Optional inclusion survives save/open; exclusion retains text and mandatory promotion restores inclusion',()=>{
 const optional=parseEntities('- [ ] רשות\n  - תפילה')[0];
 let doc=api.setSectionIncluded('',optional,true);doc=replaceBody(doc,findHeading(doc,'רשות','תפילה'),'תוכן שמור');
 doc=api.setSectionIncluded(doc,optional,false);assert(!api.sectionIncluded(doc,optional));assert(doc.includes('תוכן שמור'));
 assert(!api.sectionIncluded(completeDocument(doc,[optional]),optional));
 doc=api.setSectionIncluded(doc,optional,true);assert(api.sectionIncluded(doc,optional));assert(doc.includes('תוכן שמור'));assert(!doc.includes('nusach-excluded'));
 assert(api.sectionIncluded(api.setSectionIncluded(doc,optional,false),{...optional,mandatory:true}));
});

test('Saving trims body endings while retaining internal whitespace, niqqud and heading separators',()=>{
 const input='# פרק\n\n## א\n\nתֵּֽפֶן  בפנים\nשורה שנייה  \n\n\n## ב\n\nסוף \t\n\n';
 const cleaned=api.trimSectionText(input);const a=findHeading(cleaned,'פרק','א'),b=findHeading(cleaned,'פרק','ב');
 assert.equal(cleaned.slice(a.body,a.end),'\nתֵּֽפֶן  בפנים\nשורה שנייה\n\n');
 assert.equal(cleaned.slice(b.body,b.end),'\nסוף\n\n');assert.equal(api.trimSectionText(cleaned),cleaned);
 assert.equal(api.trimSectionText('no headings  '),'no headings  ');
});
