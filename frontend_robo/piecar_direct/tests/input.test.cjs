const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");

test("Direct window sends start, repeated on, and off; lost video disarms a held key", async()=>{
 const root=path.resolve(__dirname,"../aidiy_piecar_direct/remote");
 const areas=new Map(), sent=[], timers=new Map(), win=new EventTarget();
 const make=id=>Object.assign(new EventTarget(),{id,dataset:{},disabled:false,
   classList:{toggle(){}}, removeAttribute(){}});
 const get=id=>{if(!areas.has(id)) areas.set(id,make(id));return areas.get(id);};
 const forward=Object.assign(get("forward"),{dataset:{dir:"A"}});
 const document=Object.assign(new EventTarget(),{hidden:false,getElementById:get,
   querySelector:s=>get(s),querySelectorAll:s=>s.startsWith(".pad")?[forward]:[],hasFocus:()=>true});
 let clock=0, next=0, frames=true;
 const flush=()=>new Promise(setImmediate);
 Object.assign(win,{リモコン:{停止(){}},piecar:{
   connect:async()=>({hold:true}),status:async()=>({connected:true,replySeq:0}),
   frame:async(n)=>frames?{id:n+1,jpeg:"/9j/2Q=="}:null,
   shown:async()=>{},disconnect:async()=>{},
   command:async value=>{sent.push(value);return true;},
 }});
 const context=vm.createContext({document,window:win,Blob,URL,atob,
    Image:class {decode(){return Promise.resolve();}},performance:{now:()=>clock},setupRoboTitle(){},
    setTimeout(fn,ms){timers.set(++next,{fn,due:clock+ms});return next;},
    clearTimeout(id){timers.delete(id);},
 });
 for(const file of ["../../../desktop/drive-hold.js","page.js"]) {
   vm.runInContext(fs.readFileSync(path.resolve(root,file),"utf8"),context,{filename:file});
 }
 const step=async(ms)=>{
   const end=clock+ms;
   for(;;){
     const first=[...timers.entries()].sort((a,b)=>a[1].due-b[1].due)[0];
     if(!first || first[1].due>end) break;
     timers.delete(first[0]);clock=first[1].due;first[1].fn();await flush();
   }
   clock=end;
 };
 const emit=(target,name,props)=>target.dispatchEvent(Object.assign(new Event(name,{cancelable:true}),props));
 await get("connect").onclick();await flush();
 emit(forward,"pointerdown",{button:0,pointerId:3});await flush();
 await step(2050);
 emit(win,"pointerup",{pointerId:3});await flush();
 assert.deepEqual(sent,["GA1#","R#","R#","stop"]);
 await step(1200);
 assert.equal(sent.length,4);
 emit(win,"keydown",{code:"ArrowUp"});await flush();
 assert.equal(sent.at(-1),"GA1#");
 frames=false;
 await step(1200);
 assert.equal(sent.at(-1),"stop");
 const stopped=sent.length;
 frames=true;await step(1100);
 emit(win,"keydown",{code:"ArrowUp",repeat:true});await flush();
 assert.equal(sent.length,stopped);
 emit(win,"keyup",{code:"ArrowUp"});
 emit(win,"keydown",{code:"ArrowUp"});await flush();
 assert.equal(sent.at(-1),"GA1#");
 emit(win,"keyup",{code:"ArrowUp"});await flush();
 assert.equal(sent.at(-1),"stop");
});
