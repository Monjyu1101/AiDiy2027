<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { use編集変更 } from '@/utils/編集変更';
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';
import { saveReturnMessage } from '../../../utils/listSessionState';
import F画面見出し from '../F画面見出し.vue';
import FilingAudit from '../F保守項目.vue';
import F原本ビューアー from './原本ビューアー.vue';
import { F編集遷移 } from '../F画面遷移';
import { 金額表示 } from '../../../utils/伝票金額';
import { ローカル日付 } from '../../../utils/暦日';
import { qConfirm } from '../../../utils/qAlert';
import { 必須項目欄, AI文書解析, 解析形式判定, 手動印刷可, 初回印刷登録, ファイルを読む, 文書分類操作, 最大ファイル, 取引先候補取得, 文書操作, 文書ダウンロード, 文書エラー } from './文書API';
import { 用紙サイズ表示 } from '../用紙サイズ';
import type { 解析候補, 取引先候補, 文書, 文書分類 } from './文書API';

const { 保存不可, 入力変更, 変更した, 変更リセット } = use編集変更();

const route = useRoute(), router = useRouter(), life = new AbortController();
const id = computed(() => typeof route.query.文書ID === 'string' ? route.query.文書ID : '');
const 編集 = computed(() => Boolean(id.value));
const { メニュー, 戻り先, 一覧へ戻る先 } = F編集遷移('F文書内容一覧');
const 既定編集値 = () => ({ 文書分類ID: '', 文書日付: ローカル日付(), タイトル: '',
  取引先ID: '', 取引先名: '', 伝票番号: '', 金額: '', 備考: '', 有効: true });
const form = reactive(既定編集値());
const activeTab = ref<'content' | 'others'>('content');
const editForm = ref<HTMLFormElement | null>(null);
const 金額入力中 = ref(false);
const 金額欄 = computed({
  get: () => 金額入力中.value ? form.金額 : (/^\d{1,12}$/.test(form.金額) ? 金額表示(form.金額) : form.金額),
  set: (value: string) => { form.金額 = value; },
});
function 金額選択(event: FocusEvent) {
  const input = event.currentTarget as HTMLInputElement;
  if (input.readOnly) return;
  金額入力中.value = true;
  void nextTick(() => { if (document.activeElement === input) input.select(); });
}
const ファイル = ref<File | null>(null), 保存済み文書 = ref<文書 | null>(null);
const 自社発行 = computed(() => Boolean(保存済み文書.value?.採番ID && 保存済み文書.value.伝票番号));
const 読込中 = ref(false), 保存中 = ref(false), 取得中 = ref(false), 通知 = ref(''), エラー = ref('');
const 解析中 = ref(false), 取込中 = ref(false), 取込ID = ref('');
const 解析候補一覧 = ref<Record<string, Record<string, string>>>({});
const 解析プロバイダ = ref('auto'), 解析モデルID = ref('auto');
const チャット既定モデル = ref('');
const プロバイダ自動 = computed(() => 解析プロバイダ.value === 'auto');
const 選択可能モデル = computed(() => プロバイダ自動.value ? {} : 解析候補一覧.value[解析プロバイダ.value] ?? {});
const モデル = computed(() => {
  // auto の場合も、送信確認の前に宛先を確定し、別プロバイダへは切り替えない。
  if (プロバイダ自動.value || 解析モデルID.value === 'auto') {
    return プロバイダ自動.value || チャット既定モデル.value.startsWith(`${解析プロバイダ.value}/`)
      ? チャット既定モデル.value : '';
  }
  return Object.prototype.hasOwnProperty.call(選択可能モデル.value, 解析モデルID.value)
    ? `${解析プロバイダ.value}/${解析モデルID.value}` : '';
});
const 解析候補読込中 = ref(false);
const 分類候補 = ref<文書分類[]>([]);
const AI分類候補ID = ref<string | null>(null);
let AI分類選択値 = '';
let 分類読込待ち: Promise<void> | undefined;
function 手動分類選択() { AI分類選択値 = ''; }
const 取引先一覧 = ref<取引先候補[]>([]);
const 取引先取得失敗 = ref(false);
async function 取引先読込() {
  try { 取引先一覧.value = await 取引先候補取得(life.signal); }
  catch { if (!life.signal.aborted) 取引先取得失敗.value = true; }
}
function 取引先選択(event: Event) {
  const value = (event.currentTarget as HTMLSelectElement).value;
  const selected = 取引先一覧.value.find(row => row.取引先ID === value);
  if (selected) form.取引先名 = selected.取引先名;
  else if (form.取引先ID) form.取引先名 = '';
  form.取引先ID = selected?.取引先ID ?? '';
}
const 表示分類 = computed(() => 分類候補.value.filter(row => row.有効 || row.文書分類ID === 保存済み文書.value?.文書分類ID));
const 選択分類 = computed(() => 表示分類.value.find(row => row.文書分類ID === form.文書分類ID));
const AI分類候補名 = computed(() => 表示分類.value.find(row => row.文書分類ID === AI分類候補ID.value)?.文書分類名);
function 入力必須(key: (typeof 必須項目欄)[number][0]) {
  if (自社発行.value && (key === '文書日付' || key === '取引先ID' || key === '取引先名' || key === '金額')) return false;
  return 選択分類.value?.必須項目?.[key] ?? false;
}
async function 分類読込() {
  try {
    分類候補.value = await 文書分類操作<文書分類[]>('一覧', { 無効も表示: true }, life.signal);
  } catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, '文書分類を取得できませんでした。'); }
}
const 操作中 = computed(() => 読込中.value || 保存中.value || 取得中.value || 解析中.value || 取込中.value);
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
    Object.assign(form, { 文書分類ID: row.文書分類ID, 文書日付: row.文書日付, タイトル: row.タイトル,
      取引先ID: row.取引先ID ?? '', 取引先名: row.取引先名, 伝票番号: row.伝票番号 ?? '', 金額: row.金額 == null ? '' : String(row.金額), 備考: row.備考, 有効: row.有効 });
    初期値.value = JSON.stringify(form);
  } catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, '文書を読み込めませんでした。'); }
  finally { 読込中.value = false; }
}

