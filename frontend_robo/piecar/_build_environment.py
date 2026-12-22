"""Use a project's own prepared Python if the entry is run from the system Python."""
import os
from pathlib import Path
import subprocess
import sys

def use_prepared_python(entry):
    python = entry.resolve().parent / ".piecar" / "venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if python.is_file() and Path(sys.executable).absolute() != python.absolute():
        return subprocess.call([str(python), "-B", "-X", "utf8", str(entry.resolve()), *sys.argv[1:]])
    return None
