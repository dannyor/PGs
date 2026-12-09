// Desktop uses dialogs and file access implemented by the Tauri host.
// Browsers supporting File System Access can also save back to an opened file.
type WritableFile={write:(text:string)=>Promise<void>;close:()=>Promise<void>};
export type FileHandle={name:string;getFile:()=>Promise<File>;createWritable:()=>Promise<WritableFile>};
type Desktop={core:{invoke:<T>(command:string,args?:Record<string,unknown>)=>Promise<T>};event:{listen:(event:string,callback:()=>void)=>Promise<()=>void>}};
type FileWindow=Window&{__TAURI__?:Desktop;showOpenFilePicker?: (options:unknown)=>Promise<FileHandle[]>;showSaveFilePicker?:(options:unknown)=>Promise<FileHandle>};
const host=window as FileWindow;
export const desktop=host.__TAURI__;
export type OpenedFile={name:string;text:string;handle?:FileHandle;path?:string};
const filters={types:[{description:'Markdown',accept:{'text/markdown':['.md','.markdown']}}]};
export function cancelled(error:unknown){return error instanceof DOMException&&error.name==='AbortError';}
export async function pickFile(kind:'document'|'structure'='document'):Promise<OpenedFile|null>{
 if(desktop)return desktop.core.invoke<OpenedFile|null>(kind==='structure'?'open_structure':'open_document');
 if(!host.showOpenFilePicker)return null;
 const [handle]=await host.showOpenFilePicker({...filters,multiple:false});const file=await handle.getFile();return {name:file.name,text:await file.text(),handle};
}
export const hasFilePicker=!!desktop||!!host.showOpenFilePicker;
export async function writeFile(text:string,suggestedName:string,current:OpenedFile|null,saveAs:boolean,kind:'document'|'structure'='document'):Promise<{file:OpenedFile|null;download:boolean}|null>{
 if(desktop){const file=await desktop.core.invoke<OpenedFile|null>(kind==='structure'?'export_structure':'save_document',kind==='structure'?{text,suggestedName}:{text,suggestedName,saveAs});return file?{file,download:false}:null;}
 if(host.showSaveFilePicker){const handle=(!saveAs&&current?.handle)||await host.showSaveFilePicker({...filters,suggestedName});const writable=await handle.createWritable();await writable.write(text);await writable.close();return {file:{name:handle.name,text,handle},download:false};}
 const url=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=suggestedName;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return {file:null,download:true};
}
