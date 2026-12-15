import React,{forwardRef,useImperativeHandle,useLayoutEffect,useRef} from 'react';
import {EditorState,EditorSelection} from '@codemirror/state';
import {EditorView,drawSelection,keymap} from '@codemirror/view';
import {remarkInsertion,caseInsertion} from './flow';
import {notationView} from './notation-view';
import {defaultKeymap,history,historyKeymap} from '@codemirror/commands';

export type HebrewEditorHandle={insertCase:()=>boolean;insertRemark:()=>void;insert:(text:string)=>void;wrap:(before:string,after:string)=>void;focus:()=>void;selectRange:(from:number,to:number)=>void;selectAll:()=>void};
export const HebrewTextEditor=forwardRef<HebrewEditorHandle,{text:string;label:string;plain?:boolean;localHistory?:boolean;onChange:(text:string)=>void;onSelect:(position:number,text:string)=>void}>(function HebrewTextEditor(props,ref){
 const host=useRef<HTMLDivElement>(null),view=useRef<EditorView|null>(null),callbacks=useRef(props),syncing=useRef(false);
 callbacks.current=props;
 useImperativeHandle(ref,()=>({insertCase:()=>{const editor=view.current;if(!editor)return false;const edit=caseInsertion(editor.state.doc.toString(),editor.state.selection.main.head);if(!edit)return false;editor.dispatch({changes:{from:edit.from,insert:edit.insert},selection:EditorSelection.single(edit.anchor,edit.head),scrollIntoView:true});editor.focus();return true;},insertRemark:()=>{const editor=view.current;if(!editor)return;const {from,to}=editor.state.selection.main;const edit=remarkInsertion(editor.state.doc.toString(),from,to);editor.dispatch({changes:{from:edit.from,to:edit.to,insert:edit.insert},selection:EditorSelection.single(edit.anchor,edit.head),scrollIntoView:true});editor.focus();},insert:(text)=>{const editor=view.current;if(!editor)return;const from=editor.state.selection.main.head;editor.dispatch({changes:{from,insert:text},selection:EditorSelection.single(from+text.length),scrollIntoView:true});editor.focus();},wrap:(before,after)=>{const editor=view.current;if(!editor)return;const {from,to}=editor.state.selection.main;editor.dispatch({changes:{from,to,insert:before+editor.state.sliceDoc(from,to)+after},selection:EditorSelection.single(from+before.length,to+before.length),scrollIntoView:true});editor.focus();},focus:()=>view.current?.focus(),selectRange:(from,to)=>{const editor=view.current;if(editor)editor.dispatch({selection:EditorSelection.single(from,to),scrollIntoView:true});},selectAll:()=>{const editor=view.current;if(editor){editor.focus();editor.dispatch({selection:EditorSelection.single(0,editor.state.doc.length)});}}}),[]);
 useLayoutEffect(()=>{
 const nonce=document.querySelector<HTMLMetaElement>('meta[http-equiv="Content-Security-Policy"]')?.content.match(/style-src[^;]*'nonce-([^']+)'/)?.[1]||document.querySelector<HTMLStyleElement>('style[nonce]')?.nonce||'';
 const editor=new EditorView({parent:host.current!,state:EditorState.create({doc:callbacks.current.text,extensions:[
  ...(callbacks.current.plain?[]:[notationView]),...(callbacks.current.localHistory?[history(),keymap.of(historyKeymap)]:[]),EditorView.cspNonce.of(nonce),EditorView.lineWrapping,drawSelection(),keymap.of(defaultKeymap),
  EditorView.contentAttributes.of({'aria-label':callbacks.current.label,lang:'he',dir:'rtl',spellcheck:'false'}),
  EditorView.theme({'&':{direction:'rtl',height:'100%',fontSize:'var(--editor-size,28px)',color:'var(--ink)'},'.cm-scroller':{fontFamily:'var(--editor-font)',lineHeight:'2.25',overflow:'auto'},'.cm-content':{padding:'35px 38px'},'.cm-line':{padding:'0',direction:'rtl',textAlign:'start'},'.cm-cursor':{borderLeftColor:'var(--ink)',borderLeftWidth:'2px'},'&.cm-focused':{outline:'none'},'.cm-selectionBackground, &.cm-focused .cm-selectionBackground':{backgroundColor:'var(--selected)'}}),
  EditorView.updateListener.of(update=>{if(update.docChanged&&!syncing.current)callbacks.current.onChange(update.state.doc.toString());if(update.selectionSet||update.docChanged)callbacks.current.onSelect(update.state.selection.main.head,update.state.doc.toString());})
 ]})});view.current=editor;return()=>{view.current=null;editor.destroy();};
 },[]);
 useLayoutEffect(()=>{const editor=view.current;if(!editor||editor.state.doc.toString()===props.text)return;const selection=editor.state.selection.main;syncing.current=true;try{editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:props.text},selection:EditorSelection.single(Math.min(selection.anchor,props.text.length),Math.min(selection.head,props.text.length))});}finally{syncing.current=false;}},[props.text]);
 return <div className="hebrew-editor" ref={host}/>;
});