// 手入力は残し、差し替え前の原本に由来する値だけ戻す。取引先のIDと名前は一組。
const 原本由来グループ = [
  ['タイトル'], ['文書日付'], ['取引先ID', '取引先名'],
  ['伝票番号'], ['金額'], ['備考'],
] as const;
const 原本由来の変更 = new Map<number, { 前: string[]; 後: string[] }>();
function 原本由来を反映(反映: () => void) {
  const 前 = 原本由来グループ.map(keys => keys.map(key => form[key]));
  反映();
  原本由来グループ.forEach((keys, i) => {
    const before = 前[i]!;
    const after = keys.map(key => form[key]);
    if (before.every((value, j) => value === after[j])) return;
    const prior = 原本由来の変更.get(i);
    原本由来の変更.set(i, {
      前: prior && before.every((value, j) => value === prior.後[j]) ? prior.前 : before,
      後: after,
    });
  });
}
function 原本由来を戻す() {
  原本由来グループ.forEach((keys, i) => {
    const 変更 = 原本由来の変更.get(i);
    if (変更 && keys.every((key, j) => form[key] === 変更.後[j])) {
      keys.forEach((key, j) => { form[key] = 変更.前[j]!; });
    }
  });
  原本由来の変更.clear();
}

function 一時取込を破棄(token: string) {
  if (token) void 文書操作('取込取消', { 取込ID: token }).catch(() => { /* 一時領域の期限切れ掃除に任せる。 */ });
}
async function 選択(files: FileList | null) {
  if (操作中.value || 編集.value || !files?.length) return;
  const file = files[0];
  if (files.length !== 1 || !file || file.size === 0 || file.size > 最大ファイル) {
    エラー.value = '空でない10 MiB以下のファイルを1件選んでください。';
    return;
  }
  取込中.value = true; エラー.value = ''; 通知.value = '';
  try {
    const ファイル内容 = await ファイルを読む(file);
    if (life.signal.aborted) return;
    const data = await 文書操作<{ 取込ID: string }>('取込', { ファイル名: file.name, ファイル内容 }, life.signal);
    if (!/^[0-9a-f]{32}$/.test(data?.取込ID ?? '')) throw new Error('一時ファイルを確認できません。');
    if (life.signal.aborted) { 一時取込を破棄(data.取込ID); return; }
    一時取込を破棄(取込ID.value);
    原本由来を戻す();
    if (AI分類選択値 && form.文書分類ID === AI分類選択値) form.文書分類ID = '';
    AI分類選択値 = '';
    AI分類候補ID.value = null;
    取込ID.value = data.取込ID;
    ファイル.value = file;
    変更した();
    if (!form.タイトル.trim()) 原本由来を反映(() => { form.タイトル = file.name.slice(0, 160); });
  } catch (e) {
    if (!life.signal.aborted) エラー.value = 文書エラー(e, '原本を取り込めませんでした。');
  } finally { 取込中.value = false; }
}
function inputFile(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  void 選択(input.files);
  input.value = '';
}

