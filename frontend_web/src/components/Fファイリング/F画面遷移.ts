// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { LocationQueryRaw } from 'vue-router';
import { useListSessionState } from '../../utils/listSessionState';
import type { UseListSessionStateOptions } from '../../utils/listSessionState';
import { 画面遷移先 } from '../../utils/画面遷移先';

const 既定メニュー = '/C管理';

export function F一覧遷移(options: UseListSessionStateOptions) {
  const route = useRoute(), router = useRouter();
  const session = useListSessionState(route, router, options);
  const メニュー = computed(() => 画面遷移先(router, session.URLメニュー.value) || 既定メニュー);
  const 戻り先 = computed(() => 画面遷移先(router, session.URL戻り先.value));
  function 子画面(name: string, query: LocationQueryRaw = {}) {
    return { name, query: { ...query, URLメニュー: メニュー.value, URL戻り先: session.現在URL戻り先.value } };
  }
  return { メニュー, 戻り先, 子画面, saveListSession: session.saveListSession, resetOrRestoreListSession: session.resetOrRestoreListSession };
}

export function F編集遷移(一覧名: string) {
  const route = useRoute(), router = useRouter();
  const メニュー = computed(() => 画面遷移先(router, route.query.URLメニュー) || 既定メニュー);
  const 戻り先 = computed(() => 画面遷移先(router, route.query.URL戻り先));
  const 一覧へ戻る先 = computed(() => 戻り先.value ||
    router.resolve({ name: 一覧名, query: { URLメニュー: メニュー.value } }).fullPath);
  return { メニュー, 戻り先, 一覧へ戻る先 };
}
