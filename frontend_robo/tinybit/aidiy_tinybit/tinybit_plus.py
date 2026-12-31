"""Windows 版 Tiny:bit Plus の日本語ガイドと micro:bit V2 書き込みツール。"""
import argparse
import ctypes
import hashlib
import json
import os
import platform
import re
import threading
import time
import webbrowser
from dataclasses import dataclass
from pathlib import Path
from queue import Queue

基点 = Path(__file__).resolve().parent
資料 = 基点.parent


@dataclass(frozen=True)
class プログラム:
    名称: str
    原本: Path
    sha256: str | Path
    確認方法: str

    def 読み込む(self):
        内容 = self.原本.read_bytes()
        照合値 = self.sha256.read_text(encoding="utf-8").strip() if isinstance(self.sha256, Path) else self.sha256
        if hashlib.sha256(内容).hexdigest() != 照合値:
            raise ValueError(f"{self.原本.name} が登録済みのファイルと一致しません。原本を確認してください。")
        return 内容


候補 = (
    プログラム(
        "リモコン複合版 TB9（男性音声・自動顔追跡・前進速度設定・センサー減速）",
        基点 / "firmware" / "tinybit-plus-ble.hex",
        基点 / "firmware" / "tinybit-plus-ble.sha256",
        "電源投入・リセット時は距離や黒線に関係なく左右に回転します。両輪を浮かせてください。起動時に A を押し続けるとライトと回転を省略できます。起動音は鳴ります。通常起動後は Wi-Fi 映像を受信すると自動で顔を追います。Bluetooth 接続時は約 5 秒の無操作で追跡します。手動操縦中は前方 20 cm 以内・黒線検出・測距不可でも、指示した向きのまま微速 5％以下に抑えます。顔追跡では黒線・接近で短く後退します。2 cm は公称測定範囲外です。本体 A で停止します。"
    ),
    プログラム(
        "Bluetooth 版（スマホで操作）",
        資料 / "1_デモ_bluetooth" / "microbit-Bluetooth-Control_with_UltrasonicV2.hex",
        "bae5ca0dfce3364835a6b96f5fa4357d6b24270c43858ca2ed7e5a3d5f9399dd",
        "スマホの Mbit で接続し、ライトの色を変更できるか確認してください。",
    ),
    プログラム(
        "Wi-Fi カメラ版（直接接続）",
        資料 / "2_デモ_camera" / "microbit-wifi_tinybit_AP.hex",
        "46eb58fdb9ec722b84e55d7799023c73be577beb9328c406e91cd4cd1d24c3c3",
        "カメラを接続し、本体の IP アドレス表示と YahboomCam の映像を確認してください。",
    ),
)


def ガイドを開く():
    return webbrowser.open((資料 / "_index.html").as_uri())


def 対象ドライブ():
    """Windows のリムーバブルドライブから通常起動中の MICROBIT だけを探す。"""
    if os.name != "nt":
        raise ValueError("自動書き込みは Windows 用です。ほかの環境ではガイドの USB 転送手順をお使いください。")
    api = ctypes.windll.kernel32
    mask = api.GetLogicalDrives()
    for i in range(26):
        if not mask & (1 << i):
            continue
        root = f"{chr(65 + i)}:\\"
        if api.GetDriveTypeW(root) != 2:  # DRIVE_REMOVABLE
            continue
        label = ctypes.create_unicode_buffer(261)
        if api.GetVolumeInformationW(root, label, len(label), None, None, None, None, 0):
            if label.value.upper() == "MICROBIT":
                yield Path(root)


def 本体番号(ドライブ):
    # 通常起動の DAPLink に限定する。Unique ID の先頭 4 桁が機種を表す。
    情報 = (ドライブ / "DETAILS.TXT").read_text(encoding="utf-8-sig", errors="replace")
    一致 = re.search(r"^Unique ID:\s*([0-9a-f]{8,})\s*$", 情報, re.I | re.M)
    if not 一致 or "daplink" not in 情報.lower() or re.search(r"Daplink Mode:\s*Bootloader", 情報, re.I):
        raise ValueError("本体の情報を確認できません。通常の USB 接続でやり直してください。")
    return 一致[1].lower()


