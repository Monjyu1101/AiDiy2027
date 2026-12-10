<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { useRouter } from 'vue-router';

defineProps<{ title: string; menu: string; back: string; disabled?: boolean }>();
const router = useRouter();
</script>

<template>
  <h2 class="page-title">
    <span class="title-text">{{ title }}</span>
    <span class="header-actions">
      <button v-if="menu" type="button" class="btn-menu" :disabled="disabled" @click="router.push(menu)">メニュー</button>
      <button v-if="back && back !== menu" type="button" class="btn-return" :disabled="disabled" @click="router.push(back)">戻る</button>
    </span>
  </h2>
</template>

<style scoped src="../../assets/edit-common.css"></style>
