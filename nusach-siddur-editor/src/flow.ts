export type FlowLine={from:number;to:number;keywordEnd:number;depth:number;kind:string;error?:string};
export function parseFlow(text:string){
 const lines:FlowLine[]=[],errors:string[]=[];
 const stack:{kind:string;line:FlowLine;cases:Set<string>;hasDefault:boolean;branch:boolean}[]=[];
 let offset=0,fence='';
 const fail=(line:FlowLine,message:string)=>{line.error=message;errors.push(message);};
 for(const raw of text.split(/(?<=\n)/)){
 const content=raw.replace(/\r?\n$/,'');const value=content.trim();const from=offset;offset+=raw.length;
 const marker=/^(`{3,}|~{3,})/.exec(value);if(marker){if(!fence)fence=marker[1];else if(marker[1][0]===fence[0]&&marker[1].length>=fence.length)fence='';continue;}if(fence)continue;
 const match=/^(UNSUPPORTED|IF|ELSE|WHEN|CHOICE|CASE|DEFAULT|REMARK|END IF|END WHEN|END CHOICE)(?:\s+(.*))?$/.exec(value);
 const top=stack[stack.length-1];
 if(!match){if(value&&top){if(top.kind==='CHOICE'&&!top.branch)errors.push('טקסט בתוך CHOICE חייב להופיע תחת CASE או DEFAULT');}continue;}
 const kind=match[1],argument=match[2]?.trim()||'';
 const line:FlowLine={from,to:from+content.length,keywordEnd:from+content.indexOf(value)+kind.length,depth:stack.length,kind};lines.push(line);
 if(kind==='UNSUPPORTED'){if(argument||stack.length||text.slice(0,from).trim())fail(line,'UNSUPPORTED חייב להופיע בתחילת תוכן הרכיב וללא פרמטרים');}
 else if(kind==='IF'||kind==='WHEN'||kind==='CHOICE'){
 if(top){if(top.kind==='CHOICE'&&!top.branch)fail(line,'נדרש CASE לפני תוכן הבחירה');}
 if((kind==='IF'||kind==='WHEN')&&!argument||kind==='CHOICE'&&argument)fail(line,'נדרש IF עם תנאי או CHOICE ללא תנאי');
 stack.push({kind,line,cases:new Set(),hasDefault:false,branch:false});
 }else if(kind==='ELSE'){
 line.depth=Math.max(0,stack.length-1);
 if(!top||top.kind!=='IF'||argument||top.hasDefault){fail(line,'ELSE יחיד וללא תנאי מותר רק בתוך IF');continue;}
 top.hasDefault=true;
 }else if(kind==='CASE'||kind==='DEFAULT'){
 line.depth=Math.max(0,stack.length-1);
 if(!top||top.kind!=='CHOICE'){fail(line,'CASE ו־DEFAULT מותרים רק בתוך CHOICE');continue;}
 if(kind==='CASE'){if(!argument||top.cases.has(argument)||top.hasDefault)fail(line,'CASE דורש תנאי ייחודי ולפני DEFAULT');top.cases.add(argument);}else{if(argument||top.hasDefault)fail(line,'DEFAULT יחיד וללא תנאי');top.hasDefault=true;}
 top.branch=true;
 }else if(kind==='REMARK'){
 try{if(typeof JSON.parse(argument)!=='string')throw Error();}catch{fail(line,'REMARK דורש מחרוזת מצוטטת, למשל REMARK \"הסבר\"');}
 }else{
 line.depth=Math.max(0,stack.length-1);
 if(argument||!top||kind!=='END '+top.kind){fail(line,'סגירת מבנה אינה תואמת');continue;}
 if(top.kind==='CHOICE'&&!top.cases.size)fail(line,'CHOICE דורש לפחות CASE אחד');stack.pop();
 }
 }
 for(const block of stack)fail(block.line,'חסרה סגירה: END '+block.kind);
 return {lines,errors};
}

export function remarkInsertion(text:string,from:number,to:number){
 const lineStart=text.lastIndexOf('\n',from-1)+1;
 const before=/^[ \t]*$/.test(text.slice(lineStart,from))?'':'\n';
 const after=/^[ \t]*(?:\r?\n|$)/.test(text.slice(to))?'':'\n';
 const quoted=JSON.stringify(text.slice(from,to));
 const insert=before+'REMARK '+quoted+after;
 const anchor=from+before.length+8;
 return {from,to,insert,anchor,head:anchor+quoted.length-2};
}

export function caseInsertion(text:string,caret:number){
 const lines=parseFlow(text).lines,stack:FlowLine[]=[],choices:{open:FlowLine;close:FlowLine}[]=[];
 for(const line of lines){if(['IF','WHEN','CHOICE'].includes(line.kind))stack.push(line);else if(line.kind.startsWith('END ')){const open=stack.at(-1);if(open&&line.kind==='END '+open.kind){stack.pop();if(open.kind==='CHOICE')choices.push({open,close:line});}}}
 const choice=choices.filter(c=>caret>=c.open.from&&caret<=c.close.to).sort((a,b)=>(a.close.from-a.open.from)-(b.close.from-b.open.from))[0];if(!choice)return undefined;
 const branch=lines.find(l=>l.from>choice.open.from&&l.from<choice.close.from&&l.depth===choice.open.depth&&l.kind==='DEFAULT');
 const from=branch?.from??choice.close.from;const opening=text.slice(choice.open.from,choice.open.to);const indent=(/^\s*/.exec(opening)?.[0]||'')+'    ';
 const names=new Set(lines.filter(l=>l.kind==='CASE'&&l.depth===choice.open.depth&&l.from>choice.open.from&&l.from<choice.close.from).map(l=>text.slice(l.keywordEnd,l.to).trim()));let name='תנאי',number=2;while(names.has(name))name='תנאי '+number++;
 const insert=indent+'CASE '+name+'\n'+indent+'    \n\n';const anchor=from+indent.length+5;
 return {from,insert,anchor,head:anchor+name.length};
}
