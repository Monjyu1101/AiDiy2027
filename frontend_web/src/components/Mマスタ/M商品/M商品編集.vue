<!--
  -*- coding: utf-8 -*-

  -------------------------------------------------------------------------
  COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
  Licensed under "AiDiy 公開利用ライセンス v1.1".
  Commercial use requires prior written consent from all copyright holders.
  See LICENSE for full terms. Thank you for keeping the rules.
  https://github.com/monjyu1101/AiDiy2027
  -------------------------------------------------------------------------
-->

<script setup lang="ts">
import { use編集変更 } from '../../../utils/編集変更';
import { ref, onMounted, reactive, computed, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import qMoneyInput from '../../_share/qMoneyInput.vue';
import { 単価入力整形, 単価最小単位 } from '../../../utils/伝票金額';
import apiClient from '../../../api/client';
import { qConfirm, qMessage } from '../../../utils/qAlert';
import { saveReturnMessage } from '../../../utils/listSessionState';
import type { M商品, M商品分類 } from '../../../types';
import { 税率API, type 一覧結果, type 税率区分行 } from '../M税率/税率API';
import qQRcode from '../../_share/qQRcode.vue';

const route = useRoute();
const router = useRouter();
const normalizeQueryValue = (value: any): string | null => (Array.isArray(value) ? value[0] : value);
const toHalfwidthUrl = (value: string): string => value.replace(/／/g, '/').replace(/？/g, '?').replace(/＆/g, '&').replace(/＝/g, '=');
const URLメニュー = computed(() => {
  const value = normalizeQueryValue(route.query.URLメニュー);
  return value ? String(value) : '';
});
const URL戻り先 = computed(() => {
  const value = normalizeQueryValue(route.query.URL戻り先);
  return value ? String(value) : '';
});

// ==================================================
// 状態管理
// ==================================================
const mode = ref('edit');
const activeTab = ref('content');
const detailData = ref(null);
const message = ref('');
const messageType = ref('success');
const 商品分類一覧 = ref<M商品分類[]>([]);
const 税率区分一覧 = ref<税率区分行[]>([]);
const 税率区分取得失敗 = ref(false);

const form = reactive({
  商品ID: '',
  商品名: '',
  単位: '',
  税率区分ID: 1,
  売上単価: '',
  入数: '1',
  入数単位: '',
  入数単価: '',
  換算単位: '',
  換算分子: '',
  換算分母: '',
  仕入単価: '',
  商品分類ID: '',
  商品備考: '',
  有効: true
});

const errors = reactive({
  商品ID: '',
  商品名: '',
  単位: '',
  売上単価: '',
  入数: '',
  入数単位: '',
  入数単価: '',
  換算単位: '',
  換算分子: '',
  換算分母: '',
  仕入単価: '',
  商品分類ID: '',
  商品備考: ''
});

const touched = reactive({
  商品ID: false,
  商品名: false,
  単位: false,
  売上単価: false,
  入数: false,
  入数単位: false,
  入数単価: false,
  換算単位: false,
  換算分子: false,
  換算分母: false,
  仕入単価: false,
  商品分類ID: false,
  商品備考: false
});

// ==================================================
// 計算プロパティ
// ==================================================
const isCreateMode = computed(() => mode.value === 'create');
const isEditMode = computed(() => mode.value === 'edit');
const isViewMode = computed(() => mode.value === 'view');
const requiredFields = computed(() => ['商品ID', '商品名', '単位', '入数', '換算分子', '換算分母', '商品分類ID']);
const 円項目 = ['売上単価', '入数単価', '仕入単価'];
const 内容検証項目 = ['商品ID', '商品名', '単位', '商品分類ID'] as const;
const 検証項目 = [...内容検証項目, '売上単価', '入数', '入数単価', '換算分子', '換算分母', '仕入単価'] as const;
const 数値書式 = new Intl.NumberFormat('ja-JP');
const 編集中 = ref('');
const 単価等項目行 = [
  [{ key: '売上単価', 円: true }],
  [{ key: '入数', 必須: true }],
  [{ key: '入数単位', 必須: true }],
  [{ key: '入数単価', 円: true }],
  [{ key: '換算単位', 必須: true }],
  [{ key: '換算分子', 必須: true }, { key: '換算分母', 必須: true }],
  [{ key: '仕入単価', 円: true }],
] as const;
function 入力整数(value: string): number | null {
  const text = value.normalize('NFKC').trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) return null;
  const number = Number(text.replace(/,/g, ''));
  return Number.isSafeInteger(number) ? number : null;
}
function 数値表示(field: keyof typeof form): string {
  const value = String(form[field]);
  if (['入数単位', '換算単位'].includes(field) || 編集中.value === field || !value) return value;
  const number = 入力整数(value);
  return number === null ? value : 数値書式.format(number);
}
const 表示用商品分類一覧 = computed(() => {
  if (!isCreateMode.value) {
    return 商品分類一覧.value;
  }
  return 商品分類一覧.value.filter((item) => item.有効 !== false);
});

