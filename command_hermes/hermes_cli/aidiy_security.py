"""Core と同じ保護ルールを使う。依存は標準ライブラリのみ。"""

import importlib.util
from pathlib import Path

_SOURCE = Path(__file__).resolve().parents[2] / "backend_server" / "aidiy_security.py"
_spec = importlib.util.spec_from_file_location("_aidiy_shared_security", _SOURCE)
if _spec is None or _spec.loader is None:
    raise RuntimeError("AiDiy の保護機能を読み込めません。")
_module = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_module)

protect = _module.保護
read_values = _module.保護文字列
redact_values = _module.テキスト値保護
redact_tool_descriptions = _module.ツール説明保護
