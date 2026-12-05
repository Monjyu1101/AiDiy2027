import sys
from pathlib import Path
root=Path.cwd().resolve()
assert str(root)==r'C:\Users\admin\Desktop\AiDiy2027_dev'
sys.path.insert(0,str(root))
import _cleanup
assert _cleanup.BASE_DIR==root
choices=_cleanup.collect_cleanup_choices(root,auto=True)
choices['backup']=False
print('既存バックアップは保持。DB・保存データは標準cleanupの対象外。',flush=True)
with _cleanup.cleanup_stop_request(choices):
 ok=_cleanup.execute_cleanup(root,choices)
raise SystemExit(0 if ok else 1)
