// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import type { Ref } from 'vue';
import type { Column } from '../types/qTubler';

export interface ListTableState {
  列フィルタ: Record<string, string>;
  並び列: string;
  並び方向: string;
  ページ: number;
}

export function useListTableSession(
  filters: Record<string, string>,
  sortKey: Ref<string>,
  sortOrder: Ref<string>,
  currentPage: Ref<number>,
  columns: Readonly<Ref<readonly Column[]>>,
) {
  const getTableState = (): ListTableState => ({
    列フィルタ: { ...filters },
    並び列: sortKey.value,
    並び方向: sortOrder.value,
    ページ: currentPage.value,
  });

  const restoreTableState = (saved?: ListTableState): number => {
    if (!saved) return 1;
    for (const key of Object.keys(filters)) {
      if (typeof saved.列フィルタ?.[key] === 'string') filters[key] = saved.列フィルタ[key];
    }
    if (columns.value.some(column => column.key === saved.並び列 && column.sortable !== false)
        && (saved.並び方向 === 'asc' || saved.並び方向 === 'desc')) {
      sortKey.value = saved.並び列;
      sortOrder.value = saved.並び方向;
    }
    // 空の初期表にページを設定せず、一覧取得が完了してから反映する。
    return Number.isSafeInteger(saved.ページ) && saved.ページ > 0 ? saved.ページ : 1;
  };

  return { getTableState, restoreTableState };
}
