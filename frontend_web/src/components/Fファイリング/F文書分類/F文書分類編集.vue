<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { use編集変更 } from '@/utils/編集変更';
import { computed, nextTick, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter, onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router';
import { useAuthStore } from '../../../stores/auth';
import { qConfirm } from '../../../utils/qAlert';
import { saveReturnMessage } from '../../../utils/listSessionState';
import F画面見出し from '../F画面見出し.vue';
import FilingAudit from '../F保守項目.vue';
import { F編集遷移 } from '../F画面遷移';
import { 必須項目欄, 新規分類の必須項目, プリンター候補, 文書分類操作, 文書エラー } from '../F文書内容/文書API';
import type { 文書分類 } from '../F文書内容/文書API';

const { 保存不可, 入力変更, 変更リセット } = use編集変更();

const route = useRoute(), router = useRouter(), auth = useAuthStore();
const { メニュー, 戻り先, 一覧へ戻る先 } = F編集遷移('F文書分類一覧');
const id = computed(() => typeof route.query.文書分類ID === 'string' ? route.query.文書分類ID : '');
const 名称 = ref(''), 有効 = ref(true), 印刷先 = ref('');
const activeTab = ref<'content' | 'required' | 'others'>('content');
const 必須項目 = ref(新規分類の必須項目());
const nameInput = ref<HTMLInputElement | null>(null);
const 候補 = ref<string[]>([]), 候補案内 = ref('');
const 保存中 = ref(false), 読込中 = ref(false), 準備済み = ref(false), エラー = ref('');
const 保守情報行 = ref<文書分類 | null>(null);
let reading: AbortController | undefined;
const life = new AbortController(), 初期値 = ref('');
let 保存完了 = false;
const 編集値 = () => JSON.stringify([名称.value, 有効.value, 印刷先.value, 必須項目.value]);
const 未保存 = computed(() => auth.isAdmin && 準備済み.value && 初期値.value !== 編集値());

async function 読む() {
  変更リセット();
  reading?.abort();
  const token = new AbortController(); reading = token;
  エラー.value = ''; 準備済み.value = false; 保存完了 = false; 読込中.value = true;
  activeTab.value = 'content';
  候補.value = []; 候補案内.value = '';
  if (auth.isAdmin) {
    void プリンター候補(token.signal).then(data => { if (!token.signal.aborted) 候補.value = data; })
      .catch(e => { if (!token.signal.aborted) 候補案内.value = 文書エラー(e, 'プリンター候補を取得できません。'); });
  }
  try {
    const row = id.value ? await 文書分類操作<文書分類>('取得', { 文書分類ID: id.value }, token.signal) : null;
    if (token.signal.aborted) return;
    名称.value = row?.文書分類名 ?? '';
    有効.value = row?.有効 ?? true;
    印刷先.value = row?.プリンター ?? '';
    必須項目.value = { ...新規分類の必須項目(), ...row?.必須項目 };
    保守情報行.value = row;
    初期値.value = 編集値(); 準備済み.value = true;
  } catch (e) { if (!token.signal.aborted) エラー.value = 文書エラー(e, '文書分類を取得できません。'); }
  finally { if (!token.signal.aborted) 読込中.value = false; }
}

async function 保存() {
  if (!auth.isAdmin || !準備済み.value || 保存中.value || 保存不可.value) return;
  if (!名称.value.trim()) {
    activeTab.value = 'content';
    await nextTick();
    nameInput.value?.focus();
    nameInput.value?.reportValidity();
    return;
  }
  保存中.value = true; エラー.value = '';
  try {
    const body = { 文書分類名: 名称.value.trim(), プリンター: 印刷先.value || null, 必須項目: 必須項目.value };
    if (id.value) await 文書分類操作('変更', { ...body, 文書分類ID: id.value, 有効: 有効.value }, life.signal);
    else await 文書分類操作('登録', body, life.signal);
    保存完了 = true;
    変更リセット();
    saveReturnMessage(一覧へ戻る先.value, id.value ? '文書分類を更新しました。' : '文書分類を登録しました。', 'success');
    await router.push(一覧へ戻る先.value);
  } catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, '文書分類を保存できません。'); }
  finally { 保存中.value = false; }
}

watch(id, 読む, { immediate: true });
const 離脱確認 = () => 保存完了 || (!保存中.value && (!未保存.value || qConfirm('未保存の変更を破棄して移動しますか？')));
onBeforeRouteLeave(離脱確認);
onBeforeRouteUpdate((to, from) => to.query.文書分類ID === from.query.文書分類ID || 離脱確認());
function 再読込確認(event: BeforeUnloadEvent) {
  if (未保存.value && !保存完了) { event.preventDefault(); event.returnValue = ''; }
}
onMounted(() => window.addEventListener('beforeunload', 再読込確認));
onBeforeUnmount(() => {
  life.abort(); reading?.abort();
  window.removeEventListener('beforeunload', 再読込確認);
});
</script>

