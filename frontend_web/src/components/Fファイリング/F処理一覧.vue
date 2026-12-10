<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import apiClient from '../../api/client';
import { useAuthStore } from '../../stores/auth';
import QTable from '../_share/qTublerFrame.vue';
import type { Column } from '../../types/qTubler';
import F画面見出し from './F画面見出し.vue';
import { F一覧遷移 } from './F画面遷移';
import { qConfirm } from '../../utils/qAlert';
import { ブラウザーでPDFを開く, 印刷済を記録, プリンター候補, 変更あり, 文書ダウンロード, 文書エラー, 文書操作 } from './F文書内容/文書API';
import type { 文書, 更新情報 } from './F文書内容/文書API';

type Job = { ID: string; 文書ID: string; タイトル: string; 状態: string; エラー: string; 受付日時: string;
  取引先?: string; 伝票ID?: string; プリンター?: string; 部数?: number; OSジョブID?: string; 印刷確認日時?: string | null };
type Pdf = Pick<文書, '文書ID' | 'タイトル' | '印刷確認日時' | '分類プリンター'>;

const props = defineProps<{ 種別: 'F発行' | 'F印刷' }>();
const route = useRoute(), auth = useAuthStore();
const 印刷 = computed(() => props.種別 === 'F印刷');
const columns = computed<Column[]>(() => [
  { key: '受付日時', label: '受付日時', sortable: false },
  { key: 'タイトル', label: '文書', sortable: false },
  { key: '送信情報', label: 印刷.value ? 'プリンター・部数' : '取引先', sortable: false },
  { key: '状態', label: '状態', sortable: false },
  { key: '処理結果', label: '処理結果', sortable: false },
  { key: '操作', label: '操作', sortable: false },
]);
const life = new AbortController();
const 運転先 = ref<string | null>(null), 待機理由 = ref('');
const 行 = ref<Job[]>([]), 状態 = ref(''), エラー = ref(''), 通知 = ref('');
const ページ = ref(1), 全件 = ref(0), 開始済み = ref(false), 処理中 = ref(false);
const プリンター一覧 = ref<string[]>([]), 指定 = ref(''), 部数 = ref(1), 文書ID = ref('');
const プリンター案内 = ref('');
const PDF一覧 = ref<Pdf[]>([]);
const 選択原本 = computed(() => PDF一覧.value.find(doc => doc.文書ID === 文書ID.value));
const 既定印刷先 = computed(() => 運転先.value || 指定.value);
const 印刷先 = computed(() => 選択原本.value?.分類プリンター || 既定印刷先.value);
const requestId = ref('');
const { メニュー, 戻り先, 子画面, saveListSession, resetOrRestoreListSession } = F一覧遷移({
  getState: () => ({ 利用者ID: auth.user?.利用者ID, ページ: ページ.value, 文書ID: 文書ID.value }),
  applyState: saved => {
    if (!auth.user?.利用者ID || auth.user.利用者ID !== saved.利用者ID) return;
    if (Number.isSafeInteger(saved.ページ) && saved.ページ >= 1 && saved.ページ <= 100_000) ページ.value = saved.ページ;
    if (typeof saved.文書ID === 'string') 文書ID.value = saved.文書ID;
  },
});
let timer: number | undefined;
let revision = 0;
let listBusy = false, checking = false;
let 更新印: 更新情報 | undefined;
const printerKey = computed(() => 'F印刷_プリンター:' + (auth.user?.利用者ID || ''));


async function call<T>(name: string, body: object = {}, type = props.種別) {
  const { data } = await apiClient.post<{ status: string; data: T; message: string }>(
    '/core/' + type + '/' + name, body, { signal: life.signal },
  );
  if (data.status !== 'OK') throw new Error(data.message || '操作できませんでした。');
  return data.data;
}

