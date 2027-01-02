"""Per-target Node setup receipts. Source change detection uses paths, dates and sizes."""
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import stat
import sys
import tempfile

MESSAGE = "ソース変更無し、リンクだけ再接続します。"
# Match only exact temp directory names, not similarly named sources such as temp_helpers.
TEMP_DIRS = {"temp", "_temp", ".temp", "tmp", "_tmp", ".tmp"}
OS_METADATA = {"desktop.ini", "thumbs.db", ".ds_store"}
NPM_LOCKS = {"package-lock.json", ".package-lock.json"}
WORK = {
    ".git", "node_modules", "__pycache__", ".pytest_cache", ".mypy_cache",
    ".venv", "venv", ".cache", "coverage",
    "_data", "_config", ".gemini-clipboard", ".vscode-test", ".integration-tests",
    ".perf-tests", ".tinybit", ".piecar", ".piecar.lock", ".esp32dsp", ".esp32dsp.lock",
}
FLAGS = (
    "CODESPACES", "ELECTRON_SKIP_BINARY_DOWNLOAD", "NODE_ENV",
    "npm_config_platform", "npm_config_arch", "npm_config_omit", "npm_config_ignore_scripts",
)
REPARSE = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)


def print_reused(message=MESSAGE, *, label=None):
    """正常な省略を、通常のセットアップと見分けやすい警告表示にする。"""
    line = f"[WARN] {label}: {message}" if label else f"[WARN] {message}"
    if sys.stdout.isatty() and "NO_COLOR" not in os.environ:
        line = f"\033[93m{line}\033[0m"
    print(line, flush=True)


def linked(p):
    data = p.lstat()
    return stat.S_ISLNK(data.st_mode) or bool(getattr(data, "st_file_attributes", 0) & REPARSE)


def ignored_source_name(name):
    return name.casefold() in OS_METADATA | NPM_LOCKS or name.endswith(
        (".pyc", ".tsbuildinfo", ".log", ".pid", ".pid.lock"))


def files(root, excluded=(), *, sources=False):
    def inaccessible(error):
        raise error
    for directory, dirs, names in os.walk(root, onerror=inaccessible):
        root_path = Path(directory)
        dirs[:] = [name for name in sorted(dirs)
                   if root_path / name not in excluded and not (sources and
                       (name in WORK or name.casefold() in TEMP_DIRS))]
        if any(linked(root_path / name) for name in dirs):
            raise OSError("Linked source or output directory")
        for name in sorted(names):
            path = root_path / name
            if path not in excluded and not (sources and ignored_source_name(name)):
                yield path


def source_state(sources, excluded=(), *, configuration=None):
    """Shared setup/build source filter; only paths, dates and sizes are recorded."""
    state = hashlib.sha256(json.dumps(configuration, sort_keys=True).encode())
    newest, newest_path = 0, None
    for source in map(Path, sources):
        if source in excluded or ignored_source_name(source.name):
            continue
        if source.is_file():
            entries = (source,)
        elif source.is_dir() and not linked(source):
            entries = files(source, excluded, sources=True)
        else:
            raise OSError(f"Missing or linked source: {source}")
        for path in entries:
            st = path.stat()
            if not stat.S_ISREG(st.st_mode):
                raise OSError("Source is not a regular file")
            state.update(os.fsencode(str(path)) + b"\0" + str((st.st_size, st.st_mtime_ns)).encode())
            if linked(path):
                state.update(os.fsencode(os.readlink(path)) + b"\0")
            if st.st_mtime_ns > newest:
                newest, newest_path = st.st_mtime_ns, path
    return [state.hexdigest(), newest], newest_path


def electron_files(root, *, binary=True):
    home = root / "node_modules/electron"
    result = [home / "package.json", home / "install.js"]
    if not binary:
        return result
    from _setup_electron import electron_runtime_names

    dist = home / "dist"
    result.extend((home / "path.txt", dist / "version"))
    result.extend(dist / name for name in electron_runtime_names())
    if sys.platform == "win32":
        # リリースごとの DLL・スナップショット・言語データは、保存時と再確認時に列挙する。
        # macOS の Framework は意図したリンクを含むため再帰走査しない。
        result.append(dist)
    return result