<template>
  <div class="page-container">
    <F画面見出し :title="'【 F文書分類 】' + (id ? '編集' : '新規登録')" :menu="メニュー" :back="戻り先" :disabled="保存中" />
    <div class="content editor-content"><section class="section">
      <div class="toolbar">
        <button type="button" class="btn btn-secondary" :disabled="保存中" @click="router.push(一覧へ戻る先)">一覧に戻る</button>
        <span v-if="読込中" role="status">取得中です。</span>
        <button v-else-if="!準備済み && エラー" type="button" class="btn btn-primary" @click="読む">再読み込み</button>
      </div>
      <p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
      <form v-if="準備済み" class="detail-form" @input="入力変更" @change="入力変更" @submit.prevent="保存">
        <div class="tab-header">
          <button type="button" class="tab-btn" :class="{ active: activeTab === 'content' }" :aria-pressed="activeTab === 'content'" @click="activeTab = 'content'">内容</button>
          <button type="button" class="tab-btn" :class="{ active: activeTab === 'required' }" :aria-pressed="activeTab === 'required'" @click="activeTab = 'required'">入力必須</button>
          <button type="button" class="tab-btn" :class="{ active: activeTab === 'others' }" :aria-pressed="activeTab === 'others'" @click="activeTab = 'others'">その他</button>
        </div>
        <fieldset class="detail-panel" :disabled="!auth.isAdmin || 保存中">
          <template v-if="activeTab === 'content'">
            <div v-if="id" class="detail-row"><span class="detail-label">文書分類ID</span><span class="detail-value">{{ id }}</span></div>
            <label class="detail-row"><span class="detail-label">文書分類名<span class="required-mark">*</span></span>
              <span class="detail-value"><input ref="nameInput" v-model.trim="名称" aria-label="文書分類名" type="text" class="detail-input category-name" maxlength="80" required></span>
            </label>
            <label class="detail-row"><span class="detail-label">プリンター</span>
              <span class="detail-value"><select v-model="印刷先" aria-label="プリンター" class="detail-input">
                <option value="">F文書印刷の既定を使う</option>
                <option v-if="印刷先 && !候補.includes(印刷先)" :value="印刷先">{{ 印刷先 }}（設定済み）</option>
                <option v-for="name in 候補" :key="name" :value="name">{{ name }}</option>
              </select> <small v-if="候補案内">{{ 候補案内 }}</small></span>
            </label>
          </template>
          <template v-else-if="activeTab === 'required'">
            <p>チェックした項目を、この文書分類の入力必須にします。</p>
            <div v-for="[key, label] in 必須項目欄" :key="key" class="detail-row">
              <span class="detail-label">{{ label }}</span>
              <div class="detail-value">
                <label class="valid-checkbox-label">
                  <input v-model="必須項目[key]" type="checkbox" class="valid-checkbox" :aria-label="`${label}を必須にする`">
                  <span aria-hidden="true" class="valid-checkbox-mark" :class="{ 'valid-checkbox-inactive': !必須項目[key] }">{{ 必須項目[key] ? '✅' : '□' }}</span><span aria-hidden="true">{{ 必須項目[key] ? '必須' : '任意' }}</span>
                </label>
              </div>
            </div>
          </template>
          <template v-else>
            <div class="detail-row">
              <span class="detail-label">有効</span>
              <div class="detail-value">
                <label class="valid-checkbox-label">
                  <input v-model="有効" type="checkbox" class="valid-checkbox" :disabled="!id || id === '売上伝票'" aria-label="有効の切り替え">
                  <span aria-hidden="true" class="valid-checkbox-mark" :class="{ 'valid-checkbox-inactive': !有効 }">{{ 有効 ? '✅' : '☐' }}</span>
                </label>
              </div>
            </div>
            <FilingAudit :row="保守情報行" />
          </template>
        </fieldset>
        <div v-if="auth.isAdmin" class="form-buttons">
          <button type="submit" class="btn btn-success" :disabled="保存中 || 保存不可">{{ id ? '更新' : '登録' }}</button>
        </div>
      </form>
    </section></div>
  </div>
</template>

<style scoped src="../../../assets/edit-common.css"></style>
<style scoped src="../F編集共通.css"></style>
<style scoped>
.detail-panel { max-width: 700px; }
.category-name { width: 320px; }
.audit-input { text-align: center; }
.detail-value { flex-wrap: wrap; gap: 6px; }
</style>
