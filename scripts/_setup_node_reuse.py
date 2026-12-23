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

MESSAGE = "☆ソース変更無し、リンクだけ再接続します。"
# Match only exact temp directory names, not similarly named sources such as temp_helpers.
TEMP_DIRS = {"temp", "_temp", ".temp", "tmp", "_tmp", ".tmp"}
WORK = {
    ".git", "node_modules", "__pycache__", ".pytest_cache", ".mypy_cache",
    ".venv", "venv", ".cache", "coverage",
    "_data", "_config", ".gemini-clipboard", ".vscode-test", ".integration-tests",
    ".perf-tests", ".tinybit", ".piecar", ".piecar.lock", ".piecar-direct", ".esp32dev", ".esp32dev.lock",
}
FLAGS = (
    "CODESPACES", "ELECTRON_SKIP_BINARY_DOWNLOAD", "NODE_ENV",
    "npm_config_platform", "npm_config_arch", "npm_config_omit", "npm_config_ignore_scripts",
)
REPARSE = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)


def linked(p):
    data = p.lstat()
    return stat.S_ISLNK(data.st_mode) or bool(getattr(data, "st_file_attributes", 0) & REPARSE)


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
            if path not in excluded and not (sources and name.endswith((".pyc", ".tsbuildinfo", ".log", ".pid", ".pid.lock"))):
                yield path


def electron_files(root, *, binary=True):
    home = root / "node_modules/electron"
    result = [home / "package.json", home / "install.js"]
    if not binary:
        return result
    result.extend((home / "path.txt", home / "dist/version"))
    if sys.platform == "win32":
        names = ("electron.exe", "dxcompiler.dll", "ffmpeg.dll", "icudtl.dat", "resources.pak")
    elif sys.platform == "darwin":
        names = ("Electron.app/Contents/MacOS/Electron",)
    else:
        names = ("electron", "resources.pak", "icudtl.dat")
    return result + [home / "dist" / name for name in names]


class SetupReuse:
    def __init__(self, root, *, name="node", sources=None, excludes=(), outputs=(), extra=None,
                 npm=None, required_packages=True, dependency_roots=()):
        self.root = Path(root)
        self.sources = tuple(sources or (root,))
        self.outputs = tuple(outputs)
        self.excludes = set(excludes).union(outputs)
        self.extra = extra
        self.npm = npm or ("npm.cmd" if sys.platform == "win32" else "npm")
        self.dependency_roots = ((self.root,) if required_packages else ()) + tuple(dependency_roots)
        self.stamp = self.root / "node_modules" / f".aidiy-setup-{name}.json"
        self.before = None

    def inputs(self):
        regular = hashlib.sha256()
        locks = hashlib.sha256()
        tools = []
        for command in ("node", self.npm):
            executable = shutil.which(command)
            if not executable:
                raise OSError("Missing Node.js or npm")
            path = Path(executable).resolve(strict=True)
            info = path.stat()
            tools.append((str(path), info.st_size, info.st_mtime_ns, info.st_ctime_ns))
        regular.update(json.dumps((str(self.root.resolve()), sys.platform, platform.machine(),
                                   tools, [os.environ.get(key) for key in FLAGS], self.extra)).encode())
        newest = 0

        def include(path):
            nonlocal newest
            info = path.stat()
            if not stat.S_ISREG(info.st_mode):
                raise OSError("Source is not a regular file")
            target = locks if path.name == "package-lock.json" else regular
            target.update(os.fsencode(str(path)) + b"\0" + str((info.st_size, info.st_mtime_ns)).encode())
            if linked(path):
                target.update(os.fsencode(os.readlink(path)) + b"\0")
            newest = max(newest, info.st_mtime_ns)

        shared = Path(__file__).resolve().parent
        for name in ("_setup_node_reuse.py", "_setup_electron.py", "_setup_path.py", "_runtime_requirements.py"):
            include(shared / name)
        for source in self.sources:
            if source.is_file():
                include(source)
            elif source.is_dir() and not linked(source):
                for path in files(source, self.excludes, sources=True):
                    include(path)
            else:
                raise OSError(f"Missing or linked source: {source}")
        return [regular.hexdigest(), locks.hexdigest(), newest]

    def artifacts(self):
        digest = hashlib.sha256()
        if linked(self.stamp.parent):
            raise OSError("Linked node_modules directory")

        def include(path, date=False):
            info = path.stat()
            if not stat.S_ISREG(info.st_mode) or not info.st_size:
                raise OSError(f"Missing or empty artifact: {path}")
            digest.update(os.fsencode(str(path)) + b"\0" + str((info.st_size, info.st_mtime_ns if date else 0)).encode())

        for root in self.dependency_roots:
            installed = root / "node_modules/.package-lock.json"
            include(installed, date=True)
            packages = json.loads(installed.read_text(encoding="utf-8"))["packages"]
            if not packages:
                raise ValueError("npm dependency list is empty")
            for name, record in sorted(packages.items()):
                if not name.startswith("node_modules/") or ".." in Path(name).parts:
                    continue
                package = root / name / "package.json"
                if package.is_file() or not record.get("optional"):
                    include(package, date=True)
            if "node_modules/node-pty" in packages:
                from _setup_electron import _electron_platform_arch
                plat, arch = _electron_platform_arch()
                dirs = ("build/Release", "build/Debug", f"prebuilds/{plat}-{arch}")
                names = ("conpty.node", "conpty_console_list.node") if plat == "win32" else ("pty.node",)
                runtime = root / "node_modules/node-pty"
                if not any(all((runtime / directory / name).is_file() for name in names) for directory in dirs):
                    raise OSError("Missing native node-pty runtime")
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
                include(path, date="node_modules" in path.parts)
        return digest.hexdigest()

    def ready(self):
        try:
            if os.environ.get("AIDIY_SETUP_FORCE_NODE") == "1" or linked(self.stamp.parent) or linked(self.stamp):
                return False
            stored = json.loads(self.stamp.read_text(encoding="utf-8"))
            inputs = self.inputs()
            return inputs[2] <= self.stamp.stat().st_mtime_ns and stored == [inputs, self.artifacts()]
        except (OSError, ValueError, TypeError, KeyError):
            return False

    def begin(self):
        self.before = None
        try:
            if self.stamp.parent.exists() and not linked(self.stamp.parent):
                self.stamp.unlink(missing_ok=True)
            self.before = self.inputs()
        except (OSError, ValueError, TypeError, KeyError):
            pass

    def save(self):
        temporary = None
        try:
            if self.before is None:
                return
            after = self.inputs()
            if after[0] != self.before[0]:
                return
            receipt = [after, self.artifacts()]
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=self.stamp.parent,
                                             prefix=".aidiy-setup-", delete=False) as stream:
                temporary = Path(stream.name)
                json.dump(receipt, stream)
            temporary.replace(self.stamp)
        except (OSError, ValueError, TypeError, KeyError):
            pass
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
