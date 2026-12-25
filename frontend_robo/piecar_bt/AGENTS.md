# PieCar Bluetooth版の作業方針

- 入口は [README.md](./README.md)。共通部品とメーカー資料は [piecar](../piecar/README.md) を参照します。
- PCは共通Electronの `../desktop`、Bluetooth固有の処理は `aidiy_piecar_bt/remote`。Pi側のBLE起動入口は `aidiy_piecar_bt/raspi/piecar_ble.py` です。
- `sd/`、`_build.py`、`_build_sd.py` はBluetooth版専用です。配布物には必要な共通車体モジュールも同梱し、FAT32配布データとOS入り起動イメージを区別します。
- 起動用は `~/.aidiy/bin/piecar_bt/piecar_bt.img`。生成物はGitに入れません。模擬・実機の結果は区別し、車両ブート時に少し車輪が動くことを案内します。接続時の超音波センサーの左・右・中央は Wi-Fi 版と共通です。

独立した `_setup.py`、`_build.py`、`_cleanup.py` を使用。専用環境は `piecar_bt/.piecar/` で、別版の環境や配布物を削除しない。
