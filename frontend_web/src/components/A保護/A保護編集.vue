<script setup lang="ts">
import { use編集変更 } from '@/utils/編集変更';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import apiClient from '../../api/client'
import { useAuthStore } from '../../stores/auth'
import { qConfirm } from '../../utils/qAlert'
import { 画面遷移先 } from '../../utils/画面遷移先'

const { 保存不可, 入力変更, 変更した, 変更リセット } = use編集変更();

type 保存済み = { id: string; ラベル: string; 文字数: number; 無効: boolean }
type 行 = 保存済み | { ラベル: string; 値: string; 無効: boolean }
type 設定 = { プロジェクトパス: string; 更新版: string; 文字列: 保存済み[] }

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const メニュー先 = computed(() => 画面遷移先(router, route.query.URLメニュー) || '/C管理')
const 戻り先 = computed(() => 画面遷移先(router, route.query.URL戻り先))
const フォルダ = ref('')
const 読込済み = ref<設定>()
const 行一覧 = ref<行[]>([])
const 処理中 = ref(false)
const 状態 = ref('')
const エラー = ref('')
const 選択済み = computed(() => 読込済み.value?.プロジェクトパス === フォルダ.value)
const 未保存 = computed(() => {
  const 保存行 = 読込済み.value?.文字列
  return !!保存行 && (保存行.length !== 行一覧.value.length || 行一覧.value.some((行, i) =>
    !('id' in 行) || 行.id !== 保存行[i]?.id || 行.ラベル !== 保存行[i]?.ラベル || 行.無効 !== 保存行[i]?.無効))
})
const 保存可能 = computed(() => 選択済み.value &&
  行一覧.value.every(行 => 行.ラベル.trim() && [...行.ラベル].length <= 120 &&
    ('id' in 行 || (行.値.trim() && [...行.値].length <= 2048))))

function 反映(設定: 設定) {
  変更リセット()
  読込済み.value = 設定
  フォルダ.value = 設定.プロジェクトパス
  行一覧.value = 設定.文字列.map(行 => ({ ...行 }))
}

async function 実行(保存する: boolean) {
  if (処理中.value || !auth.isAdmin) return
  const project = フォルダ.value
  if (!project.trim() || (保存する && (保存不可.value || !保存可能.value))) return
  処理中.value = true
  状態.value = ''
  エラー.value = ''
  try {
    if (!保存する && 未保存.value &&
      !await qConfirm('未保存の変更を破棄して読み込みますか？')) return
    const { data } = await apiClient.post('/core/A保護/' + (保存する ? '保存' : '取得'),
      保存する ? {
        プロジェクトパス: project, 更新版: 読込済み.value?.更新版,
        文字列: 行一覧.value.map(行 => 'id' in 行 ? { id: 行.id, ラベル: 行.ラベル, 無効: 行.無効 } : { ラベル: 行.ラベル, 値: 行.値, 無効: 行.無効 }),
      } : { プロジェクトパス: project })
    反映(data.data as 設定)
    状態.value = 保存する ? '保存しました。' : '読み込みました。'
  } catch (err: unknown) {
    const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail
    エラー.value = typeof detail === 'string' ? detail : '保護設定を処理できませんでした。'
  } finally {
    処理中.value = false
  }
}

async function フォルダ参照() {
  if (処理中.value || !auth.isAdmin) return
  処理中.value = true
  エラー.value = ''
  try {
    const { data } = await apiClient.post('/core/AIコア/フォルダ参照', { 初期パス: フォルダ.value })
    if (data?.status !== 'OK' || typeof data.data?.選択パス !== 'string') {
      エラー.value = 'フォルダを選択できません。サーバー側で選択画面を開ける環境か確認してください。'
      return
    }
    if (data.data.選択パス) {
      フォルダ.value = data.data.選択パス
      状態.value = ''
    }
  } catch {
    エラー.value = 'フォルダの参照に失敗しました。'
  } finally {
    処理中.value = false
  }
}

onBeforeRouteLeave(() => {
  if (!auth.isAuthenticated) return true
  if (処理中.value) return false
  return !未保存.value || qConfirm('未保存の変更を破棄して移動しますか？')
})
function ページ離脱(event: BeforeUnloadEvent) {
  if (!未保存.value) return
  event.preventDefault()
  event.returnValue = true
}
onMounted(() => window.addEventListener('beforeunload', ページ離脱))
onBeforeUnmount(() => window.removeEventListener('beforeunload', ページ離脱))
</script>

