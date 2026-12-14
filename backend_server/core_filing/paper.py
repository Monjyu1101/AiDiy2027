# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""PDF・OS印刷の用紙サイズ。B5はISOではなくJIS。"""
from typing import Literal

用紙サイズ型 = Literal["A4", "A5", "B5"]
既定用紙サイズ = "A4"
用紙 = {
    "A4": (210, 297, "paper=A4", "iso_a4_210x297mm"),
    "A5": (148, 210, "paper=A5", "iso_a5_148x210mm"),
    "B5": (182, 257, "paperkind=13", "jis_b5_182x257mm"),
}
