"""PieCar の固定側。署名アプリの翻訳結果を実行直前に制約と照合する。"""
from piecar_control import MAX_PWM_PERCENT, MAX_TURN_ANGLE
from piecar_lcd import valid_eyes
from piecar_devices import COMMANDS, PARTS, check_plan, observation, paused_read, remote_defaults, test_frame
from piecar_monitor import STANDBY
from robo_protocol import Fault, Operation, Robot, check

TIMING = {"syncMs": 150, "timeoutMs": 750, "validMs": 450}


def snapshot(session):
    return dict(observation(session.control, session.read_sensors()),
                停止理由=session.blocked or ("機器初期化失敗" if session.init_failed else ""),
                試用中=session.trial, 強制停止中=bool(session.robot and session.robot.locked),
                映像確認=session.fresh(), 毎秒枚数=session.fps, モード=session.mode,
                通信=getattr(session, "owner", None) or "Wi-Fi",
                オウム返し=session.audio.echo_state if session.audio else "未接続",
                出力上限=session.policy["pwm"] if session.policy else MAX_PWM_PERCENT,
                通知=session.policy["note"] if session.policy else "")


def clear_observations(session, names):
    """休止・再開・確定直後に、切り替え前の観測値を再利用させない。"""
    if "前方距離計" in names and session.sensors:
        session.sensors.reset_distance()
    if "車載カメラ" in names:
        session.invalidate_frames()


async def validate_translations(worker, *, only=None):
    """接続前に模擬入力を翻訳する。ここには車体、GPIO、動作実行用コールバックを渡さない。"""
    sample = dict(車輪指令=None, 出力率=0, 左輪出力率=0, 右輪出力率=0, 停止理由="", 距離=18.5, 経過時間=12, ライン="01-10",
                  試用中=True, 強制停止中=False, 映像確認=False, 毎秒枚数=worker.fps,
                  モード="mock", 通信="Wi-Fi", 出力上限=MAX_PWM_PERCENT, 通知="")
    sample.update(test_frame(sample))
    for device, commands in COMMANDS.items():
        if only is not None and device != only:
            continue
        for command, spec in commands.items():
            if spec["kind"] == "stop":
                continue  # 固定側の処理。更新アプリに停止を委ねない。
            if spec["kind"] == "read":
                value = await worker.translate(device, command, {}, sample)
                try:
                    check(value, spec["returns"])
                except Fault as exc:
                    raise ValueError("invalid device output") from exc
                if device == "マイク":
                    # 音声処理からフレームごとに翻訳プロセスを呼ばず、検証済みの設定を使う。
                    worker.microphone_spec = value
                continue
            if device == "車体" and command == "リモコン設定を反映":
                for params in (remote_defaults(), dict(remote_defaults(), 自律操縦=True, 顔追従=True)):
                    check_plan(device, command, params, await worker.translate(device, command, params, sample))
                continue
            if device == "スピーカー" and command == "試験再生":
                params = {"USB識別子": "1233:1719", "再生音量": 30}
                check_plan(device, command, params, await worker.translate(device, command, params, sample))
                continue
            if device == "液晶":
                for pair in ("通常", "➡ー"):
                    params = {"表情": pair}
                    check_plan(device, command, params, await worker.translate(device, command, params, sample))
                continue
            if (device, command) in (("スピーカー", "オウム返しを設定"), ("車体", "タイヤを設定")):
                for enabled in (True, False):
                    params = {"有効": enabled}
                    check_plan(device, command, params, await worker.translate(device, command, params, sample))
                continue
            if device == "スピーカー":
                params = {"音声番号": 1}
                plan = await worker.translate(device, command, params, sample)
                check_plan(device, command, params, plan)
                continue
            if device == "前方距離計":
                for angle in (-MAX_TURN_ANGLE, 0, 17, MAX_TURN_ANGLE):
                    params = {"角度": angle}
                    plan = await worker.translate(device, command, params, sample)
                    check_plan(device, command, params, plan)
                continue
            for left, right in ((1, 1), (-1, -1), (0, 1), (1, 0), (-1, 1), (1, -1),
                                (.2, .5), (.5, .45), (-.2, -.5)):
                params = {"左輪推力": left, "右輪推力": right, "操縦秒数": .5}
                plan = await worker.translate(device, command, params, sample)
                check_plan(device, command, params, plan)


def available_devices(session):
    bt = getattr(session, "owner", None) == "BT"
    audio = session.audio.devices if session.audio else {}
    return {key: ("ja", {cmd: spec for cmd, spec in commands.items() if not (bt and cmd == "再生")
                         and (cmd != "リモコン設定を反映" or session.faces is not None)})
            for key, commands in COMMANDS.items()
            if (key != "車載カメラ" or session.require_video or getattr(session, "owner", None) == "BT")
            and (key != "液晶" or session.lcd) and (key not in ("マイク", "スピーカー") or key in audio)}


