"""Build receipts share the setup source scan, plus the dates of required objects."""
import json
import os
from pathlib import Path
import platform
import stat
import tempfile

from _setup_node_reuse import linked, source_state


class BuildReuse:
    def __init__(self, stamp, *, sources, outputs, excludes=(), options=None, dated_outputs=None):
        self.stamp = Path(stamp)
        self.sources = (*map(Path, sources), Path(__file__), Path(__file__).with_name("_setup_node_reuse.py"))
        self.outputs = tuple(map(Path, outputs))
        self.dated = set(self.outputs if dated_outputs is None else dated_outputs)
        self.excludes = set(excludes) | set(self.outputs)
        self.options = options
        self.before = None

    def inputs(self):
        return source_state(self.sources, self.excludes,
                            configuration=[platform.system(), platform.machine(), self.options])[0]

    def artifacts(self, updated_after):
        records = []
        for output in self.outputs:
            info = output.stat()
            if (linked(output) or not stat.S_ISREG(info.st_mode) or not info.st_size
                    or (output in self.dated and info.st_mtime_ns < updated_after)):
                raise OSError("Missing or stale build output")
            records.append([str(output), info.st_mtime_ns, info.st_size])
        return records

    def ready(self):
        if os.environ.get("AIDIY_FORCE_BUILD") == "1":
            return False
        try:
            if linked(self.stamp) or self.stamp.parent.resolve() != self.stamp.parent.absolute():
                return False
            inputs = self.inputs()
            return bool(self.outputs) and json.loads(self.stamp.read_text(encoding="utf-8")) == [
                inputs, self.artifacts(inputs[1])]
        except (OSError, ValueError, TypeError):
            return False

    def begin(self):
        self.before = None
        if self.stamp.parent.resolve() != self.stamp.parent.absolute():
            raise ValueError("ビルドの記録先がリンクです。")
        self.stamp.unlink(missing_ok=True)
        try:
            self.before = self.inputs()
        except (OSError, ValueError, TypeError):
            pass

    def save(self):
        temporary = None
        try:
            inputs = self.inputs()
            if self.before != inputs:
                return
            receipt = [inputs, self.artifacts(inputs[1])]
            self.stamp.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=self.stamp.parent,
                                             prefix=".aidiy-build-", delete=False) as stream:
                temporary = Path(stream.name)
                json.dump(receipt, stream)
            temporary.replace(self.stamp)
        except (OSError, ValueError, TypeError):
            pass
        finally:
            if temporary is not None:
                try:
                    temporary.unlink(missing_ok=True)
                except OSError:
                    pass
