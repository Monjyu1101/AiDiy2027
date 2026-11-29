"""共通の保護設定で、AI 起動・履歴記録・Task/Team 転送を受付前に止める。"""

from pathlib import Path
import sys

_BACKEND = str(Path(__file__).resolve().parents[2] / "backend_server")
_CODES = frozenset({"PROTECTED_INPUT", "PROTECTION_UNAVAILABLE"})


def check_input(project, *texts):
    if _BACKEND not in sys.path:
        sys.path.append(_BACKEND)
    from aidiy_security import 保護エラー, 保護文字列あり, 依頼保護検査

    try:
        依頼保護検査(project, *texts)
    except 保護エラー as error:
        return {"status": "NG", "result": f"! {error}", "message": str(error),
                "execution_status": "NOT_STARTED",
                "code": "PROTECTED_INPUT" if isinstance(error, 保護文字列あり) else "PROTECTION_UNAVAILABLE"}
    return None


def raise_mcp_rejection(result):
    if result.get("code") in _CODES:
        from mcp.server.mcpserver.exceptions import ToolError

        raise ToolError(f"{result['code']}: {result.get('message') or result.get('result', '')}")
