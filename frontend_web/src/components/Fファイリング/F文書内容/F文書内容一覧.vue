<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../../../stores/auth';
import { consumeReturnMessage } from '../../../utils/listSessionState';
import QTable from '../../_share/qTublerFrame.vue';
import BooleanMark from '../../_share/qBooleanCheckbox.vue';
import type { Column } from '../../../types/qTubler';
import F列フィルタ入力 from '../F列フィルタ入力.vue';
import { F列フィルタ } from '../F列フィルタ';
import F一覧オプション from '../F一覧オプション.vue';
import F画面見出し from '../F画面見出し.vue';
import { F一覧遷移 } from '../F画面遷移';
import { ブラウザーでPDFを開く, 手動印刷可, 印刷済を記録, 変更あり, 文書操作, 文書ダウンロード, 文書エラー } from './文書API';
import type { 一覧結果, 文書, 更新情報 } from './文書API';
import { 用紙サイズ表示 } from '../用紙サイズ';

const columns: Column[] = [
  { key: '文書日付', label: '文書日付', width: '120px', sortable: false },
  { key: '文書分類名', label: '文書分類', width: '128px', sortable: false },
  { key: 'タイトル', label: 'タイトル', width: '200px', sortable: false },
  { key: '取引先', label: '取引先', width: '168px', sortable: false },
  { key: '金額', label: '金額', align: 'right', width: '104px', sortable: false },
  { key: '伝票キー', label: '伝票キー', width: '214px', sortable: false },
  { key: '伝票番号', label: '先方伝票番号', width: '145px', sortable: false },
  { key: '用紙サイズ', label: '用紙サイズ', width: '110px', sortable: false },
  { key: 'ファイル', label: 'ファイル', width: '330px', sortable: false },
  { key: '印刷状況', label: '印刷状況', width: '148px', sortable: false },
];
const route = useRoute(), router = useRouter(), auth = useAuthStore();
const 条件 = reactive({ 文書分類ID: '', 開始日付: '', 終了日付: '', キーワード: '', 件数制限: true, 無効も表示: false });
const 表示列 = computed<Column[]>(() => 条件.無効も表示
  ? [...columns, { key: '有効', label: '有効', width: '60px', align: 'center', sortable: false }] : columns);
const 列 = F列フィルタ(columns.map(column => column.key), () => void 検索(1, false, false, true));
let 適用列: Record<string, string> = {};
const 結果 = ref<一覧結果>({ items: [], total: 0, limit: 30, ページ: 1 });
const ページ数 = computed(() => Math.max(1, Math.ceil(結果.value.total / 結果.value.limit)));
const エラー = ref(''), 通知 = ref(''), 読込中 = ref(false), ダウンロード中 = ref('');
let 初回ページ = 1, 読込: AbortController | undefined;
let 適用条件: typeof 条件, 確認中 = false, timer: number | undefined;
const 文書操作中 = ref(false);
type 改訂結果 = Pick<一覧結果, 'items' | 'total' | 'ページ' | 'limit'>;
const 改訂表示 = reactive<Record<string, { 最新ID: string; 行?: 改訂結果; 読込中: boolean; エラー: string }>>({});
let 復元する束: string[] = [];
function 開閉(id: string, bundle: string) {
  if (改訂表示[bundle]) { delete 改訂表示[bundle]; return; }
  void 改訂を読む(id, bundle);
}
async function 改訂を読む(id: string, bundle: string, page = 1) {
  const target = { 最新ID: id, 読込中: true, エラー: '', 行: 改訂表示[bundle]?.行 };
  改訂表示[bundle] = target;
  const current = 改訂表示[bundle];
  try {
    current.行 = await 文書操作<改訂結果>('改訂一覧', { 文書ID: id, ページ: page,
      無効も表示: 適用条件.無効も表示 }, 離脱.signal);
  } catch (err) {
    if (!離脱.signal.aborted) current.エラー = 文書エラー(err, '改訂履歴を読み込めませんでした。');
  } finally { current.読込中 = false; }
}
function 改訂ページ数(bundle: string) {
  const info = 改訂表示[bundle]?.行;
  return info ? Math.ceil(info.total / info.limit) : 1;
}
const 離脱 = new AbortController();
const { メニュー, 戻り先, 子画面, saveListSession, resetOrRestoreListSession } =
  F一覧遷移({
    getState: () => ({ 認証利用者ID: auth.user?.利用者ID, ...条件, 列フィルタ: 列.snapshot(), 展開: Object.keys(改訂表示), ページ: 結果.value.ページ }),
    applyState: state => {
      if (!auth.user?.利用者ID || auth.user.利用者ID !== state.認証利用者ID) return;
      条件.文書分類ID = typeof state.文書分類ID === 'string' ? state.文書分類ID : '';
      for (const key of ['開始日付', '終了日付', 'キーワード'] as const) {
        if (typeof state[key] === 'string') 条件[key] = state[key];
      }
      列.restore(state.列フィルタ);
      if (Array.isArray(state.展開)) 復元する束 = state.展開.filter(key => typeof key === "string").slice(0, 30);
      条件.件数制限 = state.件数制限 !== false;
      条件.無効も表示 = state.無効も表示 === true;
      if (Number.isSafeInteger(state.ページ) && state.ページ > 0) 初回ページ = state.ページ;
    },
  });
