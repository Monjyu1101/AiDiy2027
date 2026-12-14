<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import apiClient from '../../api/client';
import { useAuthStore } from '../../stores/auth';
import QTable from '../_share/qTublerFrame.vue';
import BooleanMark from '../_share/qBooleanCheckbox.vue';
import type { Column } from '../../types/qTubler';
import F列フィルタ入力 from './F列フィルタ入力.vue';
import { F列フィルタ } from './F列フィルタ';
import F一覧オプション from './F一覧オプション.vue';
import F画面見出し from './F画面見出し.vue';
import SalesIssueDialog from './F文書発行/売上PDF発行.vue';
import { 既定用紙サイズ, 用紙サイズ一覧, 用紙サイズ表示, type 用紙サイズ } from './用紙サイズ';
import { F一覧遷移 } from './F画面遷移';
import { qConfirm } from '../../utils/qAlert';
import { ブラウザーでPDFを開く, 印刷済を記録, プリンター候補, 変更あり, 文書ダウンロード, 文書エラー, 文書操作 } from './F文書内容/文書API';
import type { 文書, 更新情報 } from './F文書内容/文書API';

type Job = { ID: string; 文書ID: string; タイトル: string; 状態: string; エラー: string; 受付日時: string;
  用紙サイズ?: 用紙サイズ | null; 取引先?: string; 伝票ID?: string; プリンター?: string; 部数?: number | null; 原本行?: boolean; OSジョブID?: string; 無効?: boolean; 印刷確認日時?: string | null };
type Pdf = Pick<文書, '文書ID' | 'タイトル' | '伝票キー' | '印刷確認日時' | '分類プリンター' | '用紙サイズ'>;

