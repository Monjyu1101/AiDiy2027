# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""12月の再試験明細からWindowsの件数とUbuntuの補完範囲を照合する。"""
from collections import Counter
import json
from pathlib import Path
import unittest


GUIDES = Path(__file__).resolve().parents[1]
EVIDENCE = GUIDES / "evidence"
WINDOWS = ("合格", "失敗", "スキップ", "一部実施")
ALL = (*WINDOWS, "Ubuntu合格")


def read(path):
    return path.read_text(encoding="utf-8")


def table_row(label, counts, columns=WINDOWS):
    values = " | ".join(f"{counts[k]:,}" for k in columns)
    return f"| {label} | {values} |"


class 試験集計照合(unittest.TestCase):
    def test_明細と集計の一致(self):
        first = "再セットアップ後の確認"
        data = json.loads(read(EVIDENCE / "12月残件の再検証.json"))[first]
        details = json.loads(read(EVIDENCE / data["試験明細"]))
        report = read(EVIDENCE / "12月残件の再検証.md").split("## 先行試験の条件")[0].replace("**", "")
        ledger = read(GUIDES / "セルフテスト,共通,確認結果.md").split("## 12月の追加確認")[0].replace("**", "")
        self.assertEqual(set(details), {first, "追加確認"})
        seen = set()
        overall = Counter()
        for section, groups in details.items():
            summary = data if section == first else data[section]
            self.assertEqual(groups.keys(), summary["試験群"].keys())
            subtotal = Counter()
            for group, files in groups.items():
                counts = Counter()
                for path, results in files.items():
                    self.assertTrue((GUIDES.parents[1] / path).is_file(), path)
                    self.assertFalse(set(results) - set(ALL), path)
                    counts.update({key: len(names) for key, names in results.items()})
                    for status in WINDOWS:
                        for name in results.get(status, []):
                            self.assertNotIn((path, name), seen)
                            seen.add((path, name))
                    incomplete = results.get("スキップ", []) + results.get("一部実施", [])
                    self.assertCountEqual(incomplete, results.get("Ubuntu合格", []), path)
                columns = WINDOWS if section == first else ALL
                self.assertEqual({k: counts[k] for k in columns}, summary["試験群"][group])
                self.assertIn(table_row(group, counts, columns), report)
                if section == first:
                    self.assertIn(table_row(group, counts), ledger)
                subtotal.update(counts)
            for key in ALL:
                self.assertEqual(subtotal[key], summary[key], (section, key))
            self.assertEqual(sum(subtotal[k] for k in WINDOWS), summary["対象"])
            if section == first:
                self.assertIn(table_row("当初の小計", subtotal), ledger)
                self.assertIn(table_row("合計", subtotal), report)
                self.assertEqual(subtotal["スキップ"] + len(data["一部実施の内訳"]["スキップ条件"]),
                                 data["スキップ記録"])
            else:
                self.assertIn(table_row("追加の小計", subtotal, ALL), report)
                ui = Counter(summary["試験群"]["Browser・Navi・画面連携の追加分"])
                self.assertIn(table_row("Browser・Navi・画面連携の追加分", ui), ledger)
                self.assertIn(table_row("試験環境の隔離と再発防止", subtotal - ui), ledger)
            overall.update(subtotal)
        self.assertEqual({"重複なしの対象": len(seen), "Windows合格": overall["合格"],
                          **{k: overall[k] for k in ALL[1:]}}, data["照合結果"])
        self.assertIn(table_row("合計", overall), ledger)
        self.assertIn(table_row("当初と追加の合計", overall, ALL), report)
        for text in (report, ledger, read(GUIDES / "_index.md")):
            self.assertIn(f"{len(seen):,}件", text)
            self.assertIn(f"{overall['合格']:,}件", text)
        print(f"重複なし {len(seen):,}件", {k: overall[k] for k in ALL})


if __name__ == "__main__":
    unittest.main()
