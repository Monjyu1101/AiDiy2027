# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

# 他の業務一覧と同じ上限。解除しても通信は30件単位に保つ。
from typing import Annotated
from pydantic import AfterValidator, StringConstraints
from sqlalchemy import String, cast

def _validate_filters(value):
    if len(value) > 12:
        raise ValueError("列フィルタは12項目までです。")
    return value

FilterText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=160)]
ColumnFilters = Annotated[dict[FilterText, FilterText], AfterValidator(_validate_filters)]


def 部分一致(column, value):
    return cast(column, String).icontains(value, autoescape=True)


件数上限 = 10_000
ページ件数 = 30


def ページ範囲(total, requested, limited):
    visible = min(total, 件数上限) if limited else total
    page = min(requested, max(1, (visible + ページ件数 - 1) // ページ件数))
    offset = (page - 1) * ページ件数
    return visible, page, offset, min(ページ件数, max(0, visible - offset))
