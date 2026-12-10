# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from pydantic import BaseModel, ConfigDict


class 伝票税額明細(BaseModel):
    model_config = ConfigDict(from_attributes=True, coerce_numbers_to_str=True)

    税率区分ID: int
    税率区分名: str
    税率: str
    税抜金額: str
    税額: str


class 伝票税額(BaseModel):
    model_config = ConfigDict(from_attributes=True, coerce_numbers_to_str=True)

    日付: str
    取引先ID: str | None
    非課税取引先: bool
    伝票税抜金額: str
    伝票税額合計: str
    伝票税込金額: str
    明細: list[伝票税額明細]
