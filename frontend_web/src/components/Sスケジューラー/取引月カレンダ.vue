<!--
COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { AxiosRequestConfig } from 'axios';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { 日付値, 日付範囲を移動, ローカル日付 } from '../../utils/暦日';
import { useListSessionState } from '../../utils/listSessionState';
import { 画面遷移先 } from '../../utils/画面遷移先';

type 表示行 = { 日付: string } & (
  { ラベル: string; 件数: number; 件数名: string } | { 集計表示: string }
);
const props = defineProps<{
  タイトル: string;
  対象名: string;
  一覧名: string;
  取得: (範囲: { 開始日付: string; 終了日付: string }, 通信: AxiosRequestConfig) => Promise<表示行[]>;
}>();

const route = useRoute();
const router = useRouter();
const { URLメニュー, URL戻り先, resetOrRestoreListSession } = useListSessionState(route, router);
resetOrRestoreListSession();
const メニュー = computed(() => 画面遷移先(router, URLメニュー.value) || '/Sスケジュール');
const 戻り先 = computed(() => 画面遷移先(router, URL戻り先.value));
const 対象月 = computed(() => {
  const query = route.query.年月;
  return (typeof query === 'string' && 日付値(query + '-01') ? query : ローカル日付().slice(0, 7));
});
const 期間 = computed(() => 日付範囲を移動(対象月.value + '-01', '月', 0)!);
const 前月 = computed(() => 日付範囲を移動(期間.value.開始, '月', -1));
const 翌月 = computed(() => 日付範囲を移動(期間.value.開始, '月', 1));
const 年月表示 = computed(() => {
  const [year, month] = 対象月.value.split('-');
  return `${year}年${month}月`;
});
const 曜日 = ['日', '月', '火', '水', '木', '金', '土'];
const 今日 = ローカル日付();
const 件数書式 = new Intl.NumberFormat('ja-JP');
const 集計 = ref<表示行[]>([]);
const 読込中 = ref(false);
const エラー = ref('');
const 年別祝日 = new Map<string, ReadonlyMap<string, string>>();
const 祝日 = ref<ReadonlyMap<string, string>>(new Map());

const 日別 = computed(() => {
  const map = new Map<string, 表示行[]>();
  for (const row of 集計.value) {
    const rows = map.get(row.日付);
    if (rows) rows.push(row);
    else map.set(row.日付, [row]);
  }
  return map;
});
const 週一覧 = computed(() => {
  const 初日曜日 = new Date(期間.value.開始 + 'T00:00:00Z').getUTCDay();
  const 末日 = Number(期間.value.終了.slice(-2));
  return Array.from({ length: Math.ceil((初日曜日 + 末日) / 7) }, (_, week) =>
    曜日.map((_, index) => {
      const 日 = week * 7 + index - 初日曜日 + 1;
      return 日 >= 1 && 日 <= 末日
        ? { 日, 日付: `${対象月.value}-${String(日).padStart(2, '0')}` }
        : null;
    }));
});

function 月移動(範囲: ReturnType<typeof 日付範囲を移動>) {
  if (!範囲) return;
  void router.replace({ path: route.path, query: { ...route.query, 年月: 範囲.開始.slice(0, 7) } });
}

function 一覧先(日付: string) {
  return { name: props.一覧名, query: {
    URLメニュー: メニュー.value,
    URL戻り先: router.resolve({ path: route.path, query: { ...route.query, 年月: 対象月.value } }).fullPath,
    開始日付: 日付, 終了日付: 日付,
  } };
}

const 更新確認間隔 = 30_000;
watch(対象月, (_, __, onCleanup) => {
  const { 開始, 終了 } = 期間.value;
  const 範囲 = { 開始日付: 開始, 終了日付: 終了 };
  const controller = new AbortController();
  let 取得中 = false;
  let 前回表示 = '';
  集計.value = [];
  エラー.value = '';

  async function 取得(初回: boolean) {
    if (取得中) return;
    取得中 = true;
    if (初回) 読込中.value = true;
    try {
      const 結果 = await props.取得(範囲, { signal: controller.signal, timeout: 15_000 });
      if (controller.signal.aborted) return;
      // 更新日時ではなく表示値を比較し、追加・削除・0件への変化も拾う。
      const 今回表示 = JSON.stringify(結果);
      if (今回表示 !== 前回表示) {
        集計.value = 結果;
        前回表示 = 今回表示;
      }
      エラー.value = '';
    } catch (e) {
      if (初回 && !controller.signal.aborted) {
        エラー.value = e instanceof Error ? e.message : `${props.対象名}の集計を取得できませんでした。`;
      }
    } finally {
      取得中 = false;
      if (!controller.signal.aborted) 読込中.value = false;
    }
  }

  const timer = window.setInterval(() => {
    if (!document.hidden) void 取得(false);
  }, 更新確認間隔);
  onCleanup(() => { window.clearInterval(timer); controller.abort(); });
  void 取得(true);
}, { immediate: true });

