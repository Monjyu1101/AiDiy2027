// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
// 一覧の状態を新規・編集の往復で検証する。API は合成データのみを使う。
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
const require = createRequire(import.meta.url)
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core')
const browser = await chromium.launch({ channel:'chrome', executablePath:process.env.CHROME_PATH, headless:true })
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090'
const user = { 利用者ID:'audit', 利用者名:'試験利用者', 権限ID:'1' }
const date = '2026-12-02'
const screens = [
 ['Mマスタ','M商品','V商品','商品ID','商品名','P'],
 ['Tトラン','T配車','V配車','配車伝票ID','車両名','D'],
 ['Tトラン','T商品仕入','V商品仕入','仕入伝票ID','商品名','I'],
 ['Tトラン','T商品売上','V商品売上','売上伝票ID','商品名','O'],
]
const fixtureID = (prefix, index) => prefix + String(index).padStart(4,'0')
const fixtureRow = (id, field, label) => ({
 [field]:id, [label]:'検証用', 一覧行ID:id, 明細SEQ:1, 単位:'個', 換算分子:1, 換算分母:1, 有効:true,
 配車開始日時:date+' 08:00', 配車終了日時:date+' 09:00',
 仕入日:date, 売上日:date, 作業一覧:[], 明細一覧:[], 標準入数:1,
})
const rows = Array.from({length:31},(_,i)=>({
  日誌日付:date, 利用者ID:'U'+i.toString().padStart(3,'0'), 利用者名:'共有テスト', 記録件数:1,
  作業一覧:[{作業ID:i+1, プロジェクト:'検証', 作業タイトル:'Case A', 作業時間:null, 新規更新ファイル数:0, 添付:[]}],
}))
try {
 const page = await browser.newPage({ viewport:{width:1920,height:1080} })
 page.setDefaultTimeout(5000)
 await page.addInitScript(u=>{localStorage.setItem('token','test');localStorage.setItem('user',JSON.stringify(u))},user)
 let lastDiary
 let 少数件 = false
 await page.route(url=>url.origin===origin && /^\/(core|apps)\//.test(url.pathname),async r=>{
   const path=decodeURI(new URL(r.request().url()).pathname)
   let data={items:[],total:0}
   if(path.endsWith('/現在利用者')) data=user
   if(path.endsWith('/トークン更新')) data={access_token:'test'}
   if(path.endsWith('/一覧候補')) data={利用者:[user],プロジェクト:[]}
   if(path.endsWith('/利用者候補')) data=[user]
   if(path.endsWith('/T日誌/一覧検索')) {lastDiary=r.request().postDataJSON();data={items:rows,total:rows.length,limit:1000}}
   if(path.endsWith('/T日誌/取得')) data={...rows[0],更新版:'a'.repeat(64),記録:[]}
   for(const [,screen,view,key,label,prefix] of screens) {
     if(path.endsWith(`/${view}/一覧`)) {
       const items = Array.from({length:少数件 ? 1 : 101},(_,i)=>fixtureRow(fixtureID(prefix,i+1),key,label))
       data = {items,total:items.length}
     }
     if(path.endsWith(`/${screen}/取得`)) data=fixtureRow(r.request().postDataJSON()[key],key,label)
   }
   await r.fulfill({json:{status:'OK',message:'',data}})
 })
 const list = '/Tトラン/T日誌/一覧'
 const withMenu = list+'?URLメニュー='+encodeURIComponent('/Tトラン')
 await page.goto(origin+withMenu)
 await page.locator('tbody tr').first().waitFor()
 const q = page.getByLabel('文字検索',{exact:true})
 const filter = () => page.locator('thead .filter-input').nth(1)
 await q.fill('Case A')
 await page.getByRole('button',{name:'検索',exact:true}).click()
 await filter().fill('U0')
 await page.getByRole('button',{name:/利用者/}).click()
 await page.getByRole('button',{name:'>',exact:true}).click()
 assert.equal(await page.locator('.pager-current').innerText(),'2')
 for(const mode of ['既存','新規']){
   if(mode==='既存') await page.getByRole('link',{name:date,exact:true}).click()
   else await page.getByRole('link',{name:'新規',exact:true}).click()
   await page.waitForURL(url=>decodeURI(url.pathname).endsWith('/T日誌/編集'))
   await page.getByRole('button',{name:'戻る',exact:true}).click()
   await page.waitForURL(url=>decodeURI(url.pathname)===list)
   await page.locator('tbody tr').first().waitFor()
   assert.equal(lastDiary.キーワード,'Case A')
   assert.equal(await filter().inputValue(),'U0')
   assert.equal(await page.locator('.pager-current').innerText(),'2')
   assert.equal(await page.locator('thead .sort-button').filter({hasText:'利用者'}).locator('.sort-indicator').innerText(),'▲')
   assert.match(await page.locator('tbody').innerText(),/U030/)
 }
 await page.goto(origin+withMenu)
 await page.locator('tbody tr').first().waitFor()
 assert.equal(await q.inputValue(),'')
 assert.equal(await filter().inputValue(),'')
 assert.equal(await page.locator('.pager-current').innerText(),'1')
 console.log('T日誌: 検索条件・列フィルタ・並び順・ページの復元とメニュー入口の初期化')
 for(const [category, screen, , key, label, prefix] of screens) {
   const path = `/${category}/${screen}/一覧`
   const entry = path+'?URLメニュー='+encodeURIComponent('/'+category)
   await page.goto(origin+entry)
   const tbody = page.locator('tbody')
   await tbody.locator('tr').first().waitFor()
   const table = page.locator('.table-wrapper')
   const cap = page.getByLabel('件数制限',{exact:true})
   const sort = table.locator('thead .sort-button').filter({has:page.getByText(key,{exact:true})})
   const index = await table.locator('thead tr:first-child th').evaluateAll(
     (cells, text) => cells.findIndex(cell => cell.querySelector('.sort-button span')?.textContent?.trim() === text), label,
   )
   assert.ok(index >= 0, `${screen}: ${label}の列`)
   const input = table.locator('thead tr:nth-child(2) th').nth(index).locator('input')
   await cap.uncheck()
   await input.fill('検証')
   await sort.click()
   const direction = screen==='M商品' ? '▼' : '▲'
   await table.getByRole('button',{name:'>',exact:true}).click()
   const lastId = fixtureID(prefix,screen==='M商品' ? 1 : 101)
   const back = async () => {
     await page.waitForURL(url=>decodeURI(url.pathname)===`/${category}/${screen}/編集`)
     await page.locator('.page-container').getByRole('button',{name:'戻る',exact:true}).click()
     await page.waitForURL(url=>decodeURI(url.pathname)===path)
     await tbody.locator('tr').first().waitFor()
   }
   for(const mode of ['既存','新規']) {
     if(mode==='既存') await table.getByRole('link',{name:lastId,exact:true}).click()
     else await page.getByRole('button',{name:'新規',exact:true}).click()
     await back()
     assert.equal(await cap.isChecked(),false,screen)
     assert.equal(await input.inputValue(),'検証',screen)
     assert.equal(await table.locator('.pager-current').innerText(),'2',screen)
     assert.equal(await sort.locator('.sort-indicator').innerText(),direction,screen)
     await table.getByRole('link',{name:lastId,exact:true}).waitFor()
   }
   await page.getByRole('button',{name:'新規',exact:true}).click()
   少数件=true
   await back()
   assert.equal(await input.inputValue(),'検証',screen)
   assert.equal(await table.locator('.pager-current').innerText(),'1',screen)
   少数件=false
   await page.goto(origin+entry)
   await tbody.locator('tr').first().waitFor()
   assert.equal(await cap.isChecked(),true,screen)
   assert.equal(await input.inputValue(),'',screen)
   assert.equal(await table.locator('.pager-current').innerText(),'1',screen)
   console.log(screen+': 行・新規から復元、件数減少でページ補正、メニュー入口で初期化')
 }
} finally { await browser.close() }
