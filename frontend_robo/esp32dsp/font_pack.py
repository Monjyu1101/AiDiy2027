# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""PC用のADJ1を16字単位で可逆圧縮。ESP32は表示に必要な組だけ展開する。"""
import struct
import zlib

GROUP = 16
MAGIC = b"ADZ1"


def join_faces(magic, faces):
    starts = [16, 16 + len(faces[0]), 16 + len(faces[0]) + len(faces[1])]
    return magic + struct.pack("<III", *starts) + b"".join(faces)


def pack(data):
    if data[:4] != b"ADJ1":
        raise ValueError("字形表が不正です。")
    faces = []
    for start in struct.unpack_from("<III", data, 4):
        side, count = struct.unpack_from("<HH", data, start)
        stride = (side * side + 7) // 8
        bits = start + 4 + 3 * count
        groups = (count + GROUP - 1) // GROUP
        offsets = [4 * (groups + 1)]
        blocks = []
        for i in range(0, count, GROUP):
            block = zlib.compress(data[bits+i*stride:bits+min(i+GROUP, count)*stride], 9)
            blocks.append(block)
            offsets.append(offsets[-1] + len(block))
        faces.append(data[start:bits] + struct.pack(f"<{len(offsets)}I", *offsets) + b"".join(blocks))
    return join_faces(MAGIC, faces)


def check_image(image, original):
    """ZIPに収めた本体から字形を読み戻す。圧縮ライブラリの版による出力の違いは許容する。"""
    start = image.find(MAGIC)
    while start >= 0:
        try:
            faces = []
            end = 0
            for rel in struct.unpack_from("<III", image, start + 4):
                offset = start + rel
                side, count = struct.unpack_from("<HH", image, offset)
                if rel != (end or 16) or not (12 <= side <= 32 and 0 < count <= 16384):
                    raise ValueError()
                stride = (side * side + 7) // 8
                table = offset + 4 + count * 3
                groups = (count + GROUP - 1) // GROUP
                offsets = struct.unpack_from(f"<{groups+1}I", image, table)
                if offsets[0] != 4 * (groups + 1) or table + offsets[-1] > len(image):
                    raise ValueError()
                face = bytearray(image[offset:table])
                for i, (a, b) in enumerate(zip(offsets, offsets[1:])):
                    if not 0 < b-a <= 4096:
                        raise ValueError()
                    size = min(GROUP, count - i * GROUP) * stride
                    dec = zlib.decompressobj()
                    raw = dec.decompress(image[table+a:table+b], size + 1)
                    if len(raw) != size or not dec.eof or dec.unused_data:
                        raise ValueError()
                    face.extend(raw)
                faces.append(face)
                end = table + offsets[-1] - start
            if join_faces(b"ADJ1", faces) == original:
                return end
        except (ValueError, zlib.error, struct.error):
            pass
        start = image.find(MAGIC, start + 1)
    raise ValueError("本体内の圧縮書体とPCの字形表が一致しません。")