const fmt = new Intl.NumberFormat('ja-JP');

async function 検索(ページ = 1, 自動 = false, 条件適用 = !自動, 列適用 = 条件適用) {
  if (条件適用 || !適用条件) 適用条件 = { ...条件 };
  if (列適用) 適用列 = 列.snapshot();
  const 条件値 = 適用条件;
  読込?.abort();
  const controller = new AbortController(); 読込 = controller;
  読込中.value = true;
  if (!自動) エラー.value = '';
  try {
    const data = await 文書操作<一覧結果>('一覧', { ...条件値, 列フィルタ: 適用列, ページ, 文書分類ID: 条件値.文書分類ID || null,
      開始日付: 条件値.開始日付 || null, 終了日付: 条件値.終了日付 || null }, controller.signal);
    if (!controller.signal.aborted) {
      結果.value = data;
      const visible = new Set(data.items.filter(row => (row.版数 ?? 1) > 1).map(row => row.文書束ID));
      for (const bundle of Object.keys(改訂表示)) if (!visible.has(bundle)) delete 改訂表示[bundle];
      for (const row of data.items) {
        const id = row.文書束ID;
        if (visible.has(id) && (改訂表示[id] || 復元する束.includes(id))) {
          void 改訂を読む(row.文書ID, id, 改訂表示[id]?.行?.ページ ?? 1);
        }
      }
      復元する束 = [];
    }
  } catch (e) {
    if (!controller.signal.aborted && !自動) エラー.value = 文書エラー(e, '文書を検索できませんでした。');
  } finally { if (!controller.signal.aborted) 読込中.value = false; }
}
async function 確認() {
  if (確認中 || 読込中.value || document.hidden) return;
  確認中 = true;
  const 前回読込 = 読込;
  try {
    const stamp = await 文書操作<更新情報>('更新確認', {}, 離脱.signal);
    if (!離脱.signal.aborted && 前回読込 === 読込 && 変更あり(結果.value.更新情報, stamp)) {
      await 検索(結果.value.ページ, true);
    }
  } catch { /* 一時的な通信エラーでは一覧を消さない */ }
  finally { 確認中 = false; }
}
function 編集先(id?: string) {
  return 子画面('F文書内容編集', { モード: id ? '編集' : '新規', 文書ID: id });
}
function 行を開く(row: 文書) {
  saveListSession();
  void router.push(編集先(row.文書ID));
}
async function ダウンロード(row: Pick<文書, '文書ID' | 'ファイル名'>) {
  if (ダウンロード中.value) return;
  ダウンロード中.value = row.文書ID; エラー.value = '';
  try { await 文書ダウンロード(row, 離脱.signal); }
  catch (e) { if (!離脱.signal.aborted) エラー.value = 文書エラー(e, 'ファイルを取得できませんでした。'); }
  finally { ダウンロード中.value = ''; }
}
async function 手動印刷(id: string) {
  if (文書操作中.value) return;
  文書操作中.value = true; エラー.value = ''; 通知.value = '';
  try {
    if (await ブラウザーでPDFを開く(id, 離脱.signal)) {
      通知.value = '別タブのPDFから印刷し、完了後に「印刷済みを記録」を押してください。';
    }
  } catch (e) { if (!離脱.signal.aborted) エラー.value = 文書エラー(e, '原本PDFを開けませんでした。'); }
  finally { 文書操作中.value = false; }
}
async function 印刷確認(row: Pick<文書, '文書ID' | 'タイトル'>) {
  if (文書操作中.value) return;
  文書操作中.value = true; エラー.value = '';
  try {
    const data = await 印刷済を記録(row, 離脱.signal);
    if (data) {
      const current = 結果.value.items.find(item => item.文書ID === data.文書ID);
      if (current) current.印刷確認日時 = data.印刷確認日時;
      通知.value = '印刷済みを記録しました。';
    }
  } catch (e) { if (!離脱.signal.aborted) エラー.value = 文書エラー(e, '印刷確認を登録できませんでした。'); }
  finally { 文書操作中.value = false; }
}
onMounted(() => {
  resetOrRestoreListSession(); 通知.value = consumeReturnMessage(route)?.message ?? '';
  void 検索(初回ページ); timer = window.setInterval(() => void 確認(), 15000);
});
onBeforeUnmount(() => { if (timer !== undefined) clearInterval(timer); 読込?.abort(); 離脱.abort(); });
</script>
<template>
  <div class="page-container">
    <F画面見出し title="【 F文書内容 】ファイリング" :menu="メニュー" :back="戻り先" />
    <div class="content editor-content"><section class="section">
      <p class="filing-note">ログイン中の利用者が登録した文書だけを表示します。</p>
      <form class="toolbar filing-list-toolbar" aria-label="検索条件" @submit.prevent="検索()">
        <div class="filing-search-panel">
          <label class="detail-row"><span class="detail-label">文書分類</span>
            <span class="detail-value"><select aria-label="文書分類" v-model="条件.文書分類ID" class="detail-input"><option value="">すべて</option>
              <option v-for="value in (結果.文書分類候補 ?? [])" :key="value.文書分類ID" :value="value.文書分類ID">{{ value.文書分類名 }}{{ value.有効 ? '' : '（無効）' }}</option>
            </select></span>
          </label>
          <div class="detail-row"><span class="detail-label">日付範囲</span>
            <span class="detail-value date-range"><input v-model="条件.開始日付" aria-label="開始日" class="detail-input" type="date">
              <span class="date-separator">〜</span><input v-model="条件.終了日付" aria-label="終了日" class="detail-input" type="date"></span>
          </div>
          <label class="detail-row"><span class="detail-label">キーワード</span>
            <span class="detail-value"><input aria-label="キーワード" v-model="条件.キーワード" class="detail-input" maxlength="160" placeholder="タイトル・ファイル名・取引先・備考・伝票番号"></span>
          </label>
        </div>
        <button type="submit" class="btn btn-primary filing-search-submit" :disabled="読込中">再検索</button>
        <RouterLink class="btn btn-success filing-new" :to="編集先()" @click="saveListSession">新規登録</RouterLink>
      </form>
      <F一覧オプション v-model:limit="条件.件数制限" v-model:inactive="条件.無効も表示" @change="検索()" />
      <p v-if="通知" role="status">{{ 通知 }}</p><p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
      <QTable class="filing-list" :columns="表示列" :rows="結果.items" row-key="文書ID"
        :current-page="結果.ページ" :total-pages="ページ数" :total-count="結果.total" :total-all="結果.total_all ?? 結果.total" :has-filter="結果.total_all !== undefined && 結果.total !== 結果.total_all"
        :empty-text="読込中 ? '読み込み中…' : '文書がありません。'" @page="検索($event, false, false)" @row-dblclick="行を開く">
        <template #filter="{ column }">
          <F列フィルタ入力 v-if="column.key in 列.values" :label="column.label" :value="列.values[column.key]" :options="column.key === '印刷状況' ? ['印刷済み', '印刷未確認'] : undefined"
            @change="列.change(column.key, $event)" />
        </template>
        <template #cell="{ row, column, value }">
          <template v-if="column.key === 'タイトル'">
            <RouterLink class="filing-record-link" :to="編集先(row.文書ID)" @click="saveListSession">{{ value }}</RouterLink>
          </template>
          <span v-else-if="column.key === '伝票番号'">{{ row.伝票キー ? '' : value }}</span>
          <span v-else-if="column.key === '金額'">{{ value == null ? '' : fmt.format(value) + '円' }}</span>
          <span v-else-if="column.key === '用紙サイズ'">{{ row.用紙サイズ ? 用紙サイズ表示(row.用紙サイズ) : '未設定' }}</span>
          <div v-else-if="column.key === 'ファイル'">
            <div class="filing-cell-actions">
              <button v-if="row.版数 > 1" type="button" class="btn btn-secondary"
                :aria-expanded="!!改訂表示[row.文書束ID]" :aria-controls="'versions-' + row.文書束ID"
                @click="開閉(row.文書ID, row.文書束ID)">{{ 改訂表示[row.文書束ID] ? '▲' : '▼' }} 改訂履歴（{{ row.版数 }}版）</button>
              <button type="button" class="btn btn-secondary" :disabled="!!ダウンロード中" @click="ダウンロード({ 文書ID: row.文書ID, ファイル名: row.ファイル名 })">{{ row.ファイル名 }}</button>
              <template v-if="手動印刷可({ 有効: row.有効, ファイル名: row.ファイル名 })">
                <button type="button" class="btn btn-secondary" :disabled="文書操作中" @click="手動印刷(row.文書ID)">ブラウザーで印刷</button>
                <RouterLink class="btn btn-secondary" :to="子画面('F文書印刷一覧', { 文書ID: row.文書ID })" @click="saveListSession">F文書印刷へ</RouterLink>
              </template>
            </div>
            <div v-if="改訂表示[row.文書束ID]" :id="'versions-' + row.文書束ID" class="filing-versions">
              <p v-if="改訂表示[row.文書束ID].読込中" role="status">読み込み中…</p>
              <p v-if="改訂表示[row.文書束ID].エラー" role="alert">{{ 改訂表示[row.文書束ID].エラー }}</p>
              <ul v-if="改訂表示[row.文書束ID].行">
                <li v-for="version in 改訂表示[row.文書束ID].行!.items" :key="version.文書ID" class="filing-cell-actions">
                  <RouterLink class="filing-record-link" :to="編集先(version.文書ID)" @click="saveListSession">{{ version.タイトル }}</RouterLink>
                  <small v-if="version.用紙サイズ">{{ 用紙サイズ表示(version.用紙サイズ) }}</small>
                  <small>{{ new Date(version.登録日時).toLocaleString('ja-JP') }}{{ version.有効 ? '' : '（無効）' }}</small>
                  <button type="button" class="btn btn-secondary" :disabled="!!ダウンロード中" @click="ダウンロード(version)">{{ version.ファイル名 }}</button>
                </li>
              </ul>
              <div v-if="改訂ページ数(row.文書束ID) > 1" class="filing-cell-actions">
                <button type="button" class="btn btn-secondary" :disabled="改訂表示[row.文書束ID].読込中 || 改訂表示[row.文書束ID].行!.ページ <= 1"
                  @click="改訂を読む(row.文書ID, row.文書束ID, 改訂表示[row.文書束ID].行!.ページ - 1)">前へ</button>
                {{ 改訂表示[row.文書束ID].行!.ページ }} / {{ 改訂ページ数(row.文書束ID) }}
                <button type="button" class="btn btn-secondary" :disabled="改訂表示[row.文書束ID].読込中 || 改訂表示[row.文書束ID].行!.ページ >= 改訂ページ数(row.文書束ID)"
                  @click="改訂を読む(row.文書ID, row.文書束ID, 改訂表示[row.文書束ID].行!.ページ + 1)">次へ</button>
              </div>
            </div>
          </div>
          <div v-else-if="column.key === '印刷状況'" class="filing-cell-actions">
            <span v-if="row.印刷確認日時">印刷済み <small>{{ new Date(row.印刷確認日時).toLocaleString('ja-JP') }}</small></span>
            <template v-else><span>印刷未確認</span>
              <button v-if="row.有効" type="button" class="btn btn-secondary" :disabled="文書操作中" @click="印刷確認({ 文書ID: row.文書ID, タイトル: row.タイトル })">印刷済みを記録</button>
            </template>
          </div>
          <BooleanMark v-else-if="column.key === '有効'" :checked="Boolean(value)" aria-label="有効状態" />
          <span v-else>{{ value }}</span>
        </template>
      </QTable>
    </section></div>
  </div>
</template>
<style scoped src="../../../assets/edit-common.css"></style>
<style scoped src="../F一覧共通.css"></style>
<style scoped>
.filing-versions { margin-top: 6px; padding: 4px 8px; border-left: 3px solid #b3e5fc; }
.filing-versions ul { margin: 0; padding: 0; list-style: none; }
.filing-versions li + li { margin-top: 4px; }
</style>