async function 更新(自動 = false) {
  if (listBusy) return;
  listBusy = true;
  const v = revision;
  try {
    const result = await call<{ items: Job[]; total: number; スレッド: string; 処理プリンター?: string | null; 待機理由?: string; 更新情報: 更新情報 }>('処理一覧', { ページ: ページ.value });
    if (v === revision) {
      行.value = result.items; 全件.value = result.total; 状態.value = result.スレッド; 運転先.value = result.処理プリンター ?? null; 待機理由.value = result.待機理由 ?? ''; 更新印 = result.更新情報; 開始済み.value = true;
    }
  } catch (e) {
    if (!自動 && !life.signal.aborted && v === revision) エラー.value = 文書エラー(e, '処理一覧を取得できません。');
  } finally {
    listBusy = false;
    if (v !== revision && !life.signal.aborted) void 更新();
  }
}

async function 確認() {
  if (checking || listBusy || document.hidden) return;
  checking = true;
  const v = revision, type = props.種別;
  try {
    const stamp = await call<更新情報 & { スレッド: string; 処理プリンター?: string | null; 待機理由?: string }>('更新確認', {}, type);
    if (v === revision && !life.signal.aborted) {
      状態.value = stamp.スレッド; 運転先.value = stamp.処理プリンター ?? null; 待機理由.value = stamp.待機理由 ?? '';
      if (変更あり(更新印, stamp)) {
        await 更新(true);
        const selected = 文書ID.value;
        if (印刷.value && selected && v === revision && !life.signal.aborted) {
          const doc = await 文書操作<文書>('取得', { 文書ID: selected }, life.signal);
          const current = PDF一覧.value.find(row => row.文書ID === doc.文書ID);
          if (current) { current.印刷確認日時 = doc.印刷確認日時; current.分類プリンター = doc.分類プリンター; }
        }
      }
    }
  } catch { /* 一覧を残し、次の周期で確認 */ }
  finally { checking = false; }
}

async function 候補更新() {
  try {
    const [printerResult, pdfResult] = await Promise.allSettled([
      プリンター候補(life.signal), call<Pdf[]>('PDF候補', {}, 'F印刷'),
    ]);
    if (!印刷.value || life.signal.aborted) return;
    const printers = printerResult.status === 'fulfilled' ? printerResult.value : [];
    プリンター案内.value = printerResult.status === 'rejected'
      ? 文書エラー(printerResult.reason, 'Coreホストのプリンターを取得できません。') : '';
    プリンター一覧.value = printers;
    if (指定.value && !printers.includes(指定.value)) 指定.value = '';
    else if (!指定.value) {
      try {
        const saved = localStorage.getItem(printerKey.value);
        if (saved && printers.includes(saved)) 指定.value = saved;
      } catch { /* 設定保存不可でも選択は可能 */ }
    }
    if (pdfResult.status === 'rejected') throw pdfResult.reason;
    const docs = pdfResult.value;
    const key = route.query.文書ID || 文書ID.value;
    if (typeof key === 'string' && /^[0-9a-f]{32}$/.test(key)) {
      if (!docs.some(row => row.文書ID === key)) {
        const row = await 文書操作<文書>('取得', { 文書ID: key }, life.signal);
        if (row.有効 && /\.pdf$/i.test(row.ファイル名)) docs.unshift(row);
      }
      if (docs.some(row => row.文書ID === key)) 文書ID.value = key;
    }
    PDF一覧.value = docs;
  } catch (e) {
    if (!life.signal.aborted) エラー.value = 文書エラー(e, 'PDF候補を取得できません。');
  }
}

async function 操作(fn: () => Promise<void>) {
  if (処理中.value) return;
  処理中.value = true;
  エラー.value = ''; 通知.value = '';
  try { await fn(); }
  catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, '操作に失敗しました。'); }
  finally { 処理中.value = false; }
}

