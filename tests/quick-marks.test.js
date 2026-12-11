const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
class Plugin {
  async loadData() { return {quickTags:["#today","#example"]}; }
  addSettingTab() {}
  addCommand(c) { (this.commands ??= []).push(c); }
}
const context = {require:()=>({Plugin,Notice:class{},Modal:class{},PluginSettingTab:class{},Setting:class{}}),module:{exports:{}}};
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
