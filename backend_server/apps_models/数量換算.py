# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

from decimal import Decimal

from sqlalchemy import Integer, TypeDecorator


class 換算係数型(TypeDecorator):
    """SQLite では小数3桁を整数保存し、読み書き時に Decimal へ変換する。"""
    impl = Integer
    cache_ok = True

    def process_bind_param(self, value, dialect):
        return None if value is None else int(Decimal(value).scaleb(3))

    def process_result_value(self, value, dialect):
        return None if value is None else Decimal(value).scaleb(-3)