const props = defineProps<{ 種別: 'F文書発行' | 'F文書印刷' }>();
const route = useRoute(), auth = useAuthStore();
const 印刷 = computed(() => props.種別 === 'F文書印刷');
const 対象文書ID = computed(() => {
  const key = route.query.対象文書ID;
  return 印刷.value && typeof key === 'string' && /^[0-9a-f]{32}$/.test(key) ? key : '';
});
const 条件 = reactive({ 状態: '', キーワード: '', 件数制限: true, 無効も表示: false });
const columns = computed<Column[]>(() => [
  { key: '受付日時', label: 印刷.value ? '受付・発行日時' : '受付日時', width: '175px', sortable: false },
  { key: 'タイトル', label: 'タイトル', width: '235px', sortable: false },
  { key: '送信情報', label: 印刷.value ? 'プリンター・部数' : '取引先', width: '175px', sortable: false },
  { key: '用紙サイズ', label: '用紙サイズ', width: '110px', sortable: false },
  { key: '状態', label: '状態', width: '150px', sortable: false },
  ...(印刷.value && 条件.無効も表示
    ? [{ key: '有効', label: '有効', width: '60px', align: 'center' as const, sortable: false }] : []),
  { key: '処理結果', label: '処理結果', width: '250px', sortable: false },
  { key: '操作', label: '操作', width: '230px', sortable: false },
]);
const life = new AbortController();
const 運転先 = ref<string | null>(null), 待機理由 = ref('');
const 行 = ref<Job[]>([]), 状態 = ref(''), エラー = ref(''), 通知 = ref('');
let 適用条件 = { ...条件 };
const 列 = F列フィルタ(columns.value.filter(c => c.key !== "操作").map(c => c.key), () => {
  適用列 = 列.snapshot(); ページ変更(1);
});
let 適用列: Record<string, string> = {};
const 状態候補 = computed(() => ['待機', '処理中', ...(印刷.value ? ['印刷未依頼', '印刷済み', 'スプーラー受付済み'] : ['発行済み']), '要確認', '失敗']);
const ページ = ref(1), 全件 = ref(0), 制限前件数 = ref(0), ページ件数 = ref(30), 開始済み = ref(false), 処理中 = ref(false);
const プリンター一覧 = ref<string[]>([]), 指定 = ref(''), 部数 = ref(1), 文書ID = ref('');
const プリンター案内 = ref('');
const 印刷用紙 = ref<用紙サイズ>(既定用紙サイズ);
const PDF一覧 = ref<Pdf[]>([]);
const 対象文書に一致 = (id: string) => !対象文書ID.value || id === 対象文書ID.value;
const 表示PDF一覧 = computed(() => PDF一覧.value.filter(doc => 対象文書に一致(doc.文書ID)));
const 選択原本 = computed(() => 表示PDF一覧.value.find(doc => doc.文書ID === 文書ID.value));
const 既定印刷先 = computed(() => 運転先.value || 指定.value);
const 印刷先 = computed(() => 選択原本.value?.分類プリンター || 既定印刷先.value);
const requestId = ref('');
const { メニュー, 戻り先, 子画面, saveListSession, resetOrRestoreListSession } = F一覧遷移({
  getState: () => ({ 利用者ID: auth.user?.利用者ID, ページ: ページ.value, 文書ID: 文書ID.value, 列フィルタ: 列.snapshot(), ...条件 }),
  applyState: saved => {
    if (!auth.user?.利用者ID || auth.user.利用者ID !== saved.利用者ID) return;
    if (Number.isSafeInteger(saved.ページ) && saved.ページ >= 1 && saved.ページ <= 100_000) ページ.value = saved.ページ;
    列.restore(saved.列フィルタ);
    条件.件数制限 = saved.件数制限 !== false;
    条件.無効も表示 = saved.無効も表示 === true;
    if (状態候補.value.includes(saved.状態)) 条件.状態 = saved.状態;
    if (typeof saved.キーワード === 'string') 条件.キーワード = saved.キーワード;
    if (typeof saved.文書ID === 'string') 文書ID.value = saved.文書ID;
  },
});
let timer: number | undefined;
let revision = 0;
let listBusy = false, checking = false;
let 更新印: 更新情報 | undefined;
let pdfRevision = 0, 原本再取得 = true;
const printerKey = computed(() => 'F文書印刷_プリンター:' + (auth.user?.利用者ID || ''));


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
    const result = await call<{ items: Job[]; total: number; total_all?: number; ページ?: number; limit?: number; スレッド: string; 処理プリンター?: string | null; 待機理由?: string; 更新情報: 更新情報 }>('処理一覧', { ...適用条件, 列フィルタ: 適用列, ページ: ページ.value,
      ...(対象文書ID.value ? { 文書ID: 対象文書ID.value } : {}) });
    if (v === revision) {
      行.value = result.items; 全件.value = result.total; 制限前件数.value = result.total_all ?? result.total;
      ページ.value = result.ページ ?? ページ.value; ページ件数.value = result.limit ?? 30; 状態.value = result.スレッド; 運転先.value = result.処理プリンター ?? null; 待機理由.value = result.待機理由 ?? ''; 更新印 = result.更新情報; 開始済み.value = true;
    }
  } catch (e) {
    if (!自動 && !life.signal.aborted && v === revision) エラー.value = 文書エラー(e, '処理一覧を取得できません。');
  } finally {
    listBusy = false;
    if (v !== revision && !life.signal.aborted) void 更新();
  }
}

function ページ変更(page: number) {
  ページ.value = page;
  revision++;
  エラー.value = '';
  void 更新();
}
function 再検索() {
  適用条件 = { ...条件 };
  適用列 = 列.snapshot();
  ページ変更(1);
  if (印刷.value) void 原本候補更新();
}

async function 確認() {
  if (checking || listBusy || document.hidden) return;
  checking = true;
  const v = revision, type = props.種別;
  try {
    const stamp = await call<更新情報 & { スレッド: string; 処理プリンター?: string | null; 待機理由?: string }>('更新確認', {}, type);
    if (v === revision && !life.signal.aborted) {
      状態.value = stamp.スレッド; 運転先.value = stamp.処理プリンター ?? null; 待機理由.value = stamp.待機理由 ?? '';
      const changed = 変更あり(更新印, stamp);
      if (changed) await 更新(true);
      if (印刷.value && (changed || 原本再取得) && v === revision && !life.signal.aborted) await 原本候補更新();
    }
  } catch { /* 一覧を残し、次の周期で確認 */ }
  finally { checking = false; }
}

