# aidiy_piecar_direct（実験的機能）

- 本体は既存Bluetooth版と分離する。Wi-Fi Direct（P2P）のみに接続し、普通のAP・会場Wi-Fiへの接続や自動フォールバックは入れない。
- Pi側は共通の `../piecar/raspi` の車体制御・センサー停止を再利用する。起動・切断・再接続で自動走行させない。車体の試験はまず模擬、次に車輪を浮かせた実機で行う。
- PCは Windows の Wi-Fi Direct セッションから得た両端IPで接続する。操作と映像を別のTLS接続にし、証明書検証を無効化しない。
- Wi-Fi Directの有効化・ペアリング実機結果と、TCP/TLS模擬試験を区別して記録する。運用は [README](./README.md)。

独立した `_setup.py`、`_build.py`、`_cleanup.py` を使用。専用環境は `piecar_direct/.piecar/` で、起動用は `~/.aidiy/bin/piecar_direct/piecar_direct.img`。別版の環境や配布物を削除しない。

Pi側の日常起動は `raspi/start-direct.py`。専用P2Pグループの成立を待ち、IP/DHCPとアプリを一緒に起動し、グループ消失でアプリを先に止める。初回の「接続」からWindows標準のペアリングを依頼する。登録済みの機器は再利用し、Windowsの承認・固定証明書・トークンは維持する。接続のリトライはネットワーク準備中のエラーに限る。通常LANに切り替えない。
