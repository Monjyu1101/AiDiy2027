#!/usr/bin/env python3
"""Check the exact Git commit proposed for _auto.bat sync, without checkout."""

import argparse
import subprocess
import sys


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", help="Commit SHA or ref to verify")
    args = parser.parse_args()
    try:
        commit = subprocess.check_output(
            ["git", "rev-parse", "--verify", "--end-of-options", args.candidate + "^{commit}"],
            stderr=subprocess.PIPE,
        ).strip().decode("ascii")
        entries = subprocess.check_output(
            ["git", "ls-tree", "-r", "-z", "--full-tree", commit],
            stderr=subprocess.PIPE,
        )
    except subprocess.CalledProcessError:
        print("Could not read the candidate commit tree.", file=sys.stderr)
        return 2

    failures = []
    for entry in entries.split(b"\0"):
        if not entry:
            continue
        meta, path = entry.split(b"\t", 1)
        mode = meta.split(b" ", 1)[0]
        if mode in (b"120000", b"160000"):
            failures.append((mode.decode("ascii"), path.decode("utf-8", "backslashreplace")))
    if failures:
        for mode, path in failures:
            # Escape control characters and avoid depending on a terminal's encoding.
            print(f"{mode} {ascii(path)}", file=sys.stderr)
        print(f"NG: {commit} contains {len(failures)} link/submodule entries.", file=sys.stderr)
        return 1
    print(f"OK: {commit} contains no link/submodule entries.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
