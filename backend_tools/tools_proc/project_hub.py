# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
"""プロジェクトエージェントハブ。開始権・範囲・再送記録を同じSQLiteトランザクションで更新する。"""
import hashlib
import json
import os
import secrets
import sqlite3
import time
import threading
from contextlib import closing, contextmanager
from pathlib import Path
from uuid import uuid4

終了 = {"完了", "失敗", "取消"}
占有 = {"実行中", "不明", "停止中"}


def 識別():
    return str(uuid4())


def 範囲正規化(items):
    if not items:
        return [{"path": ".", "mode": "write"}]
    if not isinstance(items, list) or len(items) > 100:
        raise ValueError("範囲は100件以下で指定してください。")
    result = []
    for item in items:
        path = item["path"].replace("\\", "/")
        if not path or path.startswith("/") or ":" in path or "\0" in path or ".." in path.split("/"):
            raise ValueError("範囲はプロジェクト内の相対パスで指定してください。")
        path = "/".join(part for part in path.split("/") if part not in ("", ".")) or "."
        if item.get("mode") not in ("read", "write"):
            raise ValueError("範囲のmodeはreadまたはwriteです。")
        result.append({"path": path.lower() if os.name == "nt" else path, "mode": item["mode"]})
    return result


def 重複(left, right):
    return any((a["mode"] == "write" or b["mode"] == "write") and
               (a["path"] == "." or b["path"] == "." or a["path"] == b["path"] or
                a["path"].startswith(b["path"] + "/") or b["path"].startswith(a["path"] + "/"))
               for a in left for b in right)