// 外部先へは年だけを指定し、業務データや認証情報は送らない。
watch(() => 対象月.value.slice(0, 4), async (年, _, onCleanup) => {
  const 既取得 = 年別祝日.get(年);
  祝日.value = 既取得 ?? new Map();
  if (既取得) return;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  onCleanup(() => { clearTimeout(timeout); controller.abort(); });
  try {
    const response = await fetch(`https://holidays-jp.github.io/api/v1/${年}/date.json`, {
      signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
    });
    if (!response.ok) return;
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data) || controller.signal.aborted) return;
    const entries = new Map<string, string>();
    for (const [date, name] of Object.entries(data)) {
      if (date.startsWith(年 + '-') && 日付値(date) && typeof name === 'string' && name.trim()) entries.set(date, name);
    }
    年別祝日.set(年, entries);
    祝日.value = entries;
  } catch {
    // 祝日は補助情報。未取得でもカレンダと一覧は通常どおり使える。
  } finally {
    clearTimeout(timeout);
  }
}, { immediate: true });
</script>

<template>
  <div class="page-container">
    <h2 class="page-title">
      <span>【 {{ タイトル }} 】</span>
      <span class="header-actions">
        <RouterLink class="btn-menu" :to="メニュー">メニュー</RouterLink>
        <RouterLink v-if="戻り先 && 戻り先 !== メニュー" class="btn-return" :to="戻り先">戻る</RouterLink>
      </span>
    </h2>

    <div class="navigation">
      <button type="button" class="nav-button" :disabled="!前月" @click="月移動(前月)">◀前月</button>
      <div class="current-period" aria-live="polite">{{ 年月表示 }} ({{ 対象名 }})</div>
      <button type="button" class="nav-button" :disabled="!翌月" @click="月移動(翌月)">翌月▶</button>
    </div>

    <div v-if="エラー" class="calendar-error" role="alert">{{ エラー }}</div>
    <div v-else-if="読込中" class="calendar-status" role="status">読み込み中...</div>

    <div class="calendar-container">
      <table class="calendar" :aria-label="年月表示 + 'の' + 対象名" :aria-busy="読込中">
        <thead>
          <tr>
            <th v-for="label in 曜日" :key="label" scope="col">{{ label }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(week, w) in 週一覧" :key="w">
            <td v-for="(cell, i) in week" :key="i"
                :class="{ outside: !cell, sunday: i === 0, saturday: i === 6, holiday: cell && 祝日.has(cell.日付) }">
              <RouterLink v-if="cell" class="calendar-day" :to="一覧先(cell.日付)"
                          :aria-current="cell.日付 === 今日 ? 'date' : undefined">
                <span class="day-heading">
                  <span v-if="祝日.has(cell.日付)" class="holiday-name"
                        :title="祝日.get(cell.日付)">{{ 祝日.get(cell.日付) }}</span>
                  <span class="day-number">{{ cell.日 }}日</span>
                </span>
                <span v-for="(row, j) in 日別.get(cell.日付)" :key="j" class="project-row">
                  <span v-if="'集計表示' in row" class="count summary-count">{{ row.集計表示 }}</span>
                  <template v-else>
                    <span class="project" :title="row.ラベル">{{ row.ラベル }}</span>
                    <span class="count" :aria-label="row.件数名 + ' ' + row.件数 + '件'">{{ 件数書式.format(row.件数) }}件</span>
                  </template>
                </span>
              </RouterLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.page-container {
  width: 100%;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: linear-gradient(135deg, #faf7f2, #f5f1e8, #f0ebe0);
  color: #333;
}
.page-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin: 0 0 5px;
  min-height: 35px;
  padding: 4px 20px 4px clamp(8px, 4vw, 40px);
  box-sizing: border-box;
  background: linear-gradient(135deg, #e6d5b7, #dcc8a6, #d2bb95);
  box-shadow: 0 2px 4px #d2bb954d;
  color: #5a4a3a;
  font-size: 14px;
}
.header-actions { display: flex; gap: 8px; }
.btn-menu, .btn-return {
  padding: 0 12px;
  background: #6c757d;
  color: white;
  font-size: 12px;
  line-height: 24px;
  text-decoration: none;
  white-space: nowrap;
}
.btn-menu:hover { background: #5a6268; }
.btn-return { background: #dc3545; }
.btn-return:hover { background: #c82333; }
.navigation {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
  margin: 0 8px;
  padding: 5px 0 10px;
}
.current-period { text-align: center; font-weight: bold; font-size: 24px; color: #5a4a3a; }
.nav-button {
  justify-self: start;
  padding: 5px 15px;
  border: none;
  border-radius: 3px;
  background: #007bff;
  color: #fff;
  cursor: pointer;
  font-size: 14px;
  white-space: nowrap;
}
.nav-button:last-child { justify-self: end; }
.nav-button:hover:not(:disabled) { background: #0056b3; }
.nav-button:disabled { opacity: .45; cursor: default; }
.calendar-container { flex: 1; overflow: auto; margin: 0 8px 8px; }
.calendar {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  background: #fff;
}
.calendar th, .calendar td { border: 1px solid #d8cec1; }
.calendar th {
  height: 32px;
  padding: 0 4px;
  background: #2c3e50;
  color: #fff;
  border-bottom: 2px solid #007bff;
  text-align: center;
  vertical-align: middle;
  font-size: 16px;
  font-weight: bold;
}
.calendar td { padding: 0; vertical-align: top; }
.calendar td.saturday { background: #e0f7fa; }
.calendar td.sunday, .calendar td.holiday { background: #ffebee; }
.calendar td.outside { background: #f5f0e8; }
.calendar-day {
  --day-heading-height: 24px;
  --day-row-height: 22px;
  --day-gap: 4px;
  --day-padding: 5px;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  gap: var(--day-gap);
  /* 見出しと内容4行分を確保し、5行目以降や折り返しは自然に広げる。 */
  min-height: calc(var(--day-heading-height) + 4 * (var(--day-row-height) + var(--day-gap)) + 2 * var(--day-padding));
  padding: var(--day-padding);
  color: inherit;
  text-decoration: none;
}
.calendar-day:hover { background: #37658010; }
.calendar-day:focus-visible { outline: 2px solid #176085; outline-offset: -2px; }
.day-heading { display: flex; align-items: baseline; gap: 2px; min-width: 0; min-height: var(--day-heading-height); }
.day-number {
  flex: none;
  margin-left: auto;
  padding: 1px 4px;
  border-radius: 4px;
  font-weight: 700;
  line-height: calc(var(--day-heading-height) - 2px);
  white-space: nowrap;
}
.calendar-day[aria-current="date"] .day-number { background: #225e76; color: #fff; }
.holiday-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #972e3f;
  font-size: 12px;
}
.project-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 2px 5px;
  box-sizing: border-box;
  min-height: var(--day-row-height);
  line-height: 16px;
  padding: 2px 4px;
  border: 1px solid #d7c8eb;
  border-radius: 3px;
  background-color: #e9dbf8;
  font-size: 12px;
}
.project { min-width: 0; overflow-wrap: anywhere; }
.count { margin-left: auto; color: #30576b; font-weight: 700; white-space: nowrap; }
.summary-count { min-width: 0; white-space: normal; overflow-wrap: anywhere; }
.calendar-error, .calendar-status { margin: 0 8px 8px; padding: 5px 8px; }
.calendar-error { background: #f8d7da; color: #721c24; }
.calendar-status { color: #5a4a3a; }
@media (max-width: 600px) {
  .navigation, .calendar-container { margin-inline: 3px; }
  .current-period { font-size: clamp(16px, 4.2vw, 24px); }
  .nav-button { padding-inline: 8px; }
  .calendar-day {
    --day-heading-height: 20px;
    --day-row-height: 21px;
    --day-padding: 3px;
  }
  .project-row { line-height: 15px; }
  .day-number { padding-inline: 2px; font-size: 12px; }
  .project-row, .holiday-name { font-size: 11px; }
}
</style>
