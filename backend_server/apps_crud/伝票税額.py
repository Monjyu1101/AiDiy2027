# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Literal

from sqlalchemy import func, select

from apps_models.M取引先 import M取引先
from apps_models.M税率 import M税率設定
from apps_schema.T商品税額 import 伝票税額
from apps_schema.伝票金額 import 最大合計金額


def _日付で税率を取得(db, 対象日: date):
    有効日 = select(func.max(M税率設定.税率適用日付)).where(
        M税率設定.有効.is_(True), M税率設定.税率適用日付 <= 対象日
    ).scalar_subquery()
    return dict(db.execute(select(M税率設定.税率区分ID, M税率設定.税率).where(
        M税率設定.有効.is_(True), M税率設定.税率適用日付 == 有効日,
        M税率設定.税率区分ID.in_((1, 2)),
    )).all())


def 税額を確定(db, 日付: str, 取引先ID: str | None, 区分金額一覧, 既存税額=None, *,
          種別: Literal["売上", "仕入"]):
    """確定済みの明細金額を区分別に合算し、伝票単位で一度だけ丸める。"""
    try:
        対象日 = date.fromisoformat(日付)
    except ValueError as exc:
        raise ValueError("伝票日付は YYYY-MM-DD で指定してください。") from exc
    if 対象日.isoformat() != 日付:
        raise ValueError("伝票日付は YYYY-MM-DD で指定してください。")

    取引先ID = (取引先ID or "").strip() or None
    if 既存税額 is not None and 既存税額.取引先ID == 取引先ID:
        非課税 = 既存税額.非課税取引先
    elif 取引先ID is not None:
        相手 = db.get(M取引先, 取引先ID)
        if 相手 is None:
            raise ValueError("指定された取引先が見つかりません。")
        if not 相手.有効:
            raise ValueError("無効の取引先は新たに指定できません。")
        非課税 = (相手.非課税取引先チェック_売上時 if 種別 == "売上" else 相手.非課税取引先チェック_仕入時)
    else:
        非課税 = False

    集計 = {1: 0, 2: 0, 9: 0}
    必要区分 = set()
    for 区分, 金額 in 区分金額一覧:
        if 非課税:
            集計[9] += 金額
        elif 区分 in 集計:
            集計[区分] += 金額
            if 区分 != 9:
                必要区分.add(区分)
        else:
            raise ValueError(f"税額計算に対応していない税率区分です（{区分}）。区分1・2・9を指定してください。")

    税率 = {} if 非課税 else _日付で税率を取得(db, 対象日)
    if not 必要区分.issubset(税率):
        raise ValueError(f"伝票日付（{日付}）に適用できる税率設定がありません。")
    標準税率, 軽減税率 = (税率.get(i, Decimal("0.0000")) for i in (1, 2))
    標準税額 = int((集計[1] * 標準税率).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    軽減税額 = int((集計[2] * 軽減税率).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    税抜金額 = sum(集計.values())
    税込金額 = 税抜金額 + 標準税額 + 軽減税額
    if 税込金額 > 最大合計金額:
        raise ValueError("伝票税込金額が上限を超えています。")

    return dict(
        日付=日付, 取引先ID=取引先ID, 非課税取引先=非課税,
        伝票税抜金額=税抜金額, 明細標準金額計=集計[1], 標準税率=標準税率, 伝票標準税額=標準税額,
        明細軽減金額計=集計[2], 軽減税率=軽減税率, 伝票軽減税額=軽減税額,
        非課税金計=集計[9], 伝票税込金額=税込金額,
    )


def 税額を返す(row):
    # JSで精度を失わないよう、整数金額・小数税率は文字列で返す。
    return 伝票税額.model_validate(row).model_dump()
