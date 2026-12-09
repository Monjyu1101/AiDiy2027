<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { qConfirm } from '@/utils/qAlert';
import { saveReturnMessage } from '@/utils/listSessionState';
import { エラー表示, 半角URL, 税率API, 表示日付 } from './税率API';
import type { 一覧結果, 管理項目, 税率区分行, 税率設定行 } from './税率API';

const props = defineProps<{ 設定?: boolean }>();
const master = props.設定 ? 'M税率設定' : 'M税率区分';
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const query = (key: string) => {
  const item = route.query[key];
  return (Array.isArray(item) ? item[0] : item) || '';
};
const 新規 = query('モード') === '新規' || !query(props.設定 ? '税率適用日付' : '税率区分ID');
const 編集可能 = computed(() => auth.isAdmin && query('モード') !== '表示');
const menu = computed(() => 半角URL(query('URLメニュー')));
const back = computed(() => 半角URL(query('URL戻り先') || `/Mマスタ/${master}/一覧`));
const 区分ID = ref(query('税率区分ID'));
const 区分名 = ref('');
const 区分備考 = ref('');
const 有効 = ref(true);
const audit = ref<管理項目 | null>(null);
const activeTab = ref<'content' | 'others'>('content');
const auditFields = [
  ['登録日時', '登録日時'], ['登録利用者名', '登録利用者'], ['登録端末ID', '登録端末'],
  ['更新日時', '更新日時'], ['更新利用者名', '更新利用者'], ['更新端末ID', '更新端末']
] as const;
const 適用日付 = ref(表示日付(query('税率適用日付')));
const categories = ref<税率区分行[]>([]);
const rates = reactive<Record<number, string>>({ 9: '0' });
const mandatory = [1, 2, 9];
const 基本区分 = computed(() => !props.設定 && mandatory.includes(Number(区分ID.value)));
const busy = ref(true);
const loaded = ref(false);
const error = ref('');

