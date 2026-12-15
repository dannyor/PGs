import React from 'react';
import {childrenOf,nodeSupported,type Section} from './document';
export function StructureNavigation({nodes,document,selected,onSelect}:{nodes:Section[];document:string;selected:string;onSelect:(path:string[])=>void}){
 function render(items:Section[],parent:string[]=[]):React.ReactNode{return items.map(node=>{
 const path=[...parent,node.name],key=JSON.stringify(path),children=childrenOf(node),supported=nodeSupported(document,path);
 const button=<button className={(selected===key?'selected ':'')+(!supported?'unsupported-node':'')} title={supported?undefined:'לא נתמך בנוסח זה'} aria-current={selected===key?'page':undefined} onClick={()=>onSelect(path)}>{node.name}</button>;
 return children.length?<details key={key}><summary>{button}</summary><div className="nested-navigation">{render(children,path)}</div></details>:<div className="navigation-leaf" key={key}>{button}</div>;
 });}return <>{render(nodes)}</>;
}