async function モデル確認() {
  解析候補読込中.value = true;
  try {
    const data = await 文書操作<{ モデル: string | null; プロバイダ: Record<string, Record<string, string>> }>('解析設定', {}, life.signal);
    解析候補一覧.value = data?.プロバイダ ?? {};
    const initial = data?.モデル ?? '';
    const slash = initial.indexOf('/');
    const provider = initial.slice(0, slash), model = initial.slice(slash + 1);
    チャット既定モデル.value = slash > 0 && Object.prototype.hasOwnProperty.call(解析候補一覧.value[provider] ?? {}, model)
      ? initial : '';
  } catch { /* ファイル登録・既存文書の表示は続ける。 */ }
  finally { 解析候補読込中.value = false; }
}
async function AI解析() {
  const file = ファイル.value, model = モデル.value;
  if (!file || !取込ID.value || !model || 操作中.value) return;
  解析中.value = true; エラー.value = ''; 通知.value = '';
  try {
    if (!await qConfirm(`「${model}」へ解析用の画像または本文を送信しますか？ クラウドモデルでは外部へ送信され、画像内の文字は伏せ字になりません。`)) return;
    const result = await AI文書解析(file, model, life.signal);
    await 分類読込待ち;
    if (!result || life.signal.aborted || ファイル.value !== file) return;
    原本由来を反映(() => 候補反映(result));
  } catch (e) {
    if (!life.signal.aborted) エラー.value = 文書エラー(e, 'AI解析に失敗しました。手入力で登録できます。');
  } finally { 解析中.value = false; }
}
function 候補反映(data: 解析候補) {
  if (data.タイトル?.trim()) form.タイトル = data.タイトル.trim();
  if (data.備考?.trim()) form.備考 = data.備考.trim();
  const 分類 = 分類候補.value.find(row => row.有効 && row.文書分類ID === data.文書分類ID);
  AI分類候補ID.value = 分類?.文書分類ID ?? null;
  if (分類 && (!form.文書分類ID || form.文書分類ID === AI分類選択値)) {
    form.文書分類ID = 分類.文書分類ID;
    AI分類選択値 = 分類.文書分類ID;
  }
  if (data.文書日付 != null) form.文書日付 = data.文書日付;
  if (data.取引先名 != null && data.取引先名.trim()) {
    const matches = 取引先一覧.value.filter(row => row.取引先名 === data.取引先名?.trim());
    form.取引先ID = matches.length === 1 ? matches[0]?.取引先ID ?? '' : '';
    form.取引先名 = data.取引先名.trim();
  }
  if (data.伝票番号 != null && data.伝票番号.trim()) form.伝票番号 = data.伝票番号;
  if (data.金額 != null) form.金額 = String(data.金額);
  変更した();
  通知.value = '読み取れた内容を反映しました。原本と照合し、必要なら修正して登録してください。';
}

