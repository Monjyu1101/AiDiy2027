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

<template>
  <div class="menu-view">
    <h2 id="filing-title" class="page-title">【 F文書ファイリング 】</h2>
    <section class="content" aria-labelledby="filing-title">
      <p>文書の電子的保存と、発行、印刷の管理メニュー</p>
      <div class="menu-row">
        <router-link class="menu-card menu-card-fixed" to="/Fファイリング/F文書内容/一覧?URLメニュー=／F文書">
          <div class="menu-card-title"><span class="icon">F文</span>F文書内容</div>
          <div class="menu-card-description">開発資料・領収書などの登録、検索、原本ダウンロード</div>
        </router-link>
        <router-link class="menu-card menu-card-fixed" to="/Fファイリング/F文書印刷/一覧?URLメニュー=／F文書">
          <div class="menu-card-title"><span class="icon">F印</span>F文書印刷</div>
          <div class="menu-card-description">プリンター指定・印刷待ち行列</div>
        </router-link>
      </div>
      <div class="menu-row">
        <router-link class="menu-card menu-card-fixed" to="/Fファイリング/F文書分類/一覧?URLメニュー=／F文書">
          <div class="menu-card-title"><span class="icon">F分</span>F文書分類</div>
          <div class="menu-card-description">文書分類マスタの登録・変更</div>
        </router-link>
        <router-link class="menu-card menu-card-fixed" to="/Fファイリング/F文書発行/一覧?URLメニュー=／F文書">
          <div class="menu-card-title"><span class="icon">F発</span>F文書発行</div>
          <div class="menu-card-description">売上伝票PDFの発行依頼・処理状況</div>
        </router-link>
      </div>
    </section>
  </div>
</template>

<style scoped src="../assets/menu-common.css"></style>
<style scoped>
.menu-row {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  margin-top: 20px;
}

@media (max-width: 768px) {
  .menu-row {
    flex-direction: column;
  }

  .menu-card-fixed {
    width: 100%;
    min-width: 0;
    height: auto;
    min-height: 158px;
  }
}
</style>
