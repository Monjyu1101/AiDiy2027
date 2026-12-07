# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
"""HTTP参加者をプロジェクト単位に合流する。同じDBトランザクション内でのみ呼ぶ。"""
import json
from uuid import uuid4

操作名 = {"ハブ起動", "ハブ生存", "ハブ離脱", "参加同期", "参加離脱", "参加操作"}
終了 = {"完了", "失敗", "取消"}
占有 = {"実行中", "停止中", "不明"}


def 接続期限を反映(b, now):
    for id, alive in list(b["管理接続"].items()):
        if now - alive > 30:
            del b["管理接続"][id]
    # 終了報告の認可に必要な所有情報は切断後も残す。
    for peer in b["参加接続"].values():
        if now - peer["生存"] > 30:
            peer["接続"] = False


def 参加窓を反映(service, b, project, now):
    was_running = b.get("起動中", False)
    managers, peers = b["管理接続"], b["参加接続"]
    b["起動中"] = bool(managers) and b["状態"] != "復旧確認"
    if was_running and not b["起動中"]:
        service._更新(b, project, "全停止", {}, now, False)
        b["自動参加"] = False
    members = [{**m, "有効": m["有効"] and b["起動中"] and b["自動参加"]}
               for p in peers.values() if p["接続"] for m in p["窓"]]
    if b["状態"] != "復旧確認":
        service._更新(b, project, "同期", {"窓": members}, now, False)
    # 参加者の通知やMCPからの照会で管理側の生存を延長しない。
    b["生存"] = max(managers.values(), default=0)


def 制御(service, db, project, b, owner, op, d):
    if not isinstance(owner, str) or not owner or len(owner) > 128:
        raise ValueError("接続元の識別子が不正です。")
    if not isinstance(d, dict):
        raise ValueError("HUB操作のデータはオブジェクトで指定してください。")
    now = service.clock()
    empty = {"状態": "未開始", "起動中": False, "窓": [], "依頼": [], "掲示": []}
    if not b or b["状態"] == "終了":
        if op != "ハブ起動":
            return empty
        b = {"id": str(uuid4()), "所有者": owner, "状態": "待機", "窓": [], "依頼": [], "掲示": [],
             "札": {}, "再送": {}, "版": 0, "共有": True, "管理接続": {}, "参加接続": {}, "自動参加": True}
    if not b.get("共有"):
        return {**service._表示(b), "操作不可": True, "復旧可能": b["状態"] == "復旧確認" or now - b.get("生存", 0) >= 30}
    before = json.dumps(b, ensure_ascii=False)
    managers, peers = b["管理接続"], b["参加接続"]
    接続期限を反映(b, now)
    if op == "ハブ起動":
        if b["状態"] == "復旧確認":
            return {**service._表示(b), "復旧可能": True}
        managers[owner] = now
        b["自動参加"] = True
    elif op == "ハブ生存":
        if owner in managers:
            managers[owner] = now
        else:
            # タイムアウト後の自動再始動を禁止。画面の開始操作が必要。
            return {**service._表示(b), "起動中": False}
    elif op == "ハブ離脱":
        managers.pop(owner, None)
    elif op == "参加同期":
        if d.get("ハブID") and d["ハブID"] != b["id"]:
            return {**service._表示(b), "世代変更": True}
        members = d.get("窓")
        if not isinstance(members, list) or len(members) > 100 or any(not isinstance(m, dict) for m in members):
            raise ValueError("参加する窓が不正です。")
        ids = [m.get("id") for m in members]
        if any(not isinstance(id, str) or not id or len(id) > 128 for id in ids) or len(ids) != len(set(ids)):
            raise ValueError("窓IDが不正です。")
        others = {m["id"] for key, p in peers.items() if key != owner for m in p["窓"]}
        if others.intersection(ids):
            raise ValueError("別の接続元が所有する窓です。")
        if sum(len(p["窓"]) for key, p in peers.items() if key != owner and p["接続"]) + len(members) > 100:
            raise ValueError("参加窓は100件までです。")
        # 単独Codeの画面番号が未指定の場合だけ、共有プロジェクト内で割り振る。
        old = {m["id"]: m for m in peers.get(owner, {}).get("窓", [])}
        used = {m.get("番号") for key, p in peers.items() if key != owner and p["接続"] for m in p["窓"] if m.get("種別") == "code"}
        for m in members:
            if m.get("種別") not in ("code", "navi-code") or type(m.get("有効")) is not bool:
                raise ValueError("参加窓の種別・有効状態が不正です。")
            if m["種別"] == "code" and not m.get("番号"):
                number = old.get(m["id"], {}).get("番号", 1)
                while number in used:
                    number += 1
                m["番号"], m["名称"] = number, "Code " + str(number)
                used.add(number)
        peers[owner] = {"窓": members, "生存": now, "接続": True}
    elif op == "参加離脱":
        if d.get("ハブID") != b["id"]:
            return service._表示(b)
        if owner in peers:
            peers[owner]["接続"] = False
    参加窓を反映(service, b, project, now)
    result = None
    if op == "参加操作":
        if d.get("ハブID") != b["id"]:
            raise ValueError("HUBの利用世代が変わりました。")
        action, data = d.get("操作"), d.get("内容")
        if data is None:
            data = {}
        if not isinstance(data, dict):
            raise ValueError("参加操作の内容はオブジェクトで指定してください。")
        mine = {m["id"] for m in peers.get(owner, {}).get("窓", [])}
        manager = owner in managers
        task = next((t for t in b["依頼"] if t["id"] == data.get("id")), None)
        if action not in ("一覧", "依頼", "起点依頼", "取得", "終了報告", "配達確認", "取消", "全停止", "解放", "掲示"):
            raise ValueError("参加者の操作が不正です。")
        if action in {"依頼", "起点依頼"} and (data.get("元") not in mine or not peers[owner]["接続"]):
            raise ValueError("自分の窓から依頼してください。")
        if action == "起点依頼":
            member = next((m for m in b["窓"] if m["id"] == data["元"] and m["有効"]), None)
            if not member or member.get("会話ID") != data.get("会話"):
                raise ValueError("HUBの参加状態またはCodeの会話が変わりました。")
        if action == "取得" and (data.get("窓") not in mine or not peers[owner]["接続"]):
            raise ValueError("自分の窓だけ取得できます。")
        if action == "終了報告" and (not task or task["宛先"] not in mine):
            raise ValueError("自分が担当した実行だけ報告できます。")
        if action == "配達確認" and (not task or task["元"] not in mine):
            raise ValueError("自分の窓への配達だけ確認できます。")
        if action in {"取消", "解放", "掲示"} and not manager and (not task or task["元"] not in mine):
            raise ValueError("依頼元またはHUB画面から操作してください。")
        if action == "全停止":
            if not manager and not mine:
                raise ValueError("参加中の画面から停止してください。")
            b["自動参加"] = False
        result = service._更新(b, project, action, data, now, False)
    for t in b["依頼"]:
        if t["状態"] in {"実行中", "停止中"} and now - t["開始"] > 3600:
            t["状態"] = "不明"
    service._親の停止を伝える(b)
    if not managers and not any(t["状態"] not in 終了 for t in b["依頼"]):
        b["状態"] = "終了"
    if json.dumps(b, ensure_ascii=False) != before:
        b["版"] += 1
        service._保存(db, project, b)
    return result if result is not None else service._表示(b)