class SetupReuse:
    def __init__(self, root, *, name="node", sources=None, excludes=(), outputs=(), extra=None,
                 npm=None, required_packages=True, dependency_roots=(), label=None, dated_outputs=()):
        self.root = Path(root)
        self.sources = tuple(sources or (root,))
        self.outputs = tuple(outputs)
        self.dated_outputs = frozenset(dated_outputs)
        self.excludes = set(excludes).union(outputs)
        self.extra = extra
        self.npm = npm or ("npm.cmd" if sys.platform == "win32" else "npm")
        self.dependency_roots = ((self.root,) if required_packages else ()) + tuple(dependency_roots)
        self.stamp = self.root / "node_modules" / f".aidiy-setup-{name}.json"
        self.before = None
        self.label = label or self.root.name
        self.reason = None
        self.newest_path = None

    def report(self, level, message):
        print(f"[{level}] {self.label}: {message}")

    def inputs(self):
        tools = []
        for command in ("node", self.npm):
            executable = shutil.which(command)
            if not executable:
                raise OSError("Missing Node.js or npm")
            path = Path(executable).resolve(strict=True)
            info = path.stat()
            tools.append((str(path), info.st_size, info.st_mtime_ns, info.st_ctime_ns))
        configuration = (str(self.root.resolve()), sys.platform, platform.machine(),
                         tools, [os.environ.get(key) for key in FLAGS], self.extra)
        shared = Path(__file__).resolve().parent
        helpers = tuple(shared / name for name in
                        ("_setup_node_reuse.py", "_setup_electron.py", "_setup_path.py", "_runtime_requirements.py"))
        inputs, self.newest_path = source_state((*helpers, *self.sources), self.excludes, configuration=configuration)
        return inputs

    def artifacts(self):
        digest = hashlib.sha256()
        if linked(self.stamp.parent):
            raise OSError("Linked node_modules directory")

        def include(path, date=False):
            info = path.stat()
            if not stat.S_ISREG(info.st_mode) or not info.st_size:
                raise OSError(f"Missing or empty artifact: {path}")
            if path.name not in NPM_LOCKS:
                digest.update(os.fsencode(str(path)) + b"\0" + str((info.st_size, info.st_mtime_ns if date else 0)).encode())

        for root in self.dependency_roots:
            installed = root / "node_modules/.package-lock.json"
            if linked(installed):
                raise OSError("Linked npm dependency inventory")
            # Read npm's installed inventory to check the actual packages, not to watch the lockfile.
            packages = json.loads(installed.read_text(encoding="utf-8"))["packages"]
            if not packages:
                raise ValueError("npm dependency list is empty")
            for name, record in sorted(packages.items()):
                # npm はワークスペースリンク下の仮想パスも記録する。
                # ルート直下の導入記録以外に、実体があると仮定しない。
                if not name.startswith("node_modules/") or ".." in Path(name).parts:
                    continue
                package = root / name / "package.json"
                if package.is_file() or not record.get("optional"):
                    include(package, date=True)
            # Gemini installs without lifecycle scripts: its unbuilt optional
            # legacy fallback is not required. Term/AIDE's mandatory node-pty is.
            pty = packages.get("node_modules/node-pty")
            if pty is not None and not pty.get("optional"):
                from _setup_electron import _electron_platform_arch
                plat, arch = _electron_platform_arch()
                dirs = ("build/Release", "build/Debug", f"prebuilds/{plat}-{arch}")
                names = ("conpty.node", "conpty_console_list.node") if plat == "win32" else ("pty.node",)
                runtime = root / "node_modules/node-pty"
                for directory in dirs:
                    if all((runtime / directory / name).is_file() for name in names):
                        for name in names:
                            include(runtime / directory / name)
                        break
                else:
                    raise OSError("node-pty の必須ネイティブファイルがありません")
            if "node_modules/@lydell/node-pty" in packages:
                from _setup_electron import _electron_platform_arch
                plat, arch = _electron_platform_arch()
                native = root / f"node_modules/@lydell/node-pty-{plat}-{arch}"
                # 未対応・optional 省略時の既存動作は保つ。導入済みなら欠損は見逃さない。
                if native.relative_to(root).as_posix() in packages or native.is_dir():
                    include(native / ("conpty.node" if plat == "win32" else "pty.node"))
        for path in self.outputs:
            if linked(path):
                raise OSError(f"Linked generated artifact: {path}")
            if path.is_dir():
                entries = list(files(path))
                if not entries:
                    raise OSError(f"Empty artifact directory: {path}")
                for entry in entries:
                    include(entry)
            else:
                include(path, date="node_modules" in path.parts or path in self.dated_outputs)
        return digest.hexdigest()

    def ready(self):
        self.reason = None
        def normal(reason):
            self.reason = reason
            return False
        try:
            if os.environ.get("AIDIY_SETUP_FORCE_NODE") == "1":
                return normal("強制実行が指定されています")
            if linked(self.stamp.parent) or linked(self.stamp):
                return normal("依存フォルダまたは成功記録がリンクです")
            stored = json.loads(self.stamp.read_text(encoding="utf-8"))
            if not isinstance(stored, list) or len(stored) != 2:
                return normal("前回の成功記録の形式が異なります")
            inputs = self.inputs()
            if inputs[1] > self.stamp.stat().st_mtime_ns:
                return normal(f"前回成功時より新しいソース・設定があります ({self.newest_path})")
            if stored[0] != inputs:
                return normal("ソース・設定・Node.js/npm の構成が変わりました")
            if any(path.stat().st_mtime_ns < inputs[1] for path in self.dated_outputs):
                return normal("ソースより古い成果物があります")
            if stored[1] != self.artifacts():
                return normal("依存または成果物の状態が変わりました")
            if self.root / "node_modules/electron/dist/version" in self.outputs:
                from _setup_electron import electron_update_available
                if electron_update_available(self.root):
                    return normal("Electron の新しい安定版があります")
            return True
        except FileNotFoundError as exc:
            if exc.filename in (str(self.stamp), str(self.stamp.parent)):
                return normal("前回の成功記録がありません")
            return normal(f"必要なファイルがありません ({exc.filename})")
        except OSError as exc:
            return normal(f"ファイル確認に失敗しました ({exc})")
        except (ValueError, TypeError, KeyError, AttributeError):
            return normal("成功記録または依存情報を読み取れません")

    def begin(self):
        if self.reason:
            self.report("INFO", f"通常セットアップを実行します: {self.reason}")
        self.before = None
        try:
            if self.stamp.parent.exists() and not linked(self.stamp.parent):
                self.stamp.unlink(missing_ok=True)
            self.before = self.inputs()
        except (OSError, ValueError, TypeError, KeyError) as exc:
            self.report("WARN", f"高速化の事前確認ができませんでした ({exc})")

    def save(self):
        temporary = None
        try:
            if self.before is None:
                return
            after = self.inputs()
            if after[0] != self.before[0]:
                self.report("WARN", "セットアップ中にソースまたは設定が変わったため、成功記録は保存しません。")
                return
            receipt = [after, self.artifacts()]
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=self.stamp.parent,
                                             prefix=".aidiy-setup-", delete=False) as stream:
                temporary = Path(stream.name)
                json.dump(receipt, stream)
            temporary.replace(self.stamp)
        except OSError as exc:
            self.report("WARN", f"高速化の成功記録を保存できませんでした ({exc})")
        except (ValueError, TypeError, KeyError, AttributeError):
            self.report("WARN", "依存情報が不正なため、高速化の成功記録を保存できませんでした。")
        finally:
            if temporary is not None:
                try:
                    temporary.unlink(missing_ok=True)
                except OSError:
                    pass


def aide_generated(root):
    outputs = tuple(root / name for name in (
        "dist/app.js", "dist/app.css", "dist/index.html", "dist/taskteam.js", "dist/taskteam.css",
        "dist/taskteam.html", "dist/assets/catppuccin_icons", "host/dist/development", "host/aidiy_live/dist/development",
    ))
    copies = tuple(root / "public" / f"AiDiy_{name}.png" for name in (
        "navi", "term", "code", "live", "aide", "task", "team", "git", "browser", "cpu",
    ))
    return outputs, (*copies, root / "dist", root / "host/dist", root / "host/aidiy_live/dist", root / "host/aidiy_live/LICENSE")
