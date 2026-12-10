<!--
COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import QTable from '../../_share/qTublerFrame.vue';
import DiaryAttachmentItem from './日誌添付一覧項目.vue';
import { 画像形式, 添付Blob } from './添付';
import type { Column } from '../../../types/qTubler';
import { エラー表示, 日誌添付取得, 日誌操作 } from './日誌API';
import type { 日誌一覧, 日誌一覧候補, 日誌添付対象, 日誌一覧作業 } from './日誌API';
import { 日付値, 日付範囲を移動, ローカル日付 } from '../../../utils/暦日';
import { 画面遷移先 } from '../../../utils/画面遷移先';

import { consumeReturnMessage, useListSessionState } from '../../../utils/listSessionState';
import { qMessage } from '../../../utils/qAlert';
import { useAuthStore } from '../../../stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
function 初期日付範囲() {
  const 開始 = 日付値(route.query.開始日付);
  const 終了 = 日付値(route.query.終了日付);
  if (開始 || 終了) return { 開始: 開始 || 終了, 終了: 終了 || 開始 };
  const 今日 = ローカル日付();
  return 日付範囲を移動(今日, '月', 0) ?? { 開始: 今日, 終了: 今日 };
}
const 初期範囲 = 初期日付範囲();
const 開始日付 = ref(初期範囲.開始);
const 終了日付 = ref(初期範囲.終了);
const 前月 = computed(() => 日付範囲を移動(開始日付.value, '月', -1));
const 前日 = computed(() => 日付範囲を移動(開始日付.value, '日', -1));
const 翌日 = computed(() => 日付範囲を移動(終了日付.value, '日', 1));
const 翌月 = computed(() => 日付範囲を移動(終了日付.value, '月', 1));
const 同一日 = computed(() => Boolean(開始日付.value && 開始日付.value === 終了日付.value));
const 利用者ID = ref('');
const プロジェクト = ref('');
const キーワード = ref('');
const 候補 = ref<日誌一覧候補 | null>(null);
const 候補エラー = ref('');
const 件数制限 = ref(route.query.件数制限 !== 'false');
const 結果 = ref<日誌一覧>({ items: [], total: 0, limit: null });
const 読込中 = ref(false);
const 添付一覧版 = ref(0);
const 添付エラー = ref('');
const エラー = ref('');
const 並び列 = ref('日誌日付');
const 昇順 = ref(false);
const ページ = ref(1);
let 初回表示ページ = 1;
const ページ件数 = 30;
const 件数表示 = new Intl.NumberFormat('ja-JP');
const 利用者表示 = (id: string, name: string) => `${id} : ${name}`;
const 作業時間表示 = (時間: number | null) => 時間 === null ? '未入力' : 時間.toFixed(2);
const ファイル数表示 = (数: number | null) => 数 === null ? '未入力' : 件数表示.format(数);
// 期間検索からの新規は、編集を開く時点のローカル日付を使う。
const 新規日付 = computed(() => 同一日.value ? 開始日付.value : undefined);
const columns = [
  { key: '日誌日付', label: '日誌日付', align: 'center', width: '128px' },
  { key: '利用者ID', label: '利用者', width: 'var(--user-column-width)' },
  { key: '記録件数', label: '作業数', align: 'right', width: '88px' },
  { key: 'プロジェクト', label: 'プロジェクト', align: 'left', width: 'var(--project-width)', sortable: false },
  { key: '作業タイトル', label: '作業タイトル', align: 'left', sortable: false },
  { key: '作業時間', label: '作業時間(h)', align: 'right', width: '106px', sortable: false },
  { key: '新規更新ファイル数', label: '新規・更新数', align: 'right', width: '128px', sortable: false },
  { key: '添付', label: '添付ファイル', width: 'var(--attachment-width)', sortable: false },
] satisfies Column[];
const 空の列条件 = {
  日誌日付: '', 利用者ID: '', 記録件数: '', プロジェクト: '', 作業タイトル: '', 作業時間: '', 新規更新ファイル数: '', 添付: '',
};
const 列フィルタ = ref({ ...空の列条件 });
const { URLメニュー, URL戻り先, 現在URL戻り先, saveListSession, resetOrRestoreListSession } = useListSessionState(route, router, {
  getState: () => ({
    認証利用者ID: auth.user?.利用者ID,
    開始日付: 開始日付.value, 終了日付: 終了日付.value, 件数制限: 件数制限.value,
    利用者ID: 利用者ID.value, プロジェクト: プロジェクト.value, キーワード: キーワード.value,
    列フィルタ: 列フィルタ.value, 並び列: 並び列.value, 昇順: 昇順.value, ページ: ページ.value,
  }),
  applyState: state => {
    if (!auth.user?.利用者ID || state.認証利用者ID !== auth.user.利用者ID) return;
    開始日付.value = 日付値(state.開始日付) || 開始日付.value;
    終了日付.value = 日付値(state.終了日付) || 終了日付.value;
    if (typeof state.件数制限 === 'boolean') 件数制限.value = state.件数制限;
    利用者ID.value = typeof state.利用者ID === 'string' ? state.利用者ID : '';
    プロジェクト.value = typeof state.プロジェクト === 'string' ? state.プロジェクト : '';
    キーワード.value = typeof state.キーワード === 'string' ? state.キーワード : '';
    for (const key of Object.keys(空の列条件) as (keyof typeof 空の列条件)[]) {
      if (typeof state.列フィルタ?.[key] === 'string') 列フィルタ.value[key] = state.列フィルタ[key];
    }
    if (Number.isSafeInteger(state.ページ) && state.ページ >= 1) 初回表示ページ = state.ページ;
    if (columns.some(column => column.key === state.並び列 && !('sortable' in column && !column.sortable))) {
      並び列.value = state.並び列;
      昇順.value = state.昇順 === true;
    }
  },
});

