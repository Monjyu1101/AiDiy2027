import json,re,zipfile,subprocess
from pathlib import Path

root=Path(__file__).resolve().parents[3]
assert root==Path(r'C:\Users\admin\Desktop\AiDiy2027_dev')
output=Path(__file__).parent
special={name:name.replace('ADE','AIDE').replace('Ade','Aide') for name in ['ADEBrowserClient','ADEBrowserManager','ADEGroupTest','AdeLayoutSnapshot','aidiyADE','checkAdeCenter','initialAdeLayout','setADEAvailability','standaloneAde']}
def rename(value):
    value=value.replace('frontend_ade','frontend_aide').replace('aidiy_ade','aidiy_aide').replace('AIDIY_AVATAR_ADE_OWNED','AIDIY_AVATAR_AIDE_OWNED')
    for old,new in special.items():value=re.sub(r'(?<![A-Za-z0-9_])'+old+r'(?![A-Za-z0-9_])',new,value)
    value=re.sub(r'(?<![A-Za-z0-9])ade(?=[A-Z]|[^A-Za-z0-9]|$)','aide',value)
    # ComfyUIのADE_AnimateDiff*と過去の証跡ID ADE_204等は第三者名・記録として保持。
    return re.sub(r'(?<![A-Za-z0-9_])ADE(?![A-Za-z0-9_])','AIDE',value)

files=[root/name for name in (output/'source-files.txt').read_text(encoding='utf-8-sig').splitlines()]
changed=[]
with zipfile.ZipFile(output/'source-before.zip','w',compression=zipfile.ZIP_DEFLATED) as backup:
    for file in files:
        assert file.resolve().is_relative_to(root) and not file.is_symlink()
        data=file.read_bytes();content=data.decode('utf-8');updated=rename(content)
        if updated==content:continue
        backup.writestr(str(file.relative_to(root)),data)
        file.write_bytes(updated.encode('utf-8'));changed.append(str(file.relative_to(root)))

excludes=['**/node_modules/**','**/.venv/**','**/venv/**','**/dist/**','**/out/**','**/static/**','**/temp/**','**/.git/**','**/.git_local/**','.aidiy_backup/**','.backup_local/**','.aidiy_cache/**','_AIDIY/aidiy_*/**','_AIDIY/histories/**','command_codex/codex-rs/**','command_pi/packages/**','docs/セルフテスト、操作ガイド/evidence/**']
args=['rg','--files','--hidden']
for pattern in excludes:args+=['-g','!'+pattern]
listed=subprocess.check_output(args,cwd=root).decode('utf-8').splitlines()
paths=set()
for name in listed:
    path=root/name
    while path!=root:
        if rename(path.name)!=path.name:paths.add(path)
        path=path.parent
moves=[]
for path in sorted(paths,key=lambda p:len(p.parts),reverse=True):
    target=path.with_name(rename(path.name))
    assert path.resolve().is_relative_to(root) and target.resolve().is_relative_to(root)
    assert not path.is_symlink() and not path.is_junction() and not target.exists(),str(path)
    path.rename(target);moves.append([str(path.relative_to(root)),str(target.relative_to(root))])
# この配置先の保存済み配置・履歴は内容を作り直さず、専用保存先ごと引き継ぐ。
old=root/'_AIDIY/aidiy_ade';new=root/'_AIDIY/aidiy_aide'
if old.exists():
    assert old.resolve().is_relative_to(root) and new.resolve().is_relative_to(root)
    assert not old.is_symlink() and not old.is_junction() and not new.exists()
    old.rename(new);moves.append([str(old.relative_to(root)),str(new.relative_to(root))])
(output/'rename-result.json').write_text(json.dumps({'changed':changed,'moves':moves},ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'changed':len(changed),'moves':len(moves)},ensure_ascii=False))
