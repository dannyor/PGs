import React,{useState} from 'react';
export function readScriptures():Record<string,string>{try{return parseScriptures(localStorage.getItem('nusach-scriptures')||'{}');}catch{return {};}}
export function parseScriptures(source:string):Record<string,string>{const value=JSON.parse(source);if(!value||typeof value!=='object'||Array.isArray(value)||Object.entries(value).some(([key,text])=>!key.trim()||typeof text!=='string'||!text.trim()))throw new Error('נדרש אובייקט JSON של הפניות וטקסטים לא ריקים.');return value;}
export function ScriptureSettings(){
 const [draft,setDraft]=useState(()=>JSON.stringify(readScriptures(),null,2)),[notice,setNotice]=useState('');
 return <details className="scripture-settings"><summary>מאגר פסוקים משותף</summary><p>מפתח: הפניה מדויקת, למשל תהילים 145:1-21. ערך: טקסט הפסוקים. המאגר משותף לנוסחים במכשיר זה ונשמר בנפרד מהם.</p><textarea aria-label="מאגר פסוקים JSON" dir="ltr" value={draft} onChange={e=>setDraft(e.target.value)} placeholder={'{"תהילים 145:1-21": "טקסט הפסוקים"}'}/><button onClick={()=>{try{localStorage.setItem('nusach-scriptures',JSON.stringify(parseScriptures(draft)));window.dispatchEvent(new Event('scriptures-changed'));setNotice('מאגר הפסוקים נשמר');}catch(error){setNotice(String(error));}}}>שמירת המאגר ורענון</button><p role="status">{notice}</p></details>;
}
