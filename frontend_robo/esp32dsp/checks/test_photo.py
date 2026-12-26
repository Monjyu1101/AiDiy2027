# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""実機と同じ写真の抽選・切り取り・補間・先読み・画像展開をPCで検証する。"""
from pathlib import Path
import hashlib
import shutil
import struct
import zlib
import subprocess
import sys
import tempfile
import unittest

CHECKS = Path(__file__).resolve().parent
ROOT = CHECKS.parent
sys.path.insert(0, str(ROOT.parent))
FW = ROOT / "aidiy_esp32dsp/firmware/esp32dsp"


@unittest.skipUnless(shutil.which("g++"), "g++ が必要です。")
class Photo(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        folder = tempfile.TemporaryDirectory()
        cls.addClassCleanup(folder.cleanup)
        cls.out = Path(folder.name)
        cls.exe = cls.out / "photo.exe"
        shutil.copyfile(FW.parent / "assets/facefinder.bin", cls.out / "facefinder.bin")
        # PC用SSEの経路を使わず、本体と同じC++の色変換をテストする。
        cxx = ["g++", "-std=c++11", "-O2", "-DNO_SIMD", "-Wno-macro-redefined"]
        if sys.platform.startswith("linux"):
            cxx.append("-D__LINUX__")
        subprocess.run([*cxx, "-c", FW / "src/JPEGDEC/JPEGDEC.cpp", "-o", "jpeg.o"],
                       check=True, cwd=cls.out, timeout=120)
        cls.flags = [*cxx, "-Wall", "-Wextra", "-Werror"]
        subprocess.run([*cls.flags, CHECKS / "photo.cpp", "jpeg.o", "-o", cls.exe],
                       check=True, cwd=cls.out, timeout=120)

    def run_case(self, *args, exe=None):
        r = subprocess.run([exe or self.exe, *args], cwd=self.out, capture_output=True, timeout=120)
        self.assertEqual(r.returncode, 0, (args, r.stderr.decode("utf-8", "replace")))

    def test_catalog_order_rotation_motion_and_first_frame(self):
        (self.out / "empty").mkdir()
        root = self.out / "catalog"
        names = ("a.JPG", "b.jpeg", "n/c.jfif", "n/s/d.BMP", "n/e.PnG", "f.jpe",
                 "._g.jpg", "other.txt", "$RECYCLE.BIN/x.png", "System Volume Information/y.jpeg")
        for name in names:
            path = root / name
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_bytes(b"example")
        for rel in ("scoped/IMages/sub/picture.PNG", "scoped/IMages/portrait.jpg", "scoped/other/private.jpg",
                    "scoped/root.jpg", "scoped/sub/images/ignore.jpg", "scoped-empty/dont-show.jpg",
                    "scoped-file/images", "scoped-file/ok.bmp", "nested/a/images/test.jpg", "nested/b/ok.png"):
            file = self.out / rel
            file.parent.mkdir(exist_ok=True, parents=True)
            file.write_bytes(b"example")
        (self.out / "scoped-empty/images").mkdir()
        self.run_case()
        self.assertEqual(sum(1 for p in root.rglob("*") if p.is_file()), len(names))
        for name in names:
            self.assertEqual((root / name).read_bytes(), b"example")

    def sample(self, w, h):
        try:
            from PIL import Image
        except ImportError:
            self.skipTest("写真の試験データの作成にはPillowが必要です。")
        im = Image.new("RGB", (w, h))
        for x, y, color in ((0, 0, "#ff0000"), (1, 0, "#00ff00"), (0, 1, "#0000ff"), (1, 1, "#ffffff")):
            im.paste(color, (x*w//2, y*h//2, (x+1)*w//2, (y+1)*h//2))
        return im

    def test_photo_decode(self):
        for w, h in ((320, 240), (361, 277), (3001, 4017), (3501, 1377)):
            with self.subTest(w=w, h=h):
                im = self.sample(w, h)
                im.save(self.out / "photo.jpg", quality=94)
                self.run_case("photo.jpg", "1")
        im = self.sample(361, 277)
        im.save(self.out / "photo.bmp")
        self.run_case("photo.bmp", "1")
        exif = im.getexif()
        exif[274] = 6
        im.save(self.out / "oriented.jpg", exif=exif, quality=94)
        self.run_case("oriented.jpg", "2")
        im.save(self.out / "progressive.jpg", progressive=True, quality=94)
        self.run_case("progressive.jpg", "1")
        self.sample(147, 110).save(self.out / "small-photo.jpg", quality=96)
        self.run_case("small-photo.jpg", "1")
        for raw in (b"", b"\xff\xd8broken", b"BM" + bytes(128), b"\x89PNG"):
            (self.out / "broken.jpg").write_bytes(raw)
            self.run_case("broken.jpg", "0")

    def test_rom_inflater_if_available(self):
        # 任意のPC検証。Arduino実機ではROM内のminizを使用する。
        mini = ROOT / ".esp32dsp/checks/album/miniz.h"
        if not mini.exists() or not shutil.which("gcc") or not shutil.which("node"):
            self.skipTest("PC照合用のminiz v1.14単一ソースとgcc・Node.jsが必要です。")
        self.assertEqual(hashlib.sha256(mini.read_bytes().replace(b"\r\n", b"\n")).hexdigest(),
                         "a5adb206d395e3c099475cb6d0ad8bb9ecb9ba7dc1b85cabf0daa90bca5eca6f")
        flags = ["-DMINIZ_NO_ARCHIVE_APIS", "-DMINIZ_NO_STDIO", "-DMINIZ_NO_ZLIB_COMPATIBLE_NAMES"]
        self.run_case("-O2", *flags, "-x", "c", "-c", mini, "-o", "tinfl.o", exe="gcc")
        args = [*self.flags[1:], "-I", mini.parent, "-DMINIZ_HEADER_FILE_ONLY", "-DAIDIY_TEST_TINFL",
                "-DMINIZ_NO_ARCHIVE_APIS", "-DMINIZ_NO_STDIO"]
        self.run_case(*args, CHECKS / "photo.cpp", "jpeg.o", "tinfl.o", "-o", "png.exe", exe="g++")
        exe = self.out / "png.exe"
        for mode in ("RGB", "RGBA", "P"):
            im = self.sample(1033, 890).convert(mode)
            im.save(self.out / "photo.png")
            self.run_case("photo.png", "1", exe=exe)
        self.sample(147, 110).save(self.out / "small-photo.png")
        self.run_case("small-photo.png", "1", exe=exe)
        # Adam7の7パスは画素の到着順が異なる。4×4画素の圧縮用メモリに直接書く経路を検証する。
        def chunk(tag, raw):
            return struct.pack(">I", len(raw)) + tag + raw + struct.pack(">I", zlib.crc32(tag + raw))

        w, h = 361, 277
        rgb = self.sample(w, h).tobytes()
        passes = [(0, 0, 8, 8), (4, 0, 8, 8), (0, 4, 4, 8), (2, 0, 4, 4),
                  (0, 2, 2, 4), (1, 0, 2, 2), (0, 1, 1, 2)]
        lines = bytearray()
        for x0, y0, dx, dy in passes:
            for y in range(y0, h, dy):
                lines.append(0)
                for x in range(x0, w, dx):
                    i = (y*w + x)*3
                    lines.extend(rgb[i:i+3])
        ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 1)
        (self.out / "adam7.png").write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr)
                                               + chunk(b"IDAT", zlib.compress(lines)) + chunk(b"IEND", b""))
        self.run_case("adam7.png", "1", exe=exe)
        data = bytearray((self.out / "photo.png").read_bytes())
        data[-1] ^= 1
        (self.out / "damage.png").write_bytes(data)
        self.run_case("damage.png", "0", exe=exe)
        from esp32dsp import font_pack, tools
        _, bitmap = tools.firmware_font(ROOT)
        (self.out / "packed.bin").write_bytes(font_pack.pack(bitmap.read_bytes()))
        self.run_case(CHECKS / "display.cjs", bitmap, "frames.dat", exe="node")
        self.run_case(*args, CHECKS / "display.cpp", "tinfl.o", "-o", "display-zip.exe", exe="g++")
        self.run_case("packed.bin", "frames.dat", exe=self.out / "display-zip.exe")


if __name__ == "__main__":
    unittest.main()