async function 保存() {
  if (操作中.value || !表示可.value || 保存不可.value) return;
  const missing = 必須項目欄.filter(([key]) => 入力必須(key) && !form[key].trim()).map(([, label]) => label);
  if (!選択分類.value || missing.length) {
    activeTab.value = 'content';
    エラー.value = !選択分類.value ? '文書分類を選択してください。' : '必須項目を入力してください：' + missing.join('、');
    await nextTick();
    editForm.value?.reportValidity();
    return;
  }
  if (!編集.value && !取込ID.value) {
    activeTab.value = 'content'; エラー.value = 'ファイルを選んでください。'; return;
  }
  const raw = form.金額.trim();
  // 変更していない保存値は再送しない。大きな整数のJSON往復も避ける。
  const 金額変更 = !編集.value || raw !== String(保存済み文書.value?.金額 ?? '');
  if (金額変更 && raw && !/^\d{1,12}$/.test(raw)) { activeTab.value = 'content'; エラー.value = '金額は12桁以内の整数で入力してください。'; return; }
  const { 有効, 金額: _金額, 取引先ID, ...fields } = form;
  const info = { ...fields, 取引先ID: 取引先ID || null };
  const data = 金額変更 ? { ...info, 金額: raw ? Number(raw) : null } : info;
  保存中.value = true; エラー.value = '';
  try {
    if (編集.value) await 文書操作<文書>('変更', { ...data, 文書ID: id.value, 有効 }, life.signal);
    else {
      await 文書操作<文書>('登録', { ...data, 取込ID: 取込ID.value }, life.signal);
      取込ID.value = '';
    }
    await 完了して一覧へ(編集.value ? '文書情報を更新しました。' : '文書を登録しました。');
  } catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, '文書を保存できませんでした。'); }
  finally { 保存中.value = false; }
}

function 完了して一覧へ(message: string) {
  変更完了 = true;
  変更リセット();
  saveReturnMessage(一覧へ戻る先.value, message, 'success');
  return router.push(一覧へ戻る先.value);
}

async function 削除() {
  const row = 保存済み文書.value;
  if (!row?.有効 || 操作中.value) return;
  const 注意 = 未保存.value ? '\n保存していない変更は破棄されます。' : '';
  if (!await qConfirm(`「${row.タイトル}」を削除しますか？\n原本は残り、「無効も表示」で確認できます。${注意}`)) return;
  if (life.signal.aborted || row !== 保存済み文書.value || 操作中.value) return;
  保存中.value = true; エラー.value = '';
  try {
    await 文書操作('削除', { 文書ID: row.文書ID }, life.signal);
    await 完了して一覧へ('文書を削除しました。「無効も表示」で確認できます。');
  } catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, '文書を削除できませんでした。'); }
  finally { 保存中.value = false; }
}

async function ファイル取得() {
  if (!保存済み文書.value || 操作中.value) return;
  取得中.value = true; エラー.value = '';
  try { await 文書ダウンロード(保存済み文書.value, life.signal); }
  catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, 'ファイルを取得できませんでした。'); }
  finally { 取得中.value = false; }
}

async function 初回印刷() {
  const row = 保存済み文書.value;
  if (!row || !手動印刷可(row) || row.印刷確認日時 || 操作中.value || 未保存.value) return;
  保存中.value = true;
  エラー.value = '';
  try {
    await 初回印刷登録(row.文書ID, life.signal);
  } catch (e) {
    if (!life.signal.aborted) エラー.value = 文書エラー(e, '印刷依頼を登録できませんでした。');
    return;
  } finally { 保存中.value = false; }
  if (!life.signal.aborted && row === 保存済み文書.value) 印刷画面へ();
}

function 印刷画面へ() {
  const row = 保存済み文書.value;
  if (!row || !手動印刷可(row) || 操作中.value) return;
  void router.push({ name: 'F文書印刷一覧', query: {
    文書ID: row.文書ID,
    ...(row.採番ID && row.伝票番号
      ? { 採番ID: row.採番ID, 伝票番号: row.伝票番号 }
      : { キーワード: row.文書伝票ID }),
    URLメニュー: メニュー.value, URL戻り先: route.fullPath,
  } });
}

