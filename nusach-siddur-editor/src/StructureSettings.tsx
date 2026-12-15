import React,{useEffect,useRef,useState} from 'react';
import {HebrewTextEditor} from './HebrewTextEditor';
import {parseEntities,treeEntries,childrenOf} from './document';
import {hasFilePicker,pickFile,writeFile,cancelled} from './file-access';
import {defaultEntities} from './document';

export function StructureSettings({source,onApply}:{source:string;onApply:(source:string)=>void}){
 const [draft,setDraft]=useState(()=>{try{return localStorage.getItem('nusach-entities-draft')??source;}catch{return source;}}),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [origin,setOrigin]=useState(()=>localStorage.getItem('nusach-entities-origin')||(source===defaultEntities?'entities.md המובנה':'עריכה בהגדרות היישום'));
 const input=useRef<HTMLInputElement>(null),previousSource=useRef(source);
 useEffect(()=>{if(previousSource.current!==source){previousSource.current=source;setDraft(source);}},[source]);
 useEffect(()=>{try{localStorage.setItem('nusach-entities-draft',draft);}catch{}},[draft]);
 const structure=parseEntities(source),count=treeEntries(structure).filter(entry=>!childrenOf(entry.node).length).length;
 const apply=(value:string,from='עריכה בהגדרות היישום')=>{try{parseEntities(value);onApply(value);setOrigin(from);try{localStorage.setItem('nusach-entities-origin',from);}catch{}setDraft(value);setError('');setNotice('המבנה הוחל ונשמר במכשיר זה');return true;}catch(error){setError(String(error instanceof Error?error.message:error));return false;}};
 const discardDraft=()=>draft===source||window.confirm('יש שינויי מבנה שלא הוחלו. להמשיך בלעדיהם?');
 const load=async()=>{if(!discardDraft())return;setError('');if(!hasFilePicker){input.current?.click();return;}setBusy(true);try{const file=await pickFile('structure');if(file)apply(file.text,file.path||file.name);}catch(error){if(!cancelled(error))setError(String(error));}finally{setBusy(false);}};
 const saveAs=async()=>{setBusy(true);setError('');try{parseEntities(draft);const result=await writeFile(draft,'entities.md',null,true,'structure');if(result)setNotice(result.download?'נשלחה הורדת entities.md':'נשמר עותק מבנה: '+(result.file?.path||result.file?.name||'entities.md'));}catch(error){if(!cancelled(error))setError(String(error instanceof Error?error.message:error));}finally{setBusy(false);}};
 return <section className="structure-settings"><h3>מבנה הסידור · entities.md{draft!==source&&<small className="structure-unsaved"> · שינויים שטרם הוחלו</small>}</h3><p>{structure.length} פרקים · {count} רכיבים. המבנה משותף לכל קובצי הסידור במכשיר זה.</p><div className="structure-location"><span>מבנה פעיל: עותק מקומי בהגדרות היישום</span><span>מקור: <bdi dir="auto">{origin}</bdi></span></div><div className="structure-actions"><button disabled={busy} onClick={()=>void load()}>ייבוא…</button><button disabled={busy} onClick={()=>void saveAs()}>ייצוא…</button><button disabled={busy} onClick={()=>{if(discardDraft())apply(defaultEntities,'entities.md המובנה');}}>איפוס לברירת מחדל</button></div><input ref={input} hidden type="file" accept=".md,.markdown,text/markdown,text/plain" onChange={e=>{const file=e.target.files?.[0];if(file){setBusy(true);void file.text().then(text=>apply(text,file.name)).catch(error=>setError(String(error))).finally(()=>setBusy(false));}e.target.value='';}}/>
 <div className="structure-editing"><span id="entities-source-label">שני רווחים לכל רמה · הערת הורה: REMARK &quot;טקסט&quot;</span><div className="structure-source"><HebrewTextEditor plain localHistory text={draft} label="עריכת מבנה הסידור" onChange={value=>{setDraft(value);setError('');setNotice('');}} onSelect={()=>{}}/></div><div className="structure-actions"><button disabled={busy} onClick={()=>apply(draft)}>החלה ורענון התצוגה</button><button disabled={busy} onClick={()=>{setDraft(source);setError('');setNotice('');}}>ביטול השינויים</button></div></div>
 <div className="structure-feedback"><p>שינוי המבנה אינו מוחק טקסט מהסידור. רכיבים שהוסרו מהמבנה נשמרים בקובץ.</p>{error&&<p className="structure-error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}</div></section>;
}