const 商品QR値 = computed(() => {
  if (!form.商品ID) return '';
  return JSON.stringify({ id: form.商品ID, name: form.商品名 });
});

// ==================================================
// ユーティリティ関数
// ==================================================
const showMessage = (text, type = 'success') => {
  void qMessage(text, type);
};

const resetValidation = () => {
  Object.keys(errors).forEach((key) => {
    errors[key] = '';
  });
  Object.keys(touched).forEach((key) => {
    touched[key] = false;
  });
};

const resetForm = () => {
  form.商品ID = '';
  form.商品名 = '';
  form.単位 = '';
  form.税率区分ID = 1;
  form.売上単価 = '';
  form.入数 = '1';
  form.入数単位 = '';
  form.入数単価 = '';
  form.換算単位 = '';
  form.換算分子 = '1';
  form.換算分母 = '1';
  form.仕入単価 = '';
  form.商品分類ID = '';
  form.商品備考 = '';
  form.有効 = true;
};

const applyDataToForm = (data: M商品) => {
  form.商品ID = data?.商品ID || '';
  form.商品名 = data?.商品名 || '';
  form.単位 = data?.単位 || '';
  form.税率区分ID = data.税率区分ID;
  form.売上単価 = String(data?.売上単価 ?? '');
  form.入数 = String(data?.入数 ?? '');
  form.入数単位 = String(data?.入数単位 ?? '');
  form.入数単価 = String(data?.入数単価 ?? '');
  form.換算単位 = String(data?.換算単位 ?? '');
  form.換算分子 = String(data?.換算分子 ?? '');
  form.換算分母 = String(data?.換算分母 ?? '');
  form.仕入単価 = String(data?.仕入単価 ?? '');
  form.商品分類ID = data?.商品分類ID || '';
  form.商品備考 = data?.商品備考 || '';
  form.有効 = data?.有効 ?? true;
};

// ==================================================
// バリデーション
// ==================================================
const validateField = (field) => {
  const value = String(form[field] ?? '').trim();

  if (field === '換算分子' || field === '換算分母') {
    const number = 入力整数(value);
    const valid = number !== null && number > 0;
    errors[field] = valid ? '' : `${field}は1以上の整数を入力してください。`;
    return valid;
  }
  if (円項目.includes(field) || field === '入数') {
    const 単価欄 = 円項目.includes(field);
    const valid = 単価欄 ? !value || 単価最小単位(value) !== null : (入力整数(value) ?? 0) > 0;
    errors[field] = valid ? '' : field === '入数'
      ? '入数は1以上の整数を入力してください。'
      : `${field}は0以上、小数2桁までで入力してください。`;
    return valid;
  }
  if (!requiredFields.value.includes(field)) {
    errors[field] = '';
    return true;
  }
  if (!value) {
    errors[field] = `${field}は必須です。`;
    return false;
  }

  errors[field] = '';
  return true;
};

const handleBlur = (field) => {
  touched[field] = true;
  validateField(field);
};

const handleInput = (field) => {
  if (touched[field]) {
    validateField(field);
  }
};

const validateForm = async () => {
  let firstErrorField: (typeof 検証項目)[number] | undefined;

  for (const field of 検証項目) {
    touched[field] = true;
    if (!validateField(field)) firstErrorField ??= field;
  }
  if (!firstErrorField) return true;

  const fieldMap = {
    商品ID: 'form-product-id',
    商品名: 'form-product-name',
    単位: 'form-product-unit',
    商品分類ID: 'form-product-category-id'
  };
  activeTab.value = firstErrorField in fieldMap ? 'content' : 'pricing';
  await nextTick();
  document.getElementById(fieldMap[firstErrorField] ?? `form-product-${firstErrorField}`)?.focus();
  return false;
};

