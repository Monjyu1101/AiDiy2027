# frontend_web 画面追加手順

> 文書: `frontend_web,画面追加手順.md` | 実装: `frontend_web/src/router/index.ts`, `frontend_web/src/router/coreRouter.ts`, `frontend_web/src/router/appsRouter.ts`

## このメモを使う場面
- Vue 3 で新しい業務画面（一覧＋編集）を追加する
- メニュー、router、qTublerFrame を既存パターンに合わせて追加する

## 関連ファイル
- `frontend_web/src/router/index.ts` — ベースルート、認証ガード、X系ルート
- `frontend_web/src/router/coreRouter.ts` — C系 / AiDiy ルート
- `frontend_web/src/router/appsRouter.ts` — M系 / T系 / V系 / S系 ルート
- `frontend_web/src/components/<カテゴリ>/` — 画面コンポーネント
- `frontend_web/src/api/client.ts` — Axios クライアント、JWT 付与、認証延長
- `frontend_web/src/types/` — エンティティ / API / qTubler 型
- カテゴリ別メニュー `.vue` — 画面への導線

## 追加ファイルの基本形
- `src/components/<カテゴリ>/<テーブル名>/一覧.vue` — 検索条件、件数制限、新規ボタン、一覧テーブル配置
- `src/components/<カテゴリ>/<テーブル名>/編集.vue` — 新規 / 編集 / 削除
- `src/components/<カテゴリ>/<テーブル名>/components/<テーブル名>一覧テーブル.vue` — `qTublerFrame` ラッパー
- `src/types/*.ts` — 表示行・フォーム型が必要な場合だけ追加
- `src/router/coreRouter.ts` / `appsRouter.ts` / `index.ts` — 系統に応じてルート追加
- メニュー `.vue` — `router-link` 追加

## ルート追加先

| 系統 | 追加先 | パス例 |
|------|--------|--------|
| C系 / AiDiy | `src/router/coreRouter.ts` | `/C管理/C利用者/一覧` |
| M系 / T系 / V系 / S系 | `src/router/appsRouter.ts` | `/Mマスタ/M商品/一覧` |
| X系 / ログイン / ベースメニュー | `src/router/index.ts` の `baseRoutes` | `/Xその他/Xテトリス/ゲーム` |

- ルート定義には `name`, `meta.requiresAuth: true`, `meta.title` を入れる。
- 編集画面の主キーは既存画面に合わせ、パスパラメータではなくクエリで渡す。

```typescript
saveListSession(); // 下記 useListSessionState から取得。新規も行リンクも遷移前に呼ぶ。
router.push({
  path: '/Mマスタ/M商品/編集',
  query: {
    モード: '編集',
    商品ID: row.商品ID,
    URLメニュー: URLメニュー.value || undefined,
    URL戻り先: 現在URL戻り先.value,
  },
})
```

日本語URLのリロード対応は `router/index.ts` の `decodeURIComponent` 処理に寄せ、個別画面で再実装しない。

## API とデータ取得の判断
- 一覧表示は原則 V系 JOIN API、登録・更新・削除は M/T系 API を使う。
- API 呼び出しは既存CRUD画面に合わせ、画面側で `apiClient.post('/apps/...', payload)` / `apiClient.post('/core/...', payload)` を使う実装が多い。
- API レスポンスは `status === 'OK'` を確認し、`data.items` / `data.total` の有無に対応する。古い形式や静的配列では `Array.isArray(data)` の分岐を入れる。
- 検索、フィルタ、ソート、ページングは、取得済み配列に対して `filteredRows` → `sortedRows` → `pagedRows` の順に `computed` を組む既存実装が標準。
- 明細型画面では、表示専用計算値やバックエンドスキーマに存在しない項目を payload に含めない。

## UI ルール

| 項目 | ルール |
|------|--------|
| 数値入力 | 非フォーカス時は3桁区切り、フォーカス時はカンマ除去＋全選択 |
| 日付・日時 | センタリング表示 |
| ラベル幅 | `160px` またはその倍数 |
| ID 選択肢 | `ID : 名称` 形式 |
| ダイアログ | `qAlert(message)` / `qConfirm(message)` |
| テーブル | `qTublerFrame.vue` を使う |
| 外部UI | Vuetify / Element Plus / Quasar などは使わない |
| コンポーネントタグ | 日本語タグを直接書かず、lazy import または `<component :is="...">` を使う |

## qTublerFrame の使い方

