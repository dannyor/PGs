// Markdown parsing and document updates: see docs/file-format.md (draft contract).
import defaultEntities from '../entities.md?raw';
export {defaultEntities};
export type Section = {name:string; elements:string[]; children?:Section[];remark?:string;line?:number};
export function childrenOf(node:Section):Section[]{return node.children??node.elements.map(name=>({name,elements:[]}));}
export type TreeEntry={node:Section;path:string[];depth:number};
export function treeEntries(nodes:Section[],parent:string[]=[]):TreeEntry[]{return nodes.flatMap(node=>{const path=[...parent,node.name];return [{node,path,depth:path.length},...treeEntries(childrenOf(node),path)];});}
export function renameNode(source:string,markdown:string,path:string[],name:string){
 name=name.trim();if(!name||/[\r\n]/.test(name)||/^\[[xX ]\] /.test(name))throw new Error('נדרש שם תקין בשורה אחת');
 const entries=treeEntries(parseEntities(source)),entry=entries.find(e=>JSON.stringify(e.path)===JSON.stringify(path));if(!entry)throw new Error('הרכיב אינו קיים');
 if(name===entry.node.name)return {source,document:markdown,path};
 const nextPath=[...path.slice(0,-1),name];if(entries.some(e=>JSON.stringify(e.path)===JSON.stringify(nextPath)))throw new Error('קיים רכיב אחר באותה קבוצה עם שם זה');
 const stack:string[]=[],matches:Heading[]=[];let destinationExists=false;
 for(const heading of headings(markdown)){stack.length=heading.level-1;stack.push(heading.name);if(JSON.stringify(stack)===JSON.stringify(path))matches.push(heading);if(JSON.stringify(stack)===JSON.stringify(nextPath))destinationExists=true;}
 if(matches.length!==1||destinationExists)throw new Error('לא ניתן לשנות שם: כותרת חסרה, כפולה או שם יעד שכבר קיים במסמך');
 const lines=source.split('\n');lines[entry.node.line!]=lines[entry.node.line!].replace(/^(\uFEFF? *- (?:\[[xX ]\] )?).*?(\r?)$/,(_,prefix,ending)=>prefix+name+ending);const nextSource=lines.join('\n');parseEntities(nextSource);
 const heading=matches[0],ending=/\r?\n$/.exec(markdown.slice(heading.start,heading.body))?.[0]||'';
 return {source:nextSource,document:markdown.slice(0,heading.start)+'#'.repeat(heading.level)+' '+name+ending+markdown.slice(heading.body),path:nextPath};
}
export function parseEntities(source:string):Section[]{
 const roots:Section[]=[],stack:Section[]=[];let previous:Section|undefined,previousDepth=0;
 for(const [index,line] of source.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
 if(!line.trim()||/^#{1,6} /.test(line)||/^<!-- nusach-renames: .* -->[ \t]*\r?$/.test(line))continue;
 const remark=/^( *)REMARK (.+)$/.exec(line);
 if(remark){try{if(!previous||remark[1].length!==(previousDepth+1)*2||previous.remark!==undefined)throw Error();const value=JSON.parse(remark[2]);if(typeof value!=='string')throw Error();previous.remark=value;}catch{throw new Error(`REMARK לא תקין בשורה ${index+1}`);}continue;}
 const match=/^( *)- (?:\[([xX ])\] )?(\S.*?)\s*$/.exec(line);
 if(!match||match[1].length%2)throw new Error(`הזחה לא תקינה בשורה ${index+1}; השתמשו בשני רווחים לכל רמה.`);
 const depth=match[1].length/2;
 if(depth>stack.length||depth>=6)throw new Error(`רמת קינון לא תקינה בשורה ${index+1}; עד שש רמות, ללא דילוגים.`);
 const siblings=depth?stack[depth-1].children!:roots;
 if(siblings.some(node=>node.name===match[3]))throw new Error(`שם כפול באותה קבוצה בשורה ${index+1}`);
 const node:Section={name:match[3],children:[],elements:[],line:index};siblings.push(node);
 if(depth)stack[depth-1].elements.push(node.name);
 stack[depth]=node;stack.length=depth+1;previous=node;previousDepth=depth;
 }
 if(!roots.length)throw new Error('נדרש לפחות רכיב אחד.');
 for(const {node} of treeEntries(roots))if(node.remark!==undefined&&!childrenOf(node).length)throw new Error('REMARK במבנה מותר בקבוצות הורה בלבד.');
 return roots;
}
export const defaultSections=parseEntities(defaultEntities);
export function readEntitiesPreference(){
 try{const source=localStorage.getItem('nusach-entities')||defaultEntities;parseEntities(source);return source;}catch{return defaultEntities;}
}
function descriptionBlock(markdown:string){
 const match=/^DESCRIPTION\r?\n([\s\S]*?)^END DESCRIPTION[ \t]*(?:\r?\n|$)/m.exec(markdown);
 if(!match||markdown.slice(0,match.index).replace(/<!--[\s\S]*?-->/g,'').trim())return undefined;
 return match;
}
export function readDescription(markdown:string){return descriptionBlock(markdown)?.[1].replace(/\r?\n$/,'').replace(/^\\(?=\\*END DESCRIPTION[ \t]*$)/gm,'')||'';}
export function writeDescription(markdown:string,value:string){
 const escaped=value.replace(/^(\\*)END DESCRIPTION([ \t]*)$/gm,'\\$1END DESCRIPTION$2');
 const block=descriptionBlock(markdown),serialized='DESCRIPTION\n'+escaped+'\nEND DESCRIPTION\n';
 if(block)return markdown.slice(0,block.index)+serialized+markdown.slice(block.index+block[0].length);
 const prefix=/^(?:\s*<!--[\s\S]*?-->\s*)*/.exec(markdown)?.[0]||'';
 return prefix+serialized+'\n'+markdown.slice(prefix.length);
}
export type Heading={name:string;level:number;start:number;body:number;end:number};
export function headings(markdown:string):Heading[]{
 const result:Heading[]=[];let offset=0,fence='';const description=descriptionBlock(markdown);
 for(const line of markdown.split(/(?<=\n)/)){
 if(description&&offset>=description.index&&offset<description.index+description[0].length){offset+=line.length;continue;}
 const marker=/^ {0,3}(`{3,}|~{3,})/.exec(line);
 if(marker){if(!fence)fence=marker[1];else if(marker[1][0]===fence[0]&&marker[1].length>=fence.length)fence='';}
 else if(!fence){const match=/^(#{1,6})[ \t]+(.+?)[ \t]*\r?\n?$/.exec(line);if(match)result.push({name:match[2],level:match[1].length,start:offset,body:offset+line.length,end:markdown.length});}
 offset+=line.length;
 }
 result.forEach((heading,index)=>{heading.end=result[index+1]?.start??markdown.length;});return result;
}
export function findHeading(markdown:string,section:string,element?:string){
 const all=headings(markdown),index=all.findIndex(h=>h.name===section);if(index<0)return;
 if(!element)return all[index];
 for(let i=index+1;i<all.length&&all[i].level>all[index].level;i++)if(all[i].name===element)return all[i];
}
export function findPathHeading(markdown:string,path:string[]){
 const all=headings(markdown);let from=0,to=markdown.length,found:Heading|undefined;
 for(let depth=0;depth<path.length;depth++){
 found=all.find(h=>h.start>=from&&h.start<to&&h.level===depth+1&&h.name===path[depth]);if(!found)return;
 const next=all.find(h=>h.start>found!.start&&h.level<=found!.level);from=found.body;to=next?.start??markdown.length;
 }
 return found;
}
function renderNode(node:Section,depth:number):string{return '#'.repeat(depth)+' '+node.name+'\n\n'+childrenOf(node).map(child=>renderNode(child,depth+1)).join('');}
export function createDocument(sections:Section[]=defaultSections){return sections.map(node=>renderNode(node,1)).join('');}
// Complete the hierarchy without deleting unknown headings or old prayer wording.
export function completeDocument(markdown:string,sections:Section[]=defaultSections){
 let result=markdown.endsWith('\n')?markdown:markdown+'\n';
 function complete(nodes:Section[],parent:string[]){for(const node of nodes){
 const path=[...parent,node.name];let heading=findPathHeading(result,path);

 if(!heading){
 const group=parent.length?findPathHeading(result,parent):undefined;
 const next=group?headings(result).find(h=>h.start>group.start&&h.level<=group.level):undefined;
 const end=next?.start??result.length;
 result=result.slice(0,end)+'\n'+'#'.repeat(path.length)+' '+node.name+'\n\n'+result.slice(end);
 }
 complete(childrenOf(node),path);
 }}complete(sections,[]);return result;
}
export function ownUnsupported(markdown:string,path:string[]){const heading=findPathHeading(markdown,path);return !!heading&&/^\s*UNSUPPORTED[ \t]*(?:\r?\n|$)/.test(markdown.slice(heading.body,heading.end));}
export function nodeSupported(markdown:string,path:string[]){return !path.some((_,index)=>ownUnsupported(markdown,path.slice(0,index+1)));}
export function setNodeSupported(markdown:string,path:string[],supported:boolean){
 const heading=findPathHeading(markdown,path);if(!heading)return markdown;
 const body=markdown.slice(heading.body,heading.end),marked=ownUnsupported(markdown,path);
 if(marked===!supported)return markdown;
 const prefix=/^\s*/.exec(body)?.[0]||'';
 const next=supported?body.replace(/^(\s*?)UNSUPPORTED[ \t]*(?:\r?\n|$)/,'$1'):prefix+'UNSUPPORTED\n'+body.slice(prefix.length);
 return markdown.slice(0,heading.body)+next+markdown.slice(heading.end);
}
export function nodeStatus(markdown:string,path:string[]){
 if(!nodeSupported(markdown,path))return 'לא נתמך בנוסח זה';
 const heading=findPathHeading(markdown,path);if(!heading)return 'טרם הוזן';
 const text=markdown.slice(heading.body,heading.end).split(/\r?\n/).filter(line=>!/^\s*(?:REMARK|IF|WHEN|CHOICE|CASE|DEFAULT|ELSE|END IF|END WHEN|END CHOICE)(?:\s|$)/.test(line)).join('');
 return text.trim()?'יש תוכן':'טרם הוזן';
}
// Legacy exclusions migrate to local directives; unresolved keys remain intact.
export function prepareDocument(markdown:string,sections:Section[]=defaultSections){
 let result=completeDocument(markdown,sections);const unresolved:string[]=[];
 for(const key of excludedSections(result)){let path:string[];try{const value=key.startsWith('[')?JSON.parse(key):[key];if(!Array.isArray(value)||!value.every(v=>typeof v==='string'))throw Error();path=value;}catch{unresolved.push(key);continue;}
 if(findPathHeading(result,path))result=setNodeSupported(result,path,false);else unresolved.push(key);
 }
 if(excludedPattern.test(result))result=result.replace(excludedPattern,unresolved.length?'<!-- nusach-excluded: '+JSON.stringify(unresolved)+' -->\n':'');return result;
}
export function replaceBody(markdown:string,heading:Heading,text:string){return markdown.slice(0,heading.body)+'\n'+text+'\n\n'+markdown.slice(heading.end);}

const excludedPattern=/^<!-- nusach-excluded: (.*) -->\r?\n/m;
export function excludedSections(markdown:string):string[]{try{const value=JSON.parse(excludedPattern.exec(markdown)?.[1]||'[]');return Array.isArray(value)?value.filter((v):v is string=>typeof v==='string'):[];}catch{return [];}}
// Keep Markdown heading separators while removing whitespace from the end of each body.
export function trimSectionText(markdown:string){
 let result=markdown;
 for(const heading of headings(markdown).reverse()){
 const body=markdown.slice(heading.body,heading.end).trimEnd();
 result=result.slice(0,heading.body)+(body||'\n')+'\n\n'+result.slice(heading.end);
 }
 return result;
}