// ==================================================
// 詳細データ取得
// ==================================================
const loadDetail = async (productId) => {
  message.value = '';
  try {
    const res = await apiClient.post('/apps/M商品/取得', { 商品ID: String(productId) });
    if (res.data.status === 'OK' && res.data.data) {
      detailData.value = res.data.data;
      applyDataToForm(res.data.data);
    } else {
      showMessage(res.data.message || '商品情報の取得に失敗しました。', 'error');
    }
  } catch (e) {
    showMessage('商品情報の取得でエラーが発生しました。', 'error');
  }
};

const loadMasterData = async () => {
  try {
    const res = await apiClient.post('/apps/M商品分類/一覧', {});
    if (res.data.status === 'OK') {
      const data = res.data.data;
      商品分類一覧.value = Array.isArray(data) ? data : data?.items ?? [];
      return;
    }
  } catch (e) {
    // 候補未取得時は保存時バリデーションで止める
  }
  商品分類一覧.value = [];
};

// ==================================================
// ルーティング処理
// ==================================================
const { 保存不可, 入力変更, 変更リセット, 編集初期化, 編集保存 } = use編集変更();

const applyQueryParams = (query) => 編集初期化(async () => {
  message.value = '';
  resetValidation();
  activeTab.value = 'content';

  if (query.モード === '新規') {
    mode.value = 'create';
    detailData.value = null;
    resetForm();
    return;
  }

  if (query.モード === '表示' && query.商品ID) {
    mode.value = 'view';
    await loadDetail(query.商品ID);
    return;
  }

  if (query.商品ID) {
    mode.value = 'edit';
    await loadDetail(query.商品ID);
    return;
  }

  mode.value = 'create';
  detailData.value = null;
  resetForm();
});

const buildListQuery = (extra = {}) => {
  const query: Record<string, any> = { ...extra };
  if (URLメニュー.value) {
    query.URLメニュー = URLメニュー.value;
  }
  return Object.keys(query).length ? query : undefined;
};

const pushReturnTarget = (messageText?: string): boolean => {
  const target = URL戻り先.value || URLメニュー.value;
  if (!target) return false;
  const halfwidthTarget = toHalfwidthUrl(target);
  if (messageText) saveReturnMessage(halfwidthTarget, messageText, 'success');
  router.push(halfwidthTarget);
  return true;
};

const handleSuccess = (messageText) => {
  if (pushReturnTarget(messageText)) return;
  router.push({
    path: '/Mマスタ/M商品/一覧',
    query: buildListQuery({ message: messageText, type: 'success' })
  });
};

const backToList = () => {
  if (pushReturnTarget()) return;
  router.push({ path: '/Mマスタ/M商品/一覧', query: buildListQuery() });
};

const handleMenu = () => {
  if (!URLメニュー.value) return;
  router.push(toHalfwidthUrl(URLメニュー.value));
};

const handleReturn = () => {
  if (!URL戻り先.value) return;
  router.push(toHalfwidthUrl(URL戻り先.value));
};

// ==================================================
// CRUD操作
// ==================================================
const saveData = async () => {
  if (isViewMode.value) return;
  await 編集保存(保存処理);
};

const 保存処理 = async () => {
  message.value = '';
  if (!await validateForm()) {
    showMessage('入力内容を確認してください。', 'error');
    return;
  }
  try {
    const payload = {
      商品ID: form.商品ID,
      商品名: form.商品名,
      単位: form.単位,
      税率区分ID: form.税率区分ID,
      売上単価: 単価入力整形(form.売上単価.trim()) || '0.00',
      入数: 入力整数(form.入数),
      入数単位: form.入数単位.trim() || form.単位,
      入数単価: 単価入力整形(form.入数単価.trim()) || '0.00',
      換算単位: form.換算単位.trim() || form.単位,
      換算分子: 入力整数(form.換算分子),
      換算分母: 入力整数(form.換算分母),
      仕入単価: 単価入力整形(form.仕入単価.trim()) || '0.00',
      商品分類ID: form.商品分類ID,
      商品備考: form.商品備考,
      有効: form.有効,
    };
    const res = await apiClient.post(isCreateMode.value ? '/apps/M商品/登録' : '/apps/M商品/変更', payload);

    if (res.data.status === 'OK') {
      変更リセット();
      handleSuccess(res.data.message);
    } else {
      showMessage(res.data.message || (isCreateMode.value ? '登録に失敗しました。' : '更新に失敗しました。'), 'error');
    }
  } catch (e) {
    showMessage(isCreateMode.value ? '登録に失敗しました。' : '更新に失敗しました。', 'error');
  }
};