function primaryKey() {
  return props.設定 ? { 税率適用日付: 適用日付.value.replace(/\//g, '-') } : { 税率区分ID: Number(区分ID.value) };
}

onMounted(async () => {
  try {
    if (props.設定) {
      const [kinds, detail] = await Promise.all([
        税率API<一覧結果<税率区分行>>('M税率区分', '一覧', { 件数制限: false, 無効も表示: true }),
        新規 ? undefined : 税率API<税率設定行>(master, '取得', primaryKey())
      ]);
      audit.value = detail?.data ?? null;
      for (const line of detail?.data.明細 ?? []) rates[line.税率区分ID] = line.税率;
      categories.value = kinds.data.items.filter(item => item.有効 || item.税率区分ID in rates);
    } else if (!新規) {
      const { data } = await 税率API<税率区分行>(master, '取得', primaryKey());
      audit.value = data;
      区分名.value = data.税率区分名;
      区分備考.value = data.税率区分備考 ?? '';
    }
    有効.value = audit.value?.有効 ?? true;
    loaded.value = true;
  } catch (e) {
    error.value = エラー表示(e);
  } finally {
    busy.value = false;
  }
});

async function execute(remove = false) {
  if (!編集可能.value || !loaded.value || busy.value) return;
  if (!remove) activeTab.value = 'content';
  busy.value = true;
  error.value = '';
  try {
    let body: object = primaryKey();
    if (remove) {
      if (!await qConfirm(`${master}のこのレコードを無効にしますか？「その他」から有効に戻せます。`)) return;
    } else if (props.設定) {
      if (!/^\d{4}\/\d{2}\/\d{2}$/.test(適用日付.value)) throw new Error('税率適用日付は yyyy/mm/dd で入力してください。');
      const 明細 = categories.value.flatMap(({ 税率区分ID }) => {
        const 税率 = (rates[税率区分ID] ?? '').trim();
        if (!税率 && !mandatory.includes(税率区分ID)) return [];
        if (!/^(?:0(?:\.\d{1,4})?|1(?:\.0{1,4})?)$/.test(税率)) {
          throw new Error(`区分${税率区分ID}の税率は0～1の小数（小数4桁まで）で入力してください。`);
        }
        return [{ 税率区分ID, 税率 }];
      });
      body = { ...body, 明細, 有効: 有効.value };
    } else {
      if (!/^\d{1,3}$/.test(区分ID.value) || Number(区分ID.value) < 1) throw new Error('税率区分IDは1～999で入力してください。');
      if (!区分名.value.trim()) throw new Error('税率区分名を入力してください。');
      body = { ...body, 税率区分名: 区分名.value.trim(), 税率区分備考: 区分備考.value, 有効: 基本区分.value || 有効.value };
    }
    const result = await 税率API(master, remove ? '削除' : 新規 ? '登録' : '変更', body);
    saveReturnMessage(back.value, result.message, 'success');
    await router.push(back.value);
  } catch (e) {
    error.value = エラー表示(e);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="page-container">
    <h2 class="page-title">
      <span class="title-text">【 {{ master }} 】</span>
      <div class="header-actions">
        <button v-if="menu" class="btn-menu" @click="router.push(menu)">メニュー</button>
        <button v-if="query('URL戻り先') && back !== menu" class="btn-return" @click="router.push(back)">戻る</button>
      </div>
    </h2>
    <div class="content editor-content">
      <div class="toolbar"><button class="btn btn-secondary" @click="router.push(back)">一覧に戻る</button></div>
      <p v-if="error" class="message-error" role="alert">{{ error }}</p>
      <form v-if="loaded" class="detail-form" @submit.prevent="execute()">
        <div class="tab-header">
          <button type="button" class="tab-btn" :class="{ active: activeTab === 'content' }" @click="activeTab = 'content'">内容</button>
          <button type="button" class="tab-btn" :class="{ active: activeTab === 'others' }" @click="activeTab = 'others'">その他</button>
        </div>
        <fieldset class="detail-panel" :disabled="!編集可能 || busy">
          <template v-if="activeTab === 'content' && 設定">
            <label class="detail-row">
              <span class="detail-label">税率適用日付<span class="required-mark">*</span></span>
              <span class="detail-value"><input v-model.trim="適用日付" class="detail-input numeric" type="text" maxlength="10" placeholder="yyyy/mm/dd" required :readonly="!新規" /></span>
            </label>
            <label v-for="category in categories" :key="category.税率区分ID" class="detail-row">
              <span class="detail-label rate-label">{{ category.税率区分ID }} : {{ category.税率区分名 }}{{ category.有効 ? '' : '（無効）' }}<span v-if="mandatory.includes(category.税率区分ID)" class="required-mark">*</span></span>
              <span class="detail-value">
                <input v-model.trim="rates[category.税率区分ID]" class="detail-input numeric" type="text" inputmode="decimal" maxlength="6"
                  :required="mandatory.includes(category.税率区分ID)" :readonly="category.税率区分ID === 9 || !category.有効" placeholder="0.08" />
              </span>
            </label>
            <p>税率は小数で入力してください（例：0.10 = 10%）。</p>
          </template>
          <template v-else-if="activeTab === 'content'">
            <label class="detail-row">
              <span class="detail-label">税率区分ID<span class="required-mark">*</span></span>
              <span class="detail-value"><input v-model.trim="区分ID" class="detail-input numeric" type="text" inputmode="numeric" maxlength="3" required :readonly="!新規" /></span>
            </label>
            <label class="detail-row">
              <span class="detail-label">税率区分名<span class="required-mark">*</span></span>
              <span class="detail-value"><input v-model.trim="区分名" class="detail-input name" type="text" maxlength="80" required /></span>
            </label>
            <label class="detail-row">
              <span class="detail-label">税率区分備考</span>
              <span class="detail-value"><textarea v-model="区分備考" class="detail-input remarks" rows="3" maxlength="2000" /></span>
            </label>
          </template>
          <template v-else>
            <div class="detail-row">
              <div class="detail-label">有効</div>
              <div class="detail-value">
                <label class="valid-checkbox-label">
                  <input v-model="有効" type="checkbox" class="valid-checkbox" :disabled="基本区分" aria-label="有効の切り替え" />
                  <span class="valid-checkbox-mark" :class="{ 'valid-checkbox-inactive': !有効 }">{{ 有効 ? '✅' : '☐' }}</span>
                </label>
              </div>
            </div>
            <label v-for="[field, label] in auditFields" :key="field" class="detail-row">
              <span class="detail-label">{{ label }}</span>
              <span class="detail-value"><input :value="audit?.[field] ?? ''" class="detail-input name centered" readonly /></span>
            </label>
          </template>
        </fieldset>
        <div v-if="編集可能" class="form-buttons">
          <button type="submit" class="btn btn-success" :disabled="busy">{{ 新規 ? '登録' : '更新' }}</button>
          <button v-if="!新規 && 有効 && !基本区分" type="button" class="btn btn-danger" :disabled="busy" @click="execute(true)">削除</button>
        </div>
      </form>
      <p v-else-if="busy">取得中です。</p>
    </div>
  </div>
</template>

<style scoped src="../../../assets/edit-common.css"></style>
<style scoped>
.detail-panel { max-width: 700px; }
.detail-row + .detail-row { margin-top: -1px; }
.centered { text-align: center; }
.remarks { width: 100%; max-width: 420px; resize: vertical; }
.tab-header { display: flex; gap: 2px; border-bottom: 1px solid #ccc; }
.tab-btn { padding: 8px 24px; background: #f1f1f1; border: 1px solid #ccc; border-bottom: none; cursor: pointer; color: #555; border-radius: 4px 4px 0 0; margin-bottom: -1px; position: relative; }
.tab-btn.active { background: #fff; color: #007bff; font-weight: bold; z-index: 1; }
.tab-btn:hover:not(.active) { background: #e9e9e9; }
.valid-checkbox-label { width: 320px; min-height: 28px; background: #f8f9fa; border: 1px solid #d1d5db; border-radius: 4px; display: flex; align-items: center; justify-content: center; position: relative; cursor: pointer; }
.valid-checkbox { position: absolute; width: 1px; height: 1px; opacity: 0; }
.valid-checkbox-label:focus-within { border-color: #007bff; }
.valid-checkbox-mark { color: #16a34a; font-weight: 700; }
.valid-checkbox-inactive { color: #222; }
.numeric { text-align: center; width: 130px; }
.name { width: 320px; }
.rate-label { white-space: normal; overflow-wrap: anywhere; text-align: right; }
</style>
