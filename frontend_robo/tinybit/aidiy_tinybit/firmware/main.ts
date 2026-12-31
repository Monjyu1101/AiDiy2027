// Tiny:bit Plus / micro:bit V2。カメラの受信線から操縦指令は読み取らない。
// 起動と直近の接続初期化を優先し、最大 16 件を返す。UART は区切りを含め最大 20 バイト。
// 記録はイベント番号・起動ミリ秒・時刻のみ。受信文字列や音声本文は残さない。
let historyCodes: number[] = []
let historyUptime: number[] = []
let historyMillis: number[] = []
let historyZones: number[] = []
let historyWrite = 0
let historySession = -1
let historyPages: string[] = []
let historyTicket = ""
let historyNext = 0
let historyEpoch = 0
let historyOffset = 0
let historyBase = 0

function historyHex(value: number, digits: number) {
    let out = ""
    for (let i = 0; i < digits; i++) {
        out = "0123456789ABCDEF".charAt(value % 16) + out
        value = Math.floor(value / 16)
    }
    return out
}

// 操縦中は数値だけを記録し、文字列化は停止中のページ取得時に行う。
function historyEvent(code: number) {
    let at = input.runningTime()
    if (code == 3) {
        historySession = historyWrite
    } else if (historyWrite == historySession) {
        // 一周したら直近の接続行だけを退避。操縦中に文字列を生成しない。
        historySession = 16
        historyCodes[16] = historyCodes[historyWrite]
        historyUptime[16] = historyUptime[historyWrite]
        historyMillis[16] = historyMillis[historyWrite]
        historyZones[16] = historyZones[historyWrite]
    }
    historyCodes[historyWrite] = code
    historyUptime[historyWrite] = at
    historyMillis[historyWrite] = historyEpoch ? historyEpoch + (at - historyBase) : 0
    historyZones[historyWrite] = historyOffset
    historyWrite = historyWrite == 15 ? 1 : historyWrite + 1
}

function historyRow(i: number) {
    let ms = historyMillis[i]
    let stamp = "00000000000000"
    if (ms > 0 && ms < 4294967296000) {
        stamp = historyHex(Math.floor(ms / 1000), 8) + historyHex(ms % 1000, 3) + historyHex(historyZones[i] + 1024, 3)
    }
    return historyHex(historyCodes[i], 2) + historyHex(historyUptime[i], 8) + stamp
}

// PieCar と同じ接続ヘッダー。接続時だけ PC 時刻を取り込み、既存の日時は上書きしない。
function historyClock(msg: string) {
    if (msg.length != 18 || (msg.charAt(14) != "+" && msg.charAt(14) != "-")) return false
    let ms = valueOfDigits(msg, 1, 13, 10)
    let offset = valueOfDigits(msg, 15, 3, 10)
    if (ms < 1000000000000 || ms >= 4102444800000 || offset < 0 || offset > (msg.charAt(14) == "-" ? 720 : 840)) return false
    historyEpoch = ms
    historyOffset = msg.charAt(14) == "-" ? -offset : offset
    historyBase = input.runningTime()
    for (let i = 0; i < historyCodes.length; i++) {
        if (!historyMillis[i]) {
            historyCodes[i] = historyCodes[i] | 128
            historyMillis[i] = historyEpoch + (historyUptime[i] - historyBase)
            historyZones[i] = historyOffset
        }
    }
    return true
}

function historyRequest(msg: string) {
    if (msg.length != 9 || msg.substr(0, 4) != "LOG," || msg.charAt(6) != "," || valueOfDigits(msg, 4, 2, 10) < 1) return
    let ticket = msg.substr(4, 2)
    let page = valueOfDigits(msg, 7, 2, 10)
    let id = ticket + msg.substr(7, 2)
    if (moving || edgeStage || holding || chunks || stopStatus != 0 || page < 1 || page > 16) {
        bluetooth.uartWriteString("E" + id + "#")
        return
    }
    if (page == 1) {
        // 停止中だけ取得する。閲覧中に顔追跡を自動で開始しない。
        cancelTracking()
        historyTicket = ticket
        historyNext = 1
        historyPages = [historyRow(0)]
        if (historySession == 16) historyPages.push(historyRow(16))
        let count = Math.min(16, historyCodes.length)
        for (let i = historyPages.length; i < count; i++) {
            let index = historyCodes.length < 16 ? i : 1 + (historyWrite + i - 2) % 15
            historyPages.push(historyRow(index))
        }
    }
    if (ticket != historyTicket || page != historyNext || page > historyPages.length) {
        bluetooth.uartWriteString("E" + id + "#")
        return
    }
    let entry = historyPages[page - 1]
    historyNext = page == historyPages.length ? 0 : page + 1
    bluetooth.uartWriteString("LOG" + id + historyHex(historyNext, 2) + entry.substr(0, 10) + "#")
    bluetooth.uartWriteString("D" + id + entry.substr(10) + "#")
}

historyEvent(1)

let linkUp = false
let sessionOpen = false
let lastContact = 0
let retryOff = 0
let lastOff = 0
let armed = false
let moving = false
let lastDrive = 0
let holding = false
let holdAt = 0
let stoppedAt = -150
// 方向の順番はマトリックスの arrows と共通。SL/SR は左右輪を逆向きに回す。
let driveDirections = ["F", "B", "L", "R", "SL", "SR"]
let awaitingVersion = false
let manualDir = ""
let manualPower = 0
let manualRight = 0
let manualLeft = 0
let crawlPercent = 5
let motorStartPercent = 30
let motorStartMs = 100
let manualStarting = false
let crawlDistanceCm = 20
let motorCount = 0
let driveStatus = 0
let stopStatus = 0
let reportMotor = false
let wheelsEnabled = true
let driveEnabled = false
let offlineAt = -1200
let faceEnabled = false
let resumeAfterClose = false
let lastCommand = 0
let lastTrackingReport = -1
let tracking = false
let autoTurning = false
let wifiSent = false
let faceMode = false
let cameraReadyAt = 8000
let boxData = ""
let boxStart = 0
let lastBox = -1000
let boxSide = 0
let sampleAt = -1
let corrections = 0
let guardForward = false
let lineLeft = -1
let lineRight = -1
let lineAt = -1000
let edgeStage = 0
let edgeAt = -3000
let edgeReport = false
let backedAway = false
let nearLimitCm = 2
let distanceCm = -1
let distance100 = 0
let distanceAt = -1000
let distanceNear = false
let distanceSlow = false
let nearLatched = false
let nearEvent = false
let startupStep = 0
let startupNext = 0