<template>
  <div class="page-container">
    <h2 class="page-title">
      <span class="title-text">【 A保護 】編集</span>
      <span class="header-actions">
        <button type="button" class="btn-menu" :disabled="処理中" @click="router.push(メニュー先)">メニュー</button>
        <button v-if="戻り先 && 戻り先 !== メニュー先" type="button" class="btn-return"
          :disabled="処理中" @click="router.push(戻り先)">戻る</button>
      </span>
    </h2>

    <div class="content editor-content">
      <section class="section">
        <p v-if="!auth.isAdmin" class="message-error" role="alert">システム管理者のみ操作できます。</p>
        <div v-else class="protection-panel">
          <p class="guide">本番 DB の IP アドレスやパスワードなど、AI に渡さない文字列を登録できます。
            一致した文字列を「*****ラベルは保護されています*****」に置き換えます。</p>
          <form class="detail-form" @submit.prevent="実行(false)">
            <div class="detail-row">
              <label class="detail-label" for="project-folder">プロジェクト<span class="required-mark">*</span></label>
              <div class="detail-value field-controls">
                <input id="project-folder" :value="フォルダ" class="detail-input" type="text" readonly
                  placeholder="サーバー上のフォルダを選択" />
                <button class="btn btn-primary compact-btn" type="button" :disabled="処理中"
                  @click="フォルダ参照">フォルダ選択</button>
                <button class="btn btn-primary compact-btn" type="submit" :disabled="処理中 || !フォルダ.trim()">読込</button>
              </div>
            </div>
          </form>
          <div class="feedback" aria-live="polite">
            <p v-if="処理中" class="guide" role="status">処理中…</p>
            <p v-else-if="状態" class="message-success" role="status">{{ 状態 }}</p>
            <p v-if="エラー" class="message-error" role="alert">{{ エラー }}</p>
          </div>
          <p v-if="未保存" class="guide" role="status">
            {{ 選択済み ? '未保存の変更があります。' : '読み込み済みのプロジェクトに未保存の変更があります。' }}
          </p>
          <form v-if="選択済み" class="detail-form secret-form" autocomplete="off" @input.capture="入力変更" @change.capture="入力変更" @submit.prevent="実行(true)">
            <h3 class="section-title">保護文字列</h3>
            <p v-if="!行一覧.length" class="guide">登録されている文字列はありません。</p>
            <div v-for="(行, i) in 行一覧" :key="'id' in 行 ? 行.id : 'new-' + i" class="detail-row secret-row">
              <label class="detail-label" :for="'label-' + i">ラベル {{ i + 1 }}</label>
              <div class="detail-value field-controls">
                <input :id="'label-' + i" v-model="行.ラベル" class="detail-input" type="text" autocomplete="off"
                  :disabled="処理中" placeholder="例：本番DBの接続先" />
                <input v-if="'id' in 行" :id="'secret-' + i" class="detail-input" readonly type="text"
                  :value="'登録済み（' + 行.文字数 + '文字）'" />
                <input v-else :id="'secret-' + i" v-model="行.値" class="detail-input" type="password" :aria-label="'保護文字列 ' + (i + 1)"
                  autocomplete="new-password" spellcheck="false" :disabled="処理中" placeholder="保護する文字列" />
                <label class="disable-toggle" :for="'disabled-' + i">
                  <input :id="'disabled-' + i" v-model="行.無効" type="checkbox"
                    :disabled="処理中" :aria-label="(i + 1) + '行目を無効にする'" />
                  無効
                </label>
                <button class="btn btn-danger compact-btn" type="button" :disabled="処理中"
                  :aria-label="(i + 1) + '行目を外す'" @click="行一覧.splice(i, 1); 変更した()">外す</button>
              </div>
            </div>
            <div class="form-buttons">
              <button class="btn btn-primary" type="button" :disabled="処理中 || 行一覧.length >= 128"
                @click="行一覧.push({ ラベル: '', 値: '', 無効: false }); 変更した()">＋ 文字列追加</button>
              <button class="btn btn-success" type="submit" :disabled="処理中 || !保存可能 || 保存不可">保存</button>
            </div>
            <p class="guide notes">ラベルは画面に表示され、AI にも送られます。秘密の値は入れないでください。登録済みの値は再表示されません。「無効」をチェックして保存すると一時解除でき、
              チェックを外して保存すると再有効化できます。値を変える場合は、古い行を外して新しい値を追加してください。<br />
              値はサーバー上の JSON に平文で保存されます。未設定や壊れた設定は置換しません。
              画像・音声の元データ、外部 CLI の独自のファイル読み取りや DB への接続自体は制限しません。</p>
          </form>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped src="../../assets/edit-common.css"></style>
<style scoped>
.protection-panel { width: 100%; max-width: 760px; }
.guide { margin: 0 0 8px; color: #555; font-size: 14px; }
.section-title { margin: 12px 0 8px; padding-bottom: 5px; border-bottom: 2px solid #007bff; color: #333; font-size: 16px; }
.detail-label { white-space: nowrap; }
.field-controls { gap: 8px; flex-wrap: wrap; }
.field-controls .detail-input { flex: 1 0 120px; min-width: 0; height: 28px; margin: 0; padding-block: 0; }
.detail-input[readonly] { color: #555; background: #f8f9fa; }
.secret-row + .secret-row { margin-top: -1px; }
.compact-btn { padding: 4px 8px; white-space: nowrap; }
.disable-toggle { display: inline-flex; align-items: center; gap: 4px; color: #b52a37; font-size: 14px; white-space: nowrap; cursor: pointer; }
.disable-toggle input { width: 16px; height: 16px; padding: 0; margin: 0; accent-color: #dc3545; }
.feedback:not(:empty) { margin-top: 8px; }
.message-success { margin: 0 0 8px; padding: 10px; border: 1px solid #c3e6cb; background: #d4edda; color: #155724; }
.form-buttons { flex-wrap: wrap; }
.notes { margin-top: 10px; line-height: 1.5; }

@media (max-width: 640px) {
  .detail-label { width: 110px; }
  .field-controls { padding-inline: 8px; }
}
</style>