function 離脱確認() {
  if (変更完了) return true;
  if (操作中.value) return false;
  return !未保存.value || qConfirm('保存していない変更を破棄しますか？');
}
onBeforeRouteLeave(離脱確認);
onBeforeRouteUpdate((to, from) => to.query.文書ID === from.query.文書ID || 離脱確認());
watch(id, () => {
  変更リセット();
  保存済み文書.value = null;
  activeTab.value = 'content'; 金額入力中.value = false;
  一時取込を破棄(取込ID.value); 取込ID.value = ''; ファイル.value = null;
  原本由来の変更.clear();
  エラー.value = ''; 通知.value = '';
  変更完了 = false;
  Object.assign(form, 既定編集値());
  AI分類選択値 = '';
  AI分類候補ID.value = null;
  初期値.value = JSON.stringify(form);
  void 読み込み();
}, { immediate: true });
function 再読込確認(event: BeforeUnloadEvent) {
  if (未保存.value && !変更完了) { event.preventDefault(); event.returnValue = ''; }
}
onMounted(() => {
  表示準備済み.value = true; void モデル確認(); 分類読込待ち = 分類読込(); void 取引先読込();
  window.addEventListener('beforeunload', 再読込確認);
});
onBeforeUnmount(() => {
  life.abort();
  一時取込を破棄(取込ID.value);
  window.removeEventListener('beforeunload', 再読込確認);
});
</script>
<template>
  <div class="page-container">
    <F画面見出し :title="'【 F文書内容 】' + (編集 ? '編集' : '新規登録')" :menu="メニュー" :back="戻り先" :disabled="操作中" />
    <div class="content editor-content"><section class="section">
      <div class="toolbar">
        <button type="button" class="btn btn-secondary" :disabled="操作中" @click="router.push(一覧へ戻る先)">一覧に戻る</button>
        <button v-if="保存済み文書?.印刷確認日時 && 手動印刷可(保存済み文書)" type="button" class="btn btn-secondary" :disabled="操作中" @click="印刷画面へ">再発行</button>
        <button v-if="表示準備済み && !表示可 && !読込中" type="button" class="btn btn-primary" @click="読み込み">再読み込み</button>
        <span v-if="操作中" role="status">処理中…</span></div>
      <p v-if="通知" role="status">{{ 通知 }}</p>
      <p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
      <div v-if="表示可" class="document-layout" :class="{ 'intake-layout': !編集 }">
      <form ref="editForm" class="detail-form" novalidate @input="入力変更" @change="入力変更" @submit.prevent="保存">
        <div class="tab-header">
          <button type="button" class="tab-btn" :class="{ active: activeTab === 'content' }" :aria-pressed="activeTab === 'content'" :disabled="操作中" @click="activeTab = 'content'">内容</button>
          <button type="button" class="tab-btn" :class="{ active: activeTab === 'others' }" :aria-pressed="activeTab === 'others'" :disabled="操作中" @click="activeTab = 'others'">その他</button>
        </div>
        <fieldset class="detail-panel" :disabled="操作中">
          <template v-if="activeTab === 'content'">
            <label v-if="保存済み文書" class="detail-row"><span class="detail-label">文書伝票ID</span>
              <span class="detail-value"><input class="detail-input number-input" :value="保存済み文書.文書伝票ID" readonly></span>
            </label>
            <label class="detail-row"><span class="detail-label">文書分類<span class="required-mark" aria-hidden="true">*</span></span>
              <span class="detail-value"><select v-model="form.文書分類ID" aria-label="文書分類" class="detail-input" required @change="手動分類選択">
                <option value="" disabled>選択してください</option>
                <option v-for="value in 表示分類" :key="value.文書分類ID" :value="value.文書分類ID">{{ value.文書分類名 }}{{ value.有効 ? '' : '（無効）' }}</option>
              </select><small v-if="AI分類候補名 && AI分類候補ID !== form.文書分類ID" role="status">AI候補：{{ AI分類候補名 }}</small></span></label>
            <label class="detail-row"><span class="detail-label">文書日付<span v-if="入力必須('文書日付')" class="required-mark" aria-hidden="true">*</span></span><span class="detail-value"><input v-model="form.文書日付" aria-label="文書日付" class="detail-input" type="date" :readonly="自社発行" :required="入力必須('文書日付')"></span></label>
            <label class="detail-row"><span class="detail-label">タイトル<span v-if="入力必須('タイトル')" class="required-mark" aria-hidden="true">*</span></span><span class="detail-value"><input v-model.trim="form.タイトル" aria-label="タイトル" class="detail-input" maxlength="160" :required="入力必須('タイトル')"></span></label>
            <div class="detail-row"><label for="f-document-partner" class="detail-label">取引先ID<span v-if="入力必須('取引先ID')" class="required-mark" aria-hidden="true">*</span></label>
              <div class="detail-value filing-values">
                <select id="f-document-partner" class="detail-input" :value="form.取引先ID" :disabled="自社発行" :required="入力必須('取引先ID')" @change="取引先選択">
                  <option v-if="自社発行" :value="form.取引先ID">{{ form.取引先ID || '未設定' }}</option>
                  <template v-else>
                    <option value="">{{ 入力必須('取引先ID') ? '取引先を選択してください' : '未選択（取引先名を手入力）' }}</option>
                    <option v-if="form.取引先ID && !取引先一覧.some(row => row.取引先ID === form.取引先ID)" :value="form.取引先ID">{{ form.取引先ID }}：{{ form.取引先名 }}</option>
                    <option v-for="row in 取引先一覧" :key="row.取引先ID" :value="row.取引先ID">{{ row.取引先ID }}：{{ row.取引先名 }}</option>
                  </template>
                </select>
                <small v-if="!自社発行 && 取引先取得失敗" role="status">取引先一覧を取得できませんでした。<template v-if="入力必須('取引先ID')">取引先IDが必須のため、画面を開き直してください。</template><template v-else>IDが未選択の場合は取引先名を入力できます。</template></small>
              </div>
            </div>
            <label class="detail-row"><span class="detail-label">取引先名<span v-if="入力必須('取引先名')" class="required-mark" aria-hidden="true">*</span></span>
              <span class="detail-value"><input v-model.trim="form.取引先名" aria-label="取引先名" class="detail-input" maxlength="160" :readonly="自社発行 || !!form.取引先ID" :required="入力必須('取引先名')"></span>
            </label>
            <label class="detail-row"><span class="detail-label">金額（円）<span v-if="入力必須('金額')" class="required-mark" aria-hidden="true">*</span></span>
              <span class="detail-value"><input v-model="金額欄" aria-label="金額（円）" class="detail-input money-input" inputmode="numeric" :readonly="自社発行" :required="入力必須('金額')"
                :maxlength="金額入力中 ? 12 : 15" @focus="金額選択" @blur="金額入力中 = false"></span>
            </label>
            <div v-if="自社発行" class="detail-row">
              <span class="detail-label">伝票キー</span>
              <div class="detail-value filing-values">
                <span>採番ID：{{ 保存済み文書.採番ID }}</span>
                <span>伝票番号：{{ 保存済み文書.伝票番号 }}</span>
              </div>
            </div>
            <label v-else class="detail-row"><span class="detail-label">伝票番号<span v-if="入力必須('伝票番号')" class="required-mark" aria-hidden="true">*</span></span>
              <span class="detail-value"><input v-model.trim="form.伝票番号" aria-label="伝票番号" class="detail-input" maxlength="100" :required="入力必須('伝票番号')" :placeholder="入力必須('伝票番号') ? undefined : '任意'"></span>
            </label>
            <div v-if="編集" class="detail-row">
              <span class="detail-label">用紙サイズ</span>
              <span class="detail-value">{{ 保存済み文書?.用紙サイズ ? 用紙サイズ表示(保存済み文書.用紙サイズ) : '未設定' }}</span>
            </div>
            <label class="detail-row"><span class="detail-label">備考<span v-if="入力必須('備考')" class="required-mark" aria-hidden="true">*</span></span><span class="detail-value"><textarea v-model.trim="form.備考" aria-label="備考" class="detail-input" rows="3" maxlength="4000" :required="入力必須('備考')"></textarea></span></label>
            <div v-if="保存済み文書" class="detail-row"><span class="detail-label">原本</span>
              <span class="detail-value filing-values">
                <span class="original-name" :title="保存済み文書.原本ファイル名">{{ 保存済み文書.原本ファイル名 || '原本ファイル名未取得' }}</span>
                <button type="button" class="btn btn-secondary" @click="ファイル取得">ダウンロード</button>
              </span>
            </div>
            <div v-if="保存済み文書" class="detail-row"><span class="detail-label">印刷状況</span>
              <span class="detail-value filing-values">
                <span v-if="保存済み文書.印刷確認日時">印刷済み <small>{{ new Date(保存済み文書.印刷確認日時).toLocaleString('ja-JP') }}</small></span>
                <span v-else>印刷未確認</span>
              </span>
            </div>
            <p v-if="編集" class="file-note">更新するのは文書情報だけです。原本は差し替えません。無効にしても原本は残ります。</p>
          </template>
          <template v-else>
            <div class="detail-row">
              <span class="detail-label">有効</span>
              <div class="detail-value">
                <label class="valid-checkbox-label">
                  <input v-model="form.有効" type="checkbox" class="valid-checkbox" :disabled="!編集 || 保存済み文書?.旧版" aria-label="有効の切り替え">
                  <span aria-hidden="true" class="valid-checkbox-mark" :class="{ 'valid-checkbox-inactive': !form.有効 }">{{ form.有効 ? '✅' : '☐' }}</span>
                </label>
                <small v-if="保存済み文書?.旧版">新しい版があるため、旧版は有効にできません。</small>
              </div>
            </div>
            <FilingAudit :row="保存済み文書" />
          </template>
        </fieldset>
        <div class="form-buttons">
          <button type="submit" class="btn btn-success" :disabled="操作中 || 保存不可 || (!編集 && !取込ID)">{{ 編集 ? '更新' : '登録' }}</button>
          <button v-if="保存済み文書 && 手動印刷可(保存済み文書) && !保存済み文書.印刷確認日時"
            type="button" class="btn btn-primary" :disabled="操作中 || 未保存"
            :title="未保存 ? '変更を保存してから印刷してください。' : '印刷を依頼してF文書印刷を開きます。'" @click="初回印刷">印刷</button>
          <button v-if="保存済み文書?.有効" type="button" class="btn btn-danger" :disabled="操作中" @click="削除">削除</button>
        </div>
      </form>
      <div v-if="!編集" class="analysis-column">
        <template v-if="取込ID && ファイル && 解析形式判定(ファイル)">
          <button type="button" class="analysis-arrow" :disabled="操作中 || !モデル" @click="AI解析">AI解析</button>
          <label class="analysis-option">
            <span>プロバイダ</span>
            <select v-model="解析プロバイダ" aria-label="プロバイダ" :disabled="操作中 || 解析候補読込中 || !Object.keys(解析候補一覧).length" @change="解析モデルID = 'auto'">
              <option value="auto">auto</option>
              <option v-for="(_, provider) in 解析候補一覧" :key="provider" :value="provider">{{ provider }}</option>
            </select>
          </label>
          <label class="analysis-option">
            <span>モデル</span>
            <select v-model="解析モデルID" aria-label="モデル" :disabled="操作中 || プロバイダ自動">
              <option value="auto">auto</option>
              <option v-for="(label, id) in 選択可能モデル" :key="id" :value="id">{{ label || id }}</option>
            </select>
          </label>
          <small v-if="解析候補読込中" role="status">モデル候補を取得中…</small>
          <small v-else-if="!Object.keys(解析候補一覧).length">解析モデル候補がありません。手入力で登録できます。</small>
          <small v-else-if="!モデル">auto で使えるチャット設定がありません。プロバイダとモデルを選択してください。</small>
          <span v-if="解析中" role="status">AI解析中…</span>
        </template>
      </div>
      <div class="original-column">
        <div v-if="!編集" class="file-drop" :class="{ 'file-loaded': ファイル }"
          @dragover.prevent @drop.prevent="選択($event.dataTransfer?.files ?? null)">
          <span v-if="ファイル" class="intake-filename">{{ ファイル.name }}</span>
          <span v-else>ファイルを選択またはドロップ（1件、10 MiBまで）</span>
          <label class="btn btn-secondary camera-input">{{ ファイル ? 'ファイルを変更' : 'ファイルを選択' }}
            <input type="file" aria-label="登録ファイル" :disabled="操作中" @change="inputFile">
          </label>
          <label class="btn btn-secondary camera-input">カメラで撮影
            <input type="file" accept="image/*" capture="environment" aria-label="カメラで撮影" :disabled="操作中" @change="inputFile">
          </label>
          <span v-if="取込中" role="status">一時保存中…</span>
        </div>
        <F原本ビューアー v-if="編集 || ファイル" :原本="保存済み文書" :選択ファイル="ファイル" />
      </div>
      </div>
    </section></div>
  </div>
