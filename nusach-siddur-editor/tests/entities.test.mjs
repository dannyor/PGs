import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import ts from 'typescript';
const defaultSource=fs.readFileSync(new URL('../entities.md',import.meta.url),'utf8');
const source=fs.readFileSync(new URL('../src/document.ts',import.meta.url),'utf8').replace("import defaultEntities from '../entities.md?raw';",'const defaultEntities='+JSON.stringify(defaultSource)+';');
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const api={};new Function('exports',js)(api);
const {parseEntities,createDocument,completeDocument,findHeading,replaceBody}=api;
test('Bundled structure has all 53 elements and supports CRLF',()=>{const parsed=parseEntities(defaultSource.replace(/\n/g,'\r\n'));assert.equal(parsed.length,9);assert.equal(parsed.reduce((n,s)=>n+s.elements.length,0),53);});
test('Custom entity lists drive new documents in their own order',()=>{const sections=parseEntities('- פרק שני\n  - חדש\n- פרק ראשון\n  - אחר\n');const doc=createDocument(sections);assert.equal(doc,'# פרק שני\n\n## חדש\n\n# פרק ראשון\n\n## אחר\n\n');});
test('Invalid, duplicate, empty and unsupported structures are rejected',()=>{for(const source of ['', '  - רכיב', '- פרק\n  - א\n  - א','- פרק\n  - א\n- פרק\n  - ב','- פרק\n    - עמוק','טקסט רגיל'])assert.throws(()=>parseEntities(source));});
test('Switching structures preserves removed, renamed and unknown prayer text',()=>{const before='# ישן\n\n## מוכר\n\nבָּרוּךְ\n\n## לא מוכר\n\nטקסט נוסף\n';const custom=parseEntities('- חדש\n  - רכיב חדש\n');const next=completeDocument(before,custom);assert(next.startsWith(before));const h=findHeading(next,'חדש','רכיב חדש');assert(h);const edited=replaceBody(next,h,'שָׁלוֹם ');assert(edited.startsWith(before));assert(edited.includes('שָׁלוֹם '));assert.equal(completeDocument(next,custom),next);});
test('Switching back recovers the original text without duplication',()=>{const old=parseEntities('- ישן\n  - רכיב\n'),next=parseEntities('- חדש\n  - אחר\n');let doc=createDocument(old);doc=replaceBody(doc,findHeading(doc,'ישן','רכיב'),'תוכן');const restored=completeDocument(completeDocument(doc,next),old);const heading=findHeading(restored,'ישן','רכיב');assert.equal(restored.slice(heading.body,heading.end).trim(),'תוכן');assert.equal((restored.match(/^## רכיב$/gm)||[]).length,1);});
test('Saved structure is restored; corrupt stored settings fall back safely',()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');Object.defineProperty(globalThis,'localStorage',{configurable:true,writable:true,value:undefined});
 try{globalThis.localStorage={getItem:()=>'- פרק מותאם\n  - תפילה\n'};assert.equal(api.readEntitiesPreference(),'- פרק מותאם\n  - תפילה\n');globalThis.localStorage={getItem:()=>'-'};assert.equal(api.readEntitiesPreference(),defaultSource);globalThis.localStorage={getItem:()=>{throw new Error('storage unavailable');}};assert.equal(api.readEntitiesPreference(),defaultSource);}finally{if(previous===undefined)delete globalThis.localStorage;else Object.defineProperty(globalThis,'localStorage',previous);}
});
test('Hebrew editing preserves niqqud, spaces and terminal newlines exactly',()=>{
 const sample='מוֹדֶה אֲנִי לְפָנֶיךָ מֶלֶךְ חַי וְקַיָּם שֶהֶחֱזַרְתָּ בִּי נִשְׁמָתִי בְחֶמְלָה, רַבָּה אֱמוּנָתֶךָ';const sections=parseEntities('- פרק\n  - תפילה\n');
 for(const ending of ['', ' ', '\n', '\n\n', '\\\n']){
  let doc=createDocument(sections);const expected=sample+ending;doc=replaceBody(doc,findHeading(doc,'פרק','תפילה'),expected);const h=findHeading(doc,'פרק','תפילה');assert.equal(doc.slice(h.body,h.end).replace(/^\r?\n/,'').replace(/\r?\n\r?\n$/,''),expected);
 }
});
test('Saving trims body endings while retaining internal whitespace, niqqud and heading separators',()=>{
 const input='# פרק\n\n## א\n\nתֵּֽפֶן  בפנים\nשורה שנייה  \n\n\n## ב\n\nסוף \t\n\n';
 const cleaned=api.trimSectionText(input);const a=findHeading(cleaned,'פרק','א'),b=findHeading(cleaned,'פרק','ב');
 assert.equal(cleaned.slice(a.body,a.end),'\nתֵּֽפֶן  בפנים\nשורה שנייה\n\n');
 assert.equal(cleaned.slice(b.body,b.end),'\nסוף\n\n');assert.equal(api.trimSectionText(cleaned),cleaned);
 assert.equal(api.trimSectionText('no headings  '),'no headings  ');
});
test('Description round trips independently of entities and does not create prayer headings',()=>{
 const original=createDocument();const value='על הנוסח\n# כותרת בתיאור בלבד\n\nWHEN אינו קטע תפילה\n';
 const described=api.writeDescription(original,value);assert.equal(api.readDescription(described),value);assert.equal(api.readDescription(original),'');assert.deepEqual(api.headings(described).map(h=>h.name),api.headings(original).map(h=>h.name));
 assert.equal(api.readDescription(completeDocument(described)),value);assert.equal(api.readDescription(api.trimSectionText(described)),value);
 const updated=api.writeDescription(described,'תיאור אחר');assert.equal(api.readDescription(updated),'תיאור אחר');assert.equal((updated.match(/^DESCRIPTION$/gm)||[]).length,1);assert.equal(api.readDescription(api.writeDescription(updated,'')),'');
});
test('Description follows metadata, handles CRLF and safely escapes literal terminator lines',()=>{
 const original='<!-- nusach-name: "בדיקה" -->\n<!-- nusach-excluded: ["אחר"] -->\n'+createDocument();
 const value='END DESCRIPTION\n\\END DESCRIPTION\nסיום';const updated=api.writeDescription(original,value);assert(updated.startsWith('<!-- nusach-name:'));assert.equal(api.readDescription(updated),value);assert.equal(api.readDescription(updated.replaceAll('\n','\r\n')),value.replaceAll('\n','\r\n'));assert(api.headings(updated).length);assert.equal(api.readDescription('# פרק\nDESCRIPTION\nאינו מטא-דאטה\nEND DESCRIPTION\n'),'');
});
test('Nested groups parse remarks, identify duplicate names by path, and generate matching headings',()=>{
 const source='- [x] שחרית\n  REMARK "מקור\\nוהסבר"\n  - עמידה\n    - הודאה\n      REMARK "כוללת שני נוסחים"\n      - מודים\n      - מודים דרבנן\n- מנחה\n  - עמידה\n    - מודים';
 const tree=parseEntities(source),doc=createDocument(tree);assert.equal(tree[0].remark,'מקור\nוהסבר');assert(doc.includes('#### מודים\n'));assert(!doc.includes('REMARK'));
 const path=['שחרית','עמידה','הודאה','מודים'],other=['מנחה','עמידה','מודים'];let edited=replaceBody(doc,api.findPathHeading(doc,path),'תֵּֽפֶן');assert.equal(edited.slice(api.findPathHeading(edited,path).body,api.findPathHeading(edited,path).end).trim(),'תֵּֽפֶן');assert.equal(edited.slice(api.findPathHeading(edited,other).body,api.findPathHeading(edited,other).end).trim(),'');assert.equal(completeDocument(edited,tree),edited);
});
test('Root leaves and six levels are supported; malformed hierarchy and leaf remarks are rejected',()=>{
 assert.equal(createDocument(parseEntities('- יחיד')),'# יחיד\n\n');const six=Array.from({length:6},(_,i)=>'  '.repeat(i)+'- רמה '+i).join('\n');assert(createDocument(parseEntities(six)).includes('###### רמה 5'));
 for(const source of [six+'\n            - עמוק','- א\n   - ב','- א\n    - ב','- א\n  - ב\n  - ב','- א\n  REMARK "לא הורה"','- א\nREMARK "הזחה"\n  - ב','- א\n  REMARK לא מצוטט\n  - ב'])assert.throws(()=>parseEntities(source),source);
});
test('Hierarchy refresh preserves unknown and former leaf text without editing it as a parent',()=>{
 const before='# ישן\n\n## א\n\nתוכן ישן\n\n';const tree=parseEntities('- חדש\n  - קבוצה\n    - א');const after=completeDocument(before,tree);assert(after.startsWith(before));assert(api.findPathHeading(after,['חדש','קבוצה','א']));assert.equal(completeDocument(after,tree),after);
});
test('Parent prayer text is editable without changing children, including after save cleanup',()=>{
 const tree=parseEntities('- הורה\n  REMARK "הסבר"\n  - ילד\n    - נכד\n  - אחר');let doc=createDocument(tree);
 doc=replaceBody(doc,api.findPathHeading(doc,['הורה','ילד','נכד']),'נֶכֶד');
 doc=replaceBody(doc,api.findPathHeading(doc,['הורה','אחר']),'אַחֵר');
 const descendant=doc.slice(api.findPathHeading(doc,['הורה','ילד']).start);
 doc=replaceBody(doc,api.findPathHeading(doc,['הורה']),'טקסט הורה');assert.equal(doc.slice(api.findPathHeading(doc,['הורה','ילד']).start),descendant);
 doc=replaceBody(doc,api.findPathHeading(doc,['הורה','ילד']),'טקסט ילד');doc=api.trimSectionText(doc);
 for(const [path,expected] of [[['הורה'],'טקסט הורה'],[['הורה','ילד'],'טקסט ילד'],[['הורה','ילד','נכד'],'נֶכֶד'],[['הורה','אחר'],'אַחֵר']]){const h=api.findPathHeading(doc,path);assert.equal(doc.slice(h.body,h.end).trim(),expected);}
 assert.equal(completeDocument(doc,tree),doc);
});
test('Full structure is created regardless of legacy requirement checkboxes',()=>{
 const tree=parseEntities('- [ ] הורה\n  - [ ] ילד\n- [x] אחר');const doc=createDocument(tree);assert(api.findPathHeading(doc,['הורה','ילד']));assert(api.findPathHeading(completeDocument('',tree),['הורה','ילד']));assert(api.nodeSupported(doc,['הורה','ילד']));
});
test('Support toggles insert and remove only the local directive, preserving all wording',()=>{
 const tree=parseEntities('- הורה\n  - ילד');let doc=createDocument(tree);doc=replaceBody(doc,api.findPathHeading(doc,['הורה']),'טקסט הורה');doc=replaceBody(doc,api.findPathHeading(doc,['הורה','ילד']),'נִקּוּד וּתְפִלָּה');const original=doc;
 doc=api.setNodeSupported(doc,['הורה'],false);assert(api.ownUnsupported(doc,['הורה']));assert(!api.nodeSupported(doc,['הורה','ילד']));assert(!api.ownUnsupported(doc,['הורה','ילד']));assert(doc.includes('נִקּוּד וּתְפִלָּה'));assert(!doc.includes('nusach-status'));assert(!doc.includes('nusach-excluded'));assert.equal(api.setNodeSupported(doc,['הורה'],false),doc);
 doc=api.setNodeSupported(doc,['הורה'],true);assert(api.nodeSupported(doc,['הורה','ילד']));assert.equal(doc,original);
});
test('Child support choices survive parent toggles, save cleanup, and structure refresh',()=>{
 const tree=parseEntities('- הורה\n  - ילד\n  - אחר');let doc=api.setNodeSupported(createDocument(tree),['הורה','ילד'],false);doc=api.setNodeSupported(doc,['הורה'],false);doc=api.trimSectionText(completeDocument(doc,tree));doc=api.setNodeSupported(doc,['הורה'],true);assert(!api.nodeSupported(doc,['הורה','ילד']));assert(api.nodeSupported(doc,['הורה','אחר']));assert.equal(api.nodeStatus(doc,['הורה','ילד']),'לא נתמך בנוסח זה');assert.equal(api.nodeStatus(doc,['הורה','אחר']),'טרם הוזן');doc=replaceBody(doc,api.findPathHeading(doc,['הורה','אחר']),'REMARK "הסבר"');assert.equal(api.nodeStatus(doc,['הורה','אחר']),'טרם הוזן');
});
test('Legacy exclusions migrate to local markers; directive-looking text outside the prefix is ordinary text',()=>{
 const tree=parseEntities('- [ ] הורה\n  - ילד');const doc='<!-- nusach-excluded: ["הורה"] -->\n'+createDocument(tree);const prepared=api.prepareDocument(doc,tree);assert(!prepared.includes('nusach-excluded'));assert(api.ownUnsupported(prepared,['הורה']));assert(api.findPathHeading(prepared,['הורה','ילד']));assert.equal(api.prepareDocument(prepared,tree),prepared);
 const ordinary=replaceBody(createDocument(tree),api.findPathHeading(createDocument(tree),['הורה','ילד']),'טקסט\nUNSUPPORTED');assert(api.nodeSupported(ordinary,['הורה','ילד']));
});
test('Editing the header renames exactly one path in structure and open document',()=>{
 const source='- הורה\n  REMARK "תיאור"\n  - ילד\n- אחר\n  - ילד';let doc=createDocument(parseEntities(source));doc=replaceBody(doc,api.findPathHeading(doc,['הורה']),'UNSUPPORTED\nמוֹדִים');doc=replaceBody(doc,api.findPathHeading(doc,['הורה','ילד']),'תֵּֽפֶן');
 const renamed=api.renameNode(source,doc,['הורה'],'שם חדש');assert.equal(parseEntities(renamed.source)[0].name,'שם חדש');assert.equal(renamed.document,doc.replace('# הורה\n','# שם חדש\n'));assert(api.ownUnsupported(renamed.document,['שם חדש']));assert(api.findPathHeading(renamed.document,['שם חדש','ילד']));assert.deepEqual(renamed.path,['שם חדש']);assert(!renamed.source.includes('nusach-renames'));assert.equal(parseEntities(renamed.source)[0].remark,'תיאור');
});
test('Header rename rejects empty names, sibling collisions and ambiguous headings without modifying inputs',()=>{
 const source='- א\n- ב';const doc=createDocument(parseEntities(source));for(const name of ['', ' ', 'ב','שם\nאחר'])assert.throws(()=>api.renameNode(source,doc,['א'],name));assert.throws(()=>api.renameNode(source,doc+'# א\n\nכפול\n',['א'],'ג'));assert.throws(()=>api.renameNode(source,doc+'# ג\n\nקיים\n',['א'],'ג'));assert.deepEqual(api.renameNode(source,doc,['א'],'א'),{source,document:doc,path:['א']});
});
test('Header rename preserves BOM/CRLF, literal dollar names and distinguishes repeated leaf names',()=>{
 const source='\uFEFF- א\r\n  - ילד\r\n- ב\r\n  - ילד\r\n';const doc=createDocument(parseEntities(source)).replaceAll('\n','\r\n');const result=api.renameNode(source,doc,['א','ילד'],'חדש $&');assert.equal(api.childrenOf(parseEntities(result.source)[0])[0].name,'חדש $&');assert.equal(api.childrenOf(parseEntities(result.source)[1])[0].name,'ילד');assert.equal(result.document,doc.replace('## ילד\r\n',()=> '## חדש $&\r\n'));assert(result.source.startsWith('\uFEFF'));assert.equal((result.source.match(/\r\n/g)||[]).length,4);
});