const メニュー = computed(() => 画面遷移先(router, URLメニュー.value) || '/Tトラン');
const 戻り先 = computed(() => 画面遷移先(router, URL戻り先.value));

function 編集先(モード: '新規' | '編集', 日誌日付?: string, 利用者ID?: string) {
  return {
    name: 'T日誌編集',
    query: { モード, 日誌日付, 利用者ID, URLメニュー: メニュー.value, URL戻り先: 現在URL戻り先.value },
  };
}

function パネル初期化() {
  const 範囲 = 初期日付範囲();
  開始日付.value = 範囲.開始;
  終了日付.value = 範囲.終了;
  件数制限.value = route.query.件数制限 !== 'false';
  利用者ID.value = プロジェクト.value = キーワード.value = '';
  列フィルタ.value = { ...空の列条件 };
  並び列.value = '日誌日付';
  昇順.value = false;
  ページ.value = 1;
  初回表示ページ = 1;
  resetOrRestoreListSession();
}

function 表示結果メッセージ() {
  const result = consumeReturnMessage(route);
  if (result) void qMessage(result.message, result.type || 'success');
}
パネル初期化();

const 列条件 = computed(() => {
  const 条件 = 列フィルタ.value;
  return {
    日誌日付: 条件.日誌日付.trim().toLowerCase(),
    利用者ID: 条件.利用者ID.trim().toLowerCase(),
    記録件数: 条件.記録件数.trim(),
    プロジェクト: 条件.プロジェクト.trim().toLowerCase(),
    作業タイトル: 条件.作業タイトル.trim().toLowerCase(),
    作業時間: 条件.作業時間.trim(),
    添付: 条件.添付.trim().toLowerCase(),
    新規更新ファイル数: 条件.新規更新ファイル数.trim().replace(/,/g, ''),
  };
});
const 作業フィルタあり = computed(() => {
  const 条件 = 列条件.value;
  return Boolean(条件.プロジェクト || 条件.作業タイトル || 条件.作業時間 || 条件.新規更新ファイル数 || 条件.添付);
});
const 絞込行 = computed(() => {
  const 条件 = 列条件.value;
  return 結果.value.items.flatMap(row => {
    if (!row.日誌日付.includes(条件.日誌日付) ||
        !利用者表示(row.利用者ID, row.利用者名).toLowerCase().includes(条件.利用者ID) ||
        !String(row.記録件数).includes(条件.記録件数)) return [];
    if (!作業フィルタあり.value) return [row];
    // 複数の作業列は同じ作業で判定し、タイトル・時間・ファイル数が別の行にずれないようにする。
    const 作業一覧 = row.作業一覧.filter(作業 =>
      作業.プロジェクト.toLowerCase().includes(条件.プロジェクト) &&
      作業.作業タイトル.toLowerCase().includes(条件.作業タイトル) &&
      作業時間表示(作業.作業時間).includes(条件.作業時間) &&
      ファイル数表示(作業.新規更新ファイル数).replace(/,/g, '').includes(条件.新規更新ファイル数) &&
      (!条件.添付 || 作業.添付.some(file => file.ファイル名.toLowerCase().includes(条件.添付))));
    return 作業一覧.length ? [{ ...row, 作業一覧 }] : [];
  });
});
const ページ数 = computed(() => Math.max(1, Math.ceil(絞込行.value.length / ページ件数)));
watch(列条件, () => { ページ.value = 1; }, { flush: 'sync' });
const 表示行 = computed(() => [...絞込行.value].sort((a, b) => {
  const key = 並び列.value as keyof typeof a;
  const av = a[key], bv = b[key];
  const order = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv), 'ja');
  return 昇順.value ? order : -order;
}).slice((ページ.value - 1) * ページ件数, ページ.value * ページ件数).map(row => ({
  ...row, 日誌行キー: JSON.stringify([row.日誌日付, row.利用者ID]),
})));
function ソート(column: Column) {
  昇順.value = 並び列.value === column.key ? !昇順.value : true;
  並び列.value = column.key;
  ページ.value = 1;
}
function 開始日変更(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  開始日付.value = 終了日付.value = value;
}