```vue
<qTublerFrame
  :columns="columns"
  :rows="pagedRows"
  :rowKey="rowKey"
  :sortKey="sortKey"
  :sortOrder="sortOrder"
  :message="message"
  :messageType="messageType"
  :hasFilter="hasFilter"
  :totalCount="totalCount"
  :totalAll="totalAll"
  :currentPage="currentPage"
  :totalPages="totalPages"
  @sort="handleSort"
  @page="goToPage"
>
  <template #filter="{ column }">
    <input v-if="filters[column.key] !== undefined" v-model="filters[column.key]" class="filter-input" type="text" />
  </template>
  <template #cell="{ row, column, value }">
    <a v-if="column.key === rowKey" href="#" class="id-link" @click.prevent="openDetail(row)">{{ value ?? '' }}</a>
    <template v-else>{{ value ?? '' }}</template>
  </template>
</qTublerFrame>
```

- `qTublerFrame` は枠、ヘッダー、スロット、ページャを提供する。並び替え、フィルタ、ページ切替後の配列作成は呼び出し側で行う。
- 結果が0件のときは `qTublerFrame` が表の表示領域の中央に案内を置く。列見出し・フィルタ・ページャはそのまま使える。個別の文言は `empty-text` で渡し、画面ごとに空行を追加しない。
- 絞り込み等で現在ページが最終ページを超えた場合、`qTublerFrame` は `page` イベントで最終ページへの移動を要求する。呼び出し側で現在ページを更新し、そのページの行を渡す。
- 主な props は `columns`, `rows`, `rowKey`, `sortKey`, `sortOrder`、events は `sort`, `page`, `row-click`, `row-dblclick`。`headers/items/selectedId` 形式は使わない。
- `Column` は `src/types/qTubler.ts` の `key`, `label`, `width`, `align`, `sortable`。幅は固定値を入れ、数値や日付は `align: 'right'` / `'center'` を明示する。

## 一覧画面の手順
1. 親の `一覧.vue` に検索条件、件数制限、無効も表示、新規ボタン、一覧テーブルを置く。
2. 子の `一覧テーブル.vue` に API 取得、ローカルフィルタ、ソート、ページング、行リンク遷移を持たせる。
3. 親から再検索する場合は、子で `defineExpose({ loadData })` し、親が `ref` 経由で呼ぶ。
4. 一覧と編集の間では、下記の共通手順でパネルの状態を保存・復元する。

### 一覧・編集の共通遷移

参照実装: [T配車一覧](../../frontend_web/src/components/Tトラン/T配車/T配車一覧.vue)・[T配車編集](../../frontend_web/src/components/Tトラン/T配車/T配車編集.vue)、[T日誌一覧](../../frontend_web/src/components/Tトラン/T日誌/T日誌一覧.vue)・[T日誌編集](../../frontend_web/src/components/Tトラン/T日誌/T日誌編集.vue)。

1. **メニューから開くと初期化**: 一覧は [`useListSessionState`](../../frontend_web/src/utils/listSessionState.ts) を使う。`getState` / `applyState` に検索条件・件数制限・必要な列フィルタや並び順を登録し、初期値に URL の明示条件を反映してから、初回取得前に `resetOrRestoreListSession()` を呼ぶ。`URLメニュー` 付きで開いたときは、その一覧パネルの状態だけを初期値で置き換える。他パネルやタブ全体の保存は消さない。
2. **別画面を開く前に保存**: 新規と行リンクの両方で `saveListSession()` を先に実行する。渡す URL クエリは `モード`、対象キーや新規の初期値、`URLメニュー`（大元メニュー）、`URL戻り先`（`現在URL戻り先`）に絞る。検索語やプロジェクトパスは URL や `history.state` に複製しない。
3. **戻った一覧で自動復元**: 編集画面は `URL戻り先` を使って呼出元へ戻る。全角区切りで渡された URL は半角へ正規化し、アプリ内の有効な遷移先だけを使う。`現在URL戻り先` はメニュー情報を除いた URL のため、戻った一覧は保存済みの状態を初回取得前に復元する。登録・更新・削除後の通知は `saveReturnMessage()` と `consumeReturnMessage()` で1回だけ表示する。
4. **画面の骨組みは維持**: 右上の「メニュー」「戻る」の配置・表示条件・戻り先の意味を既存画面に揃える。未保存確認などの既存制御を迂回しない。メニューからの初期化、新規・編集からの復元、登録・変更・削除後の復元をそれぞれ確認する。

