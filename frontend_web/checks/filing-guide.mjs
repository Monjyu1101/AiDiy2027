// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
// 操作ガイド用の合成データを描画する。実API・原本・印刷先へは接続しない。
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const root = fileURLToPath(new URL('../../', import.meta.url));
const book = 'セルフテスト,frontend_web,F文書編';
const dir = resolve(root, 'docs/セルフテスト、操作ガイド/images', book);
await mkdir(dir, {recursive:true});
const browser = await chromium.launch({channel:'chrome', executablePath:process.env.CHROME_PATH, headless:true});
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const user = { 利用者ID: 'owner', 利用者名: '検証利用者', 権限ID: '1' };
const audit = { 登録日時: '2026-12-10T12:00:00+09:00', 更新日時: '2026-12-11T12:00:00+09:00', 登録利用者ID: 'owner', 登録利用者名: '検証利用者', 更新利用者ID: 'owner', 更新利用者名: '検証利用者', 登録端末ID: 'PC-OFFICE-01', 更新端末ID: 'PC-OFFICE-01' };
const classes = ['開発資料','領収書','売上伝票'].map(x => ({文書分類ID:x,文書分類名:x,有効:true,...audit}));
const doc = {文書ID:'a'.repeat(32), 文書伝票ID:'FD00010002', 文書束ID:'b'.repeat(32), 文書分類ID:'領収書',文書分類名:'領収書',文書日付:'2026-12-10',タイトル:'事務用品購入の領収書',取引先名:'株式会社サンプル商事',伝票番号:'INV-2026-1210',金額:128000,備考:'12月分の事務用品',ファイル名:'領収書_2026年12月_事務用品購入.pdf',有効:true,...audit};
const shots = [
 ['101_入口','/F文書'],
 ['201_分類設定','/Fファイリング/F文書分類/編集?文書分類ID=領収書'],
 ['301_新規登録','/Fファイリング/F文書内容/編集'],
 ['401_検索と改訂履歴','/Fファイリング/F文書内容/一覧'],
 ['501_文書情報','/Fファイリング/F文書内容/編集?文書ID='+doc.文書ID],
 ['502_有効と保守情報','/Fファイリング/F文書内容/編集?文書ID='+doc.文書ID,'others'],
 ['601_文書発行','/Fファイリング/F文書発行/一覧'],
 ['701_文書印刷','/Fファイリング/F文書印刷/一覧?文書ID='+doc.文書ID+'&キーワード='+doc.文書伝票ID],
];
const images=[];
try {
 const sample = await browser.newPage();
 await sample.setContent(`<html lang="ja"><title>事務用品購入の領収書</title>
  <body style="margin:18mm;font:14pt sans-serif;color:#24384b">
  <p style="text-align:right">2026年12月10日<br>INV-2026-1210</p>
  <h1 style="text-align:center;letter-spacing:1em">領収書</h1><p>サンプル株式会社　御中</p>
  <h2 style="text-align:center;border-bottom:2px solid">￥128,000（税込）</h2>
  <p>但し　事務用品代として</p><p>上記正に領収いたしました。</p>
  <p style="text-align:right">株式会社サンプル商事</p></body></html>`);
 const receipt = await sample.pdf({format:'A4'});
 await sample.close();
 const page = await browser.newPage({viewport:{width:960,height:900}});
 await page.addInitScript(u=>{localStorage.setItem('token','synthetic-check');localStorage.setItem('user',JSON.stringify(u));},user);
 await page.route(url => /^\/(core|apps)\//.test(url.pathname), async route => {
  const path = decodeURI(new URL(route.request().url()).pathname);
  const body = route.request().postDataJSON() || {};
  let data = {};
  if (path.endsWith('/現在利用者')) data = user;
  if (path === '/apps/M取引先/一覧') data = {items:[{取引先ID:'T101',取引先名:doc.取引先名,有効:true}]};
  if (path.endsWith('/トークン更新')) data = {access_token:'synthetic-check'};
  if (path.endsWith('/プリンター')) data = ['帳票専用プリンター','Microsoft Print to PDF'];
  if (path.endsWith('/PDF候補')) data = [doc];
  if (path.startsWith('/core/F文書分類/')) data = path.endsWith('/取得') ? classes[1] : body.ページ ? {items:classes,total:3,total_all:3,ページ:1,limit:30} : classes;
  if (path.startsWith('/core/F文書内容/')) {
   if (path.endsWith('/ファイル')) return route.fulfill({contentType:'application/octet-stream',body:receipt});
   if (path.endsWith('/取得')) data = {...doc, 原本ファイル名: doc.ファイル名};
   if (path.endsWith('/一覧')) {
    const items = [doc];
    if (body.無効も表示) items.push({...doc,文書ID:'2'.repeat(32),文書伝票ID:'FD00010001',タイトル:'事務用品購入の領収書（初版）',ファイル名:'領収書_初版.pdf',有効:false,登録日時:'2026-12-10T09:00:00+09:00'});
    data = {items,total:items.length,total_all:items.length,ページ:1,limit:30,文書分類候補:classes};
   }
   if (path.endsWith('/解析設定')) data = {モデル:null};
  }
  if (path.endsWith('/処理一覧')) data = {items:[{...doc,ID:'job1',状態:path.includes('発行')?'発行済み':'待機',原本行:false,受付日時:audit.登録日時,プリンター:'帳票専用プリンター',部数:1}],total:1,total_all:1,ページ:1,limit:30,スレッド:'停止中'};
  return route.fulfill({json:{status:'OK',message:'',data}});
 });
 for(const [name,path,tab] of shots){
  await page.setViewportSize({width:name.startsWith('401') ? 1750 : name.startsWith('701') ? 1440 : 960,height:name.startsWith('50') ? 1080 : name.startsWith('701') ? 720 : (name.startsWith('401') || name.startsWith('601')) ? 640 : 900});
  await page.goto(origin+path);
  if(name.startsWith('101')) await page.getByRole('region',{name:/F文書ファイリング/}).waitFor();
  else await page.locator('.page-title').waitFor();
  if(tab==='others') await page.getByRole('button',{name:'その他',exact:true}).click();
  if(name.startsWith('401')) await page.getByRole('checkbox',{name:'無効も表示'}).check();
  if(name.startsWith('701')) await page.getByLabel('プリンター',{exact:true}).selectOption('帳票専用プリンター');
  await page.waitForLoadState('networkidle');
  await page.evaluate(()=>document.fonts.ready);
  const destination=join(dir,'F文書_'+name+'.png');
  if(name.startsWith('101')) await page.getByRole('region',{name:/F文書ファイリング/}).screenshot({path:destination});
  else {
   const clip=await page.evaluate(()=>{
    const box=document.querySelector('.page-container').getBoundingClientRect();
    const buttons=document.querySelector('.form-buttons')?.getBoundingClientRect();
    const bottom=buttons ? buttons.bottom+12 : box.bottom;
    return {x:box.x,y:box.y,width:box.width,height:Math.min(bottom,innerHeight)-box.y};
   });
   await page.screenshot({path:destination,clip});
  }
  images.push({name:'F文書_'+name+'.png',mode:'実Vue画面・模擬API・対象領域を撮影',viewport:page.viewportSize()});
 }
 const evidence=resolve(root,'docs/セルフテスト、操作ガイド/evidence',book);
 await mkdir(evidence,{recursive:true});
 await writeFile(join(evidence,'画面一覧.json'),JSON.stringify({images},null,2)+'\n','utf8');
 console.log('ガイド用の画面 '+images.length+' 枚を保存しました（模擬API）。');
} finally { await browser.close(); }