class エージェントハブ:
    def __init__(self, file, protect=lambda project, text: None, clock=time.time):
        self.file, self.protect, self.clock = str(file), protect, clock
        self._順番条件 = threading.Condition()
        self._次番号 = self._処理番号 = 0
        Path(file).parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(self.file)) as db, db:
            db.executescript((Path(__file__).resolve().parents[2] / "scripts/エージェントハブ.sql").read_text(encoding="utf-8"))
            for project, id in db.execute("SELECT プロジェクト, ハブID FROM Aハブ_管理 WHERE 状態 != '終了'").fetchall():
                board = self._読込(db, id)
                if board["状態"] != "終了":
                    board["状態"] = "復旧確認"
                    board["札"] = {}
                    for task in board["依頼"]:
                        if task["状態"] in 占有:
                            task["状態"] = "不明"
                    self._保存(db, project, board)

    @staticmethod
    def _読込(db, id):
        board = json.loads(db.execute("SELECT 内容 FROM Aハブ_管理 WHERE ハブID=?", (id,)).fetchone()[0])
        for name, table, order in (("窓", "窓", "番号"), ("依頼", "依頼", "作成日時, rowid"), ("掲示", "掲示", "明細SEQ")):
            board[name] = [json.loads(row[0]) for row in db.execute(f"SELECT 内容 FROM Aハブ_{table} WHERE ハブID=? ORDER BY {order}", (id,))]
        return board

    @staticmethod
    def _保存(db, project, board):
        encode = lambda data: json.dumps(data, ensure_ascii=False)
        id = board["id"]
        metadata = {k: v for k, v in board.items() if k not in {"窓", "依頼", "掲示"}}
        db.execute("INSERT INTO Aハブ_管理 VALUES (?,?,?,?,?,?) ON CONFLICT(ハブID) DO UPDATE SET 状態=excluded.状態, 更新版=excluded.更新版, 内容=excluded.内容",
                   (id, project, board["所有者"], board["状態"], board["版"], encode(metadata)))
        def sync(table, columns, rows):
            existing = {row[1]: row for row in db.execute(f"SELECT * FROM Aハブ_{table} WHERE ハブID=?", (id,))}
            desired = {row[1]: row for row in rows}
            for key in existing.keys() - desired.keys():
                db.execute(f"DELETE FROM Aハブ_{table} WHERE ハブID=? AND {columns[1]}=?", (id, key))
            changed = [row for key, row in desired.items() if existing.get(key) != row]
            placeholders = ','.join('?' for _ in columns)
            updates = ','.join(f'{name}=excluded.{name}' for name in columns[2:])
            db.executemany(f"INSERT INTO Aハブ_{table} VALUES ({placeholders}) ON CONFLICT(ハブID,{columns[1]}) DO UPDATE SET {updates}", changed)
        sync("窓", ["ハブID", "窓ID", "番号", "有効", "内容"], [(id, m["id"], m.get("番号", 0), bool(m["有効"]), encode(m)) for m in board["窓"]])
        sync("依頼", ["ハブID", "依頼ID", "親依頼ID", "起点ID", "依頼元", "宛先", "状態", "実行ID", "作成日時", "内容"], [(id, t["id"], t["親"], t["起点"], t["元"], t["宛先"], t["状態"], t["実行ID"], t["作成"], encode(t)) for t in board["依頼"]])
        sync("確保", ["ハブID", "依頼ID", "実行ID", "範囲"], [(id, t["id"], t["実行ID"], encode(t["範囲"])) for t in board["依頼"] if t["状態"] in 占有])
        sync("掲示", ["ハブID", "明細SEQ", "内容"], [(id, index, encode(item)) for index, item in enumerate(board["掲示"])])

    def _履歴(self, project, data):
        offset = data.get("offset", 0)
        if type(offset) is not int or offset < 0 or offset > 2147483647:
            raise ValueError("履歴の位置が不正です。")
        limit = 30
        # 表示用だけを返す。番の札、再開用の本文、配達情報は含めない。
        with closing(sqlite3.connect(self.file, timeout=10)) as db:
            rows = db.execute("""
                SELECT d.ハブID, d.内容, a.内容, b.内容
                FROM Aハブ_管理 h JOIN Aハブ_依頼 d USING(ハブID)
                LEFT JOIN Aハブ_窓 a ON a.ハブID=d.ハブID AND a.窓ID=d.依頼元
                LEFT JOIN Aハブ_窓 b ON b.ハブID=d.ハブID AND b.窓ID=d.宛先
                WHERE h.プロジェクト=? AND d.状態 IN ('完了','失敗','取消')
                ORDER BY d.作成日時 DESC, d.rowid DESC
                LIMIT ? OFFSET ?
            """, (project, limit + 1, offset)).fetchall()
        tasks = []
        for hub_id, raw, sender, receiver in rows[:limit]:
            task = json.loads(raw)
            item = {k: task[k] for k in ("id", "親", "起点", "本文", "理由", "結果", "状態", "作成") if k in task}
            item.update(ハブID=hub_id, 司令名=json.loads(sender).get("名称") if sender else None,
                        担当名=json.loads(receiver).get("名称") if receiver else None)
            tasks.append(item)
        return {"依頼": tasks, "offset": offset, "nextOffset": offset + limit if len(rows) > limit else None}

    @contextmanager
    def _順番待機(self):
        # 同一Tools内の要求をFIFOで処理し、SQLiteの書込ロック争奪と飢餓を防ぐ。
        # 他プロセスとの排他は引き続きBEGIN IMMEDIATEが保証する。
        with self._順番条件:
            number = self._次番号
            self._次番号 += 1
            self._順番条件.wait_for(lambda: number == self._処理番号)
        try:
            yield
        finally:
            with self._順番条件:
                self._処理番号 += 1
                self._順番条件.notify_all()

    def 操作(self, project, owner, operation, data=None, ticket=None):
        project = os.path.normcase(os.path.realpath(project))
        data = data or {}
        if not ticket and operation == "履歴":
            if not isinstance(data, dict):
                raise ValueError("履歴の要求が不正です。")
            return self._履歴(project, data)
        with self._順番待機(), closing(sqlite3.connect(self.file, timeout=10)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT ハブID FROM Aハブ_管理 WHERE プロジェクト=? ORDER BY rowid DESC LIMIT 1", (project,)).fetchone()
            board = self._読込(db, row[0]) if row else None
            if not ticket:
                from tools_proc.project_hub_shared import 操作名, 制御
                if operation in 操作名:
                    return 制御(self, db, project, board, owner, operation, data)
            if not ticket and operation == "復旧確認":
                if not board or (board["状態"] != "復旧確認" and self.clock() - board.get("生存", 0) < 30):
                    raise ValueError("稼働中のAIDEのエージェントハブは引き継げません。")
                for t in board["依頼"]:
                    if t["状態"] not in 終了:
                        t["状態"], t["理由"] = "失敗", "人が前回の実行終了を確認"
                board["札"], board["状態"] = {}, "終了"
                self._保存(db, project, board)
                return self._表示(board)
            now = self.clock()
            before = json.dumps(board, ensure_ascii=False)
            if ticket:
                key = hashlib.sha256(ticket.encode()).hexdigest()
                authority = board and board["札"].get(key)
                if not authority or authority["期限"] < now:
                    raise ValueError("札が失効しています。")
                if board.get("共有"):
                    # 画面側の次の同期を待たず、MCP呼び出し時点の接続期限を反映する。
                    from tools_proc.project_hub_shared import 接続期限を反映, 参加窓を反映
                    接続期限を反映(board, now)
                    参加窓を反映(self, board, project, now)
                task = next((t for t in board["依頼"] if t["id"] == authority["依頼"]), None)
                if (not task or task["状態"] != "実行中" or task["実行ID"] != authority["実行ID"]
                        or now - board.get("生存", 0) > 30 or now - task["開始"] > 3600):
                    raise ValueError("この番は終了しています。")
                if board.get("共有") and not any(m["id"] == task["宛先"] and m["有効"] for m in board["窓"]):
                    raise ValueError("この番のCode／NaviはHUBに参加していません。")
                owner = board["所有者"]
                data = {**data, "元": task["宛先"], "親": task["id"]}
                if operation not in {"一覧", "依頼", "計画", "取消", "掲示", "範囲追加"}:
                    raise ValueError("この操作はAIDE専用です。")
            if operation == "同期" and (not board or board["状態"] == "終了"):
                if sum(m.get("有効") is True for m in data["窓"]) < 2:
                    return {"状態": "未開始", "窓": data["窓"], "依頼": [], "掲示": []}
                board = {"id": 識別(), "所有者": owner, "状態": "待機", "窓": [], "依頼": [], "掲示": [], "札": {}, "再送": {}, "版": 0}
            if not board:
                raise ValueError("連携オンのCodeを2窓以上にしてください。")
            if board["所有者"] != owner:
                if not ticket and operation in {"一覧", "同期"}:
                    return {**self._表示(board), "操作不可": True, "復旧可能": board["状態"] == "復旧確認" or self.clock() - board.get("生存", 0) >= 30}
                raise ValueError("別のAIDEまたは前回のエージェントハブがこのプロジェクトを所有しています。復旧確認が必要です。")
            for t in board["依頼"]:
                if t["状態"] in {"実行中", "停止中"} and (now - board.get("生存", now) > 30 or now - t["開始"] > 3600):
                    t["状態"] = "不明"
            self._親の停止を伝える(board)
            result = self._更新(board, project, operation, data, now, bool(ticket))
            self._親の停止を伝える(board)
            if json.dumps(board, ensure_ascii=False) != before or not row:
                board["版"] += 1
                self._保存(db, project, board)
            return result if result is not None else self._表示(board)

    @staticmethod
    def _表示(board):
        return {k: v for k, v in board.items() if k not in {"所有者", "札", "再送", "取得再送", "管理接続", "参加接続"}}

    @staticmethod
    def _再開文(t, heading, entries):
        # 元の制約・提出形式と子の担当を明示する。長大な結果で入力上限を超えない。
        original = t["本文"][:40000]
        if len(t["本文"]) > 40000:
            original += "\n（元の依頼は省略あり。hub_statusで依頼IDの全文を確認してください。）"
        budget = 50000 // max(1, len(entries))
        parts = []
        for label, body in entries:
            label = label[:1200]
            body_limit = max(0, budget - len(label) - 100)
            shortened = body[:body_limit]
            if len(body) > body_limit:
                shortened += "\n（結果は省略あり。hub_readで依頼IDの全文を確認してください。）"
            parts.append(label + "\n" + shortened)
        return "元の依頼（制約・提出形式を引き継ぐ）:\n" + original + "\n\n" + heading + "\n" + "\n\n".join(parts)

    @staticmethod
    def _親の停止を伝える(board):
        stopped = {t["id"] for t in board["依頼"] if t["状態"] in {"失敗", "取消", "停止中"}}
        for _ in range(4):
            for t in board["依頼"]:
                if t["親"] in stopped and t["状態"] not in 終了:
                    # 不明な実行の確保は、人または相関した終了報告で確認するまで保持する。
                    if t["状態"] != "不明":
                        t["状態"] = "停止中" if t["状態"] in 占有 else "取消"
                    t["理由"] = "親依頼の失敗・取消により停止"
                    stopped.add(t["id"])

    def _更新(self, b, project, op, d, now, agent):
        tasks = b["依頼"]
        def task(id):
            found = next((t for t in tasks if t["id"] == id), None)
            if not found:
                raise ValueError("依頼がありません。")
            return found
        if op == "一覧":
            return None
        if op == "同期":
            if b["状態"] == "復旧確認":
                return None
            previous = {m["id"] for m in b["窓"]}
            members = d["窓"]
            if len(members) > 100 or len({m["id"] for m in members}) != len(members):
                raise ValueError("窓の登録が不正です。")
            removed = previous - {m["id"] for m in members}
            cancelled = {t["id"] for t in tasks if t["元"] in removed}
            for _ in range(4):
                cancelled.update(t["id"] for t in tasks if t["親"] in cancelled)
            for t in tasks:
                if t["宛先"] in removed and t["状態"] not in 終了:
                    t["状態"] = "不明" if t["状態"] in 占有 else "失敗"
                    t["理由"] = "窓が閉じました。実行の終了を確認してください。"
                elif t["id"] in cancelled and t["状態"] not in 終了:
                    t["状態"] = "停止中" if t["状態"] in 占有 else "取消"
            b["窓"], b["生存"] = members, now
            b["状態"] = "稼働" if sum(m.get("有効") is True for m in members) >= 2 else "待機"
        elif op == "計画":
            nodes = d["仕事"]
            if not agent or not isinstance(nodes, list) or not 1 <= len(nodes) <= 20:
                raise ValueError("計画は実行中の依頼から1〜20件で提出してください。")
            ids, pending, created = {}, list(nodes), []
            if len({n["key"] for n in nodes}) != len(nodes):
                raise ValueError("計画のkeyが重複しています。")
            while pending:
                ready = [n for n in pending if all(dep in ids for dep in n.get("after", []))]
                if not ready:
                    raise ValueError("先行依頼が循環しているか、参照先がありません。")
                for n in ready:
                    result = self._更新(b, project, "依頼", {"元": d["元"], "親": d["親"], "要求ID": d["要求ID"] + ":" + n["key"],
                        "本文": n["text"], "宛先": n.get("target", "自動"), "範囲": n.get("scopes"), "CLI": n.get("providers", []),
                        "先行": [ids[dep] for dep in n.get("after", [])]}, now, True)
                    ids[n["key"]] = result["id"]
                    created.append(result)
                    pending.remove(n)
            return {"依頼": created}
        elif op in {"依頼", "起点依頼"}:
            root = op == "起点依頼"
            if root and (agent or d.get("宛先") != d.get("元") or not isinstance(d.get("会話"), str) or not d["会話"]):
                raise ValueError("起点依頼は元のCode会話からのみ登録できます。")
            if b["状態"] != "稼働":
                raise ValueError("エージェントハブは待機中です。")
            key = str(d["要求ID"])
            if not key or len(key) > 128:
                raise ValueError("要求IDが不正です。")
            signature = hashlib.sha256(json.dumps(d, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
            key = str(d["元"]) + ":" + key
            if key in b["再送"]:
                old = b["再送"][key]
                if old[0] != signature:
                    raise ValueError("同じ要求IDで内容を変更できません。")
                return task(old[1])
            if root and any(t.get("起点入力") and t["元"] == d["元"] and t["状態"] not in 終了 for t in tasks):
                raise ValueError("このCodeのHUB依頼が進行中です。")
            text = d["本文"]
            if not isinstance(text, str) or not text.strip() or len(text) > 100000:
                raise ValueError("本文が空か長すぎます。")
            self.protect(project, text)
            active = {m["id"] for m in b["窓"] if m.get("有効")}
            if d["元"] not in active or (d.get("宛先", "自動") != "自動" and d["宛先"] not in active):
                raise ValueError("連携オンの窓を指定してください。")
            if not root and d.get("宛先") == d["元"]:
                raise ValueError("自分へは依頼できません。")
            parent = task(d["親"]) if agent else None
            ancestors = {d["元"]}
            ancestor_tasks = set()
            cursor = parent
            while cursor:
                ancestors.add(cursor["元"])
                ancestor_tasks.add(cursor["id"])
                cursor = task(cursor["親"]) if cursor["親"] else None
            if not root and d.get("宛先") in ancestors:
                raise ValueError("親の連鎖へ戻る依頼はできません。")
            if parent and parent["段数"] >= 3:
                raise ValueError("依頼は3段までです。")
            if len(tasks) >= 1000 or (parent and sum(t["起点"] == parent["起点"] for t in tasks) >= 20):
                raise ValueError("依頼数の上限です。")
            deps = d.get("先行", [])
            for dep in deps:
                task(dep)
                if dep in ancestor_tasks:
                    raise ValueError("親の完了を先行条件にすると循環待ちになります。")
            # 占有された会話への委任を拒否し、兄弟間の循環待ちも防ぐ。
            target = d.get("宛先", "自動")
            if agent and target != "自動" and any(t["宛先"] == target and t["状態"] not in 終了 for t in tasks):
                raise ValueError("宛先の会話は別の依頼が使用中です。自動割当を選んでください。")
            id = 識別()
            item = {"id": id, "元": d["元"], "宛先": target, "指定宛先": target, "親": parent["id"] if parent else None,
                    "起点": parent["起点"] if parent else id, "段数": parent["段数"] + 1 if parent else 1,
                    "本文": text, "範囲": 範囲正規化(d.get("範囲")), "先行": deps, "候補": d.get("CLI", []),
                    "除外": list(ancestors), "状態": "順番待ち", "理由": "", "結果": "", "作成": now,
                    "実行ID": None, "配達ID": 識別(), "配達済": False, "質問": None, "元会話": d.get("会話")}
            if root:
                item["起点入力"] = True
            tasks.append(item)
            b["再送"][key] = [signature, id]
            return item
        elif op == "取得":
            receipt = d.get("要求ID")
            supplied_ticket = d.get("札")
            if receipt is not None:
                if (not isinstance(receipt, str) or not 1 <= len(receipt) <= 128 or
                        not isinstance(supplied_ticket, str) or not 32 <= len(supplied_ticket) <= 128):
                    raise ValueError("取得の要求ID・札が不正です。")
                digest = hashlib.sha256(supplied_ticket.encode()).hexdigest()
                previous = b.get("取得再送", {}).get(receipt)
                if previous:
                    if previous["窓"] != d["窓"] or previous["札"] != digest:
                        raise ValueError("同じ取得要求IDで内容を変更できません。")
                    t = task(previous["依頼"])
                    if (t["状態"] == "実行中" and t["実行ID"] == previous["実行ID"] and digest in b["札"]):
                        return {**t, "札": supplied_ticket}
                    if t["実行ID"] == previous["実行ID"] and t["状態"] in 占有:
                        return {**t, "札": supplied_ticket, "開始不可": True}
                    return {}  # 終了した取得の再送では新しい仕事を割り当てない。
                if digest in b["札"]:
                    raise ValueError("実行中の別の取得で使われた札です。")
            if b["状態"] != "稼働":
                return {}
            m = next((m for m in b["窓"] if m["id"] == d["窓"] and m.get("有効") and m.get("準備済")), None)
            if not m or any(t["宛先"] == m["id"] and t["状態"] in 占有 for t in tasks):
                return {}
            if any(m.get("実行中") and not any(t["宛先"] == m["id"] and t["状態"] in 占有 for t in tasks) for m in b["窓"]):
                return {}
            for t in tasks:
                children = [c for c in tasks if c["親"] == t["id"]]
                questions = [c for c in children if c["状態"] == "返答待ち" and not c.get("質問配達済")]
                if t["状態"] == "子待ち" and questions:
                    t["状態"] = "再開待ち"
                    t["再開本文"] = self._再開文(t, "子の質問です。hub_postでkind=返答、task_idを指定して答え、番を終えてください。", [(c["id"], c["質問"]) for c in questions])
                    for c in questions:
                        c["質問配達済"] = True
                if t["状態"] == "子待ち" and children and all(c["状態"] in 終了 for c in children):
                    t["状態"] = "再開待ち"
                    t["再開本文"] = self._再開文(t, "子の結果を根拠にまとめ、元の依頼の提出形式・長さに従って報告してください。", [(c["id"] + " " + c["状態"] + "\n担当内容: " + c["本文"][:1000], c["結果"]) for c in children])
            own = [t for t in tasks if t["宛先"] == m["id"] and t["状態"] in {"子待ち", "返答待ち", "再開待ち"}]
            waiting = []
            for t in tasks:
                if t["状態"] not in {"順番待ち", "再開待ち"}:
                    continue
                if t["親"] and task(t["親"])["状態"] in {"失敗", "取消", "停止中"}:
                    self._親の停止を伝える(b)
                    continue
                t["理由"] = "条件に合う連携窓・会話の空き待ち"
                if any(task(id)["状態"] in {"失敗", "取消"} for id in t["先行"]):
                    t["状態"] = "取消"
                    continue
                if not all(task(id)["状態"] == "完了" for id in t["先行"]):
                    t["理由"] = "先行依頼待ち"
                    continue
                if now < t.get("再試行時刻", 0):
                    t["理由"] = "開始前の再試行待ち"
                    continue
                blocked = next((other for other in tasks if other is not t and other["状態"] in 占有 and 重複(t["範囲"], other["範囲"])), None)
                if blocked or any(重複(t["範囲"], prior["範囲"]) for prior in waiting):
                    t["理由"] = "範囲待ち" + (": " + blocked["id"] if blocked else "（先着優先）")
                    waiting.append(t)
                    continue
                if own and t not in own:
                    continue
                if t["宛先"] not in ("自動", m["id"]) or (t["宛先"] == "自動" and (m["id"] in t["除外"] or (t["候補"] and m.get("provider") not in t["候補"]))):
                    continue
                try:
                    self.protect(project, t.get("再開本文", t["本文"]))
                except ValueError:
                    t["状態"], t["結果"], t["理由"] = "失敗", "A保護により依頼を送信できません。", "保護設定を確認してください。"
                    continue
                if sum(other.get("実行回数", 0) for other in tasks if other["起点"] == t["起点"]) >= 20:
                    t["状態"], t["理由"] = "取消", "起点の実行上限20回に到達"
                    continue
                t["実行回数"] = t.get("実行回数", 0) + 1
                t.update(宛先=m["id"], 状態="実行中", 実行ID=識別(), 開始=now, 理由="開始可能な連携窓へ割当")
                token = supplied_ticket if receipt is not None else secrets.token_urlsafe(32)
                b["札"][hashlib.sha256(token.encode()).hexdigest()] = {"依頼": t["id"], "実行ID": t["実行ID"], "期限": now + 3600}
                if receipt is not None:
                    b.setdefault("取得再送", {})[receipt] = {"窓": m["id"], "依頼": t["id"], "実行ID": t["実行ID"], "札": digest}
                return {**t, "札": token}
            return {}
        elif op == "終了報告":
            t = task(d["id"])
            if t["実行ID"] != d["実行ID"]:
                raise ValueError("古い実行からの報告です。")
            if t["状態"] not in 占有:
                return None
            try:
                self.protect(project, d.get("結果", ""))
            except ValueError:
                d = {**d, "成功": False, "再試行": False, "結果": "A保護により結果本文を保存・配達できません。保護設定を確認してください。"}
            t["結果"] = d.get("結果", "")[:100000]
            if not d.get("終了確認"):
                t["状態"] = "不明"
            elif t["状態"] == "停止中":
                t["状態"] = "取消"
            elif d.get("開始前") is True and d.get("再試行") is True and t["状態"] == "実行中":
                t["再試行回数"] = t.get("再試行回数", 0) + 1
                if t["再試行回数"] <= 3:
                    t["状態"] = "再開待ち" if t.get("再開本文") else "順番待ち"
                    if not t.get("再開本文"):
                        t["宛先"] = t.get("指定宛先", t["宛先"])
                    t["再試行時刻"] = now + 2
                    t["理由"] = "開始前の状態変化により再試行"
                else:
                    t["状態"], t["理由"] = "失敗", "開始前の再試行上限3回に到達"
            elif not d.get("成功"):
                t["状態"] = "失敗"
            elif t["質問"]:
                t["状態"] = "返答待ち"
            elif any(c["親"] == t["id"] and (not c["配達済"] or c["状態"] not in 終了) for c in tasks):
                t["状態"] = "子待ち"
                for c in tasks:
                    if c["親"] == t["id"]:
                        c["配達済"] = True
            else:
                t["状態"] = "完了"
            b["札"] = {key: value for key, value in b["札"].items() if value["実行ID"] != t["実行ID"]}
        elif op in {"取消", "全停止", "閉じる"}:
            selected = {d["id"]} if op == "取消" else {t["id"] for t in tasks}
            if agent and task(d["id"])["元"] != d["元"]:
                raise ValueError("自分が出した依頼だけ取消できます。")
            for _ in range(4):
                selected.update(t["id"] for t in tasks if t["親"] in selected)
            for t in tasks:
                if t["id"] in selected and t["状態"] not in 終了:
                    t["状態"] = "停止中" if t["状態"] in 占有 else "取消"
            if op != "取消":
                for m in b["窓"]:
                    m["有効"] = False
                b["状態"] = "待機"
                if op == "閉じる":
                    b["状態"] = "復旧確認" if any(t["状態"] in 占有 for t in tasks) else "終了"
        elif op == "解放":
            t = task(d["id"])
            if t["状態"] not in {"不明", "停止中"}:
                raise ValueError("終了不明の依頼だけ解放できます。")
            t["状態"], t["理由"] = "失敗", "人が実終了を確認"
            if b["状態"] == "復旧確認" and not any(t["状態"] in 占有 for t in tasks):
                b["状態"] = "待機"
        elif op == "掲示":
            self.protect(project, d["本文"])
            if len(d["本文"]) > 10000:
                raise ValueError("掲示が長すぎます。")
            post_kind = d.get("種別") or "連絡"
            post_task = None
            if post_kind == "質問":
                if not agent:
                    raise ValueError("実行中の依頼から質問してください。")
                post_task = d["親"]
                task(post_task)["質問"] = d["本文"]
                task(d["親"])["質問配達済"] = False
            elif post_kind == "返答":
                post_task = d["id"]
                t = task(post_task)
                if t["状態"] != "返答待ち" or (agent and t["元"] != d["元"]):
                    raise ValueError("返答できる依頼ではありません。")
                t.update(状態="再開待ち", 再開本文=self._再開文(t, "質問への返答を反映して作業を続けてください。", [("返答", d["本文"])]), 質問=None)
            b["掲示"] = (b["掲示"] + [{"元": d.get("元"), "本文": d["本文"], "時刻": now,
                                         **({"依頼ID": post_task, "種別": post_kind} if post_task else {})}])[-200:]
        elif op == "範囲追加":
            t = task(d["親"])
            added = 範囲正規化(d["範囲"])
            if any(other is not t and other["状態"] in 占有.union({"順番待ち", "再開待ち"}) and 重複(added, other["範囲"]) for other in tasks):
                return {"確保": False}
            t["範囲"] += added
            return {"確保": True}
        elif op == "配達確認":
            task(d["id"])["配達済"] = True
        else:
            raise ValueError("不明な操作です。")
