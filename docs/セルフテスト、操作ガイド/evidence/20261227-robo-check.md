# 2026-12-27　Robo 3機種の確認（JST）

対象は公開 main の [`785ff22`](https://github.com/Monjyu1101/AiDiy2027/commit/785ff2298c7a54c5da256114015a5d87b62d183e)。Linux のクラウドで、機器をつながずに確認した。プログラムの実装・配布物・Windows・実機は変更していない。

| 確認 | 結果 |
| --- | --- |
| `frontend_robo/_setup.py --auto` と各ランチャーの `--check` | Tiny:bit、PieCar、esp32dsp とも成功。Electron 44.13.3。 |
| Node.js 24 の共通・各機種テスト | 259件合格 |
| Python 3.13：Robo 共通 | 72件合格、4件スキップ（PieCar製品写真のセットアップ後） |
| Python 3.13：PieCar | 222件合格、1件スキップ。SD更新・接続・停止は試験用ファイルと模擬入出力。 |
| Python 3.13：esp32dsp | 30件合格、1件スキップ、1件は C++ テストのコンパイルで停止。 |
| Wi-Fi Direct の PowerShell 補助処理 | Windows API を模擬したペアリング試験に合格。Windows の実接続は未試験。 |

esp32dsp の [描画テスト](../../../frontend_robo/esp32dsp/checks/progressive.cpp#L28) は、符号の有無が異なる整数の比較が GCC の `-Werror=sign-compare` にかかった。診断のためこの警告だけをエラー扱いから外して単独で再試験すると、段階表示の検証は合格した。標準テストの設定は変更していない。

Windows の実接続、統合版 PieCar の更新後の Bluetooth 接続維持、ESP32 のペアリングと液晶への表示はこの試験の対象外。[PieCar の実機記録](../../../frontend_robo/piecar/aidiy_piecar/実機テスト再開.md) と [ESP32 の接続確認](../../../frontend_robo/esp32dsp/1_デモ_bluetooth/README.md) を参照。