// 表示はモーターとは別の短い周期で更新する。スクロールや音の終了を待たない。
let pixels = pins.createBuffer(6)
let lastLeft = -1
let lastRight = -1
let lastFace = -1
// 実機は進行方向を向いて先頭の LED が右側。K1 が補正済みの配列。
let swapSides = true
let mode = "A"
let tint = 0xff6600
let brightness = 45
let intervalMs = 200
let signalStart = 0
let direction = ""
let face = -1
let scroll = ""
let scrollStart = 0
let warningCm = 0
let warningSound = false
let lastWarning = -3000
let nearby = false
let sound = 0
let soundStart = 0
let pitch = 0
let alphabet = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?-."
// 5 行を上から順に 5 ビットずつ格納。左上がビット 24。
let glyphs = [0x0, 0xe8fe31, 0x1e8fa3e, 0xf8420f, 0x1e8c63e, 0x1f87a1f, 0x1f87a10, 0xf84e2f, 0x118fe31, 0xe2108e, 0x710a4c, 0x1195251, 0x108421f, 0x11dd631, 0x11cd671, 0xe8c62e, 0x1e8fa10, 0xe8c66f, 0x1e8fa51, 0xf8383e, 0x1f21084, 0x118c62e, 0x118c544, 0x118d6ae, 0x1151151, 0x1151084, 0x1f1111f, 0xe8d62e, 0x46108e, 0xe0ba1f, 0x1e0983e, 0x232be2, 0x1f8783e, 0xe87a2e, 0x1f08888, 0xe8ba2e, 0xe8bc2e, 0x421004, 0xe08804, 0x7c00, 0x4]
let happy = 0x5022e
let sad = 0x501d1
let square = 0x739c0
let alertIcon = 0x421004
// 取付方向に合わせて直線矢印を上下・左右とも反転。回転は左が反時計回り、右が時計回り。
// 並び順は前進・後退・左折・右折・左回転・右回転。起動と顔追跡もこの絵を使う。
let arrows = [0x427d44, 0x457c84, 0x417c44, 0x447d04, 0x8f242e, 0x27ca0e]

function drawFace(bits: number) {
    if (bits == lastFace) return
    lastFace = bits
    for (let i = 0; i < 25; i++) {
        let x = i % 5
        let y = Math.idiv(i, 5)
        if ((bits >> (24 - i)) & 1) led.plot(x, y)
        else led.unplot(x, y)
    }
}

function pixel(offset: number, color: number) {
    pixels[offset] = Math.idiv(((color >> 8) & 255) * brightness, 100)
    pixels[offset + 1] = Math.idiv(((color >> 16) & 255) * brightness, 100)
    pixels[offset + 2] = Math.idiv((color & 255) * brightness, 100)
}

function lamps(leftColor: number, rightColor: number) {
    if (leftColor == lastLeft && rightColor == lastRight) return
    lastLeft = leftColor
    lastRight = rightColor
    pixel(swapSides ? 3 : 0, leftColor)
    pixel(swapSides ? 0 : 3, rightColor)
    light.sendWS2812Buffer(pixels, DigitalPin.P12)
}

function tone(hz: number) {
    if (hz == pitch) return
    pitch = hz
    pins.analogPitch(hz, 0)
}

function playEffect(n: number) {
    sound = n
    soundStart = input.runningTime()
    if (!n) tone(0)
}

// 8 bit モノラル。非同期再生の参照先は常にグローバルに保持する。
let quiet = hex`80808080808080808080808080808080`
let clip = pins.createBuffer(0)
let voiceChars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
let chunks = 0
let received = 0
let predicted = 128
let delta = 1
let announced = false

function speak(data: Buffer, rate: number = voiceRate) {
    playEffect(0)
    samples.setSampleRate(0, rate)
    samples.playAsync(0, data)
}

function abortVoice() {
    chunks = 0
    speak(quiet)
}

function voiceData(msg: string) {
    let op = msg.charAt(0)
    if (op == "Q" && msg.length == 2) {
        let n = valueOfDigits(msg, 1, 1, 10)
        if (n < 0 || n > 4) return false
        chunks = 0
        if (n == 0) speak(quiet)
        if (n == 1) speak(voice1)
        if (n == 2) speak(voice2)
        if (n == 3) speak(voice3)
        if (n == 4) speak(voice4)
        return true
    }
    if (op == "U" && msg.length == 4) {
        let count = valueOfDigits(msg, 1, 3, 10)
        if (count < 1 || count > 400) return false
        abortVoice()
        // 先に前の参照を外す。受信中はこの領域を再生しない。
        clip = quiet
        clip = pins.createBuffer(count * 48)
        chunks = count
        received = 0
        predicted = 128
        delta = 1
        return true
    }
    if (chunks == 0) return false
    if (msg == "Y" && received == chunks) {
        chunks = 0
        speak(clip, 4800)
        return true
    }
    // 20 バイトの J + 連番2文字 + Base64 16文字 + #。1 文字につき 3 サンプル。
    if (op != "J" || msg.length != 19 || received >= chunks ||
        voiceChars.indexOf(msg.charAt(1)) != Math.idiv(received, 64) ||
        voiceChars.indexOf(msg.charAt(2)) != received % 64) return false
    let pos = received * 48
    for (let i = 3; i < 19; i++) {
        let value = voiceChars.indexOf(msg.charAt(i))
        if (value < 0) return false
        for (let shift = 4; shift >= 0; shift -= 2) {
            let code = (value >> shift) & 3
            let step = (code & 1) ? delta * 3 : delta
            predicted = Math.max(0, Math.min(255, predicted + (code >= 2 ? -step : step)))
            clip[pos++] = predicted
            delta = (code & 1) ? Math.min(32, delta + Math.idiv(delta, 2) + 1) : Math.max(1, Math.idiv(delta * 3, 4))
        }
    }
    received++
    return true
}

