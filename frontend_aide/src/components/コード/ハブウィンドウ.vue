<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms. -->
<script setup>
import {ref} from 'vue';
import StatusBar from '../共通表示/状態バー.vue';
import PanelToggle from './パネル表示切替.vue';
import ProjectHub from './エージェントハブ.vue';
defineProps({project:Object,standalone:Boolean});
const collapsed=ref(false),hidden=ref(false),error=ref('');
</script>
<template>
 <main class="hub-window ai-component desktop-window">
  <StatusBar :title="standalone?'AiDiy HUB':'AiDiy AIDE / HUB'" status="エージェントハブ" mode="online" :connected="!error" desktop :hide-connection-bar="hidden">
   <template #leading><PanelToggle :collapsed="collapsed" desktop :tone="error?'disconnected':'online'" @toggle="collapsed=!collapsed" @hidden="hidden=$event" /></template>
  </StatusBar>
  <div v-show="!hidden" class="hub-content"><ProjectHub :project="project" overview panel-only embedded @error="error=$event" /></div>
 </main>
</template>
<style scoped>
.hub-window{height:100%;min-height:0;display:flex;flex-direction:column;overflow:hidden;background:var(--surface);color:var(--foreground)}
.hub-content{display:flex;flex:1;min-height:0;overflow:hidden}
</style>
