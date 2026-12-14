import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import {HebrewTextEditor,type HebrewEditorHandle} from './HebrewTextEditor';
import {desktop,hasFilePicker,pickFile,writeFile,cancelled,type OpenedFile} from './file-access';
import {parseEntities,readEntitiesPreference,createDocument,completeDocument,findHeading,replaceBody,trimSectionText,sectionIncluded,setSectionIncluded} from './document';
import {ScriptureSettings} from './ScriptureSettings';
import {StructureSettings} from './StructureSettings';

const marks=[['ָ','קמץ'],['ַ','פתח'],['ֶ','סגול'],['ֵ','צירי'],['ִ','חיריק'],['ֹ','חולם'],['ֻ','קובוץ'],['ְ','שווא'],['ֱ','חטף סגול'],['ֲ','חטף פתח'],['ֳ','חטף קמץ'],['ֽ','מתג'],['ּ','דגש / מפיק'],['ׁ','נקודת שׁין'],['ׂ','נקודת שׂין']];
const isMark=(c:string)=>/[\u0591-\u05BD\u05BF-\u05C7]/.test(c);
function targetAt(text:string,caret:number){
 let p=Math.min(caret,text.length-1);
 if(!/[א-ת]/.test(text[p]||'')) {p=caret-1;while(p>=0&&isMark(text[p]))p--;}
 if(!/[א-ת]/.test(text[p]||''))return null;
 let end=p+1;while(end<text.length&&isMark(text[end]))end++;
 return {start:p,end};
}
function ElementEditor({text,onChange,title,section,editorRef}:{text:string,onChange:(s:string)=>void,title:string,section:string,editorRef:React.RefObject<HebrewEditorHandle|null>}){
 const ref=editorRef;const [target,setTarget]=useState<{start:number,end:number}|null>(()=>targetAt(text,0));
 const select=(position:number,currentText:string)=>setTarget(targetAt(currentText,position));
 const apply=(mark:string)=>{
 if(!target)return;
 const original=text.slice(target.start,target.end);let existing=original.slice(1);
 // Vowels replace vowels; dagesh and shin/sin dots are separate properties.
 const group=mark==='ֽ'?/[\u05BD]/g:mark==='ּ'?/[\u05BC]/g:mark==='ׁ'||mark==='ׂ'?/[\u05C1\u05C2]/g:/[\u05B0-\u05BB\u05C7]/g;
 existing=mark?existing.replace(group,''):existing.replace(/[\u05B0-\u05BD\u05C1\u05C2\u05C7]/g,'');
 const replacement=(original[0]+existing+(original.includes(mark)&&mark?'':mark)).normalize('NFC');
 onChange(text.slice(0,target.start)+replacement+text.slice(target.end));
 requestAnimationFrame(()=>{ref.current?.focus();ref.current?.selectRange(target.start,target.start+replacement.length);setTarget({start:target.start,end:target.start+replacement.length});});
 };
 const markButton=([mark,name]:string[])=>{const active=!!target&&text.slice(target.start,target.end).includes(mark);return <button key={mark} type="button" className={active?'current-mark':''} aria-label={name} aria-pressed={active} title={name} disabled={!target} onMouseDown={e=>e.preventDefault()} onClick={()=>apply(mark)}><span aria-hidden="true">{(target?text[target.start]:'א')+mark}</span></button>;};
 const companion=(mark:string)=>['ֽ','ּ','ׁ','ׂ'].includes(mark);
 return <section className="paper"><div className="paper-heading"><div><span className="eyebrow">{section}</span><h2>{title}</h2></div><span className="tag">עריכת רכיב</span></div>
 <div className="toolbar"><button aria-label="סימון וריאנט מסוג ראשון" onClick={()=>ref.current?.wrap('[',']')}>[ ]</button><button aria-label="סימון וריאנט מסוג שני" onClick={()=>ref.current?.wrap('[[',']]')}>[[ ]]</button><button aria-label="הוספת הפניה למקרא" onClick={()=>ref.current?.wrap('{{scripture: ','}}')}>מקרא</button><span className="separator"/><span className="hint">בחרו אות בטקסט כדי לערוך את הניקוד שלה</span></div>
 <div className="editing"><aside className="niqqud-ruler" aria-label="ניקוד האות במיקום הסמן">{marks.filter(([mark])=>!companion(mark)).map(markButton)}<button type="button" title="הסרת ניקוד מהאות" aria-label="הסרת ניקוד מהאות" disabled={!target} onMouseDown={e=>e.preventDefault()} onClick={()=>apply('')}>×</button></aside><HebrewTextEditor ref={ref} text={text} label={"טקסט "+title} onChange={onChange} onSelect={select}/>
 </div><aside className="niqqud-ruler niqqud-ruler-bottom" aria-label="סימנים מצטרפים לניקוד">{marks.filter(([mark])=>companion(mark)).map(markButton)}</aside><footer><span>{text.trim()?text.trim().split(/\s+/).length:0} מילים</span><span>עברית · UTF-8</span></footer></section>
}
const editorFonts = {'stam': '"Stam Sefarad Niqqud", Arial, sans-serif', 'sans': 'Arial, sans-serif'};
type EditorFont = keyof typeof editorFonts;
type Theme = 'system' | 'light' | 'dark' | 'charcoal';
// File metadata and import/export contract: see docs/file-format.md.
const namePattern = /^<!-- nusach-name: (.*) -->\r?\n/;
function App(){
 const [activeTab,setActiveTab]=useState<'document'|'structure'>('document');
 const editorRef=useRef<HebrewEditorHandle|null>(null);
 const [entitiesSource,setEntitiesSource]=useState(readEntitiesPreference);
 const sections=parseEntities(entitiesSource);
 const [name,setName]=useState('הנוסח שלי');
 const [document,setDocument]=useState(()=>createDocument(sections));
 const [selected,setSelected]=useState({section:sections[0].name,element:sections[0].elements[0]});
 const [opened,setOpened]=useState(sections[0].name);
 const heading=findHeading(document,selected.section,selected.element);
 const text=(heading?document.slice(heading.body,heading.end):'').replace(/^\r?\n/,'').replace(/\r?\n\r?\n$/,'');
 const [currentFile,setCurrentFile]=useState<OpenedFile|null>(null);
 const [hasDocument,setHasDocument]=useState(false),[busy,setBusy]=useState(false),[sidebar,setSidebar]=useState(true);
 const [savedSnapshot,setSavedSnapshot]=useState({document,name});
 const dirty=hasDocument&&(document!==savedSnapshot.document||name!==savedSnapshot.name);
 const filename=currentFile?.name||name+'.md';
 const history=useRef<{document:string;section:string;element:string}[]>([]),future=useRef<typeof history.current>([]);
 const [editRevision,refreshHistory]=useState(0);
 const busyRef=useRef(false);
 const [confirming,setConfirming]=useState(false),[help,setHelp]=useState(false);
 const decision=useRef<((choice:'save'|'discard'|'cancel')=>void)|null>(null);
 const confirmDialog=useRef<HTMLDialogElement>(null),helpDialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(confirming)confirmDialog.current?.showModal();else confirmDialog.current?.close();},[confirming]);
 useEffect(()=>{if(help)helpDialog.current?.showModal();else helpDialog.current?.close();},[help]);
 useEffect(()=>{const title=hasDocument?(dirty?'● ':'')+filename+' — עורך נוסחי התפילה':'עורך נוסחי התפילה';window.document.title=title;if(desktop)void desktop.core.invoke('set_title',{title}).catch(()=>{});},[filename,dirty,hasDocument]);
 const editText=(value:string)=>{history.current.push({document,...selected});future.current=[];setDocument(previous=>{const ready=heading?previous:setSectionIncluded(previous,sections.find(s=>s.name===selected.section)!,true);return replaceBody(ready,findHeading(ready,selected.section,selected.element)!,value);});setMessage('');};
 const undo=(redo=false)=>{const from=redo?future.current:history.current,to=redo?history.current:future.current;const item=from.pop();if(!item)return;to.push({document,...selected});setDocument(item.document);setSelected({section:item.section,element:item.element});setOpened(item.section);setMessage('');requestAnimationFrame(()=>editorRef.current?.focus());};
 const [message,setMessage]=useState(''),[settings,setSettings]=useState(false);
 const [theme,setTheme]=useState<Theme>(()=>{const saved=localStorage.getItem('nusach-theme');return ['system','light','dark','charcoal'].includes(saved||'')?saved as Theme:'system';});
 const [font,setFont]=useState<EditorFont>(()=>{const saved=localStorage.getItem('nusach-font');return localStorage.getItem('nusach-arial-font-activated')&&saved&&Object.hasOwn(editorFonts,saved)?saved as EditorFont:'sans';});
 const [fontSize,setFontSize]=useState(()=>{const saved=Number(localStorage.getItem('nusach-font-size'));return [18,20,24,28,32,36,40,48,56,64].includes(saved)?saved:28;});
 useEffect(()=>{const root=window.document.documentElement;root.style.setProperty('--editor-font',editorFonts[font]);root.style.setProperty('--editor-size',fontSize+'px');localStorage.setItem('nusach-font',font);localStorage.setItem('nusach-arial-font-activated','1');localStorage.setItem('nusach-font-size',String(fontSize));},[font,fontSize]);
 const fileInput=useRef<HTMLInputElement>(null),dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{window.document.documentElement.dataset.theme=theme;localStorage.setItem('nusach-theme',theme);},[theme]);
 useEffect(()=>{if(settings)dialog.current?.showModal();else dialog.current?.close();},[settings]);
 useEffect(()=>{const warn=(event:BeforeUnloadEvent)=>{if(dirty){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 const decide=(choice:'save'|'discard'|'cancel')=>{setConfirming(false);decision.current?.(choice);decision.current=null;};
 const saveFile=async(saveAs=false):Promise<boolean>=>{
 try{
 const metadata=JSON.stringify(name).replace(/</g,'\\u003c');
 const cleaned=trimSectionText(document);
 const result=await writeFile('<!-- nusach-name: '+metadata+' -->\n'+cleaned,name+'.md',currentFile,saveAs);
 if(!result)return false;
 if(result.file)setCurrentFile(result.file);
 if(!result.download){setDocument(cleaned);setSavedSnapshot({document:cleaned,name});}setMessage(result.download?'נשלחה הורדת עותק Markdown · יש לוודא שהקובץ נשמר':'הקובץ נשמר');
 // A download cannot confirm a successful disk write, so it cannot authorize discarding edits.
 return !result.download;
 }catch(error){if(!cancelled(error))setMessage('השמירה נכשלה: '+String(error));return false;}
 };
 const canReplace=async()=>{if(!dirty)return true;const choice=await new Promise<'save'|'discard'|'cancel'>(resolve=>{decision.current=resolve;setConfirming(true);});return choice==='discard'||(choice==='save'&&await saveFile());};
 const run=async(action:()=>Promise<void>)=>{if(busyRef.current)return;busyRef.current=true;setBusy(true);try{await action();}catch(error){if(!cancelled(error))setMessage(String(error));}finally{busyRef.current=false;setBusy(false);}};
 const resetHistory=()=>{history.current=[];future.current=[];};
 const newFile=()=>run(async()=>{if(!await canReplace())return;const next=createDocument(sections);setDocument(next);setSelected({section:sections[0].name,element:sections[0].elements[0]});setOpened(sections[0].name);setName('נוסח חדש');setSavedSnapshot({document:next,name:'נוסח חדש'});setCurrentFile(null);setHasDocument(true);setActiveTab('document');resetHistory();if(desktop)await desktop.core.invoke('reset_document');setMessage('נפתח קובץ חדש');});
 const loadFile=(file:OpenedFile)=>{const raw=file.text.replace(/^\uFEFF/,'');const body=completeDocument(raw.replace(namePattern,''),sections);const title=file.name.replace(/\.(md|markdown)$/i,'');setDocument(body);setSelected({section:sections[0].name,element:sections[0].elements[0]});setOpened(sections[0].name);setName(title);setSavedSnapshot({document:body,name:title});setCurrentFile(file);setHasDocument(true);setActiveTab('document');resetHistory();refreshHistory(n=>n+1);setMessage('הקובץ נפתח');};
 const openFile=()=>run(async()=>{if(!await canReplace())return;if(hasFilePicker){const file=await pickFile();if(file)loadFile(file);}else fileInput.current?.click();});
 const closeFile=(quit=false)=>run(async()=>{if(!await canReplace())return;if(quit&&desktop){await desktop.core.invoke('quit_app');return;}setHasDocument(false);setCurrentFile(null);resetHistory();if(desktop)await desktop.core.invoke('reset_document');setMessage('הקובץ נסגר');});
 const commands=useRef({newFile,openFile,closeFile,saveFile,undo,busy,hasDocument,settings,confirming,help});
 commands.current={newFile,openFile,closeFile,saveFile,undo,busy,hasDocument,settings,confirming,help};
 useEffect(()=>{
 const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')window.document.querySelectorAll('.menubar details[open]').forEach(menu=>menu.removeAttribute('open'));if(!(e.metaKey||e.ctrlKey))return;const c=commands.current;if(c.busy||c.settings||c.confirming||c.help)return;const code=e.code;
 if(code==='KeyN'){e.preventDefault();void c.newFile();}else if(code==='KeyO'){e.preventDefault();void c.openFile();}else if(code==='KeyS'&&c.hasDocument){e.preventDefault();void run(()=>c.saveFile(e.shiftKey).then(()=>{}));}else if(code==='KeyW'&&c.hasDocument){e.preventDefault();void c.closeFile();}else if((code==='KeyZ'||code==='KeyY')&&e.target instanceof Element&&!!e.target.closest('.cm-content')){e.preventDefault();c.undo(e.shiftKey||code==='KeyY');}};
 const dismissMenus=(event:PointerEvent)=>{if(event.target instanceof Element&&!event.target.closest('.menubar'))window.document.querySelectorAll('.menubar details[open]').forEach(menu=>menu.removeAttribute('open'));};
 window.addEventListener('pointerdown',dismissMenus);
 window.addEventListener('keydown',onKey);
 const listening=desktop?.event.listen('request-close',()=>{void commands.current.closeFile(true);});
 return()=>{window.removeEventListener('keydown',onKey);window.removeEventListener('pointerdown',dismissMenus);void listening?.then(stop=>stop());};
 },[]);
 const applyEntities=(source:string)=>{
 if(source===entitiesSource)return;
 const nextSections=parseEntities(source);
 // Persist first: a storage failure must leave the current structure and text untouched.
 localStorage.setItem('nusach-entities',source);
 const nextDocument=completeDocument(document,nextSections);
 setEntitiesSource(source);setDocument(nextDocument);
 const valid=nextSections.some(group=>group.name===selected.section&&group.elements.includes(selected.element));
 if(!valid){setSelected({section:nextSections[0].name,element:nextSections[0].elements[0]});setOpened(nextSections[0].name);}
 resetHistory();refreshHistory(n=>n+1);setMessage('מבנה הסידור עודכן · כל הטקסט הקיים נשמר');
 };
 const menuAction=(event:React.MouseEvent,action:()=>void)=>{event.currentTarget.closest('details')?.removeAttribute('open');action();};
 return <><header className="app-header"><div className="menubar" aria-label="תפריט ראשי">
 <details name="app-menu"><summary>קובץ</summary><div className="menu-panel"><button disabled={busy} onClick={e=>menuAction(e,()=>void newFile())}>חדש <kbd>⌘N</kbd></button><button disabled={busy} onClick={e=>menuAction(e,()=>void openFile())}>פתיחה… <kbd>⌘O</kbd></button><hr/><button disabled={busy||!hasDocument} onClick={e=>menuAction(e,()=>void run(()=>saveFile().then(()=>{})))}>שמירה <kbd>⌘S</kbd></button><button disabled={busy||!hasDocument} onClick={e=>menuAction(e,()=>void run(()=>saveFile(true).then(()=>{})))}>שמירה בשם… <kbd>⇧⌘S</kbd></button><hr/><button disabled={busy||!hasDocument} onClick={e=>menuAction(e,()=>void closeFile())}>סגירת קובץ <kbd>⌘W</kbd></button>{desktop&&<button disabled={busy} onClick={e=>menuAction(e,()=>void closeFile(true))}>יציאה</button>}</div></details>
 <details name="app-menu"><summary>עריכה</summary><div className="menu-panel"><button disabled={busy||!hasDocument||!history.current.length} onClick={e=>menuAction(e,()=>undo())}>ביטול <kbd>⌘Z</kbd></button><button disabled={busy||!hasDocument||!future.current.length} onClick={e=>menuAction(e,()=>undo(true))}>ביצוע חוזר <kbd>⇧⌘Z</kbd></button><hr/><button disabled={!hasDocument||busy} onClick={e=>menuAction(e,()=>{editorRef.current?.selectAll();})}>בחירת כל הטקסט</button></div></details>
 <details name="app-menu"><summary>תצוגה</summary><div className="menu-panel"><button onClick={e=>menuAction(e,()=>setSidebar(!sidebar))}>{sidebar?'הסתרת':'הצגת'} מבנה הסידור</button><button onClick={e=>menuAction(e,()=>setSettings(true))}>הגדרות…</button></div></details><button onClick={()=>setHelp(true)}>עזרה</button></div>
 <input ref={fileInput} type="file" accept=".md,.markdown,text/markdown,text/plain" hidden onChange={e=>{const file=e.target.files?.[0];if(file)void run(async()=>loadFile({name:file.name,text:await file.text()}));e.target.value='';}}/></header>
 <main inert={busy} className={sidebar?'':'no-sidebar'}><div className="editor-tabs" role="tablist" aria-label="עורכי הסידור" onKeyDown={event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const next=event.key==='Home'?'document':event.key==='End'?'structure':activeTab==='document'?'structure':'document';setActiveTab(next);window.document.getElementById('tab-'+next)?.focus();}}><button id="tab-document" role="tab" aria-selected={activeTab==='document'} aria-controls="panel-document" tabIndex={activeTab==='document'?0:-1} onClick={()=>setActiveTab('document')}>עריכה</button><button id="tab-structure" role="tab" aria-selected={activeTab==='structure'} aria-controls="panel-structure" tabIndex={activeTab==='structure'?0:-1} onClick={()=>setActiveTab('structure')}>מבנה הסידור</button></div><section id="panel-document" role="tabpanel" aria-labelledby="tab-document" className="editor-panel" hidden={activeTab!=='document'}>{hasDocument?<><div className="document-title"><label htmlFor="nusach-name">שם הנוסח:</label><input id="nusach-name" value={name} onChange={e=>{setName(e.target.value);setMessage('');}}/></div><div className="workspace"><aside className="element-navigation"><nav aria-label="מבנה הסידור"><h3>מבנה הסידור</h3>{sections.map(group=><details key={group.name} open={opened===group.name} onToggle={e=>{if(e.currentTarget.open)setOpened(group.name);}}><summary>{group.name}{group.mandatory===false&&<input aria-label={'הכללת '+group.name} type="checkbox" checked={sectionIncluded(document,group)} onClick={e=>e.stopPropagation()} onChange={e=>{history.current.push({document,...selected});future.current=[];setDocument(setSectionIncluded(document,group,e.target.checked));}}/>}</summary>{sectionIncluded(document,group)&&group.elements.map(element=><button key={element} className={selected.section===group.name&&selected.element===element?'selected':''} aria-current={selected.section===group.name&&selected.element===element?'page':undefined} onClick={()=>setSelected({section:group.name,element})}>{element}</button>)}</details>)}</nav></aside><div>{sectionIncluded(document,sections.find(s=>s.name===selected.section)!)?<ElementEditor editorRef={editorRef} key={selected.section+'/'+selected.element+'/'+editRevision} section={selected.section} title={selected.element} text={text} onChange={editText}/>:<p className="excluded-notice">הפרק אינו כלול בנוסח זה. סמנו אותו במבנה הסידור כדי לערוך אותו.</p>}</div></div></>:<div className="empty-editor"><h1>עורך נוסחי התפילה</h1><p>פתחו קובץ Markdown או התחילו נוסח חדש.</p><button onClick={()=>void newFile()}>קובץ חדש</button><button onClick={()=>void openFile()}>פתיחת קובץ…</button></div>}</section><section id="panel-structure" role="tabpanel" aria-labelledby="tab-structure" className="editor-panel structure-panel" hidden={activeTab!=='structure'}><StructureSettings source={entitiesSource} onApply={applyEntities}/></section></main>
 <div className="statusbar"><span role="status">{busy?'ממתין…':message||(dirty?'שינויים שלא נשמרו':hasDocument?'ללא שינויים':'אין קובץ פתוח')}</span><span>{hasDocument?selected.element+' · '+(text.trim()?text.trim().split(/\s+/).length:0)+' מילים · ':''}UTF-8 · Markdown</span>{hasDocument&&<div className="document-path"><span>מיקום הקובץ:</span>{currentFile?.path?<bdi dir="ltr" title={currentFile.path}>{currentFile.path}</bdi>:<span>{currentFile?'המיקום המלא אינו זמין בדפדפן — '+currentFile.name:'טרם נשמר — אין מיקום קובץ'}</span>}</div>}</div>
 <dialog ref={confirmDialog} className="settings-dialog" onCancel={e=>{e.preventDefault();decide('cancel');}}><h2>לשמור את השינויים?</h2><p>יש שינויים שלא נשמרו בקובץ {filename}.</p><div className="confirm-actions"><button onClick={()=>decide('save')}>שמירה</button><button onClick={()=>decide('discard')}>ללא שמירה</button><button autoFocus onClick={()=>decide('cancel')}>ביטול</button></div></dialog>
 <dialog ref={helpDialog} className="settings-dialog" onCancel={()=>setHelp(false)}><h2>עזרה</h2><p>בחרו רכיב במבנה הסידור וערכו את הטקסט שלו. להוספת ניקוד, מקמו את הסמן באות ובחרו סימן בסרגל הניקוד מימין.</p><p>⌘/Ctrl + N: חדש · O: פתיחה · S: שמירה · Shift + S: שמירה בשם · Z: ביטול · Shift + Z: ביצוע חוזר.</p><p>{desktop?'שמירה מעדכנת את הקובץ הפתוח.':'בדפדפן ללא תמיכה בגישה לקבצים, שמירה מורידה עותק. להחלפת קובץ לאחר הורדה, בחרו ללא שמירה לאחר שווידאתם שהעותק נשמר.'}</p><button className="done" onClick={()=>setHelp(false)}>סגירה</button></dialog>
 <dialog ref={dialog} className="settings-dialog" onCancel={()=>setSettings(false)} onClick={e=>{if(e.target===dialog.current)setSettings(false);}}><div className="settings-heading"><h2>הגדרות</h2><button aria-label="סגירת הגדרות" onClick={()=>setSettings(false)}>×</button></div><label htmlFor="theme">ערכת נושא</label><select id="theme" value={theme} onChange={e=>setTheme(e.target.value as Theme)}><option value="system">מערכת · System</option><option value="light">בהיר · Light</option><option value="dark">כהה · Dark</option><option value="charcoal">פחם · Charcoal</option></select><p>הבחירה נשמרת במכשיר זה. מצב מערכת עוקב אחר הגדרות המכשיר.</p><div className="font-settings"><h3>תצוגת טקסט התפילה</h3><label htmlFor="editor-font">גופן</label><select id="editor-font" value={font} onChange={e=>setFont(e.target.value as EditorFont)}><option value="stam">סת״ם ספרד עם ניקוד</option><option value="sans">Arial</option></select><label htmlFor="editor-size">גודל גופן (px)</label><select id="editor-size" value={fontSize} onChange={e=>setFontSize(Number(e.target.value))}>{[18,20,24,28,32,36,40,48,56,64].map(size=><option key={size} value={size}>{size}</option>)}</select><div className="font-preview" aria-label="תצוגה מקדימה">בְּרֵאשִׁית · שָּׁלוֹם · אַל־תֵּֽפֶן</div><p>הגופן והגודל נשמרים במכשיר זה ומשפיעים על תצוגת הטקסט בלבד.</p></div><ScriptureSettings/><button className="done" onClick={()=>setSettings(false)}>סיום</button></dialog></>;
}
createRoot(document.getElementById('root')!).render(<App/>);