def 検出(未接続可=False):
    一覧 = list(対象ドライブ())
    if not 一覧:
        if 未接続可:
            return None
        raise ValueError("MICROBIT が見つかりません。データ通信対応の USB ケーブルを micro:bit 本体に接続してください。")
    if len(一覧) > 1:
        raise ValueError("複数の MICROBIT が接続されています。書き込む 1 台だけを接続してください。")
    ドライブ = 一覧[0]
    番号 = 本体番号(ドライブ)
    if 番号[:4] not in {"9903", "9904", "9905", "9906"}:
        raise ValueError(f"機種番号 {番号[:4]} を micro:bit V2 と確認できないため、書き込みません。")
    return ドライブ, 番号


def 転送を確認(対象, 期限秒=45):
    # DAPLink は書き込み後にドライブを再接続する。再接続を観測できないときは断定しない。
    ドライブ, 番号 = 対象
    切断済み = False
    期限 = time.monotonic() + 期限秒
    while time.monotonic() < 期限:
        time.sleep(0.4)
        if ドライブ not in 対象ドライブ():
            切断済み = True
            continue
        try:
            現在 = 本体番号(ドライブ)
            エラー = next((名 for 名 in ("FAIL.TXT", "ASSERT.TXT") if (ドライブ / 名).is_file()), None)
        except (OSError, ValueError):
            continue
        if 番号 != 現在:
            raise ValueError("別の本体に切り替わったため、転送結果を確認できません。")
        if エラー:
            raise ValueError(f"本体がエラーを報告しました。{ドライブ / エラー} の内容を確認してください。")
        if 切断済み:
            return True
    return False


def 書き込む(選択, 対象):
    内容 = 選択.読み込む()
    if 検出() != 対象:
        raise ValueError("確認した本体と接続先が異なります。もう一度選択してください。")
    # DAPLink 用の短いファイル名。既存ファイルを削除・上書きしない。
    with (対象[0] / "TINYBIT.HEX").open("xb") as 出力:
        if 出力.write(内容) != len(内容):
            raise OSError("ファイルを最後まで転送できませんでした。")
    return 転送を確認(対象)


def 環境確認():
    """起動時は読み取りだけ行う。USB の応答が遅くても PC 側の結果を先に返す。"""
    try:
        import tkinter
        tk = str(tkinter.TkVersion)
    except (ImportError, OSError):
        tk = None
    try:
        候補[0].読み込む()
        複合版 = True
    except (ValueError, OSError):
        複合版 = False
    print(json.dumps({"Python": platform.python_version(), "Tk": tk, "複合版": 複合版}), flush=True)
    try:
        対象 = 検出(未接続可=True)
        usb = "micro:bit V2（" + 対象[0].drive + "）" if 対象 else "未接続"
    except ValueError as 例外:
        usb = str(例外)
    except OSError:
        usb = "本体の情報を読み取れません"
    print(json.dumps({"USB": usb}))


