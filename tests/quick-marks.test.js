const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
class Plugin {
  async loadData() { return {quickTags:["#today","#example"]}; }
  addSettingTab() {}
  addCommand(c) { (this.commands ??= []).push(c); }
}
const notices=[], modals=[];
class Notice { constructor(message){notices.push(message);} }
class Modal { open(){modals.push(this);} }
const context = {require:()=>({Plugin,Notice,Modal,PluginSettingTab:class{},Setting:class{}}),module:{exports:{}},console};
vm.createContext(context);
vm.runInContext(fs.readFileSync(require("node:path").join(__dirname,"../main.js"),"utf8")+"\nthis.api={toggle,clearTag,normalizeTag};",context);
const {toggle,clearTag,normalizeTag}=context.api;
test("toggle priority and replace other priority",()=>{
  assert.equal(toggle("- [ ] Task 🔼 #today","⏫"),"- [ ] Task #today ⏫");
  assert.equal(toggle("- [ ] Task 🔼 #today","🔼"),"- [ ] Task #today");
});
test("toggle configurable tag only",()=>{
  assert.equal(toggle("- [ ] Task #Example","#example"),"- [ ] Task");
  assert.equal(toggle("- [ ] Task #example/sub","#example"),"- [ ] Task #example/sub #example");
  assert.equal(toggle("- [ ] Task #today 🔺","#example"),"- [ ] Task #today 🔺 #example");
});
test("leave non-task lines and inline code unchanged",()=>{
  assert.equal(toggle("ordinary text","#example"),"ordinary text");
  assert.equal(toggle("- [/] Task `#example`","#example"),"- [/] Task `#example` #example");
});
test("clear only selected tags from tasks, not fenced examples or frontmatter",()=>{
  const input="---\ntags: #today\n---\n- [x] Task #today #example 🔺\n```md\n- [ ] Example #today\n```\n- [ ] Other #today/sub";
  const result=clearTag(input,"#today");
  assert.equal(result.count,1);
  assert.equal(result.result,input.replace("Task #today","Task"));
});
test("tag validation",()=>{
  assert.equal(normalizeTag("notes/example"),"#notes/example");
  assert.equal(normalizeTag("invalid tag"),null);
});
test("register fifteen commands; clear uses configured slot",async()=>{
  const plugin=new context.module.exports();
  await plugin.onload();
  assert.equal(plugin.commands.length,15);
  plugin.previewClear=tag=>assert.equal(tag,"#example");
  plugin.commands.find(c=>c.id==="clear-tag-2").callback();
});

test("preserve dates, status, nested tags and CRLF during bulk clear",()=>{
  const input=">   - [/] Task #today 📅 2026-12-14 #today/sub\r\n  1. [x] Done #TODAY 🔺\r\n";
  const result=clearTag(input,"#today");
  assert.equal(result.count,2);
  assert.equal(result.result,">   - [/] Task 📅 2026-12-14 #today/sub\r\n  1. [x] Done 🔺\r\n");
});
test("ignore tilde fences and blockquoted fences",()=>{
  const input="~~~md\n- [ ] Example #today\n~~~\n> ```\n> - [ ] Example #today\n> ```\n- [ ] Real #today";
  assert.equal(clearTag(input,"#today").result,input.replace("Real #today","Real"));
});
test("editor multiline selection excludes terminal line and fenced example",async()=>{
  const plugin=new context.module.exports(); await plugin.onload();
  const lines=["- [ ] A","```","- [ ] Example","```","- [x] B","- [ ] C"];
  let result;
  plugin.edit({getCursor:k=>k==="from"?{line:0,ch:0}:{line:5,ch:0},getLine:i=>lines[i],getValue:()=>lines.join("\n"),replaceRange:(value,from,to)=>{result={value,from:{...from},to:{...to}};}},"#today");
  assert.deepEqual(result,{value:"- [ ] A #today\n```\n- [ ] Example\n```\n- [x] B #today",from:{line:0,ch:0},to:{line:4,ch:7}});
});
test("bulk clear reads only on explicit request and writes only after confirmation",async()=>{
  const plugin=new context.module.exports();
  const files=[{path:"a.md",text:"- [ ] A #today"},{path:"b.md",text:"ordinary #today"}];
  let reads=0,writes=0,enumerations=0;
  plugin.app={vault:{getMarkdownFiles:()=>{enumerations++;return files;},read:async f=>{reads++;return f.text;},process:async(f,fn)=>{writes++;f.text=fn(f.text);}}};
  await plugin.onload();
  assert.equal(enumerations,0);
  await plugin.previewClear("#today");
  assert.equal(enumerations,1);assert.equal(reads,2);assert.equal(writes,0);
  const modal=modals.at(-1);assert.equal(modal.count,1);assert.equal(modal.files,1);
  files[0].text+="\n- [ ] New #other";
  await modal.run();
  assert.equal(writes,1);assert.equal(files[0].text,"- [ ] A\n- [ ] New #other");
  assert.equal(files[1].text,"ordinary #today");
});