</template>
<style scoped src="../../../assets/edit-common.css"></style>
<style scoped src="../F編集共通.css"></style>
<style scoped>
fieldset { border: 0; padding: 0; margin: 0; min-inline-size: 0; }
.detail-panel { max-width: 700px; }
.document-layout { display: grid; grid-template-columns: minmax(410px, min(45%, 700px)) minmax(0, 1fr); gap: 16px; align-items: start; }
.detail-form { min-width: 0; }
.original-column { min-width: 0; }
.intake-layout { grid-template-columns: minmax(350px, min(43%, 700px)) minmax(165px, 15%) minmax(0, 1fr); }
.analysis-column { display: grid; gap: .5rem; min-width: 0; align-self: start; text-align: center; overflow-wrap: anywhere; }
.analysis-option { display: grid; gap: .2rem; text-align: left; font-size: .875rem; }
.analysis-option select { width: 100%; min-width: 0; padding: .35rem; border: 1px solid #94a3b8; border-radius: 4px; background: #fff; color: #1e293b; }
.analysis-arrow { margin-top: 100px; padding: .85rem .55rem .85rem 1.4rem; border: 0; background: #176ba2; color: #fff; font: inherit; font-weight: bold; cursor: pointer; clip-path: polygon(100% 12%, 24% 12%, 24% 0, 0 50%, 24% 100%, 24% 88%, 100% 88%); }
.analysis-arrow:disabled { background: #576473; cursor: default; }
.analysis-arrow:focus-visible { background: #124b71; }
@media (max-width: 900px) {
  .document-layout, .intake-layout { grid-template-columns: minmax(0, 1fr); }
  .intake-layout .original-column { grid-row: 1; }
  .intake-layout .analysis-column { grid-row: 2; }
  .intake-layout .detail-form { grid-row: 3; }
  .analysis-column { width: min(100%, 340px); justify-self: center; }
  .analysis-arrow { margin-top: 0; justify-self: center; min-width: 120px; padding: .6rem .85rem 1.2rem;
    clip-path: polygon(12% 0, 88% 0, 88% 64%, 100% 64%, 50% 100%, 0 64%, 12% 64%); }
  .detail-form, .detail-panel { max-width: none; }
}
.detail-panel .number-input, .detail-panel .money-input, .detail-panel .audit-input { flex: 0 1 160px; text-align: center; }
.detail-panel .audit-input { flex-basis: 320px; }
.detail-input { flex: 1; min-inline-size: 0; }
.detail-input[readonly], .detail-input:disabled { background-color: #f2f2f2; color: #444; }
.filing-values { flex-wrap: wrap; gap: 6px; }
.filing-values .btn { max-width: 100%; overflow-wrap: anywhere; white-space: normal; }
.original-name { flex: 1 1 8rem; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.file-drop { display: grid; gap: .5rem; border: 2px dashed #79a2bb; border-radius: .4rem; padding: .8rem; margin: .8rem 0; }
.file-drop > * { min-width: 0; max-width: 100%; overflow-wrap: anywhere; }
.file-drop input[type="file"] { margin: 0; }
.file-loaded { display: flex; flex-wrap: wrap; align-items: center; border: 0; padding: 0; margin-top: 0; }
.intake-filename { flex: 1 1 9rem; }
.camera-input { justify-self: start; position: relative; cursor: pointer; }
.camera-input input { position: absolute; inset: 0; opacity: 0; width: 100%; cursor: pointer; }
.camera-input:focus-within { outline: 2px solid #1574aa; }
.file-note { overflow-wrap: anywhere; }
</style>
