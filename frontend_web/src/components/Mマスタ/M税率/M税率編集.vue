<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { qConfirm } from '@/utils/qAlert';
import { saveReturnMessage } from '@/utils/listSessionState';
import { エラー表示, 半角URL, 税率API, 表示日付 } from './税率API';
import type { 一覧結果, 税率区分行, 税率設定行 } from './税率API';

const props = defineProps<{ 設定?: boolean }>();
const master = props.設定 ? 'M税率設定' : 'M税率区分';
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const query = (key: string) => {
  const item = route.query[key];
  return (Array.isArray(item) ? item[0] : item) || '';
};
const 新規 = query('モード') === '新規';
const 編集可能 = computed(() => auth.isAdmin && query('モード') !== '照会');
const menu = computed(() => 半角URL(query('URLメニュー') || '/Mマスタ'));
const back = computed(() => 半角URL(query('URL戻り先') || `/Mマスタ/${master}/一覧`));
const 区分ID = ref(query('税率区分ID'));
const 区分名 = ref('');
const 適用日付 = ref(表示日付(query('税率適用日付')));
const categories = ref<税率区分行[]>([]);
const rates = reactive<Record<number, string>>({ 9: '0' });
const mandatory = [1, 2, 9];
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
        税率API<一覧結果<税率区分行>>('M税率区分', '一覧'),
        新規 ? undefined : 税率API<税率設定行>(master, '取得', primaryKey())
      ]);
      categories.value = kinds.data.items;
      for (const line of detail?.data.明細 ?? []) rates[line.税率区分ID] = line.税率;
    } else if (!新規) {
      区分名.value = (await 税率API<税率区分行>(master, '取得', primaryKey())).data.税率区分名;
    }
    loaded.value = true;
  } catch (e) {
    error.value = エラー表示(e);
  } finally {
    busy.value = false;
  }
});

async function execute(remove = false) {
  if (!編集可能.value || !loaded.value || busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    let body: object = primaryKey();
    if (remove) {
      if (!await qConfirm(`${master}のこのレコードを削除しますか？`)) return;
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
      body = { ...body, 明細 };
    } else {
      if (!/^\d{1,3}$/.test(区分ID.value) || Number(区分ID.value) < 1) throw new Error('税率区分IDは1～999で入力してください。');
      if (!区分名.value.trim()) throw new Error('税率区分名を入力してください。');
      body = { ...body, 税率区分名: 区分名.value.trim() };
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
      <span class="title-text">【 {{ master }} {{ 新規 ? '新規' : 編集可能 ? '編集' : '照会' }} 】</span>
      <div class="header-actions">
        <button class="btn-menu" @click="router.push(menu)">メニュー</button>
        <button class="btn-return" @click="router.push(back)">戻る</button>
      </div>
    </h2>
    <div class="content editor-content">
      <p v-if="error" class="message-error" role="alert">{{ error }}</p>
      <form v-if="loaded" class="detail-form" @submit.prevent="execute()">
        <fieldset :disabled="!編集可能 || busy">
          <template v-if="設定">
            <label class="detail-row">
              <span class="detail-label">税率適用日付<span class="required-mark">*</span></span>
              <span class="detail-value"><input v-model.trim="適用日付" class="detail-input numeric" type="text" maxlength="10" placeholder="yyyy/mm/dd" required :readonly="!新規" /></span>
            </label>
            <label v-for="category in categories" :key="category.税率区分ID" class="detail-row">
              <span class="detail-label rate-label">{{ category.税率区分ID }} : {{ category.税率区分名 }}<span v-if="mandatory.includes(category.税率区分ID)" class="required-mark">*</span></span>
              <span class="detail-value">
                <input v-model.trim="rates[category.税率区分ID]" class="detail-input numeric" type="text" inputmode="decimal" maxlength="6"
                  :required="mandatory.includes(category.税率区分ID)" :readonly="category.税率区分ID === 9" placeholder="0.08" />
              </span>
            </label>
            <p>税率は小数で入力してください（例：0.10 = 10%）。</p>
          </template>
          <template v-else>
            <label class="detail-row">
              <span class="detail-label">税率区分ID<span class="required-mark">*</span></span>
              <span class="detail-value"><input v-model.trim="区分ID" class="detail-input numeric" type="text" inputmode="numeric" maxlength="3" required :readonly="!新規" /></span>
            </label>
            <label class="detail-row">
              <span class="detail-label">税率区分名<span class="required-mark">*</span></span>
              <span class="detail-value"><input v-model.trim="区分名" class="detail-input name" type="text" maxlength="80" required /></span>
            </label>
          </template>
        </fieldset>
        <div v-if="編集可能" class="form-buttons">
          <button type="submit" class="btn btn-primary" :disabled="busy">{{ 新規 ? '登録' : '変更' }}</button>
          <button v-if="!新規 && (設定 || !mandatory.includes(Number(区分ID)))" type="button" class="btn btn-danger" :disabled="busy" @click="execute(true)">削除</button>
        </div>
      </form>
      <p v-else-if="busy">取得中です。</p>
    </div>
  </div>
</template>

<style scoped src="../../../assets/edit-common.css"></style>
<style scoped>
.detail-form { max-width: 760px; }
.numeric { text-align: center; width: 130px; }
.name { width: 320px; }
.rate-label { white-space: normal; overflow-wrap: anywhere; text-align: right; }
</style>
