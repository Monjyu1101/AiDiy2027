# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
from datetime import date
from typing import Annotated, Self

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator


def _実在日付(値: str) -> str:
    try:
        date.fromisoformat(値)
    except ValueError:
        raise ValueError("実在する日付をYYYY-MM-DDで指定してください。") from None
    return 値


暦日 = Annotated[str, Field(pattern=r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"), AfterValidator(_実在日付)]


class 月間範囲要求(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    開始日付: 暦日
    終了日付: 暦日

    @model_validator(mode="after")
    def _対象月(self) -> Self:
        if self.開始日付[:7] != self.終了日付[:7] or self.開始日付 > self.終了日付:
            raise ValueError("同じ月の開始日付と終了日付を順番に指定してください。")
        return self