function 日付を移動(範囲: ReturnType<typeof 日付範囲を移動>) {
  if (!範囲) return;
  開始日付.value = 範囲.開始;
  終了日付.value = 範囲.終了;
  検索();
}

let 最新検索 = 0;
async function 一覧取得(表示ページ = 1) {
  const 検索番号 = ++最新検索;
  エラー.value = 添付エラー.value = '';
  if (!日付値(開始日付.value) || !日付値(終了日付.value)) {
    読込中.value = false;
    エラー.value = '日付範囲の開始日付と終了日付を入力してください。';
    return;
  }
  if (開始日付.value > 終了日付.value) {
    読込中.value = false;
    エラー.value = '開始日付は終了日付以前にしてください。';
    return;
  }
  読込中.value = true;
  try {
    const data = await 日誌操作<日誌一覧>('一覧検索', {
      開始日付: 開始日付.value || undefined,
      終了日付: 終了日付.value || undefined,
      件数制限: 件数制限.value,
      利用者ID: 利用者ID.value || undefined,
      プロジェクト: プロジェクト.value || undefined,
      キーワード: キーワード.value.trim() || undefined,
    });
    if (検索番号 !== 最新検索) return;
    結果.value = data;
    添付一覧版.value++;
    ページ.value = Math.min(表示ページ, ページ数.value);
  } catch (e) {
    if (検索番号 === 最新検索) エラー.value = エラー表示(e, '日誌一覧を取得できませんでした。');
  } finally {
    if (検索番号 === 最新検索) 読込中.value = false;
  }
}
watch(() => route.fullPath, () => {
  if (route.name !== 'T日誌一覧') return;
  パネル初期化();
  表示結果メッセージ();
  void 一覧取得(初回表示ページ);
});
async function 候補取得() {
  候補エラー.value = '';
  try {
    候補.value = await 日誌操作<日誌一覧候補>('一覧候補');
  } catch (e) {
    候補エラー.value = エラー表示(e, '利用者・プロジェクトの検索候補を取得できませんでした。');
  }
}
function 検索() {
  saveListSession();
  if (候補エラー.value) void 候補取得();
  void 一覧取得();
}
const 画像ダイアログ = ref<HTMLDialogElement | null>(null);
const 拡大対象 = ref<日誌添付対象 | null>(null);
const 拡大URL = ref('');
const 拡大エラー = ref('');
let 拡大番号 = 0;

function 作業高さ(作業: 日誌一覧作業): string {
  const files = Math.max(1, 作業.添付.length);
  const images = 作業.添付.filter(file => file.画像).length;
  return `calc(${files} * var(--diary-file-height) + ${images} * var(--diary-thumb-height) + 1px)`;
}

