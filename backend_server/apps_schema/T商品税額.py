# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from pydantic import BaseModel, ConfigDict


class 伝票税額(BaseModel):
    model_config = ConfigDict(from_attributes=True, coerce_numbers_to_str=True)

    日付: str
    取引先ID: str | None
    非課税取引先: bool
    伝票税抜金額: str
    明細標準金額計: str
    標準税率: str
    伝票標準税額: str
    明細軽減金額計: str
    軽減税率: str
    伝票軽減税額: str
    非課税金計: str
    伝票税込金額: str