function resetEffects() {
    mode = "A"
    face = -1
    scroll = ""
    direction = ""
    nearby = false
    warningCm = 0
    warningSound = false
    brightness = 45
    intervalMs = 200
    lastLeft = -1
    playEffect(0)
}

function scrollBits(now: number) {
    let step = Math.idiv(now - scrollStart, 120) - 4
    if (step >= scroll.length * 6 || step < -4) {
        scroll = ""
        return 0
    }
    let bits = 0
    for (let x = 0; x < 5; x++) {
        let col = step + x
        if (col < 0 || col % 6 == 5 || col >= scroll.length * 6) continue
        let letter = alphabet.indexOf(scroll.charAt(Math.idiv(col, 6)))
        let stripe = (glyphs[letter] >> (4 - col % 6)) & 0x108421
        bits |= stripe << (4 - x)
    }
    return bits
}

function updateEffects() {
    if (startupStep >= 0) return
    let now = input.runningTime()
    if (sound) {
        let t = now - soundStart
        if (t < 0 || t >= (sound == 1 ? 120 : 360)) playEffect(0)
        else if (sound == 1) tone(880)
        else if (sound == 2) tone(t < 120 ? 523 : t < 240 ? 659 : 784)
        else tone(t < 120 || t >= 240 ? 988 : 0)
    }
    if (now - edgeAt >= 0 && now - edgeAt < 1200) {
        drawFace(alertIcon)
        lamps(sessionOpen ? 0xff0000 : 0, sessionOpen ? 0xff0000 : 0)
        return
    }
    let seen = tracking && now >= lastBox && now - lastBox <= 600
    let faceIcon = seen ? (boxSide < 0 ? arrows[2] : boxSide > 0 ? arrows[3] : happy) : glyphs[6]
    if (!sessionOpen && tracking) {
        drawFace(faceIcon)
        return
    }
    if (!sessionOpen) {
        if (now - offlineAt >= 1200) drawFace(now % 1400 < 700 ? 4096 : 0)
        return
    }
    // 操縦停止後も方向を短時間残し、0.2 秒の操作でも点滅を見せる。
    let age = now - signalStart
    let active = direction != "" && (moving || (age >= 0 && age < 800))
    let flash = Math.idiv(Math.max(0, age), intervalMs) % 2 == 0
    let l = 0
    let r = 0
    let image = 0
    if (mode == "A") {
        if (!active) {
            if (direction != "" || (linkUp && !armed)) l = r = 0xff0000
            else if (linkUp) l = r = 0x0066ff
        } else if (direction == "F") l = r = 0x00ff00
        else if (flash) {
            if (direction == "B") l = r = 0xff0000
            if (direction == "L" || direction == "SL") l = 0xff6600
            if (direction == "R" || direction == "SR") r = 0xff6600
        }
    } else {
        if (mode == "B" || mode == "C" || (flash && (mode == "L" || mode == "H"))) l = tint
        if (mode == "B" || mode == "D" || (flash && (mode == "R" || mode == "H"))) r = tint
    }
    if (scroll != "") image = scrollBits(now)
    else if (face >= 0) image = face
    else if (mode == "H") image = alertIcon
    else if (tracking) image = faceIcon
    else if (active) image = arrows[driveDirections.indexOf(direction)]
    else if (direction != "" || (linkUp && !armed)) image = square
    else image = happy
    if (nearby && !moving) {
        l = r = Math.idiv(now, 250) % 2 == 0 ? 0xff3300 : 0
        image = alertIcon
    }
    lamps(l, r)
    drawFace(image)
}

function valueOfDigits(text: string, start: number, length: number, base: number) {
    let value = 0
    for (let i = 0; i < length; i++) {
        let digit = "0123456789ABCDEF".indexOf(text.charAt(start + i))
        if (digit < 0 || digit >= base) return -1
        value = value * base + digit
    }
    return value
}

function drivePercent(text: string) {
    if (text == "100") return 100
    if (text.length != 2) return -1
    return valueOfDigits(text, 0, 2, 10)
}

// 表示命令は操縦処理に渡さない。全命令が区切りを含め 20 バイト以内。
function effectCommand(msg: string) {
    let op = msg.charAt(0)
    if (op == "I" && msg.length == 13) {
        let kind = msg.charAt(1)
        let color = valueOfDigits(msg, 2, 6, 16)
        let level = valueOfDigits(msg, 8, 3, 10)
        let period = valueOfDigits(msg, 11, 2, 10)
        if ("ALRHBCDO".indexOf(kind) < 0 || color < 0 || level < 0 || level > 100 || period < 1 || period > 20) return false
        mode = kind
        tint = color
        brightness = level
        intervalMs = period * 100
        lastLeft = -1
        signalStart = input.runningTime()
        direction = ""
    } else if (msg == "K0" || msg == "K1") {
        swapSides = msg == "K1"
        lastLeft = -1
    } else if (msg == "DA") {
        face = -1
        scroll = ""
    } else if (op == "D" && msg.length == 8) {
        let bits = valueOfDigits(msg, 1, 7, 16)
        if (bits < 0 || bits > 0x1ffffff) return false
        face = bits
        scroll = ""
    } else if (op == "T" && msg.length >= 2 && msg.length <= 17) {
        for (let j = 1; j < msg.length; j++) {
            if (alphabet.indexOf(msg.charAt(j)) < 0) return false
        }
        scroll = msg.substr(1)
        scrollStart = input.runningTime()
    } else if (op == "Z" && msg.length == 2) {
        let n = valueOfDigits(msg, 1, 1, 10)
        if (n < 0 || n > 3) return false
        if (n == 0) abortVoice()
        playEffect(n)
    } else if (op == "W" && msg.length == 4) {
        let cm = valueOfDigits(msg, 1, 2, 10)
        if (cm < 0 || "01".indexOf(msg.charAt(3)) < 0) return false
        warningCm = cm
        warningSound = msg.charAt(3) == "1"
        nearby = false
    } else if (msg == "V") resetEffects()
    else return false
    return true
}