def create_robot(session, ident, worker, *, modules=None, allow_updates=False, bt_camera=None):
    devices = available_devices(session)
    pilot = modules.pilot if modules and allow_updates else None
    if pilot:
        devices[pilot.device] = ("ja", pilot.commands)

    def sync(seen):
        if seen.keys() - {"車載カメラ"} or seen and (
                not session.require_video or seen["車載カメラ"] > 0xffffffff):
            raise Fault("INVALID_REQUEST", "処理済みの画像番号を確認してください")
        session.synchronize(ident, seen.get("車載カメラ", 0))

    def apply_settings(values):
        faces = session.faces
        before = faces.settings
        result = faces.configure(values)
        if before["画像認識"] != result["画像認識"]:
            session.history.event("車載カメラ", "顔追跡切替", 有効=result["画像認識"])
        if pilot and (before["切替番号"] != result["切替番号"] or
                      before["ジェスチャー操作"] != result["ジェスチャー操作"]):
            pilot.settings_changed(result)
        return result

    def stop(device):
        if device in (None, "液晶"):
            session.eyes = None
        stop_audio = device in (None, "スピーカー", "マイク")
        was_running = pilot and pilot.running and device != "スピーカー"
        if was_running:
            pilot.pause()
            # 操縦権を失った場合は、車輪と距離計のどちらの指令も残さない。
            device = None
        # モデル転送中や AI 指令待ちでも、強制停止後に解析を再開させない。
        if session.faces and (was_running or session.robot and session.robot.locked):
            apply_settings(dict(session.faces.settings, 自律操縦=False))
        if device in (None, "操縦部"):
            session.stop(ident)
        if device in (None, "前方距離計") and session.control.sonar:
            session.control.sonar.cancel()
        # 自律操縦の休止に伴う操縦停止では、独立した音声の選択を変更しない。
        if stop_audio and session.audio:
            session.audio.set_echo(False)
            if device != "マイク":
                session.audio.stop()

    async def translate(device, command, params):
        if pilot:
            if device == pilot.device:
                return pilot.status() if command == "状態を取得" else params
            if pilot.running and not pilot.issuing and device == "操縦部" and command == "操縦":
                raise Fault("PRECONDITION", "手動操縦の前に自律操縦を解除してください")
        if device in session.suspended:
            if command == PARTS.get(device):
                return paused_read(device, snapshot(session))
            raise Fault("PRECONDITION", "休止中の機器は start で再開してください")
        if device == "操縦部" and command == "操縦" and params["左輪推力"] == params["右輪推力"] == 0:
            raise Fault("INVALID_PARAMS", "両輪を止める場合は「停止」を使ってください")
        if device == "液晶" and command == "表情を設定" and params["表情"] != "通常" and not valid_eyes(params["表情"]):
            raise Fault("INVALID_PARAMS", "表情は左右の目を2文字で指定してください")
        if device == "車体" and command == "リモコン設定を反映":
            if (params["音声解析"] == "AI自律" and (params["顔追従"] or params["ジェスチャー操作"])
                    or params["音声解析"] == "オフ" and params["反復継続"]):
                raise Fault("INVALID_PARAMS", "音声解析と画像解析の組み合わせを確認してください")
        # 読み取りは掲示板のロックを得てから観測する。先読みして順序を逆にしない。
        sample = None if modules and COMMANDS[device][command]["kind"] == "read" else snapshot(session)
        return await worker.translate(device, command, params, sample)

    def apply(device, command, params, plan):
        if session.id != ident:
            raise ValueError("expired controller")
        if pilot and device == pilot.device:
            return pilot.accept(params)
        if device in session.suspended:
            raise Fault("PRECONDITION", "休止中の機器は start で再開してください")
        if device == "車体" and command == "リモコン設定を反映":
            if not session.faces or params["自律操縦"] and ("車載カメラ" in session.suspended or
                    not session.video_attached or session.trial or session.init_failed):
                raise Fault("PRECONDITION", "車載カメラと接続を確認してください")
            return apply_settings(check_plan(device, command, params, plan))
        if device == "車体" and command == "タイヤを設定":
            enabled = check_plan(device, command, params, plan)
            session.control.set_wheels(enabled)
            return {"有効": enabled}
        if device == "液晶" and command == "表情を設定":
            pair = check_plan(device, command, params, plan)
            session.eyes = None if pair == "通常" else pair
            return {"表情": pair}
        if device == "スピーカー" and command == "試験再生":
            target = check_plan(device, command, params, plan)
            if (session.trial or session.init_failed or session.control.direction is not None
                    or not session.audio or not session.audio.speaker_test(*target)):
                raise Fault("PRECONDITION", "停止して試験対象の USB スピーカーを確認してください")
            return Operation(session.audio.stop, session.audio.poll)
        if device == "スピーカー" and command == "オウム返しを設定":
            enabled = check_plan(device, command, params, plan)
            if (not session.audio or enabled and (session.trial or session.init_failed)
                    or not session.audio.set_echo(enabled)):
                raise Fault("PRECONDITION", "車載マイクとスピーカーを確認してください")
            return {"有効": enabled}
        if device == "スピーカー":
            number = check_plan(device, command, params, plan)
            if session.trial or session.init_failed or not session.audio or not session.audio.request(number):
                raise Fault("PRECONDITION", "音声接続と音声番号を確認してください")
            return Operation(session.audio.stop, session.audio.poll)
        sonar = session.control.sonar
        if device == "前方距離計":
            angle = check_plan(device, command, params, plan)
            if (not sonar or session.trial or session.init_failed or session.control.direction is not None
                    or sonar.moving or session.require_video and not session.shown):
                raise Fault("PRECONDITION", "車体を停止し、接続と映像を確認してください")
            if sonar.angle is None and angle:
                raise Fault("PRECONDITION", "センサーを0度に戻してください")
            if modules:
                modules.board.clear()
            sonar.start(angle)
            if session.audio:
                session.audio.motion_started()
            session.history.event(device, command, 角度=angle)
            return Operation(sonar.cancel, sonar.poll)
        thrust, seconds, limit = check_plan(device, command, params, plan)
        if not session.control.can_steer:
            raise Fault("PRECONDITION", "センサーを0度に戻してから操縦してください")
        # 形式と微速上限は Control が操縦開始時と走行中に同じ観測で判定する。
        if not session.drive(ident, thrust, seconds, limit=limit):
            raise Fault("PRECONDITION", "映像・測定値・休止時間・車体の制限を確認してください")
        if session.audio and (session.control.output_live or sonar and sonar.moving):
            session.audio.motion_started()
        if modules and sonar and sonar.following:
            modules.board.clear()
        control = session.control

        def halt():
            control.halt(session.clock())

        def poll():
            if session.blocked == "操縦期限切れ":
                return None  # 共通側でも同じ期限を監視し expired を返す。
            if session.blocked:
                return "車体の保護停止"
            if control.direction is None:
                return {}
            return None

        def renew():
            if not session.renew(ident):
                raise Fault("PRECONDITION", "操縦を継続できません")

        return Operation(halt, poll, renew, lambda: control.until)

    resets = {"操縦部": session.reset_wheels}
    if session.require_video:
        resets["車載カメラ"] = session.restart_camera
    elif bt_camera:
        resets["車載カメラ"] = bt_camera
    if session.sensors:
        resets["前方距離計"] = session.sensors.reset_distance
        resets["床面センサー"] = session.reset_line_sensor
    if session.lcd:
        resets["液晶"] = session.reset_lcd
    if "マイク" in devices:
        resets["マイク"] = session.audio.reconfigure.set
    if "スピーカー" in devices:
        resets["スピーカー"] = session.audio.stop

    def initialize(names):
        if session.trial:
            raise Fault("PRECONDITION", "車体アプリの試用中は初期化できません")
        if session.suspended.intersection(names):
            raise Fault("PRECONDITION", "休止中の機器は start で再開してください")
        session.history.event("車体", "機器初期化", 機器=list(names))
        session.invalidate_frames()
        if modules:
            modules.board.clear()
        results = {}
        for name in names:
            try:
                resets[name]()
                results[name] = dict(result="OK", message="")
            except Exception:
                session.init_failed = True
                results[name] = dict(result="NG", message="機器を初期化できません")
        return dict(devices=results)

    initializers = {name: (lambda name=name: initialize((name,))) for name in resets}
    def initialize_body():
        # BT のマイクをオフにしたままでも他の部品を初期化できる。
        if getattr(session, "owner", None) == "BT" and "マイク" in session.suspended:
            return initialize(tuple(k for k in resets if k != "マイク"))
        return initialize(resets)

    initializers["車体"] = initialize_body

    def lifecycle(device, starting):
        if session.id != ident:
            raise ValueError("expired controller")
        # 共通側が全動作を停止してから呼ぶ。再開では過去の操縦指令を復元しない。
        if pilot and device == pilot.device:
            if starting:
                pilot.resume()
            else:
                pilot.pause()
            return dict(devices={device: dict(result="OK", message="")})
        # 車体全体の start で自律操縦を再開しない。
        names = tuple(k for k in devices if k != "車体" and k in COMMANDS) if device == "車体" else (device,)
        changed = {key for key in names if (key in session.suspended) == starting}
        if not starting:
            session.suspended.update(changed)
        if changed and modules:
            modules.board.clear()
        clear_observations(session, changed)
        if starting:
            session.suspended.difference_update(changed)
        elif "車載カメラ" in changed:
            if session.faces:
                apply_settings(dict(session.faces.settings, 自律操縦=False))
            if session.require_video:
                session.restart_camera()
            elif bt_camera:
                bt_camera()
        if "液晶" in changed and not starting:
            session.eyes = None
            session.lcd.submit(STANDBY)
        if "マイク" in changed:
            session.audio.switch_microphone()
        if changed:
            session.history.event(device, "稼働開始" if starting else "休止", 機器=sorted(changed))
        return dict(devices={name: dict(result="OK", message="") for name in names})

    handlers = {name: (lambda starting, name=name: lifecycle(name, starting)) for name in devices}

    return Robot("PieCar Wi-Fi", devices, translate=translate, apply=apply, sync=sync,
                 stop=stop, timing=TIMING, clock=session.clock, initializers=initializers, lifecycle=handlers,
                 modules=modules, allow_updates=allow_updates,
                 logs=session.history.reader(compact=getattr(session, "owner", None) == "BT"))
