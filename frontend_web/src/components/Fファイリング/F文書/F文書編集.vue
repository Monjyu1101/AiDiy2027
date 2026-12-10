<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';
import { saveReturnMessage } from '../../../utils/listSessionState';
import { 画面遷移先 } from '../../../utils/画面遷移先';
import { ローカル日付 } from '../../../utils/暦日';
import { ブラウザーでPDFを開く, 手動印刷可, 印刷済を記録, ファイルを読む, 分類候補, 最大ファイル, 文書操作, 文書ダウンロード, 文書エラー } from './文書API';
import type { 文書, 文書分類 } from './文書API';

const route = useRoute(), router = useRouter(), life = new AbortController();
const id = computed(() => typeof route.query.文書ID === 'string' ? route.query.文書ID : '');
const 編集 = computed(() => Boolean(id.value));
const メニュー = computed(() => 画面遷移先(router, route.query.URLメニュー) || '/C管理');
const 戻り先 = computed(() => 画面遷移先(router, route.query.URL戻り先));
const 一覧 = computed(() => 戻り先.value && router.resolve(戻り先.value).name === 'F文書一覧'
  ? 戻り先.value : router.resolve({ name: 'F文書一覧' }).fullPath);
const 既定編集値 = () => ({ 分類: '開発資料' as 文書分類, 文書日付: ローカル日付(), タイトル: '',
  取引先: '', 金額: '', 備考: '', 有効: true });
const form = reactive(既定編集値());
const ファイル = ref<File | null>(null), 保存済み文書 = ref<文書 | null>(null);
const 読込中 = ref(false), 保存中 = ref(false), 取得中 = ref(false), 通知 = ref(''), エラー = ref('');
const 操作中 = computed(() => 読込中.value || 保存中.value || 取得中.value);
const 表示準備済み = ref(false);
const 表示可 = computed(() => 表示準備済み.value && (!編集.value || 保存済み文書.value != null));
const 初期値 = ref(JSON.stringify(form));
let 変更完了 = false;
const 未保存 = computed(() => JSON.stringify(form) !== 初期値.value || !!ファイル.value);

async function 読み込み() {
  if (!編集.value || 操作中.value) return;
  エラー.value = ''; 読込中.value = true;
  try {
    const row = await 文書操作<文書>('取得', { 文書ID: id.value }, life.signal);
    保存済み文書.value = row;
    Object.assign(form, { 分類: row.分類, 文書日付: row.文書日付, タイトル: row.タイトル,
      取引先: row.取引先, 金額: row.金額 == null ? '' : String(row.金額), 備考: row.備考, 有効: row.有効 });
    初期値.value = JSON.stringify(form);
  } catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, '文書を読み込めませんでした。'); }
  finally { 読込中.value = false; }
}

function 選択(files: FileList | null) {
  if (操作中.value || 編集.value || !files?.length) return;
  if (files.length !== 1 || files[0].size === 0 || files[0].size > 最大ファイル) {
    ファイル.value = null;
    エラー.value = '空でない10 MiB以下のファイルを1件選んでください。';
    return;
  }
  ファイル.value = files[0]; エラー.value = '';
  if (!form.タイトル.trim()) form.タイトル = files[0].name.slice(0, 160);
}
function inputFile(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  選択(input.files); input.value = '';
}

async function 保存() {
  if (操作中.value || !表示可.value) return;
  if (!編集.value && !ファイル.value) { エラー.value = 'ファイルを選んでください。'; return; }
  const raw = form.金額.trim();
  if (raw && !/^\d{1,12}$/.test(raw)) { エラー.value = '金額は12桁以内の整数で入力してください。'; return; }
  const { 有効, ...info } = form;
  const data = { ...info, 金額: raw ? Number(raw) : null };
  保存中.value = true; エラー.value = '';
  try {
    if (編集.value) await 文書操作<文書>('変更', { ...data, 文書ID: id.value, 有効 }, life.signal);
    else {
      const file = ファイル.value!;
      const base64 = await ファイルを読む(file);
      if (life.signal.aborted) return;
      await 文書操作<文書>('登録', { ...data, ファイル名: file.name, ファイル内容: base64 }, life.signal);
    }
    変更完了 = true;
    saveReturnMessage(一覧.value, 編集.value ? '文書情報を更新しました。' : '文書を登録しました。', 'success');
    await router.push(一覧.value);
  } catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, '文書を保存できませんでした。'); }
  finally { 保存中.value = false; }
}

async function ファイル取得() {
  if (!保存済み文書.value || 操作中.value) return;
  取得中.value = true; エラー.value = '';
  try { await 文書ダウンロード(保存済み文書.value, life.signal); }
  catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, 'ファイルを取得できませんでした。'); }
  finally { 取得中.value = false; }
}

async function 手動印刷() {
  const row = 保存済み文書.value;
  if (!row || 操作中.value) return;
  取得中.value = true; エラー.value = ''; 通知.value = '';
  try {
    if (await ブラウザーでPDFを開く(row.文書ID, life.signal)) {
      通知.value = '別タブのPDFから印刷し、完了後に「印刷済みを記録」を押してください。';
    }
  } catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, '原本PDFを開けませんでした。'); }
  finally { 取得中.value = false; }
}

