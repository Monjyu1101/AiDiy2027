<script setup lang="ts">
import { computed, ref } from 'vue'
import apiClient from '../../api/client'
import { useAuthStore } from '../../stores/auth'

type 保存済み = { id: string; 文字数: number; 無効: boolean }
type 行 = 保存済み | { 値: string; 無効: boolean }
type 設定 = { プロジェクトパス: string; 更新版: string; 文字列: 保存済み[] }

const auth = useAuthStore()
const フォルダ = ref('')
const 読込済み = ref<設定>()
const 行一覧 = ref<行[]>([])
const 処理中 = ref(false)
const 状態 = ref('')
const エラー = ref('')
const 保存可能 = computed(() => 読込済み.value?.プロジェクトパス === フォルダ.value &&
  行一覧.value.every(行 => 'id' in 行 || (行.値.trim() && [...行.値].length <= 2048)))

function 反映(設定: 設定) {
  読込済み.value = 設定
  フォルダ.value = 設定.プロジェクトパス
  行一覧.value = 設定.文字列.map(行 => ({ ...行 }))
}

async function 実行(保存する: boolean) {
  if (処理中.value || !auth.isAdmin) return
  const project = フォルダ.value
  if (!project.trim() || (保存する && !保存可能.value)) return
  処理中.value = true
  状態.value = ''
  エラー.value = ''
  try {
    const { data } = await apiClient.post('/core/A保護/' + (保存する ? '保存' : '取得'),
      保存する ? {
        プロジェクトパス: project, 更新版: 読込済み.value?.更新版,
        文字列: 行一覧.value.map(行 => 'id' in 行 ? { id: 行.id, 無効: 行.無効 } : { 値: 行.値, 無効: 行.無効 }),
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

function フォルダ変更() {
  読込済み.value = undefined
  行一覧.value = []
  状態.value = ''
  エラー.value = ''
}
</script>

<template>
  <section class="画面">
    <header>
      <h2>【 A保護 ／ 編集 】</h2>
      <router-link to="/C管理">メニュー</router-link>
    </header>
    <p v-if="!auth.isAdmin">システム管理者のみ操作できます。</p>
    <template v-else>
      <p>本番 DB の IP アドレスやパスワードなど、AI に渡さない文字列を登録できます。
        一致した文字列だけを同じ文字数の「*」に置き換えます。</p>
      <form class="行" @submit.prevent="実行(false)">
        <label for="project-folder">プロジェクト</label>
        <input id="project-folder" v-model="フォルダ" type="text" autocomplete="off"
          :disabled="処理中" placeholder="サーバー上の絶対フォルダパス" @input="フォルダ変更" />
        <button type="submit" :disabled="処理中 || !フォルダ.trim()">読込</button>
      </form>
      <form v-if="読込済み" class="設定" autocomplete="off" @submit.prevent="実行(true)">
        <h3>文字列</h3>
        <p v-if="!行一覧.length">登録されている文字列はありません。</p>
        <div v-for="(行, i) in 行一覧" :key="'id' in 行 ? 行.id : 'new-' + i" class="行">
          <label :for="'secret-' + i">{{ i + 1 }}</label>
          <input v-if="'id' in 行" :id="'secret-' + i" readonly type="text" :value="'登録済み（' + 行.文字数 + '文字）'" />
          <input v-else :id="'secret-' + i" v-model="行.値" type="password" autocomplete="new-password"
            spellcheck="false" :disabled="処理中" placeholder="保護する文字列" />
          <label class="無効切替" :for="'disabled-' + i">
            <input :id="'disabled-' + i" v-model="行.無効" type="checkbox"
              :disabled="処理中" :aria-label="(i + 1) + '行目を無効にする'" />
            無効
          </label>
          <button type="button" :disabled="処理中" :aria-label="(i + 1) + '行目を外す'" @click="行一覧.splice(i, 1)">外す</button>
        </div>
        <div class="操作">
          <button type="button" :disabled="処理中 || 行一覧.length >= 128" @click="行一覧.push({ 値: '', 無効: false })">＋ 文字列追加</button>
          <button class="保存" type="submit" :disabled="処理中 || !保存可能">保存</button>
        </div>
        <p class="注意">登録済みの値は再表示されません。「無効」をチェックして保存すると一時解除できます。
          チェックを外して保存すると元に戻ります。値の変更は、古い行を外して新しい値を追加してください。
          値はサーバー上の JSON に平文で保存されます。未設定や壊れた設定は置換しません。
          画像・音声の元データ、外部 CLI の独自のファイル読み取りや、DB への接続自体は制限しません。</p>
      </form>
      <p v-if="状態" role="status">{{ 状態 }}</p>
      <p v-if="エラー" role="alert">{{ エラー }}</p>
    </template>
  </section>
</template>

<style scoped>
.画面 { max-width: 840px; margin: 0 auto; padding: 16px; }
header, .行, .操作 { display: flex; align-items: center; gap: 8px; }
header { justify-content: space-between; }
.行 { margin-block: 8px; }
.行 label { background: #dff4fc; color: #163747; border: 1px solid #90bdd0; padding: 5px 8px; }
.行 input { min-width: 0; flex: 1; padding: 6px; }
.行 .無効切替 { display: inline-flex; align-items: center; gap: 4px; flex: none; white-space: nowrap; padding: 3px 5px; color: #a91e29; background: #fff4f4; border-color: #d88989; }
.行 .無効切替 input { flex: none; margin: 0; accent-color: #bd2727; }
.設定 { border: 1px solid #b7c4ca; margin-top: 16px; padding: 12px; }
button, header a { border: 1px solid #78919c; border-radius: 0; padding: 5px 10px; }
button:disabled { opacity: .55; }
.保存 { background: #1675a5; color: white; }
.注意 { font-size: .875rem; }
[role="alert"] { color: #bd2727; }
</style>