function showDirection(dir: string) {
    direction = dir
    signalStart = input.runningTime()
}

// STM8S のモーター出力。左正転、左逆転、右正転、右逆転の順。
function writeMotor(left: number, right: number) {
    let out = pins.createBuffer(5)
    out[0] = 2
    out[1] = Math.max(0, left)
    out[2] = Math.max(0, -left)
    out[3] = Math.max(0, right)
    out[4] = Math.max(0, -right)
    return pins.i2cWriteBuffer(1, out)
}

function motor(left: number, right: number) {
    // 左右の指令・保持・顔検出は通常どおり。I²C へ出す瞬間だけ許可を判定する。
    // 操縦中の再許可では、始動補正や減速を契機に駆動を再開しない。
    if (!moving) driveEnabled = wheelsEnabled
    let status = driveEnabled ? writeMotor(left, right) : writeMotor(0, 0)
    // 起動演出の左右回転だけは、黒線や接近で中断・後退しない。
    guardForward = startupStep < 0 && (left > 0 || right > 0)
    let wasMoving = moving
    moving = left != 0 || right != 0
    if (moving) {
        driveStatus = status
        if (!wasMoving) motorCount = (motorCount + 1) % 1000
    } else {
        stopStatus = status
        reportMotor = true
    }
    if (status && (moving || wasMoving)) historyEvent(12)
    else if (wasMoving != moving) historyEvent(moving ? (driveEnabled ? 5 : 23) : 6)
}

function stopCar() {
    edgeStage = 0
    holding = false
    autoTurning = false
    manualPower = 0
    manualStarting = false
    manualRight = 0
    manualLeft = 0
    manualDir = ""
    if (moving) stoppedAt = input.runningTime()
    motor(0, 0)
}

// PieCar と同じ左右輪の組合せ。L/R は内輪停止、SL/SR は左右逆転。
function driveWheels(dir: string, leftPwm: number, rightPwm: number) {
    let left = dir == "L" ? 0 : dir == "B" || dir == "SL" ? -leftPwm : leftPwm
    let right = dir == "R" ? 0 : dir == "B" || dir == "SR" ? -rightPwm : rightPwm
    motor(left, right)
}

function readLine() {
    lineLeft = pins.digitalReadPin(DigitalPin.P13)
    lineRight = pins.digitalReadPin(DigitalPin.P14)
    lineAt = input.runningTime()
}

function hasDistance() {
    let age = input.runningTime() - distanceAt
    return distanceCm > 0 && age >= 0 && age < 250
}

// 左右比を保って指令を制限し、各輪で始動値を判定。STM8S の 0～255 には最後に丸める。
function wheelPwm(command: number, peak: number) {
    if (command == 0 || manualPower == 0 || peak == 0) return 0
    let value = command * manualPower
    if (manualStarting && value <= motorStartPercent * peak) {
        return Math.idiv(motorStartPercent * 255 + 50, 100)
    }
    // 操縦時は 20 + 0.8 × 速度（％）。途中で端数を捨てない。
    let scaled = 20 * 100 * peak + 80 * value
    return Math.idiv(scaled * 255 + 5000 * peak, 10000 * peak)
}

// 同じ操縦のまま減速する。継続期限を延ばさず、次に押し直すまで出力を戻さない。
function manualOutput(start: boolean, limit: number) {
    let reason = !hasDistance() ? 17 : lineLeft || lineRight ? 18 : distanceSlow ? 20 : 0
    if (reason) limit = crawlPercent
    let reduced = manualPower > limit
    if (reduced) {
        manualPower = limit
        if (reason) historyEvent(reason)
    }
    // 全方向で始動補正は最初の 0.1 秒だけ。KEEP や操縦中の減速では再始動しない。
    let peak = Math.max(manualLeft, manualRight)
    if (start) manualStarting = Math.min(manualLeft, manualRight) * manualPower <= motorStartPercent * peak
    else if (reduced || (manualStarting && input.runningTime() - lastDrive >= motorStartMs)) manualStarting = false
    else return
    driveWheels(manualDir, wheelPwm(manualLeft, peak), wheelPwm(manualRight, peak))
    if (driveStatus != 0) {
        cancelTracking()
        stopCar()
        bluetooth.uartWriteString("XE#")
    }
}

function checkLine() {
    if (!moving || edgeStage != 0) return
    if (manualPower) {
        readLine()
        manualOutput(false, 100)
        return
    }
    if (!guardForward) return
    readLine()
    if (!lineLeft && !lineRight) {
        if (lineAt - lastDrive >= 40) backedAway = false
        return
    }
    retreat(false)
}

// 顔追跡の停止／退避処理。手動操縦では自動後退させない。
function retreat(front: boolean) {
    if (!moving || !guardForward || edgeStage != 0) return
    let repeated = front ? nearLatched : backedAway
    stopCar()
    endStartup()
    cancelTracking()
    edgeAt = input.runningTime()
    historyEvent(front ? 8 : 7)
    if (!repeated) speak(voice4)
    nearEvent = front
    edgeReport = linkUp && armed
    if (front) nearLatched = true
    else backedAway = true
    if (!repeated && driveStatus == 0 && stopStatus == 0) edgeStage = 1
}