const deleteData = async () => {
  if (!form.商品ID) return;

  const confirmed = await qConfirm(`M商品「${form.商品ID}」を削除しますか？この操作は取り消せません。`);
  if (!confirmed) return;

  try {
    const res = await apiClient.post('/apps/M商品/削除', { 商品ID: form.商品ID });
    if (res.data.status === 'OK') {
      handleSuccess(res.data.message);
    } else {
      showMessage(res.data.message || '削除に失敗しました。', 'error');
    }
  } catch (e) {
    showMessage('削除に失敗しました。', 'error');
  }
};

// ==================================================
// 初期化
// ==================================================
const loadTaxCategories = async () => {
  try {
    const { data } = await 税率API<一覧結果<税率区分行>>('M税率区分', '一覧', { 無効も表示: true });
    税率区分一覧.value = data.items;
  } catch {
    税率区分取得失敗.value = true;
  }
};

onMounted(async () => {
  await Promise.all([loadMasterData(), loadTaxCategories()]);
  await applyQueryParams(route.query);
});

watch(() => route.query, async (query) => {
  await applyQueryParams(query);
});
</script>

<template>
  <div class="page-container">
    <h2 class="page-title">
      <span class="title-text">【 M商品 】</span>
      <div class="header-actions">
        <button v-if="URLメニュー" class="btn-menu" @click="handleMenu">メニュー</button>
        <button v-if="URL戻り先 && URL戻り先 !== URLメニュー" class="btn-return" @click="handleReturn">戻る</button>
      </div>
    </h2>

    <div class="content">
      <div class="section">
        <div class="toolbar">
          <button class="btn btn-secondary" @click="backToList">一覧に戻る</button>
        </div>

        <form class="detail-form" @input.capture="入力変更" @change.capture="入力変更" @submit.prevent="saveData">
          <div class="form-layout">
            <div class="form-left">
          <div class="tab-header">
            <button
              type="button"
              class="tab-btn"
              :class="{ active: activeTab === 'content' }"
              @click="activeTab = 'content'"
            >
              内容
            </button>
            <button
              type="button"
              class="tab-btn"
              :class="{ active: activeTab === 'pricing' }"
              @click="activeTab = 'pricing'"
            >
              単価等
            </button>
            <button
              type="button"
              class="tab-btn"
              :class="{ active: activeTab === 'others' }"
              @click="activeTab = 'others'"
            >
              その他
            </button>
          </div>

          <div class="detail-panel">
            <template v-if="activeTab === 'content'">
              <div class="detail-row row-id">
                <div class="detail-label">商品ID<span class="required-mark">*</span></div>
                <div class="detail-value">
                  <div class="value-column">
                    <div class="input-wrap">
                      <input
                        id="form-product-id"
                        type="text"
                        v-model="form.商品ID"
                        :readonly="!isCreateMode || isViewMode"
                        class="detail-input id-input"
                        :class="{ 'input-error': errors.商品ID }"
                        @blur="handleBlur('商品ID')"
                        @input="handleInput('商品ID')"
                      />
                      <span v-if="errors.商品ID" class="input-alert">!</span>
                    </div>
                    <div v-if="errors.商品ID" class="field-error">{{ errors.商品ID }}</div>
                  </div>
                </div>
              </div>

              <div class="detail-row row-name">
                <div class="detail-label">商品名<span class="required-mark">*</span></div>
                <div class="detail-value">
                  <div class="value-column">
                    <div class="input-wrap">
                      <input
                        id="form-product-name"
                        type="text"
                        v-model="form.商品名"
                        class="detail-input name-input"
                        :class="{ 'input-error': errors.商品名 }"
                        :readonly="isViewMode"
                        @blur="handleBlur('商品名')"
                        @input="handleInput('商品名')"
                      />
                      <span v-if="errors.商品名" class="input-alert">!</span>
                    </div>
                    <div v-if="errors.商品名" class="field-error">{{ errors.商品名 }}</div>
                  </div>
                </div>
              </div>

              <div class="detail-row row-unit">
                <div class="detail-label">単位<span class="required-mark">*</span></div>
                <div class="detail-value">
                  <div class="value-column">
                    <div class="input-wrap">
                      <input
                        id="form-product-unit"
                        type="text"
                        v-model="form.単位"
                        class="detail-input unit-input"
                        :class="{ 'input-error': errors.単位 }"
                        :readonly="isViewMode"
                        @blur="handleBlur('単位')"
                        @input="handleInput('単位')"
                      />
                      <span v-if="errors.単位" class="input-alert">!</span>
                    </div>
                    <div v-if="errors.単位" class="field-error">{{ errors.単位 }}</div>
                  </div>
                </div>
              </div>

              <div class="detail-row row-category">
                <div class="detail-label">商品分類<span class="required-mark">*</span></div>
                <div class="detail-value">
                  <div class="value-column">
                    <div class="input-wrap">
                      <select
                        id="form-product-category-id"
                        v-model="form.商品分類ID"
                        class="detail-input category-select"
                        :class="{ 'input-error': errors.商品分類ID }"
                        :disabled="isViewMode"
                        @blur="handleBlur('商品分類ID')"
                        @change="handleInput('商品分類ID')"
                      >
                        <option value=""></option>
                        <option
                          v-for="item in 表示用商品分類一覧"
                          :key="item.商品分類ID"
                          :value="item.商品分類ID"
                        >
                          {{ item.商品分類ID }} : {{ item.商品分類名 }}
                        </option>
                      </select>
                      <span v-if="errors.商品分類ID" class="input-alert">!</span>
                    </div>
                    <div v-if="errors.商品分類ID" class="field-error">{{ errors.商品分類ID }}</div>
                  </div>
                </div>
              </div>

              <div class="detail-row row-remarks">
                <div class="detail-label">商品備考</div>
                <div class="detail-value">
                  <div class="input-wrap">
                    <textarea
                      id="form-product-remarks"
                      v-model="form.商品備考"
                      class="detail-textarea remarks-textarea"
                      rows="3"
                      :readonly="isViewMode"
                    ></textarea>
                  </div>
                </div>
              </div>
            </template>

            <template v-if="activeTab === 'pricing'">
              <div class="detail-row">
                <label for="form-product-tax-category" class="detail-label">税率区分</label>
                <div class="detail-value">
                  <div class="value-column">
                    <select id="form-product-tax-category" v-model="form.税率区分ID"
                      class="detail-input w-2x" :disabled="isViewMode || 税率区分取得失敗">
                      <option v-for="item in 税率区分一覧.filter(item => item.有効 || item.税率区分ID === form.税率区分ID)"
                        :key="item.税率区分ID" :value="item.税率区分ID" :disabled="!item.有効">
                        {{ item.税率区分ID }} : {{ item.税率区分名 }}{{ item.有効 ? '' : '（無効）' }}
                      </option>
                    </select>
                    <div v-if="税率区分取得失敗" class="field-error">税率区分を取得できませんでした。</div>
                  </div>
                </div>
              </div>
              <div v-for="fields in 単価等項目行" :key="fields[0].key" class="detail-row">
                <div v-if="fields.length === 2" class="detail-label">
                  <label for="form-product-換算分子">換算分子<span class="required-mark">*</span></label>
                  <span class="fraction-divider" aria-hidden="true">/</span>
                  <label for="form-product-換算分母">分母<span class="required-mark">*</span></label>
                </div>
                <label v-else :for="`form-product-${fields[0].key}`" class="detail-label">
                  {{ fields[0].key }}<span v-if="'必須' in fields[0]" class="required-mark">*</span>
                </label>
                <div class="detail-value">
                  <div class="value-column">
                    <div class="input-wrap master-number-wrap" :class="{ 'conversion-inputs': fields.length === 2 }">
                      <template v-for="(field, index) in fields" :key="field.key">
                        <span v-if="index > 0" class="fraction-divider" aria-hidden="true">/</span>
                        <qMoneyInput v-if="'円' in field"
                          :id="`form-product-${field.key}`" :model-value="String(form[field.key])" kind="price"
                          class="detail-input master-number-input" :class="{ 'input-error': errors[field.key] }"
                          :aria-label="field.key" :readonly="isViewMode"
                          @update:model-value="form[field.key] = $event; handleInput(field.key)" @blur="handleBlur(field.key)"
                        />
                        <input v-else
                          :id="`form-product-${field.key}`"
                          type="text"
                          :inputmode="field.key.endsWith('単位') ? undefined : 'numeric'"
                          :value="数値表示(field.key)"
                          :placeholder="field.key.endsWith('単位') ? form.単位 || '単位をコピー' : undefined"
                          class="detail-input"
                          :class="{ 'input-error': errors[field.key], 'master-number-input': !field.key.endsWith('単位') }"
                          :aria-label="field.key"
                          :readonly="isViewMode"
                          @focus="編集中 = field.key"
                          @input="form[field.key] = ($event.target as HTMLInputElement).value; handleInput(field.key)"
                          @blur="編集中 = ''; handleBlur(field.key)"
                        />
                        <span v-if="'円' in field" class="master-yen">円</span>
                        <span v-if="errors[field.key] && fields.length === 1" class="input-alert">!</span>
                      </template>
                    </div>
                    <template v-for="field in fields" :key="field.key">
                      <div v-if="errors[field.key]" class="field-error">{{ errors[field.key] }}</div>
                    </template>
                  </div>
                </div>
              </div>
            </template>

            <template v-if="activeTab === 'others'">
              <div class="detail-row row-valid">
                <div class="detail-label">有効</div>
                <div class="detail-value">
                  <label
                    class="valid-checkbox-label"
                    :class="{ 'valid-checkbox-label-disabled': isViewMode }"
                  >
                    <input
                      type="checkbox"
                      v-model="form.有効"
                      :disabled="isViewMode"
                      class="valid-checkbox"
                      aria-label="有効の切り替え"
                    />
                    <span
                      class="valid-checkbox-mark"
                      :class="{ 'valid-checkbox-inactive': !form.有効 }"
                    >{{ form.有効 ? '✅' : '☐' }}</span>
                  </label>
                </div>
              </div>
              <div class="detail-row row-datetime">
                <div class="detail-label">登録日時</div>
                <div class="detail-value">
                  <input
                    type="text"
                    :value="detailData?.登録日時 || ''"
                    class="detail-input w-2x center-input"
                    readonly
                  />
                </div>
              </div>
              <div class="detail-row row-user">
                <div class="detail-label">登録利用者</div>
                <div class="detail-value">
                  <input
                    type="text"
                    :value="detailData?.登録利用者名 || ''"
                    class="detail-input w-2x center-input"
                    readonly
                  />
                </div>
              </div>
              <div class="detail-row row-terminal">
                <div class="detail-label">登録端末</div>
                <div class="detail-value">
                  <input
                    type="text"
                    :value="detailData?.登録端末ID || ''"
                    class="detail-input w-2x center-input"
                    readonly
                  />
                </div>
              </div>
              <div class="detail-row row-datetime">
                <div class="detail-label">更新日時</div>
                <div class="detail-value">
                  <input
                    type="text"
                    :value="detailData?.更新日時 || ''"
                    class="detail-input w-2x center-input"
                    readonly
                  />
                </div>
              </div>
              <div class="detail-row row-user">
                <div class="detail-label">更新利用者</div>
                <div class="detail-value">
                  <input
                    type="text"
                    :value="detailData?.更新利用者名 || ''"
                    class="detail-input w-2x center-input"
                    readonly
                  />
                </div>
              </div>
              <div class="detail-row row-terminal">
                <div class="detail-label">更新端末</div>
                <div class="detail-value">
                  <input
                    type="text"
                    :value="detailData?.更新端末ID || ''"
                    class="detail-input w-2x center-input"
                    readonly
                  />
                </div>
              </div>
            </template>
          </div>

          <div class="form-buttons" v-if="!isViewMode">
            <button type="submit" class="btn btn-success" :disabled="保存不可">
              {{ isCreateMode ? '登録' : '更新' }}
            </button>
            <button v-if="isEditMode" type="button" class="btn btn-danger" @click="deleteData">削除</button>
          </div>
            </div>

            <div class="form-right">
              <div class="qr-panel">
                <div class="qr-title">商品コード QR</div>
                <div class="qr-code-text">{{ form.商品ID || '—' }}</div>
                <qQRcode
                  v-if="form.商品ID"
                  :value="商品QR値"
                  :size="120"
                  :margin="1"
                />
                <div v-else class="qr-empty">商品ID 未入力</div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.master-number-wrap { align-items: center; }