async function 印刷確認() {
  const row = 保存済み文書.value;
  if (!row || 操作中.value) return;
  取得中.value = true; エラー.value = '';
  try {
    const data = await 印刷済を記録(row, life.signal);
    if (data && 保存済み文書.value?.文書ID === data.文書ID) {
      保存済み文書.value.印刷確認日時 = data.印刷確認日時;
      通知.value = '印刷済みを記録しました。';
    }
  } catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, '印刷確認を登録できませんでした。'); }
  finally { 取得中.value = false; }
}

function 離脱確認() {
  if (変更完了) return true;
  if (操作中.value) return false;
  return !未保存.value || window.confirm('保存していない変更を破棄しますか？');
}
onBeforeRouteLeave(離脱確認);
onBeforeRouteUpdate((to, from) => to.query.文書ID === from.query.文書ID || 離脱確認());
watch(id, () => {
  保存済み文書.value = null;
  ファイル.value = null;
  エラー.value = ''; 通知.value = '';
  変更完了 = false;
  Object.assign(form, 既定編集値());
  初期値.value = JSON.stringify(form);
  void 読み込み();
}, { immediate: true });
onMounted(() => { 表示準備済み.value = true; });
onBeforeUnmount(() => life.abort());
</script>
<template>
  <div class="page-container">
    <h2 class="page-title"><span class="title-text">【 F文書 】{{ 編集 ? '編集' : '新規登録' }}</span>
      <span class="header-actions">
        <button type="button" class="btn-menu" :disabled="操作中" @click="router.push(メニュー)">メニュー</button>
        <button v-if="戻り先 && 戻り先 !== メニュー" type="button" class="btn-return" :disabled="操作中" @click="router.push(戻り先)">戻る</button>
      </span>
    </h2>
    <div class="content"><section class="section">
      <div class="toolbar"><button type="button" class="btn btn-secondary" :disabled="操作中" @click="router.push(一覧)">一覧に戻る</button>
        <button v-if="表示準備済み && !表示可 && !読込中" type="button" class="btn btn-primary" @click="読み込み">再読み込み</button>
        <span v-if="操作中" role="status">処理中…</span></div>
      <p v-if="通知" role="status">{{ 通知 }}</p>
      <p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
      <form v-if="表示可" class="detail-form" @submit.prevent="保存">
        <fieldset :disabled="操作中">
          <label class="detail-row"><span class="detail-label">分類</span>
            <select v-model="form.分類" aria-label="分類" class="detail-input" required><option v-for="value in 分類候補" :key="value" :value="value">{{ value }}</option></select></label>
          <label class="detail-row"><span class="detail-label">文書日付</span><input v-model="form.文書日付" class="detail-input" type="date" required></label>
          <label class="detail-row"><span class="detail-label">タイトル</span><input v-model.trim="form.タイトル" class="detail-input" maxlength="160" required></label>
          <label class="detail-row"><span class="detail-label">取引先</span><input v-model.trim="form.取引先" class="detail-input" maxlength="160"></label>
          <label class="detail-row"><span class="detail-label">金額（円）</span><input v-model="form.金額" class="detail-input" inputmode="numeric" maxlength="12"></label>
          <label class="detail-row"><span class="detail-label">備考</span><textarea v-model.trim="form.備考" class="detail-input" rows="3" maxlength="4000"></textarea></label>
          <label v-if="編集" class="detail-row"><span class="detail-label">状態</span><span><input v-model="form.有効" type="checkbox"> 有効</span></label>
          <div v-if="保存済み文書" class="detail-row"><span class="detail-label">原本</span>
            <span>
              <button type="button" class="btn btn-secondary" @click="ファイル取得">{{ 保存済み文書.ファイル名 }}</button>
              <button v-if="手動印刷可(保存済み文書)" type="button" class="btn btn-secondary" @click="手動印刷">ブラウザーで印刷</button>
            </span>
          </div>
          <label v-else class="file-drop" @dragover.prevent @drop.prevent="選択($event.dataTransfer?.files ?? null)">
            <span>ファイルを選択またはドロップ（1件、10 MiBまで）</span>
            <input type="file" aria-label="登録ファイル" @change="inputFile">
            <span v-if="ファイル" role="status">{{ ファイル.name }}</span>
          </label>
          <div v-if="保存済み文書" class="detail-row"><span class="detail-label">印刷状況</span>
            <span v-if="保存済み文書.印刷確認日時">印刷済み <small>{{ new Date(保存済み文書.印刷確認日時).toLocaleString('ja-JP') }}</small></span>
            <span v-else>印刷未確認
              <button v-if="保存済み文書.有効" type="button" class="btn btn-secondary" @click="印刷確認">印刷済みを記録</button>
            </span>
          </div>
          <p v-if="編集" class="file-note">更新するのは文書情報だけです。原本は差し替えません。無効にしても原本は残ります。</p>
          <button class="btn btn-primary">{{ 編集 ? '更新' : '登録' }}</button>
        </fieldset>
      </form>
    </section></div>
  </div>
</template>
<style scoped>
fieldset { border: 0; padding: 0; margin: 0; min-inline-size: 0; }
.detail-form { max-width: 48rem; }
.detail-input { flex: 1; min-inline-size: 0; }
.file-drop { display: grid; gap: .5rem; border: 2px dashed #79a2bb; border-radius: .4rem; padding: .8rem; margin: .8rem 0; }
.file-note { overflow-wrap: anywhere; }
</style>
