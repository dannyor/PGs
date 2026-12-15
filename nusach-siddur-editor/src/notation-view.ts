import {EditorView,ViewPlugin,Decoration,WidgetType,Direction,type DecorationSet} from '@codemirror/view';
import {parseFlow} from './flow';
import {textMarkers} from './notation';
import {readScriptures} from './ScriptureSettings';
class Verse extends WidgetType{
 constructor(readonly text:string){super();}
 eq(other:Verse){return this.text===other.text;}
 toDOM(){const span=document.createElement('span');span.className='scripture-resolved';span.dir='rtl';span.textContent=' ⟨'+this.text+'⟩ ';span.contentEditable='false';return span;}
}
class Remark extends WidgetType{
 constructor(readonly text:string){super();}
 eq(other:Remark){return this.text===other.text;}
 toDOM(){const details=document.createElement('details');details.className='marker-remark';details.contentEditable='false';const summary=document.createElement('summary');summary.textContent='ⓘ';summary.setAttribute('aria-label','הערה: '+this.text);const note=document.createElement('span');note.dir='rtl';note.textContent=this.text;details.append(summary,note);return details;}
}
export const notationView=ViewPlugin.fromClass(class{
 decorations:DecorationSet;
 constructor(readonly view:EditorView){this.decorations=this.build();window.addEventListener('scriptures-changed',this.refresh);}
 refresh=()=>{this.view.dispatch({});};
 update(){this.decorations=this.build();}
 build(){const scriptures=readScriptures();const ranges=[];for(const line of parseFlow(this.view.state.doc.toString()).lines){ranges.push(Decoration.line({class:'flow-line'+(line.kind==='REMARK'?' flow-remark':'')+(line.error?' flow-error':''),attributes:{title:line.error||''}}).range(line.from));const start=this.view.state.doc.lineAt(line.from).text.search(/\S/)+line.from;ranges.push(Decoration.mark({class:'flow-keyword',bidiIsolate:Direction.LTR,attributes:{dir:'ltr'}}).range(start,line.keywordEnd));}
 for(const marker of textMarkers(this.view.state.doc.toString())){
 const resolved=marker.kind==='scripture'?scriptures[marker.reference!]:undefined;
 ranges.push(Decoration.mark({class:'notation-'+marker.kind,attributes:{title:marker.kind==='invalid'?'סימון לא תקין — אין לקנן וריאנטים':marker.kind==='scripture'?(resolved?'פסוקים מהמאגר המשותף':'הפניה חסרה במאגר המשותף'):''}}).range(marker.from,marker.to));
 if(marker.remark!==undefined&&marker.kind!=='invalid')ranges.push(Decoration.widget({widget:new Remark(marker.remark),side:2}).range(marker.to));
 if(marker.kind==='scripture')ranges.push(Decoration.widget({widget:new Verse(resolved||'הפניה חסרה במאגר'),side:1}).range(marker.to));
 }return Decoration.set(ranges,true);}
 destroy(){window.removeEventListener('scriptures-changed',this.refresh);}
},{decorations:value=>value.decorations,provide:plugin=>EditorView.bidiIsolatedRanges.of(view=>view.plugin(plugin)?.decorations||Decoration.none)});
