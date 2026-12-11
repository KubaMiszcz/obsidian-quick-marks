const { Plugin, Notice, Modal, PluginSettingTab, Setting } = require("obsidian");
const PRIORITIES=["🔺","⏫","🔼","🔽","⏬"];
const DEFAULT_TAGS=["#tag1","#tag2","#tag3","#tag4","#tag5"];
const TASK=/^(?:[ \t]*>[ \t]*)*[ \t]*(?:[-*+]|\d+[.)])[ \t]+\[[^\]\r\n]\](?:[ \t]+|$)/;
const PRIORITY=/(^|[ \t])(?:🔺|⏫|🔼|🔽|⏬)(?:\uFE0F)?(?=[ \t]|$)/gu;
function tagPattern(tag){
  const escaped=tag.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  return new RegExp("(^|[ \\t])"+escaped+"(?=$|[^\\p{L}\\p{N}_/\\-])","giu");
}
function outsideCode(text,map){
  return text.split(/(`+[^\r\n]*?`+)/g).map((s,i)=>i%2?s:map(s)).join("");
}
function stripToken(text,regex){return outsideCode(text,s=>s.replace(regex,"")).trimEnd();}
function hasToken(text,regex){
  let found=false;
  outsideCode(text,s=>{regex.lastIndex=0;if(regex.test(s))found=true;regex.lastIndex=0;return s;});
  return found;
}
function normalizeTag(value){
  const tag="#"+String(value??"").trim().replace(/^#+/,"");
  return /^#[\p{L}\p{N}_/-]+$/u.test(tag)&&/[\p{L}_/-]/u.test(tag)?tag:null;
}
function toggle(line,symbol){
  const head=line.match(TASK);if(!head)return line;
  const body=line.slice(head[0].length);
  if(symbol.startsWith("#")){
    const regex=tagPattern(symbol);
    return hasToken(body,regex)?head[0]+stripToken(body,regex):line.trimEnd()+" "+symbol;
  }
  const same=hasToken(body,new RegExp("(^|[ \\t])"+symbol+"(?:\\uFE0F)?(?=[ \\t]|$)","u"));
  const rest=stripToken(body,PRIORITY);
  return same?head[0]+rest:(head[0]+rest).trimEnd()+" "+symbol;
}
function mapTasks(text,fn){
  const lines=text.split(/(\r?\n)/);
  let fence=null,front=lines[0]==="---";
  for(let i=0;i<lines.length;i+=2){
    const line=lines[i];
    if(front){if(i>0&&/^(---|\.\.\.)\s*$/.test(line))front=false;continue;}
    const f=line.replace(/^(?:[ \t]*>[ \t]*)*/,"").match(/^\s*(`{3,}|~{3,})(.*)$/);
    if(f){
      if(!fence)fence=f[1];
      else if(f[1][0]===fence[0]&&f[1].length>=fence.length&&!f[2].trim())fence=null;
      continue;
    }
    if(!fence&&TASK.test(line))lines[i]=fn(line,i/2);
  }
  return lines.join("");
}
function clearTag(text,tag){
  const regex=tagPattern(tag);
  let count=0;
  const result=mapTasks(text,line=>{
    const head=line.match(TASK)[0],body=line.slice(head.length);
    if(!hasToken(body,regex))return line;
    count++;return head+stripToken(body,regex);
  });
  return {result,count};
}
class ConfirmClear extends Modal{
  constructor(app,tag,count,files,run){super(app);Object.assign(this,{tag,count,files,run});}
  onOpen(){
    this.contentEl.createEl("h2",{text:"Clear "+this.tag+"?"});
    this.contentEl.createEl("p",{text:`Remove ${this.tag} from ${this.count} tasks in ${this.files} notes. Other tags, dates and priorities are unchanged.`});
    const actions=this.contentEl.createDiv({cls:"modal-button-container"});
    actions.createEl("button",{text:"Cancel"}).onclick=()=>this.close();
    actions.createEl("button",{text:"Clear "+this.tag,cls:"mod-warning"}).onclick=()=>{this.close();void this.run();};
  }
  onClose(){this.contentEl.empty();}
}
class TagSettings extends PluginSettingTab{
  constructor(app,plugin){super(app,plugin);this.plugin=plugin;}
  display(){
    const el=this.containerEl;el.empty();
    el.createEl("h2",{text:"Quick tags"});
    el.createEl("p",{text:"Each slot has a Toggle and Clear All command. Assign shortcuts in Settings → Hotkeys → Quick Marks."});
    DEFAULT_TAGS.forEach((fallback,i)=>{
      new Setting(el).setName("Tag for Quick Tag "+(i+1)).setDesc("Default: "+fallback+". Toggle or clear this tag on tasks.").addText(t=>{
        t.setPlaceholder(fallback).setValue(this.plugin.settings.quickTags[i]);
        t.inputEl.addEventListener("blur",async()=>{
          const tag=normalizeTag(t.getValue())||fallback;
          t.setValue(tag);this.plugin.settings.quickTags[i]=tag;
          await this.plugin.saveData(this.plugin.settings);
        });
      });
    });
  }
}
module.exports=class KubaTaskShortcuts extends Plugin{
  async onload(){
    const saved=await this.loadData();
    this.settings={quickTags:DEFAULT_TAGS.map((fallback,i)=>normalizeTag(saved?.quickTags?.[i])||fallback)};
    this.addSettingTab(new TagSettings(this.app,this));
    const names=["Highest","High","Medium","Low","Lowest"];
    PRIORITIES.forEach((symbol,i)=>this.addCommand({id:"priority-"+(i+1),name:"Priority: "+names[i]+" (toggle)",editorCallback:editor=>this.edit(editor,symbol)}));
    DEFAULT_TAGS.forEach((_,i)=>{
      this.addCommand({id:"quick-tag-"+(i+1),name:"Quick Tag "+(i+1)+" (toggle)",editorCallback:editor=>this.edit(editor,this.settings.quickTags[i])});
      this.addCommand({id:"clear-tag-"+(i+1),name:"Quick Tag "+(i+1)+" (clear all)",callback:()=>void this.previewClear(this.settings.quickTags[i])});
    });
  }
  edit(editor,symbol){
    const from=editor.getCursor("from"),to=editor.getCursor("to");
    const end=to.line>from.line&&to.ch===0?to.line-1:to.line;
    const old=Array.from({length:end-from.line+1},(_,i)=>editor.getLine(from.line+i));
    const eligible=new Set();
    mapTasks(editor.getValue(),(line,index)=>{eligible.add(index);return line;});
    const changes=old.map((line,i)=>eligible.has(from.line+i)?toggle(line,symbol):line);
    if(changes.join("\n")===old.join("\n"))return;
    editor.replaceRange(changes.join("\n"),{line:from.line,ch:0},{line:end,ch:old[old.length-1].length});
  }
  async previewClear(tag){
    if(this.busy)return;
    this.busy=true;
    try{
      const files=[];let count=0;
      for(const file of this.app.vault.getMarkdownFiles()){
        const n=clearTag(await this.app.vault.read(file),tag).count;
        if(n){files.push(file);count+=n;}
      }
      if(!count){new Notice(tag+": no matching tasks");return;}
      new ConfirmClear(this.app,tag,count,files.length,()=>this.applyClear(files,tag)).open();
    }catch(e){new Notice(tag+": "+e.message);}
    finally{this.busy=false;}
  }
  async applyClear(files,tag){
    if(this.busy)return;
    this.busy=true;
    let count=0,errors=0;
    try{
      for(const file of files){
        try{
          let n=0;
          await this.app.vault.process(file,text=>{const r=clearTag(text,tag);n=r.count;return r.result;});
          count+=n;
        }catch(e){errors++;console.error("Quick Tag clear failed",file.path,e);}
      }
      new Notice(`${tag}: cleared from ${count} tasks${errors?", errors: "+errors:""}`);
    }finally{this.busy=false;}
  }
};