function edgeControl(now: number) {
    let age = now - edgeAt
    if (edgeStage == 1) {
        // 停止を挟んで低速で 1 回だけ後退。遅れて処理が再開した場合は破棄。
        if (age < 0 || age > 180 || stopStatus != 0) stopCar()
        else if (age >= 60) {
            edgeStage = 2
            lastDrive = now
            motor(-90, -90)
            if (driveStatus != 0) stopCar()
        }
    } else if (edgeStage == 2) {
        if (now < lastDrive || now - lastDrive >= 120) stopCar()
    } else checkLine()
}

// 電源投入・リセット時に一巡だけ実行する。接続や中断の後は再開しない。
function endStartup() {
    if (startupStep < 0) return
    startupStep = -1
    if (moving) stopCar()
    if (!sessionOpen && headlight(0) != 0) {
        lastOff = input.runningTime()
        retryOff = 4
    }
    lamps(0, 0)
    drawFace(4096)
}

function updateStartup(now: number) {
    if (startupStep < 0) return
    // A を押したまま起動しても中止できる。遅れた回転は後から実行しない。
    if (input.buttonIsPressed(Button.A) || linkUp || stopStatus != 0 || now - startupNext > 180) {
        endStartup()
        return
    }
    if (now < startupNext) return
    let step = startupStep
    startupStep++
    if (step == 0 || step == 1) {
        lamps(step == 0 ? 0xff6600 : 0, step == 1 ? 0xff6600 : 0)
        drawFace(step == 0 ? arrows[2] : arrows[3])
        startupNext = now + 450
    } else if (step == 2) {
        // 回転前の合図。起動演出を終えたら前照灯は接続状態に従う。
        if (headlight(140) != 0) {
            endStartup()
            return
        }
        lamps(0x0066ff, 0x0066ff)
        drawFace(alertIcon)
        startupNext = now + 1100
    } else if (step == 3 || step == 5) {
        let left = step == 3
        lamps(left ? 0xff6600 : 0, left ? 0 : 0xff6600)
        drawFace(left ? arrows[4] : arrows[5])
        lastDrive = now
        startupNext = now + 120
        motor(left ? -90 : 90, left ? 90 : -90)
        if (driveStatus != 0) endStartup()
    } else if (step == 4 || step == 6) {
        stopCar()
        if (stopStatus != 0) {
            endStartup()
            return
        }
        let color = step == 4 ? 0 : 0x00ff00
        lamps(color, color)
        drawFace(step == 4 ? square : happy)
        startupNext = now + (step == 4 ? 400 : 600)
    } else {
        endStartup()
        // 正常に一巡したときだけ、未接続のまま顔確認を開始する。
        if (!linkUp && stopStatus == 0 && !input.buttonIsPressed(Button.A)) {
            clearDetection()
            faceEnabled = true
            tracking = true
        }
    }
}

function headlight(level: number) {
    let out = pins.createBuffer(4)
    out[0] = 1
    out[1] = level
    out[2] = level
    out[3] = level
    return pins.i2cWriteBuffer(1, out)
}

// 切断通知の遅延や、車体基板の一時的な書き込み失敗にも備える。
function lightsOff() {
    resumeAfterClose = false
    awaitingVersion = false
    distanceCm = -1
    endStartup()
    edgeReport = false
    lineAt = -1000
    edgeAt = -3000
    cancelTracking()
    offlineAt = input.runningTime()
    armed = false
    sessionOpen = false
    stopCar()
    let status = headlight(0)
    lastOff = input.runningTime()
    retryOff = 4
    resetEffects()
    abortVoice()
    lamps(0, 0)
    drawFace(sad)
    return status
}

function beginSession() {
    lastContact = input.runningTime()
    sessionOpen = true
    retryOff = 0
    headlight(140)
}

// 公式 Face_MODE の座標だけを受け付ける。手動用のカメラ命令は解釈しない。
function clearDetection() {
    boxData = ""
    lastBox = -1000
    boxSide = 0
    sampleAt = -1
}

function cancelTracking() {
    faceEnabled = false
    pauseTracking()
}

function pauseTracking() {
    lastCommand = input.runningTime()
    tracking = false
    clearDetection()
    if (autoTurning) stopCar()
}

function readBox(msg: string) {
    // ESP32 の出力例は $51,40,204,187,#。ゼロ埋めされた 3 桁の座標も受け取る。
    let n = msg.length
    if (n < 10 || n > 18 || msg.charAt(0) != "$" || msg.charAt(n - 1) != "#") return -1
    let values: number[] = []
    let start = 1
    for (let i = 1; i < n - 1; i++) {
        if (msg.charAt(i) != ",") continue
        let digits = i - start
        if (digits < 1 || digits > 3 || values.length >= 4) return -1
        let value = valueOfDigits(msg, start, digits, 10)
        if (value < 0) return -1
        values.push(value)
        start = i + 1
    }
    if (start != n - 1 || values.length != 4) return -1
    let x1 = values[0]
    let y1 = values[1]
    let x2 = values[2]
    let y2 = values[3]
    if (x1 < 0 || y1 < 0 || x2 > 320 || y2 > 240 || x2 - x1 < 12 || y2 - y1 < 12) return -1
    return Math.idiv(x1 + x2, 2)
}

