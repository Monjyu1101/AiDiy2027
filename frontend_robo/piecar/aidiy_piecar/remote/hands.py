"""Wi-Fi 映像の指差しをローカルで判定する。画像や特徴点をディスクに残さない。"""
from hashlib import sha256
from io import BytesIO
from math import hypot
from pathlib import Path
import struct
import sys
from time import monotonic_ns

MODEL = Path(__file__).resolve().parents[2] / ".piecar/assets/hand_landmarker.task"
SHA256 = "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1"


def pointing(points):
    """車載画像で左 -1、右 +1、上 -2、下 +2。斜め・複数の手は操縦しない。"""
    if len(points) != 21:
        return 0
    def distance(a, b):
        return hypot(points[a][0]-points[b][0], points[a][1]-points[b][1])

    palm = distance(5, 17)
    if palm < 24:
        return 0
    dx = points[8][0] - points[5][0]
    dy = points[8][1] - points[5][1]
    if max(abs(dx), abs(dy)) < .75*palm:
        return 0
    if abs(dx) >= 1.8*abs(dy):
        direction = 1 if dx > 0 else -1
    elif abs(dy) >= 1.8*abs(dx):
        direction = 2 if dy > 0 else -2
    else:
        return 0

    def straight(base):
        length = sum(distance(i, i+1) for i in range(base, base+3))
        return distance(base, base+3) >= .91*length and distance(0, base+3) > distance(0, base+1) + .20*palm
    if not straight(5) or any(straight(i) for i in (9, 13, 17)):
        return 0
    if any(distance(0, i+3) > distance(0, i+1) + .12*palm for i in (9, 13, 17)):
        return 0
    return direction


def detect(detector, image, timestamp):
    import mediapipe as mp
    import numpy as np
    from PIL import Image
    with Image.open(BytesIO(image), formats=("JPEG",)) as source:
        if source.size != (640, 400):
            raise ValueError("invalid camera image")
        rgb = np.ascontiguousarray(source.convert("RGB"), dtype=np.uint8)
    result = detector.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), timestamp)
    if len(result.hand_landmarks) != 1:
        return 0
    return pointing([(p.x*640, p.y*400) for p in result.hand_landmarks[0]])


def open_detector():
    import mediapipe as mp
    if MODEL.stat().st_size != 7819105:
        raise ValueError("invalid hand model")
    data = MODEL.read_bytes()
    if sha256(data).hexdigest() != SHA256:
        raise ValueError("invalid hand model")
    vision = mp.tasks.vision
    options = vision.HandLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_buffer=data),
        running_mode=vision.RunningMode.VIDEO, num_hands=2,
        min_hand_detection_confidence=.65, min_hand_presence_confidence=.65,
        min_tracking_confidence=.6)
    return vision.HandLandmarker.create_from_options(options)


def main():
    reader = sys.stdin.buffer
    with open_detector() as detector:
        print("READY", flush=True)
        last = 0
        while header := reader.read(8):
            if len(header) != 8:
                break
            number, size = struct.unpack(">II", header)
            if not number or not 4 <= size <= 262144:
                break
            frame = reader.read(size)
            if len(frame) != size:
                break
            last = max(last+1, monotonic_ns()//1_000_000)
            print(number, detect(detector, frame, last), flush=True)


if __name__ == "__main__":
    main()
