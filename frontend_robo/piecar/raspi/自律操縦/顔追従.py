"""標準の自律操縦モジュール。入力は今回の観測、出力は表示と最大一件の共通命令。"""

目標距離 = 60
停止距離 = 目標距離 + 5


def 待機(表示):
    return {"表示": 表示, "要求": None}


def 要求(表示, 機器, 命令, **引数):
    return {"表示": 表示, "要求": {"device": 機器, "command": 命令, "params": 引数}}


def 左右(顔):
    中心 = 顔["x"] + 顔["w"] / 2
    return -1 if 中心 < .4 else 1 if 中心 > .6 else 0


def 近い顔(前, 今):
    return (前 and 左右(前) == 左右(今)
            and abs(前["x"]+前["w"]/2-今["x"]-今["w"]/2) < .16
            and abs(前["y"]+前["h"]/2-今["y"]-今["h"]/2) < .18)


class 顔追従:
    def __init__(self):
        self.初回 = True
        self.次回 = 0
        self.戻す時刻 = None
        self.測距中 = False
        self.最後の側 = -1
        self.合図 = None
        self.合図時刻 = self.合図回数 = self.無印回数 = self.保留期限 = 0
        self.実行済み = False
        self.探索初期化()

    def 探索初期化(self):
        self.直前 = self.見失い = None
        self.連続 = self.探索 = self.巡回 = 0

    def 指差し(self, 方向, 今):
        # 未解析の画像は合図の解除に使わない。指を下ろすまで同じ合図を繰り返さない。
        if 方向 == "なし":
            self.合図回数 = 0
            self.無印回数 += 1
            if self.無印回数 >= 3 and 今-self.合図時刻 >= 450:
                self.実行済み = False
        elif 方向 != "未取得":
            self.合図回数 = self.合図回数+1 if 方向 == self.合図 and 今-self.合図時刻 <= 500 else 1
            self.合図, self.合図時刻, self.無印回数 = 方向, 今, 0
            self.保留期限 = max(self.保留期限, 今+650)
        else:
            self.合図回数 = self.無印回数 = 0

    def 測距(self, 角度):
        self.測距中 = True
        self.戻す時刻 = None
        self.探索初期化()
        表示 = "距離計を正面へ" if not 角度 else "左を測距中" if 角度 < 0 else "右を測距中"
        return 要求(表示, "前方距離計", "角度を指定", 角度=角度)

    def 操縦(self, 表示, 左, 右, 秒):
        self.次回 = self.今 + round(秒*1000) + 480
        return 要求(表示, "操縦部", "操縦", 左輪推力=左, 右輪推力=右, 操縦秒数=秒)

    def __call__(self, 観測):
        板 = 観測["掲示板"]
        画像, 前 = 板["車載カメラ"], 板["前方距離計"]
        今 = self.今 = 観測["時刻ms"]
        顔, 距離, 角度 = 画像["顔"], 前["距離"], 前["角度"]
        力 = min(.30, 観測["推力上限"])
        if 画像["ジェスチャー操作"]:
            self.指差し(画像["指差し"], 今)
        else:
            self.合図回数 = self.保留期限 = 0
            self.実行済み = False
        if not 画像["顔追従"] and not 画像["ジェスチャー操作"]:
            self.探索初期化()
            return 待機("顔追従・ジェスチャー操作オフ")
        if 板["操縦部"]["方向"] != "停止" or 前["角度変更中"]:
            return 待機("動作完了待ち")
        初回, self.初回 = self.初回, False
        if 角度 != 0:
            if 初回 or 角度 is None:
                return self.測距(0)
            if self.戻す時刻 is None:
                self.測距中 = True
                self.戻す時刻 = 今+2000
            if 今 >= self.戻す時刻:
                return self.測距(0)
            return 待機("左を測距中" if 角度 < 0 else "右を測距中")
        if (距離 is None or 前["経過時間"] is None or 前["経過時間"] > 500 or 前["近接"]
                or 距離 < 25 or 板["床面センサー"]["ライン"] != [0]*5):
            return 待機("正面の測定を確認中")
        if self.測距中:
            self.測距中 = False
            self.戻す時刻 = None
            self.探索初期化()
            return 待機("正面の測定完了")
        if self.実行済み or 今 < self.保留期限:
            self.探索初期化()
            if self.実行済み or self.合図回数 < 3 or 今-self.合図時刻 > 350 or 今 < self.次回:
                return 待機("指差し確認中・停止")
            self.実行済み, self.保留期限 = True, 今+2000
            if self.合図 in ("左", "右"):
                return self.測距(-15 if self.合図 == "左" else 15)
            if self.合図 == "下" and 距離 <= 停止距離:
                return 待機("目標距離で停止")
            微速 = min(.05, 力) * (-1 if self.合図 == "上" else 1)
            return self.操縦("指差し・微速後退" if 微速 < 0 else "指差し・微速前進", 微速, 微速, .1)
        if not 画像["顔追従"]:
            self.探索初期化()
            return 待機("指差し待ち")
        if 顔:
            self.見失い = None
            self.探索 = self.巡回 = 0
            方向 = 左右(顔)
            if 方向:
                self.最後の側 = 方向
            self.連続 = self.連続+1 if 近い顔(self.直前, 顔) else 1
            self.直前 = 顔
            if self.連続 < 2:
                return 待機("顔を確認中")
            if 今 < self.次回:
                return 待機("向きと距離を確認中")
            if 方向:
                return self.操縦("左へ旋回" if 方向 < 0 else "右へ旋回", 力*方向, -力*方向, .1)
            if 距離 <= 停止距離:
                return 待機("目標距離で停止")
            return self.操縦("顔に接近中", 力, 力, .16 if 距離 > 90 else .1)
        self.直前 = None
        if self.見失い is None:
            self.見失い, self.連続 = 今, 0
        self.連続 += 1
        if 今-self.見失い < 1200 or self.連続 < 3:
            return 待機("顔を探索・一時停止")
        if 今 < self.次回:
            return 待機("左右を探索中" if self.探索 < 8 else "低速巡回中")
        if self.探索 < 8:
            方向 = self.最後の側 * (1 if self.探索 < 2 or self.探索 >= 6 else -1)
            self.探索 += 1
            return self.操縦("左を探索" if 方向 < 0 else "右を探索", 力*方向, -力*方向, .12)
        手順 = self.巡回
        self.巡回 += 1
        if 距離 <= 停止距離 or 手順 % 5 == 4:
            方向 = -1 if 手順//5 % 2 else 1
            return self.操縦("巡回・左へ旋回" if 方向 < 0 else "巡回・右へ旋回", 力*方向, -力*方向, .13)
        return self.操縦("巡回・低速前進", 力, 力, .12)


def 操縦を開始():
    return 顔追従()