function 拡大を解除() {
  拡大番号++;
  if (拡大URL.value) URL.revokeObjectURL(拡大URL.value);
  拡大URL.value = '';
  拡大対象.value = null;
  拡大エラー.value = '';
}

async function 画像を拡大(添付: 日誌添付対象) {
  const dialog = 画像ダイアログ.value;
  if (!dialog || dialog.open) return;
  拡大を解除();
  const 番号 = 拡大番号;
  拡大対象.value = 添付;
  dialog.showModal();
  try {
    const file = await 日誌添付取得(添付);
    if (番号 !== 拡大番号 || !dialog.open) return;
    const MIME = 画像形式(file.base64内容);
    if (!MIME) throw new Error('このファイルは画像として表示できません。');
    拡大URL.value = URL.createObjectURL(添付Blob(file.base64内容, MIME));
  } catch (error) {
    if (番号 === 拡大番号) 拡大エラー.value = エラー表示(error, '画像を表示できませんでした。');
  }
}

onUnmounted(拡大を解除);
onMounted(() => {
  表示結果メッセージ();
  void 候補取得();
  void 一覧取得(初回表示ページ);
});
</script>

<template>
  <div class="page-container">
    <h2 class="page-title">
      <span class="title-text">【 T日誌 】</span>
      <div class="header-actions">
        <RouterLink :to="メニュー" class="btn-menu">メニュー</RouterLink>
        <RouterLink v-if="戻り先 && 戻り先 !== メニュー" :to="戻り先" class="btn-return">戻る</RouterLink>
      </div>
    </h2>
    <div class="content">
      <section class="section">
        <form class="toolbar list-toolbar" @submit.prevent="検索">
          <div class="toolbar-left">
            <div class="search-panel">
              <div class="detail-row date-row">
                <span class="detail-label">日付範囲</span>
                <div class="detail-value date-range" role="group" aria-label="日付範囲">
                  <button type="button" class="btn btn-secondary range-nav" aria-label="前月" title="前月" :disabled="!前月" @click="日付を移動(前月)">&lt;&lt;</button>
                  <button type="button" class="btn btn-secondary range-nav" aria-label="前日" title="前日" :disabled="!前日" @click="日付を移動(前日)">&lt;</button>
                  <input :value="開始日付" type="date" class="detail-input date-input" aria-label="開始日付"
                    @input="開始日変更">
                  <span class="range-separator">～</span>
                  <input v-model="終了日付" type="date" class="detail-input date-input" aria-label="終了日付">
                  <button type="button" class="btn btn-secondary range-nav" aria-label="翌日" title="翌日" :disabled="!翌日" @click="日付を移動(翌日)">&gt;</button>
                  <button type="button" class="btn btn-secondary range-nav" aria-label="翌月" title="翌月" :disabled="!翌月" @click="日付を移動(翌月)">&gt;&gt;</button>
                </div>
              </div>
              <div class="detail-row">
                <label class="detail-label" for="diary-search-user">利用者</label>
                <span class="detail-value">
                  <select id="diary-search-user" v-model="利用者ID" class="detail-input search-input">
                    <option value="">未指定</option>
                    <option v-if="利用者ID && !候補?.利用者.some(user => user.利用者ID === 利用者ID)" :value="利用者ID">{{ 利用者ID }}</option>
                    <option v-for="user in 候補?.利用者 ?? []" :key="user.利用者ID" :value="user.利用者ID">
                      {{ 利用者表示(user.利用者ID, user.利用者名) }}
                    </option>
                  </select>
                </span>
              </div>
              <div class="detail-row">
                <label class="detail-label" for="diary-search-project">プロジェクト</label>
                <span class="detail-value">
                  <select id="diary-search-project" v-model="プロジェクト" class="detail-input search-input">
                    <option value="">未指定</option>
                    <option v-if="プロジェクト && !候補?.プロジェクト.includes(プロジェクト)" :value="プロジェクト">{{ プロジェクト }}</option>
                    <option v-for="path in 候補?.プロジェクト ?? []" :key="path" :value="path">{{ path }}</option>
                  </select>
                </span>
              </div>
              <div class="detail-row">
                <label class="detail-label" for="diary-search-keyword">文字検索</label>
                <span class="detail-value">
                  <input id="diary-search-keyword" v-model="キーワード" class="detail-input search-input" type="search" maxlength="200"
                    placeholder="作業タイトル・内容・ファイル名など">
                </span>
              </div>
            </div>
            <button type="submit" class="btn btn-primary" :disabled="読込中">検索</button>
          </div>
          <div class="toolbar-right">
            <RouterLink :to="編集先('新規', 新規日付)" custom v-slot="{ href, navigate }">
              <a :href="href" class="btn btn-success" @click="saveListSession(); navigate($event)">新規</a>
            </RouterLink>
          </div>
        </form>
        <div class="table-options">
          <label class="checkbox-label">
            <input v-model="件数制限" type="checkbox" @change="検索">
            件数制限
          </label>
        </div>
        <p v-if="候補エラー" role="alert" class="message-error">{{ 候補エラー }}</p>
        <p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
        <p v-if="結果.limit && 結果.total > 結果.items.length" role="status">
          {{ 結果.total }}件中、先頭{{ 結果.items.length }}件を表示しています。
        </p>
        <p v-if="添付エラー" role="alert" class="message-error">{{ 添付エラー }}</p>
        <QTable class="diary-list-table" :columns="columns" :rows="表示行" row-key="日誌行キー" caption="日誌一覧"
          :sort-key="並び列" :sort-order="昇順 ? 'asc' : 'desc'" :total-count="絞込行.length" :total-all="結果.total"
          :has-filter="Object.values(列条件).some(Boolean)"
          :current-page="ページ" :total-pages="ページ数" :empty-text="読込中 ? '読み込み中…' : '日誌がありません。'"
          @sort="ソート" @page="ページ = $event">
          <template #filter="{ column }">
            <input v-model="列フィルタ[column.key]" class="filter-input" type="text"
              :aria-label="`${column.label}の列フィルタ`">
          </template>
          <template #cell="{ row, column, value }">
            <RouterLink v-if="column.key === '日誌日付'"
              :to="編集先('編集', row.日誌日付, row.利用者ID)" custom v-slot="{ href, navigate }">
              <a :href="href" class="id-link" @click="saveListSession(); navigate($event)">{{ value }}</a>
            </RouterLink>
            <span v-else-if="column.key === '利用者ID'" class="user-cell"
              :title="利用者表示(row.利用者ID, row.利用者名)">{{ 利用者表示(row.利用者ID, row.利用者名) }}</span>
            <div v-else-if="column.key === 'プロジェクト' || column.key === '作業タイトル' || column.key === '作業時間' || column.key === '新規更新ファイル数' || column.key === '添付'" class="work-list">
              <div v-for="作業 in row.作業一覧" :key="作業.作業ID" class="work-line" :style="{ height: 作業高さ(作業) }">
                <span v-if="column.key === 'プロジェクト'" class="work-project" :title="作業.プロジェクト">{{ 作業.プロジェクト }}</span>
                <span v-else-if="column.key === '作業タイトル'" class="work-title" :title="作業.作業タイトル">{{ 作業.作業タイトル }}</span>
                <span v-else-if="column.key === '作業時間'">{{ 作業時間表示(作業.作業時間) }}</span>
                <span v-else-if="column.key === '新規更新ファイル数'">{{ ファイル数表示(作業.新規更新ファイル数) }}</span>
                <div v-else-if="作業.添付.length" class="attachment-list">
                  <DiaryAttachmentItem v-for="file in 作業.添付" :key="`${添付一覧版}:${file.行番号}:${file.添付番号}`"
                    :添付="{ ...file, 日誌日付: row.日誌日付, 利用者ID: row.利用者ID, 作業ID: 作業.作業ID }"
                    @拡大="画像を拡大" @エラー="添付エラー = $event" />
                </div>
                <span v-else class="attachment-empty">—</span>
              </div>
            </div>
            <template v-else>{{ value }}</template>
          </template>
        </QTable>
        <dialog ref="画像ダイアログ" class="diary-image-dialog" aria-labelledby="diary-image-title" @close="拡大を解除">
          <div class="image-dialog-header">
            <h3 id="diary-image-title">{{ 拡大対象?.ファイル名 }}</h3>
            <form method="dialog"><button type="submit" class="btn btn-secondary" autofocus>閉じる</button></form>
          </div>
          <p v-if="拡大エラー" role="alert" class="message-error">{{ 拡大エラー }}</p>
          <img v-else-if="拡大URL" :src="拡大URL" :alt="拡大対象?.ファイル名"
            @error="拡大エラー = '画像を表示できませんでした。'">
          <p v-else role="status">読み込み中…</p>
        </dialog>
      </section>
    </div>
  </div>