Fファイリングも同じ規約で統一する。一覧は業務画面と同じ `qTublerFrame.vue` で表・空表示・件数・ページ送りを共有し、検索は主ボタン、新規・登録・更新は成功色を使う。編集のラベル・入力枠は `edit-common.css` を再利用する。F文書分類は一覧・編集を別コンポーネントにし、F文書発行とF文書印刷はそれぞれの一覧入口から共通の処理一覧を使う。メニューでは初期表示、編集や印刷などの子画面から戻ると一覧条件・ページを復元する。検索条件は、T商品売上一覧と同様に左側の水色ラベル／白い入力枠と「再検索」を組にし、条件と別の行に「件数制限」「無効も表示」を置く（F文書分類・F文書内容・F文書発行・F文書印刷で `F一覧オプション.vue` を共有）。件数制限は標準でオン（10,000件）、解除しても文書・依頼はページ単位で取得する。F文書発行・F文書印刷の「無効も表示」は原本が無効になった依頼を含めるだけで、待機・失敗・発行済みなどの処理状態やスレッドの動作は変えない。原本が未作成の依頼は通常どおりに表示する。

F系の列フィルタは共通表の `#filter` と既存の `filter-input` を使う。検索条件と組み合わせ、文書分類・文書内容・発行・印刷ともサーバー側でページ分けと件数制限より先に適用する。「絞込／全」の件数は上位の検索条件内で比較する。列の条件は子画面から戻った際に復元する。

F内の遷移は `F画面遷移.ts` と `F画面見出し.vue` に揃え、伝票の編集画面からF文書発行を開くときは伝票IDを含む呼出元のURLと大元メニューを渡す。

一覧がない単独の編集画面でも、A保護と同様に `URLメニュー` / `URL戻り先` を使う。遷移先の検証は [画面遷移先.ts](../../frontend_web/src/utils/画面遷移先.ts) に寄せる。「戻る」はメニューとは異なる有効な戻り先があるときだけ表示する。画面の見出し、入力行、ボタンなどは [edit-common.css](../../frontend_web/src/assets/edit-common.css) を scoped で再利用し、独自の見た目を増やさない。未保存の入力がある場合は `onBeforeRouteLeave` と `qConfirm` でメニュー・戻る・ブラウザーの履歴移動を同じように確認する。ブラウザーの再読み込み・終了は `beforeunload` で扱う。A保護の登録値は URL、履歴、一覧状態に保管しない。

### 一覧の共通部品と、画面側が保存する状態

| 対象 | 共通部品が担当すること | 一覧画面が担当すること |
|---|---|---|
| 表・0件表示・ページ移動 | `qTublerFrame` が列見出し、フィルタ欄の枠、件数、ページャ、表の中央の0件表示を描画。絞り込み後に現在ページが範囲外なら有効な最終ページを `page` イベントで要求する | 列フィルタ、並び順、現在ページを保持し、`@sort`・`@page` で更新する。検索APIの失敗を検索0件とは区別する |
| 一覧 → 新規・編集 → 一覧 | `useListSessionState` がタブ内の `sessionStorage` に一覧パス単位で保存し、`URLメニュー` 付きの新規入口から開くとその一覧の保存値を置き換える | 上部の検索条件だけでなく、列フィルタ・並び列/方向・ページも `getState` / `applyState` に明示登録する。テーブルを子に分けた場合も、親へ引き上げるか親から読み書きできるようにする |
| 編集の「メニュー」「戻る」、保存後通知 | T日誌では `画面遷移先()` で登録済みのアプリ内ルートを検証し、`saveReturnMessage()` / `consumeReturnMessage()` で通知を1回だけ渡す | 遷移先とボタンの表示条件を選び、既存の未保存確認を維持する。レイアウトの共通化は表の状態保存とは別に確認する |

- 一覧と表が同じ画面なら [T日誌一覧.vue](../../frontend_web/src/components/Tトラン/T日誌/T日誌一覧.vue) が手本。表を分ける場合は T配車・T商品仕入・T商品売上・M商品のように [useListTableSession](../../frontend_web/src/utils/listTableSession.ts) を子で使い、親の `getState` / `applyState` に表の状態を集約する。親の「新規」と子の行リンク（`before-edit` イベント）の双方で保存してから遷移する。
- 取得前に状態を復元し、取得完了後に件数に合わせてページを補正する。検索操作によるページの初期化と、編集からの復元を分ける。初回取得前は件数ゼロで最大1ページのため、保存したページをそのまま表に渡すと補正が先に動いてしまう。保存ページを別に保持し、取得結果が確定してから有効範囲に補正して反映する。
- 確認例: 条件を入力し、列フィルタと非初期の並び順で2ページ目を開く。① 行リンクと新規のそれぞれで「戻る」を押して同じ表示に戻る、② 登録・変更・削除後も戻り先と通知（1回）が正しい、③ メニューから開き直すと初期化される、④ 2ページ目で絞り込んでページを補正し、0件の表示が中央になることを確認する。`frontend_web/checks/diary-attachments.mjs` は日誌・配車・商品で0件表示とページ補正をブラウザーで確認する。`frontend_web/checks/list-session-restore.mjs` は日誌・配車・仕入・売上・商品マスタで、復元とメニュー入口での初期化を確認する。

