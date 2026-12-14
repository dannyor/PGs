export type TextMarker={from:number;to:number;kind:'variant-one'|'variant-two'|'scripture'|'invalid';reference?:string;remark?:string;content?:string};
function markerContent(source:string):{content:string;remark?:string;invalid?:boolean}{
 const value=source.trim();if(!value.startsWith('"'))return {content:value};
 const match=/^("(?:[^"\\]|\\.)*")\s*\|\s*([\s\S]*)$/.exec(value);
 if(!match)return {content:value,invalid:true};
 try{return {remark:JSON.parse(match[1]),content:match[2],invalid:!match[2].trim()};}catch{return {content:value,invalid:true};}
}
function remarkEnd(text:string,start:number){
 let i=start;while(/\s/.test(text[i]||'')&&i<text.length)i++;
 if(text[i]!== '"')return start;
 for(i++;i<text.length;i++){if(text[i]==='\\'){i++;continue;}if(text[i]==='"')return i+1;}
 return start;
}
// Escaped brackets and Markdown links remain ordinary Markdown. Variants are single-line and never nested.
export function textMarkers(text:string):TextMarker[]{
 const markers:TextMarker[]=[];
 for(let i=0;i<text.length;i++){
 if(text[i]==='\\'){i++;continue;}
 if(text.startsWith('{{scripture:',i)){const end=text.indexOf('}}',remarkEnd(text,i+12));if(end<0){markers.push({from:i,to:text.length,kind:'invalid'});break;}const parsed=markerContent(text.slice(i+12,end));const reference=parsed.content;markers.push({from:i,to:end+2,kind:reference&&!parsed.invalid?'scripture':'invalid',reference,...parsed});i=end+1;continue;}
 if(text[i]!=='[')continue;
 const from=i;let depth=0,invalid=false,end=-1;
 const double=text[i+1]==='[';const open=double?2:1;
 i+=open;depth=open;const bodyStart=i;i=remarkEnd(text,i);
 for(;i<text.length&&text[i]!=='\n';i++){
 if(text[i]==='\\'){i++;continue;}
 if(text[i]==='['){depth++;invalid=true;}
 if(text[i]===']'){depth--;if(depth===0){end=i+1;break;}}
 }
 if(end<0){markers.push({from,to:i,kind:'invalid'});i--;continue;}
 if(!double&&(text[end]==='('||text[end]==='[')){const closing=text[end]==='('?')':']';const linkEnd=text.indexOf(closing,end+1);i=linkEnd<0?text.length:linkEnd;continue;}
 if(double&&!text.slice(from,end).endsWith(']]'))invalid=true;
 const parsed=markerContent(text.slice(bodyStart,end-open));markers.push({from,to:end,...parsed,kind:invalid||parsed.invalid?'invalid':double?'variant-two':'variant-one'});i=end-1;
 }
 return markers;
}
