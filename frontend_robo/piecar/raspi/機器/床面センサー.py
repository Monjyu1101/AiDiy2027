"""本体の左から、白は 0、黒は 1、欠測は None。"""


def 床面センサー(命令, 引数, 観測):
    return {"ライン": [None if 点 == "-" else int(点) for 点 in 観測["ライン"]]}
