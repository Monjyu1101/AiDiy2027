"""通常 setup・Node 再ビルド・外部チャンネルで共用する接続設定の準備。"""
import importlib.util
import os
from pathlib import Path
import sys
import tempfile


def prepare_config(project: Path, *, missing_only: bool = False) -> None:
    """共通設定の定義・補完・保存は backend_server の conf_json に委ねる。"""
    path = project / "_config/AiDiy_key.json"
    if missing_only and path.is_file():
        return
    if path.is_symlink() or (path.exists() and not path.is_file()):
        raise ValueError("共通設定の保存先を確認してください。")

    backend = project / "backend_server"
    spec = importlib.util.spec_from_file_location("_aidiy_setup_conf_json", backend / "conf/conf_json.py")
    module = importlib.util.module_from_spec(spec)
    sys.path.insert(0, str(backend))
    try:
        spec.loader.exec_module(module)
    finally:
        sys.path.remove(str(backend))
    if not missing_only:
        module.conf_json(str(path))
        return

    # --build は既存設定を読み込んで更新しない。同時に別の処理が作成した場合もそちらを優先する。
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as folder:
        prepared = Path(folder) / path.name
        module.conf_json(str(prepared))
        try:
            if os.name == "nt":
                # Windows の rename は既存ファイルを置換せず、ハードリンク非対応のドライブでも使える。
                prepared.rename(path)
            else:
                os.link(prepared, path)
        except FileExistsError:
            if not path.is_file():
                raise
