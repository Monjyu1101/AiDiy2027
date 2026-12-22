"""Read-only PieCar prerequisite check, with no vehicle or radio actions."""

import json
from pathlib import Path
import platform
import re


def main() -> None:
    bluetooth = Path("/sys/class/bluetooth")
    adapters = sorted(
        item.name for item in bluetooth.iterdir() if re.fullmatch(r"hci\d+", item.name)
    ) if platform.system() == "Linux" and bluetooth.is_dir() else []
    print(json.dumps({
        "component": "aidiy_piecar_bt",
        "stage": "diagnostics-only",
        "system": platform.system(),
        "machine": platform.machine(),
        "bluetooth_adapters": adapters,
        "vehicle_control": False,
    }))


if __name__ == "__main__":
    main()
