// Markdown parsing and document updates: see docs/file-format.md (draft contract).
import defaultEntities from '../entities.md?raw';
export {defaultEntities};
export type Section = {name:string; elements:string[]};
export function parseEntities(source:string):Section[]{
 const result:Section[]=[];let current:Section|undefined;
 for(const [index,line] of source.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
  if(!line.trim()||/^#{1,6} /.test(line))continue;
  const group=/^- (\S.*?)\s*$/.exec(line),element=/^  - (\S.*?)\s*$/.exec(line);
  if(group){if(result.some(s=>s.name===group[1]))throw new Error(`פרק כפול בשורה ${index+1}: ${group[1]}`);current={name:group[1],elements:[]};result.push(current);}
  else if(element&&current){if(current.elements.includes(element[1]))throw new Error(`רכיב כפול בשורה ${index+1}: ${element[1]}`);current.elements.push(element[1]);}
  else throw new Error(`מבנה לא תקין בשורה ${index+1}. השתמשו ב־- לפרק ובשני רווחים ואז - לרכיב.`);
 }
 if(result.some(s=>result.some(group=>group.elements.includes(s.name))))throw new Error('שם פרק אינו יכול לשמש גם כשם רכיב.');
 if(!result.length||result.some(s=>!s.elements.length))throw new Error('נדרש לפחות פרק אחד, ולכל פרק לפחות רכיב אחד.');
 return result;
}
export const defaultSections=parseEntities(defaultEntities);
export function readEntitiesPreference(){
 try{const source=localStorage.getItem('nusach-entities')||defaultEntities;parseEntities(source);return source;}catch{return defaultEntities;}
}
export type Heading={name:string;level:number;start:number;body:number;end:number};
export function headings(markdown:string):Heading[]{
 const result:Heading[]=[];let offset=0,fence='';
 for(const line of markdown.split(/(?<=\n)/)){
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
export function createDocument(sections:Section[]=defaultSections){return sections.map(s=>'# '+s.name+'\n\n'+s.elements.map(e=>'## '+e+'\n\n').join('')).join('');}
// Complete older/partial files while retaining existing text and unknown headings.
export function completeDocument(markdown:string,sections:Section[]=defaultSections){
 let result=markdown.endsWith('\n')?markdown:markdown+'\n';
 for(const section of sections){
 if(!findHeading(result,section.name))result+='\n# '+section.name+'\n\n';
 for(const element of section.elements){
 if(findHeading(result,section.name,element))continue;
 const all=headings(result),group=all.findIndex(h=>h.name===section.name);
 const next=all.slice(group+1).find(h=>h.level<=all[group].level);
 const end=next?.start??result.length;
 result=result.slice(0,end)+'\n'+'#'.repeat(all[group].level+1)+' '+element+'\n\n'+result.slice(end);
 }
 }
 return result;
}
export function replaceBody(markdown:string,heading:Heading,text:string){return markdown.slice(0,heading.body)+'\n'+text+'\n\n'+markdown.slice(heading.end);}