function followFace(x: number, now: number) {
    if (x < 0) {
        if (autoTurning) stopCar()
        clearDetection()
        return
    }
    let side = x < 130 ? -1 : x > 190 ? 1 : 0
    let fresh = now >= lastBox && now - lastBox <= 600 && boxSide == side
    if (autoTurning && (!fresh || !side)) stopCar()
    boxSide = side
    lastBox = now
    if (!side) corrections = 0
    if (!side || moving || now - stoppedAt < 500 || now - edgeAt < 2500) {
        sampleAt = -1
        return
    }
    // 別々の受信で同じ側を確認。休止中に来た座標は次の回転には使わない。
    if (!fresh || sampleAt < 0) {
        sampleAt = now
        return
    }
    if (now - sampleAt < 80) return
    sampleAt = -1
    // 同じ側に顔が残っても回り続けない。中央を確認するまで検出だけ続ける。
    if (corrections >= 4) return
    if (stopStatus != 0) {
        cancelTracking()
        return
    }
    corrections++
    lastDrive = now
    autoTurning = true
    motor(90 * side, -90 * side)
    if (driveStatus != 0) cancelTracking()
    else checkLine()
}

function pollCamera() {
    let data = serial.readString()
    let now = input.runningTime()
    if (now < cameraReadyAt) return
    let wantFace = faceEnabled || resumeAfterClose
    if (!wifiSent || faceMode != wantFace) {
        // モード切替後、カメラの再起動中は座標を捨てる。
        let command = "wifi_mode:0"
        if (wifiSent) {
            faceMode = wantFace
            command = wantFace ? "ai_mode:2" : "ai_mode:0"
        }
        wifiSent = true
        cameraReadyAt = now + 4000
        clearDetection()
        serial.writeString(command)
        return
    }
    if (!tracking || !data.length || stopStatus != 0) return
    if (linkUp && (!armed || now - lastContact >= 3500 || now < lastContact)) return
    if (now - boxStart > 150) boxData = ""
    let x = -2
    for (let i = 0; i < data.length; i++) {
        let ch = data.charAt(i)
        if (ch == "$") {
            boxStart = now
            boxData = "$"
        } else if (boxData != "") {
            boxData += ch
            if (ch == "#" || boxData.length >= 18) {
                x = readBox(boxData)
                boxData = ""
            }
        }
    }
    // 同じ受信バッファでは最新の完結した枠を 1 回だけ評価。
    if (x != -2 && tracking) followFace(x, now)
}

stopCar()
headlight(0)
lamps(0, 0)
drawFace(4096)
// ミキサーを起動する前に車体ブザー側を切る。確認音・声・効果音は内蔵スピーカーのみ。
pins.setAudioPinEnabled(false)
pins.digitalWritePin(DigitalPin.P0, 0)
music.setSilenceLevel(0)
music.setBuiltInSpeakerEnabled(true)
samples.enable()
music.setVolume(255)
// 確認音 → 無音 → 音声。待つのは起動時のモーター停止中だけ。
basic.pause(180)
tone(1760)
basic.pause(120)
tone(0)
basic.pause(200)
let resting = !music.isSoundPlaying()
speak(voice1)
basic.pause(100)
// ミキサーの状態を報告。実際のスピーカーから出た音量は測っていない。
let voiceCheck = "AUDIO" + (resting ? "0" : "1") + (music.isSoundPlaying() ? "1" : "0") + "#"
serial.redirect(SerialPin.P1, SerialPin.P2, BaudRate.BaudRate115200)
serial.setRxBufferSize(96)
basic.forever(function () {
    pollCamera()
    basic.pause(25)
})

// micro:bit V2 の起動時だけ GAP と広告に AiDiy Tiny Bit と Car を設定。シミュレーターでは何もしない。
//% shim=carAppearance::configure
function setCarAppearance(): void { }