function 制御(操作名: '開始' | '停止') {
  return 操作(async () => {
    const printer = 印刷.value && 操作名 === '開始' ? 指定.value : null;
    状態.value = await call<string>('スレッド', { 操作: 操作名, プリンター: printer });
    if (printer && 状態.value === '稼働中') 運転先.value = printer;
    if (状態.value !== '稼働中') 待機理由.value = '';
    if (状態.value === '停止中') 運転先.value = null;
  });
}
function 再試行(id: string) {
  return 操作(async () => { await call('再試行', { 依頼ID: id }); 通知.value = '再試行を受け付けました。'; await 更新(); });
}
function PDF取得(id: string) {
  return 操作(async () => {
    const doc = await 文書操作<文書>('取得', { 文書ID: id }, life.signal);
    await 文書ダウンロード(doc, life.signal);
  });
}
function 手動印刷() {
  return 操作(async () => {
    if (文書ID.value && await ブラウザーでPDFを開く(文書ID.value, life.signal)) {
      通知.value = '別タブのPDFから印刷し、完了後に「印刷済みを記録」を押してください。';
    }
  });
}
function 印刷確認(row: Pick<文書, '文書ID' | 'タイトル'>) {
  return 操作(async () => {
    const data = await 印刷済を記録(row, life.signal);
    if (!data) return;
    const current = PDF一覧.value.find(doc => doc.文書ID === data.文書ID);
    if (current) current.印刷確認日時 = data.印刷確認日時;
    for (const job of 行.value) {
      if (job.文書ID === data.文書ID) job.印刷確認日時 = data.印刷確認日時;
    }
    通知.value = '印刷済みを記録しました。';
  });
}

function 印刷登録() {
  return 操作(async () => {
    if (!印刷先.value || !文書ID.value || !Number.isInteger(部数.value) || 部数.value < 1 || 部数.value > 20) {
      エラー.value = 'PDFとプリンターを選び、部数を1〜20で指定してください。'; return;
    }
    const body = { 文書ID: 文書ID.value, プリンター: 既定印刷先.value || null, 確認先: 印刷先.value, 部数: 部数.value };
    const title = PDF一覧.value.find(row => row.文書ID === body.文書ID)?.タイトル;
    if (!await qConfirm(`「${title}」を「${body.確認先}」へ ${body.部数} 部、印刷依頼しますか？`)) return;
    if (!requestId.value) requestId.value = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      n => n.toString(16).padStart(2, '0')).join('');
    await call('登録', { ...body, 依頼ID: requestId.value });
    requestId.value = '';
    通知.value = '印刷依頼を登録しました。F印刷が停止中、または印刷先が使用中なら待機します。';
    ページ.value = 1; await 更新();
  });
}
function 表示日時(date: string) { return new Date(date).toLocaleString('ja-JP'); }

watch([文書ID, 印刷先, 部数], () => { requestId.value = ''; });
watch(指定, value => { try { if (value) localStorage.setItem(printerKey.value, value); } catch { /* noop */ } });
watch(ページ, () => { revision++; void 更新(); });
watch(() => route.query.文書ID, () => { if (印刷.value) void 候補更新(); });
onMounted(() => {
  resetOrRestoreListSession();
  void 更新();
  if (印刷.value) void 候補更新();
  timer = window.setInterval(() => void 確認(), 15000);
});
onBeforeUnmount(() => { if (timer !== undefined) clearInterval(timer); life.abort(); });
</script>