## 編集画面の手順
1. `route.query.モード` が `新規` か `編集` かで初期処理を切り替える。
2. 編集時は `route.query.<ID名>` から主キーを取得し、`/取得` API でフォームへ反映する。
3. 保存時は `登録` / `変更` を分ける。削除は `qConfirm` 後に `/削除` を呼ぶ。
   登録・更新ボタンは初期値の設定や取得だけでは有効にしない。`use編集変更()` の `入力変更` をフォームの input / change に接続し、明細の行追加・削除やファイル選択、別画面で確定した色は `変更した()` を呼ぶ。一度編集したら元の値に戻しても有効のまま。レコードを読み直した時と保存成功時にリセットし、検証失敗・通信失敗では再試行できるよう維持する。ボタンだけでなく送信処理でも同条件を確認する。タブ切替、表示整形、非編集操作では有効にしない。無効な登録・更新・保存は、Webの共通スタイルでグレー表示する。確認は `frontend_web/checks/maintenance-edit-activation.mjs`。
4. 数値入力は内部値をカンマなし文字列で保持し、表示時だけ整形する。空欄を `0` にしない。
5. プルダウンのラベルは `商品ID` ではなく `商品` など業務名にし、選択肢は `ID : 名称` にする。

### 単価・金額の表示と入力
- 参照表示は `utils/伝票金額.ts` の `単価表示`（小数2桁）・`金額表示`（円、整数）に揃える。
- 編集可能な単価・金額は `components/_share/qMoneyInput.vue` を使う。編集欄に入るとカンマなしで全選択し、離れるとカンマ区切りに戻す。フォーカスの出入りだけで入力値や自動計算／手入力の状態を変更しない。通常の数量入力はここに含めない。

## 明細型編集画面

明細型マスタや明細型トランザクションの編集画面では、ヘッダー form と `明細一覧` 配列を分ける。

実装パターン:

1. 明細行の Form 型を定義する。
2. 数値欄は空欄を扱えるよう string で保持する。
3. 行追加時は空行を push する。
4. 行削除時は `明細SEQ` を 1 から再採番する。
5. 送信前に空行除去、trim、数値変換を行う。
6. 表示専用の計算値は payload に含めない。
7. backend schema にない項目を送らない。

代表実装:

- `frontend_web/src/components/Mマスタ/M商品構成/M商品構成編集.vue`
- `frontend_web/src/components/Tトラン/T生産/T生産編集.vue`

## 共通実装を変更するとき

- Vue 3 Composition API / `<script setup lang="ts">` を使い、API項目名はバックエンドと揃える。
- `qAlert` / `qConfirm` は `@/utils/qAlert` から使い、標準 `alert` / `confirm` を画面ごとに追加しない。
- `_share`、AiDiy関連部品、`utils`、`api` を変える場合は、Web / Avatar の現存する対応実装を検索し、共有する契約の変更だけを両方へ反映する。画面固有の差分を無条件にコピーしない。
- Task / Team の画面は `frontend_aide/src/components/タスクチーム/` が所有する。Web / Avatar に旧画面を追加し直さない。
- CSS のコピーは自動同期されない。共通UIの変更後は両方の型検査と表示を確認する。
- 認証の保存・遷移は [Pinia Store](./frontend_web,Pinia Storeパターン.md)、[APIクライアント](./frontend_web,frontend_avatar,共通APIクライアントパターン.md)、[JWT認証](./backend_server,frontend_web,frontend_avatar,JWT認証フロー.md) を正本とし、画面へ再実装しない。権限IDは文字列として比較する。

## 注意点
- メニューカード追加だけでは遷移できない。router、カテゴリメニュー、必要ならトップ / メインメニューを確認する。
- TypeScript の `strictNullChecks` は無効なので型エラーが出にくいが、`npm run type-check` は必ず実行する。
- `npm run build` は `dist` を生成するため、明示指示がない限り通常確認では実行しない。
- API URL は `baseURL: '/'` と Vite Proxy 前提。`http://127.0.0.1:8091` を画面へ直書きしない。

## 確認方法
1. `npm run dev` でブラウザを開き、追加ルートへ直接アクセスする。
2. 一覧表示 → 編集 → 保存 → 一覧に戻る動線を確認する。
3. `npm run type-check` で型エラーがないことを確認する。Avatarの対応実装も変更した場合はそちらでも実行する。
4. DevTools Network で `/core` / `/apps` の呼び先、payload、`status/message/data` を確認する。
5. 日本語URLをリロードし、ログイン済みなら同じ画面へ復帰することを確認する。

一覧の件数・ページング・ソート、登録・変更・削除後の再取得、DevTools Termの警告とNetworkの401 / 403 / 500も確認します。
