# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from sqlalchemy import Column, Text


登録列 = ("登録日時", "登録利用者ID", "登録利用者名", "登録端末ID")
更新列 = ("更新日時", "更新利用者ID", "更新利用者名", "更新端末ID")
保守列 = 登録列 + 更新列


class 保守項目:
    登録日時 = Column(Text, nullable=False)
    登録利用者ID = Column(Text, nullable=False)
    登録利用者名 = Column(Text)
    登録端末ID = Column(Text, nullable=False)
    更新日時 = Column(Text, nullable=False)
    更新利用者ID = Column(Text, nullable=False)
    更新利用者名 = Column(Text)
    更新端末ID = Column(Text, nullable=False)
