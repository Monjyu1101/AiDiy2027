# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

区分ID = Annotated[int, Field(ge=1, le=999, strict=True)]
割合 = Annotated[Decimal, Field(ge=0, le=1, max_digits=5, decimal_places=4, allow_inf_nan=False)]


class 税率区分キー(BaseModel):
    model_config = ConfigDict(extra="forbid")
    税率区分ID: 区分ID


class 税率区分入力(税率区分キー):
    税率区分名: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    税率区分備考: Annotated[str, StringConstraints(max_length=2000)] | None = None
    有効: bool = True


class 税率設定キー(BaseModel):
    model_config = ConfigDict(extra="forbid")
    税率適用日付: date

    @field_validator("税率適用日付", mode="before")
    @classmethod
    def 適用日付の形式(cls, value):
        if not isinstance(value, str) or len(value) != 10 or value[4] != "-" or value[7] != "-":
            raise ValueError("税率適用日付は YYYY-MM-DD で指定してください。")
        return date.fromisoformat(value)


class 税率明細(税率区分キー):
    税率: 割合


class 税率設定入力(税率設定キー):
    有効: bool = True
    明細: list[税率明細] = Field(min_length=1, max_length=999)

    @model_validator(mode="after")
    def 区分を検証(self):
        ids = {row.税率区分ID for row in self.明細}
        if len(ids) != len(self.明細):
            raise ValueError("同じ税率区分が重複しています。")
        if any(row.税率区分ID == 9 and row.税率 != 0 for row in self.明細):
            raise ValueError("区分9の税率は0を指定してください。")
        return self