def 画面(リモコンから=False):
    import tkinter as tk
    from tkinter import ttk, messagebox

    窓 = tk.Tk()
    窓.title("Tiny:bit Plus ｜ プログラム転送" if リモコンから else "Tiny:bit Plus ｜ micro:bit V2")
    窓.resizable(False, False)
    枠 = ttk.Frame(窓, padding=24)
    枠.pack()
    ttk.Label(枠, text="Tiny:bit Plus", font=("Yu Gothic UI", 20, "bold"), foreground="#164da3").pack(anchor="w")
    ttk.Label(枠, text="micro:bit V2 本体を USB で接続し、書き込む用途を選びます。", padding=(0, 6, 0, 12)).pack(anchor="w")
    状態 = tk.StringVar(value="書き込み前に、接続先と上書きの確認画面が出ます。")
    結果 = Queue()
    ボタン一覧 = []

    def 接続確認():
        try:
            ドライブ, 番号 = 検出()
            状態.set(f"接続を確認しました。{ドライブ} MICROBIT（機種番号 {番号[:4]}）")
        except (ValueError, OSError) as 例外:
            状態.set("未確認です。日本語ガイドの「05 USB の確認」をご覧ください。")
            messagebox.showwarning("接続を確認できません", str(例外))

    def 実行(選択, 対象):
        try:
            結果.put(書き込む(選択, 対象))
        except Exception as 例外:
            結果.put(例外)

    def 結果表示(選択):
        if 結果.empty():
            窓.after(150, 結果表示, 選択)
            return
        返答 = 結果.get()
        窓.protocol("WM_DELETE_WINDOW", 窓.destroy)
        for ボタン in ボタン一覧:
            ボタン.config(state="normal")
        if isinstance(返答, Exception):
            状態.set("書き込み結果を確認してください。")
            messagebox.showerror("書き込みを中断しました", str(返答))
        elif 返答:
            状態.set("転送後、本体の再接続を確認しました。")
            messagebox.showinfo("転送しました", 選択.確認方法)
        else:
            状態.set("転送後の再接続を確認できませんでした。")
            messagebox.showwarning("結果の確認が必要です", "本体の点滅が終わるまで抜かずに待ち、MICROBIT 内の FAIL.TXT の有無を確認してください。\n\n" + 選択.確認方法)

    def 確認(選択):
        try:
            対象 = 検出()
        except (OSError, ValueError) as 例外:
            messagebox.showwarning("接続先を確認してください", str(例外))
            return
        説明 = (f"{選択.名称}\n{選択.原本.name}\n\n"
              f"書き込み先　{対象[0]} MICROBIT（機種番号 {対象[1][:4]}）\n\n"
              "現在のプログラムは上書きされます。\n車輪を浮かせてください。書き込みますか？")
        if 選択 == 候補[0]:
            説明 = "注意　書き込み直後と毎回の起動時に車輪が動きます。\n車体の電源を切り、両輪を浮かせてください。\n\n" + 説明
        if not messagebox.askyesno("書き込みの確認", 説明, default="no"):
            状態.set("キャンセルしました。書き込みは行っていません。")
            return
        for ボタン in ボタン一覧:
            ボタン.config(state="disabled")
        窓.protocol("WM_DELETE_WINDOW", lambda: 窓.bell())
        状態.set("転送と再接続を確認中です。USB を抜かないでください。")
        threading.Thread(target=実行, args=(選択, 対象)).start()
        窓.after(150, 結果表示, 選択)

    接続ボタン = ttk.Button(枠, text="接続を確認する（書き込みなし）", padding=8, command=接続確認)
    接続ボタン.pack(fill="x", pady=4)
    ボタン一覧.append(接続ボタン)
    for 選択 in 候補:
        ボタン = ttk.Button(枠, text=選択.名称 + " を書き込む", padding=10, command=lambda 項目=選択: 確認(項目))
        ボタン.pack(fill="x", pady=4)
        ボタン一覧.append(ボタン)
    ttk.Label(枠, textvariable=状態, foreground="#41556a", padding=(0, 12)).pack(anchor="w")
    ttk.Separator(枠).pack(fill="x", pady=6)
    def リモコン起動():
        try:
            os.startfile(基点 / "リモコン起動.cmd")
        except OSError as 例外:
            messagebox.showerror("リモコンを開けません", str(例外))

    if リモコンから:
        起動ボタン = ttk.Button(枠, text="閉じてリモコンに戻る", padding=7, command=窓.destroy)
    else:
        起動ボタン = ttk.Button(枠, text="パソコンのリモコンを開く", padding=7, command=リモコン起動)
    起動ボタン.pack(fill="x", pady=4)
    ボタン一覧.append(起動ボタン)
    ttk.Button(枠, text="日本語ガイドを開く", padding=7, command=ガイドを開く).pack(fill="x", pady=4)
    窓.mainloop()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--guide", action="store_true", help="日本語ガイドを開く")
    group.add_argument("--remote", action="store_true", help="リモコンから USB 書き込み画面を開く")
    group.add_argument("--environment", action="store_true", help="PC 環境と USB を確認する（書き込みなし）")
    group.add_argument("--check", action="store_true", help="ファイルと接続を確認する（書き込みなし）")
    args = parser.parse_args()
    if args.guide:
        return 0 if ガイドを開く() else 1
    if args.environment:
        環境確認()
        return 0
    if args.check:
        try:
            for 選択 in 候補:
                選択.読み込む()
                print(選択.名称, "照合済み")
            ドライブ, 番号 = 検出()
            print(f"micro:bit V2（{番号[:4]}）を {ドライブ} に検出しました。")
        except (ValueError, OSError) as 例外:
            print(例外)
            return 1
    else:
        画面(リモコンから=args.remote)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
