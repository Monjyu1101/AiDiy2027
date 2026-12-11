# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Literal

from sqlalchemy import func, select

from audit_columns import 更新列

from apps_models.M取引先 import M取引先
from apps_models.M税率 import M税率区分, M税率設定
from apps_schema.T商品税額 import 伝票税額
from apps_schema.伝票金額 import 最大合計金額


def _日付で税率を取得(db, 対象日: date, 区分ID一覧):
    if not 区分ID一覧:
        return {}
    最新 = select(M税率設定.税率区分ID, func.max(M税率設定.税率適用日付).label("適用日")).where(
        M税率設定.有効.is_(True), M税率設定.税率適用日付 <= 対象日,
        M税率設定.税率区分ID.in_(区分ID一覧),
    ).group_by(M税率設定.税率区分ID).subquery()
    return dict(db.execute(select(M税率設定.税率区分ID, M税率設定.税率).join(
        最新, (M税率設定.税率区分ID == 最新.c.税率区分ID) & (M税率設定.税率適用日付 == 最新.c.適用日),
    )).all())


def 税額を確定(db, 日付: str, 取引先ID: str | None, 区分金額一覧, 既存見出し=None, *,
          種別: Literal["売上", "仕入"]):
    """確定済みの明細金額を区分別に合算し、伝票単位で一度だけ丸める。"""
    try:
        対象日 = date.fromisoformat(日付)
    except ValueError as exc:
        raise ValueError("伝票日付は YYYY-MM-DD で指定してください。") from exc
    if 対象日.isoformat() != 日付:
        raise ValueError("伝票日付は YYYY-MM-DD で指定してください。")

    取引先ID = (取引先ID or "").strip() or None
    if 既存見出し is not None and 既存見出し.取引先ID == 取引先ID:
        非課税 = 既存見出し.非課税取引先
    elif 取引先ID is not None:
        相手 = db.get(M取引先, 取引先ID)
        if 相手 is None:
            raise ValueError("指定された取引先が見つかりません。")
        if not 相手.有効:
            raise ValueError("無効の取引先は新たに指定できません。")
        非課税 = (相手.非課税取引先チェック_売上時 if 種別 == "売上" else 相手.非課税取引先チェック_仕入時)
    else:
        非課税 = False

    集計 = {}
    for 区分, 金額 in 区分金額一覧:
        区分 = 9 if 非課税 else 区分
        集計[区分] = 集計.get(区分, 0) + 金額

    税率一覧 = _日付で税率を取得(db, 対象日, set(集計) - {9})
    税率一覧[9] = Decimal("0.0000")
    未設定 = sorted(set(集計) - set(税率一覧))
    if 未設定:
        区分一覧 = "、".join(map(str, 未設定))
        raise ValueError(f"伝票日付（{日付}）に適用できる税率設定がありません（税率区分：{区分一覧}）。")
    明細 = [
        dict(税率区分ID=区分, 税率=税率一覧[区分], 税抜金額=金額,
             税額=int((金額 * 税率一覧[区分]).quantize(Decimal("1"), rounding=ROUND_HALF_UP)))
        for 区分, 金額 in sorted(集計.items())
    ]
    税抜金額 = sum(集計.values())
    税額合計 = sum(row["税額"] for row in 明細)
    税込金額 = 税抜金額 + 税額合計
    if 税込金額 > 最大合計金額:
        raise ValueError("伝票税込金額が上限を超えています。")
    return dict(
        日付=日付, 取引先ID=取引先ID, 非課税取引先=非課税,
        伝票税抜金額=税抜金額, 伝票税額合計=税額合計, 伝票税込金額=税込金額, 明細=明細,
    )


def 税額を返す(db, 税額項目):
    明細 = 税額項目["明細"]
    区分名 = dict(db.execute(select(M税率区分.税率区分ID, M税率区分.税率区分名).where(
        M税率区分.税率区分ID.in_(row["税率区分ID"] for row in 明細)
    )).all()) if 明細 else {}
    # JSで精度を失わないよう、整数金額・小数税率は文字列で返す。
    return 伝票税額.model_validate({**税額項目, "明細": [
        {**row, "税率区分名": 区分名[row["税率区分ID"]]} for row in 明細
    ]}).model_dump()


def 税額明細を保存(db, model, ID項目, 伝票ID, 税額項目, 監査, *, 更新=False):
    既存 = {row.税率区分ID: row for row in db.scalars(
        select(model).where(getattr(model, ID項目) == 伝票ID)
    )} if 更新 else {}
    for 値 in 税額項目["明細"]:
        row = 既存.pop(値["税率区分ID"], None)
        if row is None:
            db.add(model(**{ID項目: 伝票ID}, **値, **監査))
        else:
            for key, value in {**値, **{key: 監査[key] for key in 更新列}}.items():
                setattr(row, key, value)
    for row in 既存.values():
        db.delete(row)


def 保存済み税額を返す(db, model, ID項目, 伝票ID, 日付, 見出し):
    明細 = db.scalars(select(model).where(getattr(model, ID項目) == 伝票ID).order_by(model.税率区分ID))
    return 税額を返す(db, dict(
        日付=日付, 取引先ID=見出し.取引先ID, 非課税取引先=見出し.非課税取引先,
        伝票税抜金額=見出し.合計金額, 伝票税額合計=見出し.伝票税額合計, 伝票税込金額=見出し.伝票税込金額,
        明細=[dict(税率区分ID=row.税率区分ID, 税率=row.税率, 税抜金額=row.税抜金額, 税額=row.税額) for row in 明細],
    ))