async function 原本候補更新(指定ID?: string, 案内 = false) {
  const v = ++pdfRevision, initialKey = 文書ID.value;
  try {
    const 対象 = 対象文書ID.value;
    const docs = 対象 ? [] : await call<Pdf[]>('PDF候補', {}, 'F文書印刷');
    if (v !== pdfRevision || life.signal.aborted) return;
    const key = 対象 || 指定ID || 文書ID.value;
    if (key && /^[0-9a-f]{32}$/.test(key) && !docs.some(row => row.文書ID === key)) {
      try {
        const row = await 文書操作<文書>('取得', { 文書ID: key }, life.signal);
        if (row.文書ID === key && row.有効 && /\.pdf$/i.test(row.ファイル名)) docs.unshift(row);
      } catch (e) {
        if ((e as { response?: { status?: number } })?.response?.status !== 404) throw e;
      }
    }
    if (v !== pdfRevision || life.signal.aborted || 対象 !== 対象文書ID.value) return;
    PDF一覧.value = docs;
    if (対象 || 指定ID || 文書ID.value === initialKey) 文書ID.value = docs.some(row => row.文書ID === key) ? key : '';
    原本再取得 = false;
  } catch (e) {
    if (v === pdfRevision && !life.signal.aborted) {
      原本再取得 = true;
      if (案内) エラー.value = 文書エラー(e, 'PDF候補を取得できません。');
    }
  }
}

async function 候補更新() {
  const key = 対象文書ID.value || route.query.文書ID;
  await Promise.all([
    原本候補更新(typeof key === 'string' ? key : undefined, true),
    プリンター候補(life.signal).then(printers => {
      if (life.signal.aborted) return;
      プリンター案内.value = '';
      プリンター一覧.value = printers;
      if (指定.value && !printers.includes(指定.value)) 指定.value = '';
      else if (!指定.value) {
        try {
          const saved = localStorage.getItem(printerKey.value);
          if (saved && printers.includes(saved)) 指定.value = saved;
        } catch { /* 設定保存不可でも選択は可能 */ }
      }
    }).catch(e => {
      if (life.signal.aborted) return;
      プリンター一覧.value = [];
      指定.value = '';
      プリンター案内.value = 文書エラー(e, 'Coreホストのプリンターを取得できません。');
    }),
  ]);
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
function 手動印刷(id = 選択原本.value?.文書ID || '') {
  if (!id || !対象文書に一致(id)) return;
  return 操作(async () => {
    if (await ブラウザーでPDFを開く(id, life.signal)) {
      通知.value = '別タブのPDFから印刷し、完了後に「印刷済みを記録」を押してください。';
    }
  });
}
function 印刷確認(row: Pick<文書, '文書ID' | 'タイトル'>) {
  if (!対象文書に一致(row.文書ID)) return;
  return 操作(async () => {
    const data = await 印刷済を記録(row, life.signal);
    if (!data) return;
    const current = PDF一覧.value.find(doc => doc.文書ID === data.文書ID);
    if (current) current.印刷確認日時 = data.印刷確認日時;
    for (const job of 行.value) {
      if (job.文書ID === data.文書ID) job.印刷確認日時 = data.印刷確認日時;
    }
    通知.value = '印刷済みを記録しました。';
    await 更新();
  });
}

function 印刷登録() {
  return 操作(async () => {
    const original = 選択原本.value;
    const 再印刷 = Boolean(対象文書ID.value);
    const copies = 再印刷 ? 1 : 部数.value;
    if (!印刷先.value || !original || !Number.isInteger(copies) || copies < 1 || copies > 20) {
      エラー.value = 再印刷 ? '伝票の原本とプリンターを確認してください。' : 'PDFとプリンターを選び、部数を1〜20で指定してください。'; return;
    }
    const body = { 文書ID: original.文書ID, プリンター: 既定印刷先.value || null, 確認先: 印刷先.value,
      部数: copies, 用紙サイズ: 再印刷 ? (original.用紙サイズ ?? 既定用紙サイズ) : 印刷用紙.value };
    const title = 再印刷 ? (original.伝票キー ?? original.タイトル) : original.タイトル;
    if (!await qConfirm(`「${title}」を「${body.確認先}」へ ${用紙サイズ表示(body.用紙サイズ)}で ${body.部数} 部、印刷依頼しますか？`)) return;
    if (!対象文書に一致(body.文書ID)) return;
    if (!requestId.value) requestId.value = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      n => n.toString(16).padStart(2, '0')).join('');
    await call('登録', { ...body, 依頼ID: requestId.value });
    requestId.value = '';
    通知.value = '印刷依頼を登録しました。F文書印刷が停止中、または印刷先が使用中なら待機します。';
    ページ変更(1);
  });
}
function 表示日時(date: string) { return new Date(date).toLocaleString('ja-JP'); }

