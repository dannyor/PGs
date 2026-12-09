import React,{forwardRef,useImperativeHandle,useLayoutEffect,useRef} from 'react';
import {EditorState,EditorSelection} from '@codemirror/state';
import {EditorView,drawSelection,keymap} from '@codemirror/view';
import {defaultKeymap} from '@codemirror/commands';

export type HebrewEditorHandle={focus:()=>void;selectRange:(from:number,to:number)=>void;selectAll:()=>void};
export const HebrewTextEditor=forwardRef<HebrewEditorHandle,{text:string;label:string;onChange:(text:string)=>void;onSelect:(position:number,text:string)=>void}>(function HebrewTextEditor(props,ref){
 const host=useRef<HTMLDivElement>(null),view=useRef<EditorView|null>(null),callbacks=useRef(props),syncing=useRef(false);
 callbacks.current=props;
 useImperativeHandle(ref,()=>({focus:()=>view.current?.focus(),selectRange:(from,to)=>{const editor=view.current;if(editor)editor.dispatch({selection:EditorSelection.single(from,to),scrollIntoView:true});},selectAll:()=>{const editor=view.current;if(editor){editor.focus();editor.dispatch({selection:EditorSelection.single(0,editor.state.doc.length)});}}}),[]);
 useLayoutEffect(()=>{
 const nonce=document.querySelector<HTMLMetaElement>('meta[http-equiv="Content-Security-Policy"]')?.content.match(/style-src[^;]*'nonce-([^']+)'/)?.[1]||document.querySelector<HTMLStyleElement>('style[nonce]')?.nonce||'';
 const editor=new EditorView({parent:host.current!,state:EditorState.create({doc:callbacks.current.text,extensions:[
  EditorView.cspNonce.of(nonce),EditorView.lineWrapping,drawSelection(),keymap.of(defaultKeymap),
  EditorView.contentAttributes.of({'aria-label':callbacks.current.label,lang:'he',dir:'rtl',spellcheck:'false'}),
  EditorView.theme({'&':{direction:'rtl',height:'100%',fontSize:'var(--editor-size,28px)',color:'var(--ink)'},'.cm-scroller':{fontFamily:'var(--editor-font)',lineHeight:'2.25',overflow:'auto'},'.cm-content':{padding:'35px 38px'},'.cm-line':{padding:'0',direction:'rtl',textAlign:'start'},'.cm-cursor':{borderLeftColor:'var(--ink)',borderLeftWidth:'2px'},'&.cm-focused':{outline:'none'},'.cm-selectionBackground, &.cm-focused .cm-selectionBackground':{backgroundColor:'var(--selected)'}}),
  EditorView.updateListener.of(update=>{if(update.docChanged&&!syncing.current)callbacks.current.onChange(update.state.doc.toString());if(update.selectionSet||update.docChanged)callbacks.current.onSelect(update.state.selection.main.head,update.state.doc.toString());})
 ]})});view.current=editor;return()=>{view.current=null;editor.destroy();};
 },[]);
 useLayoutEffect(()=>{const editor=view.current;if(!editor||editor.state.doc.toString()===props.text)return;const selection=editor.state.selection.main;syncing.current=true;try{editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:props.text},selection:EditorSelection.single(Math.min(selection.anchor,props.text.length),Math.min(selection.head,props.text.length))});}finally{syncing.current=false;}},[props.text]);
 return <div className="hebrew-editor" ref={host}/>;
});