bluetooth.startUartService()
setCarAppearance()
bluetooth.onBluetoothConnected(function () {
    endStartup()
    resumeAfterClose = false
    pauseTracking()
    stopCar()
    linkUp = true
    historyEpoch = 0
    historyEvent(2)
    armed = false
    awaitingVersion = false
    resetEffects()
    swapSides = true
    beginSession()
    drawFace(happy)
})
bluetooth.onBluetoothDisconnected(function () {
    // 正常な切断を明示した場合に限り、停止・消灯後に未接続の待機へ戻す。
    let resume = wheelsEnabled && resumeAfterClose && input.runningTime() - lastCommand < 2000
    linkUp = false
    historyEvent(4)
    historyTicket = ""
    historyPages = []
    swapSides = true
    let status = lightsOff()
    if (announced) speak(voice3)
    announced = false
    if (resume && status == 0 && stopStatus == 0) faceEnabled = true
})
input.onButtonPressed(Button.A, function () {
    lightsOff()
    drawFace(square)
    historyEvent(13)
    if (linkUp) bluetooth.uartWriteString("LOCK#")
})
bluetooth.onUartDataReceived("#", function () {
    let msg = bluetooth.uartReadUntil("#")
    if (!linkUp) return
    if (msg == "!" || msg == "!F") {
        let resume = msg == "!F" && armed && sessionOpen && faceEnabled && edgeStage == 0
        // 停止・消灯の順に出力し、前照灯の I²C 結果を返してから PC が切断する。
        let status = lightsOff()
        resumeAfterClose = resume && status == 0 && stopStatus == 0
        historyEvent(status || stopStatus ? 12 : 14)
        bluetooth.uartWriteString(status == 0 && stopStatus == 0 ? "OFF#" : "ERR#")
        return
    }
    if (msg.charAt(0) == "?") {
        awaitingVersion = false
        resumeAfterClose = false
        cancelTracking()
        corrections = 0
        lastTrackingReport = -1
        stopCar()
        beginSession()
        armed = false
        chunks = 0
        historyEpoch = 0
        if (msg != "?" && !historyClock(msg)) {
            bluetooth.uartWriteString("XE#")
            return
        }
        awaitingVersion = true
        if (!announced) speak(voice2)
        announced = true
        bluetooth.uartWriteString("C3#")
        bluetooth.uartWriteString("C4#")
        bluetooth.uartWriteString("C5#")
        bluetooth.uartWriteString("C6#")
        bluetooth.uartWriteString("HG#")
        bluetooth.uartWriteString("TB9#")
        bluetooth.uartWriteString("VO1#")
        bluetooth.uartWriteString(voiceCheck)
        historyEvent(3)
        historyTicket = ""
        historyPages = []
        bluetooth.uartWriteString("LOG#")
        return
    }
    if (!sessionOpen) return
    if (awaitingVersion && msg == "V4") {
        awaitingVersion = false
        lastContact = input.runningTime()
        lastCommand = lastContact
        armed = true
        faceEnabled = true
        historyEvent(19)
        bluetooth.uartWriteString("V4#")
        return
    }
    if (!armed) return
    if (msg == "WHEEL,ON" || msg == "WHEEL,OFF") {
        lastContact = input.runningTime()
        lastCommand = lastContact
        // タイヤを切り替える前の検出結果や退避予約を持ち越さない。
        sampleAt = -1
        if (edgeStage || autoTurning) stopCar()
        if (msg == "WHEEL,OFF") {
            wheelsEnabled = false
            driveEnabled = false
            stopStatus = writeMotor(0, 0)
        }
        if (stopStatus != 0) {
            wheelsEnabled = false
            driveEnabled = false
            historyEvent(12)
            stopCar()
            bluetooth.uartWriteString("WHEEL,NG#")
            return
        }
        wheelsEnabled = msg == "WHEEL,ON"
        historyEvent(wheelsEnabled ? 21 : 22)
        bluetooth.uartWriteString(msg + "#")
        return
    }
    if (msg == "INIT") {
        // 停止と消灯を確認して同じ接続を初期化。起動演出や顔追跡は再開しない。
        let status = lightsOff()
        if (status != 0 || stopStatus != 0) {
            historyEvent(12)
            bluetooth.uartWriteString("INIT,NG#")
            return
        }
        beginSession()
        armed = true
        swapSides = true
        lastTrackingReport = -1
        historyEvent(3)
        historyTicket = ""
        historyPages = []
        drawFace(happy)
        bluetooth.uartWriteString("INIT,OK#")
        return
    }
    // 左折の L,30 とログ取得の LOG,01,01 を区別する。
    if (msg.substr(0, 4) == "LOG,") {
        historyRequest(msg)
        return
    }
    if (msg == "PING") {
        lastContact = input.runningTime()
        return
    }
    if (msg == "KEEP" || msg == "KEEP,05" || msg == "KEEP,10") {
        // 継続信号はモーターを起動しない。切れた保持期限を後から延ばさない。
        let now = input.runningTime()
        let age = now - holdAt
        if (holding && moving && edgeStage == 0 && age >= 0 && age < 1950) {
            if (msg != "KEEP") {
                manualOutput(false, msg == "KEEP,05" ? crawlPercent : 10)
                if (!moving) return
            }
            holdAt = now
            lastCommand = now
            bluetooth.uartWriteString("OK#")
        } else {
            let expired = holding
            if (holding) {
                cancelTracking()
                stopCar()
                historyEvent(9)
            }
            bluetooth.uartWriteString(expired ? "XT#" : "XB#")
        }
        return
    }
    if (edgeStage != 0 && msg != "STOP" && msg != "END") {
        bluetooth.uartWriteString("XB#")
        return
    }
    // PING は通信監視専用。操作のたびに 5 秒を数え直す。
    pauseTracking()
    if (msg == "STOP" || msg == "END") {
        // END は手動ステップの正常終了。明示的な停止では自動再開を禁止する。
        if (msg == "STOP") {
            faceEnabled = false
            abortVoice()
            historyEvent(10)
        }
        stopCar()
        bluetooth.uartWriteString(stopStatus == 0 ? "OK#" : "XE#")
    } else if (msg.length && "UQJY".indexOf(msg.charAt(0)) >= 0) {
        if (moving || stopStatus != 0 || !voiceData(msg)) {
            chunks = 0
            bluetooth.uartWriteString("BAD#")
        } else {
            lastContact = input.runningTime()
            if (msg.charAt(0) != "J") bluetooth.uartWriteString("X" + msg.charAt(0) + "#")
            if (msg.charAt(0) == "Y" || msg.charAt(0) == "Q") historyEvent(11)
        }
    } else if (chunks) {
        chunks = 0
        bluetooth.uartWriteString("BAD#")
    } else if (msg.length && "FBLRSPG".indexOf(msg.charAt(0)) >= 0) {
        // F,右輪,左輪。その他は B,30 / L,30 / R,30 / SL,30 / SR,30。単発は STEP, を前置する。
        let step = msg.substr(0, 5) == "STEP,"
        let args = msg.substr(step ? 5 : 0).split(",")
        let dir = args[0]
        let right = args.length >= 2 ? drivePercent(args[1]) : -1
        let left = args.length == 3 ? drivePercent(args[2]) : right
        if (driveDirections.indexOf(dir) < 0 || args.length != (dir == "F" ? 3 : 2) ||
                right < 1 || left < 1) {
            cancelTracking()
            stopCar()
            bluetooth.uartWriteString("XE#")
            return
        }
        // 連打で期限を延ばさず、停止直後の入力は予約しない。
        if (moving || input.runningTime() - stoppedAt < 150 || stopStatus != 0) {
            bluetooth.uartWriteString("XB#")
            return
        }
        lastDrive = input.runningTime()
        readLine()
        manualDir = dir
        manualRight = right
        manualLeft = left
        manualPower = Math.max(left, right)
        manualOutput(true, 100)
        if (!moving) return
        holding = !step
        holdAt = lastDrive
        showDirection(dir)
        faceEnabled = true
        corrections = 0
        bluetooth.uartWriteString("OK#")
    } else if (!moving && effectCommand(msg)) {
        historyEvent(16)
        bluetooth.uartWriteString("X" + msg.charAt(0) + "#")
    } else if (msg != "M") stopCar()
})