watch([文書ID, 印刷先, 部数, 印刷用紙], () => { requestId.value = ''; });
watch(指定, value => { try { if (value) localStorage.setItem(printerKey.value, value); } catch { /* noop */ } });
watch(() => route.query.文書ID, () => { if (印刷.value) void 候補更新(); });
watch(対象文書ID, () => {
  if (!印刷.value) return;
  void 候補更新();
  ページ変更(1);
});
onMounted(() => {
  resetOrRestoreListSession();
  適用条件 = { ...条件 };
  適用列 = 列.snapshot();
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

    <p v-if="対象文書ID" class="toolbar">選択した売上伝票の印刷データを表示しています。「無効も表示」で同じ伝票の旧版も確認できます。</p>
    <form v-if="印刷" class="toolbar filing-toolbar-fields" @submit.prevent="印刷登録">
      <label v-if="対象文書ID" class="filing-search-field">
        <span class="filing-search-label">伝票キー</span>
        <select aria-label="伝票キー" class="detail-input" :value="選択原本?.伝票キー ?? ''" disabled>
          <option v-if="選択原本?.伝票キー" :value="選択原本.伝票キー">{{ 選択原本.伝票キー }}</option>
          <option v-else value="">伝票キー未取得</option>
        </select>
      </label>
      <label v-else class="filing-search-field"><span class="filing-search-label">原本PDF</span> <select aria-label="原本PDF" v-model="文書ID" class="detail-input" :disabled="処理中" required>
        <option value="">選択してください</option><option v-for="doc in 表示PDF一覧" :key="doc.文書ID" :value="doc.文書ID">{{ doc.タイトル }}</option>
      </select></label>
      <template v-if="!対象文書ID">
        <label class="filing-search-field"><span class="filing-search-label">部数</span> <input v-model.number="部数" class="detail-input copies" type="number" min="1" max="20" step="1" :disabled="処理中" required></label>
        <label class="filing-search-field"><span class="filing-search-label">用紙サイズ</span>
          <select aria-label="用紙サイズ" v-model="印刷用紙" class="detail-input" :disabled="処理中">
            <option v-for="size in 用紙サイズ一覧" :key="size" :value="size">{{ 用紙サイズ表示(size) }}</option>
          </select>
        </label>
        <button type="submit" class="btn btn-primary" :disabled="処理中 || !選択原本 || !印刷先 || !!選択原本.印刷確認日時">印刷依頼</button>
        <button type="button" class="btn btn-secondary" :disabled="処理中 || !選択原本" title="用紙サイズはブラウザーの印刷画面で選びます" @click="手動印刷()">ブラウザーで印刷</button>
        <template v-if="選択原本">
          <span v-if="選択原本.用紙サイズ">原本：{{ 用紙サイズ表示(選択原本.用紙サイズ) }}</span>
          <span v-if="印刷先">自動印刷先：{{ 印刷先 }}（{{ 選択原本.分類プリンター ? '文書分類' : '既定' }}）</span>
          <span v-if="選択原本.印刷確認日時">印刷済み {{ 表示日時(選択原本.印刷確認日時) }}</span>
          <template v-else><span>印刷未確認</span>
            <button type="button" class="btn btn-secondary" :disabled="処理中" @click="印刷確認(選択原本)">印刷済みを記録</button>
          </template>
        </template>
        <span v-if="プリンター案内">{{ プリンター案内 }}</span>
        <span v-else-if="!プリンター一覧.length">Coreホストのプリンター候補がありません。</span>
      </template>
    </form>
    <div v-else class="toolbar filing-toolbar-fields">
      <SalesIssueDialog :無効="処理中" @完了="通知 = 'PDF文書発行依頼を登録しました。'; ページ変更(1)" />
      <span>保存済みの売上伝票をA4縦で発行します。</span>
    </div>
    <form class="toolbar filing-list-toolbar" aria-label="検索条件" @submit.prevent="再検索">
      <div class="filing-search-panel">
        <label class="detail-row"><span class="detail-label">状態</span>
          <span class="detail-value"><select aria-label="状態" v-model="条件.状態" class="detail-input">
            <option value="">すべて</option><option v-for="status in 状態候補" :key="status">{{ status }}</option>
          </select></span>
        </label>
        <label class="detail-row"><span class="detail-label">キーワード</span>
          <span class="detail-value"><input aria-label="キーワード" v-model="条件.キーワード" class="detail-input" maxlength="160"
            :placeholder="印刷 ? '文書名・プリンター' : '文書名・伝票番号・取引先'"></span>
        </label>
      </div>
      <button type="submit" class="btn btn-primary filing-search-submit">再検索</button>
    </form>
    <F一覧オプション v-model:limit="条件.件数制限" v-model:inactive="条件.無効も表示"
      inactive-hint="無効になった原本の依頼も表示します。処理状態は変更しません。" @change="再検索" />

    <p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
    <p v-if="通知" role="status">{{ 通知 }}</p>
    <QTable class="filing-list" :columns="columns" :rows="行" row-key="ID"
      :total-count="全件" :total-all="制限前件数" :has-filter="全件 !== 制限前件数" :current-page="開始済み ? ページ : 1"
      :total-pages="Math.max(1, Math.ceil(全件 / ページ件数))" :empty-text="開始済み ? '依頼はありません。' : '読み込み中…'"
      @page="ページ変更">
        <template #filter="{ column }">
          <F列フィルタ入力 v-if="column.key in 列.values" :label="column.label" :value="列.values[column.key]" :options="column.key === '状態' ? 状態候補 : undefined" :hint="column.key === '受付日時' ? 'UTC日時（YYYY-MM-DD）で検索' : undefined"
            @change="列.change(column.key, $event)" />
        </template>
      <template #cell="{ row, column, value }">
        <span v-if="column.key === '受付日時'">{{ 表示日時(value) }}</span>
        <span v-else-if="column.key === '送信情報'">{{ 印刷 ? (row.原本行 ? (row.プリンター || '未指定') : row.プリンター + ' / ' + row.部数 + ' 部') : row.取引先 }}</span>
        <span v-else-if="column.key === '用紙サイズ'">{{ row.用紙サイズ ? 用紙サイズ表示(row.用紙サイズ) : '未設定' }}</span>
        <span v-else-if="column.key === '状態'">{{ value }}<small v-if="row.無効"> / 原本: 無効</small><small v-if="印刷 && !row.原本行 && row.印刷確認日時"> / 文書: 印刷済み</small></span>
        <BooleanMark v-else-if="column.key === '有効'" :checked="!row.無効" aria-label="有効状態" />
        <span v-else-if="column.key === '処理結果'">{{ row.エラー || row.OSジョブID || '' }}</span>
        <div v-else-if="column.key === '操作'" class="filing-cell-actions">
          <template v-if="対象文書ID">
            <template v-if="row.文書ID === 対象文書ID && !row.無効">
              <button type="button" class="btn btn-primary"
                :disabled="!row.原本行 || 処理中 || !選択原本 || !印刷先 || !!選択原本.印刷確認日時"
                @click="印刷登録">印刷依頼</button>
              <button type="button" class="btn btn-secondary" :disabled="処理中 || !選択原本"
                @click="手動印刷(row.文書ID)">ブラウザー印刷</button>
            </template>
          </template>
          <template v-else-if="印刷 && row.原本行 && !row.無効">
            <button v-if="!row.印刷確認日時" type="button" class="btn btn-secondary" :disabled="処理中" @click="操作(() => 原本候補更新(row.文書ID, true))">原本を選択</button>
            <button type="button" class="btn btn-secondary" :disabled="処理中" @click="手動印刷(row.文書ID)">ブラウザーで印刷</button>
          </template>
          <template v-else-if="!row.無効 && row.状態 === '発行済み'">
            <button type="button" class="btn btn-secondary" :disabled="処理中" @click="PDF取得(row.文書ID)">PDF</button>
            <RouterLink class="btn btn-secondary" :to="子画面('F文書印刷一覧', { 文書ID: row.文書ID })" @click="saveListSession">印刷へ</RouterLink>
          </template>
          <button v-else-if="印刷 && !row.無効 && !row.印刷確認日時 && ['スプーラー受付済み', '要確認'].includes(row.状態)"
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
</style>
