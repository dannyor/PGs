import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

const source=ts.transpileModule(fs.readFileSync(new URL('../src/file-access.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function adapter(host){const exports={};new Function('window','exports',source)(host,exports);return exports;}
function fileHandle(name){const writes=[];return {name,writes,getFile:async()=>({name,text:async()=>'שלום'}),createWritable:async()=>({write:async text=>writes.push(text),close:async()=>writes.push('closed')})};}
test('Open returns the chosen file and its writable handle',async()=>{
 const handle=fileHandle('ספרד.md');const api=adapter({showOpenFilePicker:async()=>[handle]});
 const opened=await api.pickFile();assert.equal(opened.name,'ספרד.md');assert.equal(opened.text,'שלום');assert.equal(opened.handle,handle);
});
test('Save writes back to the opened handle without asking for a different file',async()=>{
 const handle=fileHandle('מקורי.md');const api=adapter({showSaveFilePicker:async()=>{throw new Error('must not open Save As');}});
 const result=await api.writeFile('חדש','שם אחר.md',{handle},false);assert.deepEqual(handle.writes,['חדש','closed']);assert.equal(result.file.name,'מקורי.md');assert.equal(result.download,false);
});
test('Save As uses the suggested name and leaves the original file untouched',async()=>{
 const original=fileHandle('מקורי.md'),copy=fileHandle('עותק.md');let suggested;
 const api=adapter({showSaveFilePicker:async options=>{suggested=options.suggestedName;return copy;}});
 const result=await api.writeFile('חדש','שם נוסח.md',{handle:original},true);assert.equal(suggested,'שם נוסח.md');assert.deepEqual(original.writes,[]);assert.deepEqual(copy.writes,['חדש','closed']);assert.equal(result.file.handle,copy);
});
test('Cancel is propagated without writing',async()=>{
 const error=new DOMException('Cancelled','AbortError');const api=adapter({showSaveFilePicker:async()=>{throw error;}});await assert.rejects(api.writeFile('טקסט','שם.md',null,true),error);assert(api.cancelled(error));
});
test('Write failures do not report a successful save',async()=>{
 const api=adapter({showSaveFilePicker:async()=>({name:'x.md',createWritable:async()=>{throw new Error('permission denied');}})});await assert.rejects(api.writeFile('x','x.md',null,false),/permission denied/);
});
test('Desktop file operations delegate to the host; cancelled Save As returns null',async()=>{
 const calls=[];const api=adapter({__TAURI__:{core:{invoke:async(command,args)=>{calls.push({command,args});return null;}}}});
 assert.equal(await api.pickFile(),null);assert.equal(await api.writeFile('טקסט','שם.md',null,true),null);assert.deepEqual(calls,[{command:'open_document',args:undefined},{command:'save_document',args:{text:'טקסט',suggestedName:'שם.md',saveAs:true}}]);
});
test('Structure dialogs cannot replace the opened siddur file target',async()=>{
 const calls=[];const api=adapter({__TAURI__:{core:{invoke:async(command,args)=>{calls.push({command,args});return null;}}}});
 await api.pickFile('structure');await api.writeFile('- פרק\n  - רכיב\n','entities.md',null,true,'structure');await api.writeFile('סידור','נוסח.md',null,false);
 assert.deepEqual(calls.map(c=>c.command),['open_structure','export_structure','save_document']);assert.deepEqual(calls[1].args,{text:'- פרק\n  - רכיב\n',suggestedName:'entities.md'});
});