<template>
  <div class="page-container">
    <F画面見出し :title="'【 ' + 種別 + ' 】一覧'" :menu="メニュー" :back="戻り先" :disabled="処理中" />
    <div class="content editor-content"><section class="section">
    <div class="toolbar filing-toolbar-fields">
      <strong>処理スレッド：{{ 状態 || '確認中' }}</strong>
      <template v-if="印刷">
        <label class="filing-search-field"><span class="filing-search-label">既定プリンター</span> <select aria-label="プリンター" v-model="指定" class="detail-input" :disabled="処理中 || 状態 === '稼働中' || 状態 === '停止処理中'">
          <option value="">選択してください</option><option v-for="name in プリンター一覧" :key="name">{{ name }}</option>
        </select></label>
        <button type="button" class="btn btn-secondary" :disabled="処理中" @click="操作(候補更新)">候補を再取得</button>
      </template>
      <button type="button" class="btn btn-primary" :disabled="!auth.isAdmin || 状態 !== '停止中' || 処理中 || (印刷 && !指定)" @click="制御('開始')">開始</button>
      <button type="button" class="btn btn-danger" :disabled="!auth.isAdmin || 状態 !== '稼働中' || 処理中" @click="制御('停止')">停止</button>
      <span v-if="印刷 && 運転先">稼働中の既定：{{ 運転先 }}</span><span v-if="印刷 && 待機理由">{{ 待機理由 }}</span>
      <span>停止は処理中の1件が終わってから反映します。<template v-if="!auth.isAdmin"> 開始・停止は管理者が操作します。</template></span>
    </div>

    <form v-if="印刷" class="toolbar filing-toolbar-fields" @submit.prevent="印刷登録">
      <label class="filing-search-field"><span class="filing-search-label">原本PDF</span> <select aria-label="原本PDF" v-model="文書ID" class="detail-input" :disabled="処理中" required>
        <option value="">選択してください</option><option v-for="doc in PDF一覧" :key="doc.文書ID" :value="doc.文書ID">{{ doc.タイトル }}</option>
      </select></label>
      <label class="filing-search-field"><span class="filing-search-label">部数</span> <input v-model.number="部数" class="detail-input copies" type="number" min="1" max="20" step="1" :disabled="処理中" required></label>
      <button type="submit" class="btn btn-primary" :disabled="処理中 || !文書ID || !印刷先 || !!選択原本?.印刷確認日時">印刷依頼</button>
      <button type="button" class="btn btn-secondary" :disabled="処理中 || !文書ID" @click="手動印刷">ブラウザーで印刷</button>
      <template v-if="選択原本">
        <span v-if="印刷先">自動印刷先：{{ 印刷先 }}（{{ 選択原本.分類プリンター ? '文書分類' : '既定' }}）</span>
        <span v-if="選択原本.印刷確認日時">印刷済み {{ 表示日時(選択原本.印刷確認日時) }}</span>
        <template v-else><span>印刷未確認</span>
          <button type="button" class="btn btn-secondary" :disabled="処理中" @click="印刷確認(選択原本)">印刷済みを記録</button>
        </template>
      </template>
      <span v-if="プリンター案内">{{ プリンター案内 }}</span>
      <span v-else-if="!プリンター一覧.length">Coreホストのプリンター候補がありません。</span>
    </form>
    <p v-else class="note">T商品売上の編集画面から保存済み伝票をPDF発行できます。</p>

    <p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
    <p v-if="通知" role="status">{{ 通知 }}</p>
    <QTable class="filing-list" :columns="columns" :rows="行" row-key="ID"
      :total-count="全件" :total-all="全件" :current-page="開始済み ? ページ : 1"
      :total-pages="Math.max(1, Math.ceil(全件 / 30))" :empty-text="開始済み ? '依頼はありません。' : '読み込み中…'"
      @page="ページ = $event">
      <template #cell="{ row, column, value }">
        <span v-if="column.key === '受付日時'">{{ 表示日時(value) }}</span>
        <span v-else-if="column.key === '送信情報'">{{ 印刷 ? row.プリンター + ' / ' + row.部数 + ' 部' : row.取引先 }}</span>
        <span v-else-if="column.key === '状態'">{{ value }}<small v-if="印刷 && row.印刷確認日時"> / 文書: 印刷済み</small></span>
        <span v-else-if="column.key === '処理結果'">{{ row.エラー || row.OSジョブID || '' }}</span>
        <div v-else-if="column.key === '操作'" class="filing-cell-actions">
          <template v-if="row.状態 === '発行済み'">
            <button type="button" class="btn btn-secondary" :disabled="処理中" @click="PDF取得(row.文書ID)">PDF</button>
            <RouterLink class="btn btn-secondary" :to="子画面('F印刷一覧', { 文書ID: row.文書ID })" @click="saveListSession">印刷へ</RouterLink>
          </template>
          <button v-else-if="印刷 && !row.印刷確認日時 && ['スプーラー受付済み', '要確認'].includes(row.状態)"
            type="button" class="btn btn-secondary" :disabled="処理中" @click="印刷確認({ 文書ID: row.文書ID, タイトル: row.タイトル })">印刷済みを記録</button>
          <button v-else-if="!印刷 && row.状態 === '失敗'" type="button" class="btn btn-secondary" :disabled="処理中" @click="再試行(row.ID)">再試行</button>
        </div>
        <span v-else>{{ value }}</span>
      </template>
    </QTable>
    </section></div>
  </div>
</template>

<style scoped src="../../assets/edit-common.css"></style>
<style scoped src="./F一覧共通.css"></style>
<style scoped>
.copies { width: 70px; }
.note { margin: 0 0 8px; }
</style>