startupNext = input.runningTime()
basic.forever(function () {
    let now = input.runningTime()
    let silence = now - lastContact
    if (chunks && now - lastCommand >= 1800) chunks = 0
    if (resumeAfterClose && now - lastCommand >= 2000) resumeAfterClose = false
    if (sessionOpen && (silence < 0 || silence >= (armed ? 3500 : 8000))) {
        let notify = linkUp && armed
        lightsOff()
        historyEvent(15)
        if (notify) bluetooth.uartWriteString("XC#")
    }
    if (!sessionOpen && retryOff > 0 && now - lastOff >= 150) {
        lastOff = now
        retryOff--
        headlight(0)
        if (stopStatus != 0) stopCar()
    }
    if (faceEnabled && !tracking && (!linkUp || armed) && !moving && now - lastCommand >= 5000) {
        clearDetection()
        tracking = true
    }
    if (!manualPower) edgeControl(now)
    updateStartup(now)
    let age = now - lastDrive
    if (!moving && stopStatus != 0) {
        cancelTracking()
        stopCar()
    }
    if (moving && edgeStage == 0) {
        if (startupStep >= 0) {
            if (age < 0 || age >= 150) endStartup()
        } else if (holding) {
            let holdAge = now - holdAt
            if (holdAge < 0 || holdAge >= 1950 || !armed || !linkUp) {
                cancelTracking()
                stopCar()
                historyEvent(9)
                if (linkUp && armed) bluetooth.uartWriteString("XT#")
            }
        } else if (age < 0 || (autoTurning ? age >= 100 || !tracking : age >= 200 || !armed || !linkUp)) {
            stopCar()
        }
    }
    // 期限切れの停止を出力切り替えより先に処理する。
    if (manualPower) checkLine()
    basic.pause(1)
})
basic.forever(function () {
    updateEffects()
    basic.pause(30)
})
// 超音波の反射待ちでモーターの停止処理を遅らせない。P15 の立ち下がりで幅を取得する。
let echoPending = false
let echoStarted = 0
let echoDrive = -1
pins.setPull(DigitalPin.P13, PinPullMode.PullNone)
pins.setPull(DigitalPin.P14, PinPullMode.PullNone)
pins.setPull(DigitalPin.P15, PinPullMode.PullNone)
pins.setPull(DigitalPin.P16, PinPullMode.PullNone)
pins.onPulsed(DigitalPin.P15, PulseValue.High, function () {
    if (!echoPending) return
    let us = pins.pulseDuration()
    let elapsed = input.runningTime() - echoStarted
    if (elapsed < 0 || elapsed > 40 || us < 58 || us > 29000) return
    echoPending = false
    distanceCm = Math.floor(us / 58)
    distance100 = Math.idiv(us * 100 + 29, 58)
    distanceAt = input.runningTime()
    distanceNear = us <= nearLimitCm * 58
    distanceSlow = us <= crawlDistanceCm * 58
    // cm 表示への切り捨て前に判定し、2.9 cm を 2 cm として扱わない。
    if (us >= (nearLimitCm + 1) * 58) nearLatched = false
    if (manualPower) {
        if (distanceSlow) checkLine()
    } else if (echoDrive == motorCount && distanceNear && guardForward) retreat(true)
})
// BLE の通知周期（約 250 ms）とは独立。短い自動旋回中も車体側で測る。
basic.forever(function () {
    if ((linkUp && armed) || (moving && guardForward)) {
        pins.digitalWritePin(DigitalPin.P16, 0)
        control.waitMicros(4)
        echoStarted = input.runningTime()
        echoDrive = moving && guardForward && edgeStage == 0 ? motorCount : -1
        echoPending = true
        pins.digitalWritePin(DigitalPin.P16, 1)
        control.waitMicros(15)
        pins.digitalWritePin(DigitalPin.P16, 0)
        basic.pause(40)
        if (echoPending) {
            distanceCm = -1
            if (manualPower) checkLine()
        }
        echoPending = false
    } else distanceCm = -1
})

basic.forever(function () {
    if (linkUp && armed) {
        let close = warningCm > 0 && distanceCm > 0 && distanceCm <= warningCm
        if (close && !nearby && warningSound && input.runningTime() - lastWarning >= 3000) {
            lastWarning = input.runningTime()
            playEffect(3)
        }
        nearby = close
        // 停止後に I²C の書き込み結果を返す。実際の車輪回転数は計測していない。
        if (!moving && reportMotor) {
            reportMotor = false
            bluetooth.uartWriteString("M," + motorCount + "," + driveStatus + "," + stopStatus + "#")
        }
        let state = !faceEnabled ? 0 : !tracking ? 1 : input.runningTime() - lastBox > 600 ? 2 : boxSide < 0 ? 3 : boxSide > 0 ? 5 : 4
        if (state != lastTrackingReport) {
            lastTrackingReport = state
            bluetooth.uartWriteString("F" + state + "#")
        }
        if (edgeReport) {
            edgeReport = false
            // TB9 の既存リモコンでも EDGE で残りのステップを中断できる。
            bluetooth.uartWriteString(nearEvent ? "NEAR#EDGE#" : "EDGE#")
        }
        if (!moving) readLine()
        let elapsed = input.runningTime() - lineAt
        let lines = elapsed >= 0 && elapsed < 800 ? "" + lineLeft + lineRight : "--"
        let fraction = distance100 % 100
        let cm = hasDistance() ? "" + Math.idiv(distance100, 100) + "." + (fraction < 10 ? "0" : "") + fraction : "--"
        // PieCar と同じ並び。左右2点、角度変更なし、末尾に実測した基板温度。
        bluetooth.uartWriteString("S," + cm + "," + lines + ",---," + input.temperature() + "#")
    }
    basic.pause(230)
})