.detail-input.master-number-input { width: 160px; max-width: 100%; text-align: right; }
.master-yen { margin-left: 6px; white-space: nowrap; }
.conversion-inputs { gap: 6px; }
.conversion-inputs .detail-input.master-number-input { width: 96px; min-width: 0; padding: 0 8px; text-align: center; }
.fraction-divider { flex: 0 0 auto; margin-inline: 2px; }

.page-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: linear-gradient(135deg, #faf7f2 0%, #f5f1e8 50%, #f0ebe0 100%);
}

.page-title {
  background: linear-gradient(135deg, #e6d5b7 0%, #dcc8a6 50%, #d2bb95 100%);
  margin: 0 0 5px 0;
  font-size: 14px;
  width: 100%;
  box-sizing: border-box;
  padding: 10px 20px 10px 40px;
  height: 35px;
  line-height: 20px;
  color: #5a4a3a;
  font-weight: bold;
  box-shadow: 0 2px 4px rgba(210, 187, 149, 0.3);
  display: flex;
  align-items: center;
}

.title-text {
  flex: 1;
}

.header-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-menu {
  height: 24px;
  padding: 0 12px;
  border: none;
  border-radius: 0;
  cursor: pointer;
  font-size: 12px;
  background-color: #6c757d;
  color: #fff;
}

.btn-menu:hover {
  background-color: #5a6268;
}

.btn-return {
  height: 24px;
  padding: 0 12px;
  border: none;
  border-radius: 0;
  cursor: pointer;
  font-size: 12px;
  background-color: #dc3545;
  color: #fff;
}

.btn-return:hover {
  background-color: #b52a37;
}

.content {
  padding: 8px 20px 20px 20px;
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.section {
  margin-bottom: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.toolbar {
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.detail-form {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.form-layout {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 16px;
  width: 100%;
}

.form-left {
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  min-width: 0;
}

.form-right {
  flex: 1;
  padding-top: 36px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  min-width: 0;
}

.qr-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid #b3e5fc;
  background: #f6fbff;
  box-sizing: border-box;
}

.qr-title {
  font-size: 12px;
  font-weight: 700;
  color: #333;
}

.qr-code-text {
  font-size: 12px;
  color: #555;
  font-family: 'Consolas', 'Courier New', monospace;
  word-break: break-all;
  text-align: center;
}

.qr-empty {
  width: 120px;
  height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #888;
  font-size: 11px;
  background: #fff;
  border: 1px dashed #c7d0d8;
}

.tab-header {
  display: flex;
  gap: 2px;
  margin-bottom: 0;
  border-bottom: 1px solid #ccc;
  padding-left: 0;
}

.tab-btn {
  padding: 8px 24px;
  background: #f1f1f1;
  border: 1px solid #ccc;
  border-bottom: none;
  cursor: pointer;
  font-size: 14px;
  color: #555;
  border-radius: 4px 4px 0 0;
  margin-bottom: -1px;
  position: relative;
  top: 1px;
}

.tab-btn.active {
  background: #fff;
  color: #007bff;
  font-weight: bold;
  border-bottom: 1px solid #fff;
  z-index: 1;
}

.tab-btn:hover:not(.active) {
  background: #e9e9e9;
}

.detail-panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 700px;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
  box-sizing: border-box;
}

.detail-row {
  display: flex;
  width: 100%;
  margin-top: -1px;
}

.detail-row.row-id,
.detail-row.row-name,
.detail-row.row-unit,
.detail-row.row-category,
.detail-row.row-remarks,
.detail-row.row-datetime,
.detail-row.row-user,
.detail-row.row-terminal {
  width: fit-content;
}

.detail-label {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  color: #333;
  font-weight: 600;
  text-align: right;
  padding: 8px 12px;
  border: 1px solid #b3e5fc;
  background: #e1f5fe;
  min-height: 40px;
  width: 160px;
  flex-shrink: 0;
  box-sizing: border-box;
  border-radius: 0;
  z-index: 1;
}

.detail-value {
  display: flex;
  align-items: center;
  width: 100%;
  color: #333;
  padding: 4px 12px;
  border: 1px solid #ccc;
  border-left: none;
  background: #fff;
  min-height: 40px;
  box-sizing: border-box;
  border-radius: 0;
}

.row-id .detail-value,
.row-name .detail-value,
.row-unit .detail-value,
.row-category .detail-value,
.row-remarks .detail-value,
.row-datetime .detail-value,
.row-user .detail-value,
.row-terminal .detail-value {
  width: auto;
}

.value-column {
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
}

.detail-input {
  width: 100%;
  height: 28px;
  padding: 0 8px;
  padding-right: 26px;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  background: #fff;
  font-size: 14px;
  box-sizing: border-box;
  margin: 0;
}

.detail-input:focus,
.detail-textarea:focus {
  outline: none;
  border-color: #007bff;
  box-shadow: inset 0 0 0 1px rgba(0, 123, 255, 0.2);
}

.detail-input.input-error,
.detail-textarea.input-error {
  border-color: #dc2626;
  background-color: #fff8f8;
}

.detail-input.input-error:focus {
  border-color: #dc2626;
  box-shadow: inset 0 0 0 1px rgba(220, 38, 38, 0.2);
}

.detail-input[readonly] {
  color: #555;
  background-color: #f8f9fa;
}

.id-input {
  width: 160px;
  text-align: center;
}

.name-input {
  width: 320px;
}

.unit-input {
  width: 160px;
}

.category-select {
  width: 220px;
  padding-right: 8px;
}

.center-input {
  text-align: center;
}

.remarks-textarea {
  width: 320px;
}

.detail-textarea {
  height: auto;
  min-height: 60px;
  padding: 4px 8px;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  background: #fff;
  font-size: 14px;
  box-sizing: border-box;
  margin: 4px 0;
  resize: vertical;
  font-family: inherit;
}

.w-2x {
  width: 320px !important;
}

.input-wrap {
  position: relative;
  width: 100%;
  margin: 0;
  display: flex;
  align-items: center;
}

.input-alert {
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  width: 18px;
  height: 18px;
  border-radius: 0;
  background: #dc2626;
  color: #fff;
  font-weight: 700;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.field-error {
  font-size: 11px;
  color: #dc2626;
  line-height: 1;
  margin: 0;
  padding: 0;
}

.required-mark {
  color: #dc2626;
  font-weight: 700;
  margin-left: 4px;
}

.form-buttons {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid #ccc;
  display: flex;
  justify-content: flex-start;
  gap: 10px;
}

.btn {
  padding: 10px 20px;
  border: none;
  border-radius: 0;
  cursor: pointer;
  font-size: 14px;
  margin: 0;
}

.btn-success {
  background-color: #28a745;
  color: white;
}

.btn-success:hover {
  background-color: #1e7e34;
}

.btn-danger {
  background-color: #dc3545;
  color: white;
}

.btn-danger:hover {
  background-color: #c82333;
}

.btn-secondary {
  background-color: #ffffff;
  color: #000000;
  border: 1px solid #000000;
}

.btn-secondary:hover {
  background-color: #f2f2f2;
}

.message {
  padding: 10px;
  border-radius: 5px;
  flex: 1;
  min-width: 220px;
}

.message-success {
  background-color: #d4edda;
  color: #155724;
  border: 1px solid #c3e6cb;
}

.message-error {
  background-color: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
}

@media (max-width: 720px) {
  .form-layout {
    flex-direction: column;
    gap: 12px;
  }

  .form-right {
    padding-top: 0;
  }

  .detail-panel {
    max-width: 100%;
    grid-template-columns: 1fr;
    row-gap: 4px;
    padding: 8px;
  }

  .detail-row {
    display: contents;
  }

  .detail-value {
    width: 100%;
    padding: 2px 12px;
    align-items: center;
  }

  .detail-label {
    width: 100%;
    text-align: left;
    justify-content: flex-start;
    border-right: none;
  }
}

.row-valid {
  width: fit-content;
}

.valid-checkbox-label {
  width: 320px;
  min-height: 28px;
  padding: 0 8px;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  background: #f8f9fa;
  box-sizing: border-box;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 14px;
  user-select: none;
  color: #16a34a;
  font-weight: 700;
  gap: 0;
}

.valid-checkbox {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.valid-checkbox-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  font-size: 16px;
  color: #16a34a;
}

.valid-checkbox-inactive {
  color: #222;
}

.valid-checkbox-label-disabled {
  cursor: default;
}

.valid-checkbox-label:focus-within {
  border-color: #007bff;
  box-shadow: inset 0 0 0 1px rgba(0, 123, 255, 0.2);
}
</style>
