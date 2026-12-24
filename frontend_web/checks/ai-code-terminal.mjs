// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
// 実際のWeb版AIコード画面を起動し、WebSocketから合成ストリームを渡す。実AI・実認証は使わない。
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const modules = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(modules ? join(modules, 'playwright-core') : 'playwright-core');
const fixture = '/__aidiy_code_terminal_test';
const app = process.argv[2] ?? 'web-code';
assert.match(app, /^(web|avatar)-(code|chat)$/);
const [site, section] = app.split('-');
const avatar = site === 'avatar', chat = section === 'chat';
const component = '/src/components/' + (avatar ? '' : 'AiDiy/compornents/') + (chat ? 'AIチャット.vue' : 'AIコード.vue');
const selector = '.stream-output ' + (chat ? '.bubble-content' : '.content-area');
const html = `<!DOCTYPE html><meta charset="utf-8"><main id="app"></main><script type="module">
import {createApp,h,nextTick,ref} from 'vue';
import Code from '${component}';
${avatar ? '' : "import {createPinia} from 'pinia';"}
const session=ref('code-terminal-test');
const app=createApp({setup:()=>()=>h(Code,{セッションID:session.value,チャンネル:'0',inputConnected:true,入力接続済み:true,codeAi:'auto',chatMode:'chat'})});
${avatar ? '' : 'app.use(createPinia());'} app.mount('#app');
Object.assign(window,{renderReady:nextTick,changeSession:()=>session.value='code-terminal-next',unmountCode:()=>app.unmount()});
</script>`;
const root = fileURLToPath(new URL(avatar ? '../../frontend_avatar/' : '../', import.meta.url));
const server = await createServer({
  root, server: { host:'127.0.0.1', port:18199, hmr:false },
  plugins:[{ name:'ai-code-test-page', configureServer(vite) {
    vite.middlewares.use(fixture, async (_req,res,next)=>{
      try {
        res.setHeader('Content-Type','text/html; charset=utf-8');
        res.end(await vite.transformIndexHtml(fixture,html));
      } catch(error) { next(error); }
    });
  }}],
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath:process.env.CHROME_PATH, headless:true });
  const page = await browser.newPage({ viewport:{ width:860,height:850 } });
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    // テスト専用。期限の形だけを与え、本物の認証は一切使わない。
    const token = 'test.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).replace(/=/g,'')+'.fixture';
    localStorage.setItem('token', token); sessionStorage.setItem('token', token);
    const Native=window.WebSocket, clients=[];
    window.WebSocket=class extends Native {
      constructor(url,protocols) {
        if (!protocols?.includes('aidiy-auth')) { super(url,protocols);return; }
        const socket={
          readyState:Native.OPEN,
          close(){this.readyState=Native.CLOSED;},
          send(data) {
            const m=JSON.parse(data);
            if (m.type==='connect') this.deliver({type:'init',セッションID:m.セッションID,ソケット番号:m.ソケット番号});
          },
          deliver(message) { this.onmessage?.({data:JSON.stringify(message)}); },
        };
        // ネイティブWebSocketと同様にVueのリアクティブ変換対象から外す。
        Object.defineProperty(socket,'__v_skip',{value:true});
        clients.push(socket);
        queueMicrotask(()=>socket.onopen?.());
        return socket;
      }
    };
    window.fixtureClients=clients;
  });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}${fixture}`);
  await page.waitForFunction(()=>window.fixtureClients?.length===1 && window.renderReady);
  const result=await page.evaluate(async(selector)=>{
    let now=0, id=0;
    const timers=new Map(), oldTimeout=window.clearTimeout, oldInterval=window.clearInterval;
    const queue=(fn,delay,repeat)=>(timers.set(--id,{fn,at:now+delay,repeat}),id);
    window.setTimeout=(fn,delay)=>queue(fn,delay);
    window.setInterval=(fn,delay)=>queue(fn,delay,delay);
    window.clearTimeout=key=>key<0 ? timers.delete(key) : oldTimeout(key);
    window.clearInterval=key=>key<0 ? timers.delete(key) : oldInterval(key);
    const until=end=>{
      while(timers.size){
        const [key,job]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
        if(job.at>end)break;
        now=job.at;timers.delete(key);
        if(job.repeat)timers.set(key,{...job,at:now+job.repeat});
        job.fn();
      }
      now=end;
    };
    const ws=window.fixtureClients[0];
    const emit=(text,socket=ws)=>socket.deliver({type:'output_stream',メッセージ内容:text});
    const body=n=>String(n).padStart(2,'0')+' Web Code terminal output '.repeat(3);
    const message=()=>document.querySelector(selector);
    const anchors=(area=message())=>[...area.querySelectorAll('[data-anchor-number]:has(.terminal-cursor)')]
      .map(el=>Number(el.dataset.anchorNumber));
    emit('\u0002');
    for(let n=1;n<=50;n++)emit(body(n));
    await window.renderReady();
    until(65);
    const first=anchors();
    const row31Before=message().querySelector('[data-anchor-number="31"]').textContent;
    emit(body(51));until(68);await window.renderReady();
    const second=anchors();
    const row31After=message().querySelector('[data-anchor-number="31"]')?.textContent ?? null;
    const archived=message().querySelector('.terminal-settled').textContent;
    const row51After=message().querySelector('[data-anchor-number="51"]').textContent;
    window.finishFixture=async()=>{
      emit('\u0003');until(2000);await window.renderReady();
      const all=message().textContent;
      const collapsed=document.querySelector('.stream-output').classList.contains('collapsed');
      const cleared=anchors().length===0;
      emit('\u0002');emit('到着1');emit('到着2');emit('\u0003');
      await window.renderReady();until(2100);await window.renderReady();
      const early=document.querySelectorAll(selector)[1].textContent;
      emit('\u0002');emit('旧セッション');
      window.changeSession();await window.renderReady();until(2150);await window.renderReady();
      const oldStopped=document.querySelectorAll('.stream-output .terminal-cursor').length===0;
      // 残る認証期限タイマーもコンポーネント破棄時に解除される。
      window.unmountCode();
      return {all,expected:Array.from({length:51},(_,i)=>body(i+1)+'\n').join(''),collapsed,cleared,early,oldStopped,cleaned:timers.size===0};
    };
    return {first,second,row31Before,row31After,archived,row31:body(31)+'\n',row51After,row51:body(51)+'\n'};
  }, selector);
  assert.deepEqual(result.first,Array.from({length:20},(_,i)=>i+31));
  assert.deepEqual(result.second,Array.from({length:20},(_,i)=>i+32));
  assert.notEqual(result.row31Before,result.row31);
  assert.equal(result.row31After,null);
  assert.ok(result.archived.endsWith(result.row31));
  assert.notEqual(result.row51After,result.row51);
  if(process.env.AIDIY_TERMINAL_SCREENSHOT) await page.screenshot({path:process.env.AIDIY_TERMINAL_SCREENSHOT});
  const done=await page.evaluate(()=>window.finishFixture());
  assert.equal(done.all,done.expected);
  assert.deepEqual([done.collapsed,done.cleared,done.oldStopped,done.cleaned],[true,true,true,true]);
  assert.equal(done.early,'到着1\n到着2\n');
  assert.deepEqual(errors,[]);
  console.log(app + ': 50→51番の切り替え・早着ストリーム・折りたたみ・旧演出解除を確認');
} finally {
  await browser?.close();
  await server.close();
}