</template>

<style scoped src="../../../assets/edit-common.css"></style>
<style scoped src="./日誌.css"></style>
<style scoped>
.page-container {
  --project-width: clamp(180px, 16vw, 300px);
  --attachment-width: clamp(200px, 20vw, 360px);
  --diary-file-height: 26px;
  --diary-thumb-height: 84px;
}
.section {
  container-type: inline-size;
  --search-panel-width: 570px;
  --search-label-width: 160px;
  --search-value-padding: 12px;
  --user-column-width: clamp(145px, 12vw, 220px);
}
.list-toolbar { gap: 12px; }
.list-toolbar .btn { border: 0; }
.list-toolbar .toolbar-right { display: flex; }
.table-options .checkbox-label { user-select: none; }
.diary-list-table :deep(table) { table-layout: fixed; min-width: 1100px; }
.diary-list-table :deep(th), .diary-list-table :deep(td) { box-sizing: border-box; }
.diary-list-table :deep(td) { vertical-align: top; }
.diary-list-table :deep(.dummy-column) { width: 0; }
/* 配車一覧と同じ2段ヘッダー。テーブル名は読み上げ用に残す。 */
:deep(.common-table caption) {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.search-panel {
  width: var(--search-panel-width);
  max-width: 100%;
  min-width: 0;
  font-size: 14px;
}
.search-panel .detail-row + .detail-row { margin-top: -1px; }
/* T生産などの検索欄と同じ寸法。グローバルの入力欄の上下マージンを持ち込まない。 */
.search-panel .detail-label { width: var(--search-label-width); white-space: nowrap; }
.search-panel .detail-value { padding-inline: var(--search-value-padding); }
.search-panel .detail-input {
  width: 100%;
  min-width: 0;
  height: 28px;
  margin: 0;
  padding: 0 8px;
  font-size: inherit;
}
.search-panel .date-range {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr) auto minmax(0, 1fr) auto auto;
  gap: 4px;
  width: auto;
}
.range-nav { min-width: 24px; height: 28px; padding: 0 2px; white-space: nowrap; font-size: 12px; }
.list-toolbar .range-nav { border: 1px solid #8a969e; border-radius: 3px; }

@media (max-width: 640px) {
  .section { --search-label-width: 108px; --search-value-padding: 8px; }
}

@media (max-width: 520px) {
  .search-panel .date-row { flex-direction: column; }
  .search-panel .date-row .detail-label { width: 100%; min-height: 0; justify-content: flex-start; padding-block: 4px; }
  .search-panel .date-range {
    border-top: 0;
    border-left: 1px solid #ccc;
  }
}
@media (max-width: 370px) {
  .search-panel .date-range { padding-inline: 4px; gap: 2px; }
  .search-panel .date-input { padding-inline: 2px; font-size: 12px; }
  .range-nav { min-width: 19px; padding: 0 1px; font-size: 11px; }
}
.work-line { box-sizing: border-box; border-top: 1px solid transparent; min-width: 0; }
.work-line + .work-line { border-top-color: #e2e8f0; }
.work-line > span { display: block; line-height: var(--diary-file-height); overflow: hidden; text-overflow: ellipsis; }
.attachment-list { display: flex; flex-direction: column; min-width: 0; }
.attachment-empty { color: #64748b; }
.diary-image-dialog { box-sizing: border-box; width: max-content; max-width: min(96vw, 1280px); max-height: 94vh; }
.diary-image-dialog::backdrop { background: rgb(0 0 0 / 65%); }
.image-dialog-header { display: flex; justify-content: space-between; gap: 16px; align-items: center; margin-bottom: 8px; }
.image-dialog-header h3 { margin: 0; overflow-wrap: anywhere; }
.diary-image-dialog img { display: block; max-width: 100%; max-height: 76vh; margin: auto; object-fit: contain; }
.user-cell {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: calc(var(--user-column-width) - 21px);
}
</style>
