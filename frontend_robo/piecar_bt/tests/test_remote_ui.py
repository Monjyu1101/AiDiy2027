"""Check local assets and both launchers without running Electron or touching a real robot."""
from html.parser import HTMLParser
import json
from hashlib import sha256
from io import BytesIO
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROBO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROBO))
import _robo_electron
import _robo_targets

TINY = ROBO / "tinybit_plus/aidiy_tinybit/remote"
PIE = ROBO / "piecar_bt/aidiy_piecar_bt/remote"
ASSETS = ROBO / "piecar/assets"


class Shell(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.by_id = {}
        self.assets = []
        self.controls = set()
        self.commands = []
        self.speeds = []
        self.counts = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            if attrs["id"] in self.by_id:
                raise ValueError(f"Duplicate element ID: {attrs['id']}")
            self.by_id[attrs["id"]] = attrs
        if tag == "link" and attrs.get("rel") == "stylesheet":
            self.assets.append(attrs["href"])
        if tag == "script" and "src" in attrs:
            self.assets.append(attrs["src"])
        if "data-window" in attrs:
            self.controls.add(attrs["data-window"])
        if "data-speed" in attrs:
            self.speeds.append(attrs)
        if "data-count" in attrs:
            self.counts.append(attrs)
        if "data-command" in attrs:
            self.commands.append(attrs)


class RemoteUI(unittest.TestCase):
    def test_direct_layout_uses_shared_assets_and_sd_footer(self):
        direct = ROBO / "piecar_direct/aidiy_piecar_direct/remote"
        for app in (PIE, direct):
            with self.subTest(app=app):
                page = (app / "index.html").read_text(encoding="utf-8")
                shell = Shell(page)
                self.assertIn(TINY / "style.css", {(app / ref).resolve() for ref in shell.assets})
                self.assertIn(ASSETS / "piecar.css", {(app / ref).resolve() for ref in shell.assets})
                self.assertTrue(all((app / ref).is_file() for ref in shell.assets))
                self.assertIn("id=\"transfer\"", page.split("<footer>", 1)[1].split("</footer>", 1)[0])
                self.assertEqual(shell.by_id["transfer"]["aria-haspopup"], "dialog")
                self.assertEqual(shell.by_id["camera-tab"]["aria-controls"], "camera-panel")
                self.assertIn("前方距離", page)
    def test_local_shells_use_the_same_desktop_assets(self):
        for app in (TINY, PIE):
            with self.subTest(app=app):
                dom = Shell((app / "index.html").read_text(encoding="utf-8"))
                assets = {(app / url).resolve() for url in dom.assets}
                for asset in assets:
                    self.assertTrue(asset.is_relative_to(ROBO))
                    self.assertTrue(asset.is_file(), asset)
                self.assertIn(TINY / "style.css", assets)
                self.assertIn(ROBO / "desktop/title.js", assets)
                self.assertIn(ROBO / "desktop/device-picker.js", assets)
                controls = {"説明", "最小", "最大", "終了"}
                if app == PIE:
                    controls.add("組み立て")
                self.assertEqual(dom.controls, controls)
                for field in ("fold", "pin", "select", "devices", "cancel"):
                    self.assertIn(field, dom.by_id)

        pie = Shell((PIE / "index.html").read_text(encoding="utf-8"))
        for name in ("camera", "pc"):
            self.assertEqual(pie.by_id[f"{name}-tab"]["aria-controls"], f"{name}-panel")
            self.assertEqual("hidden" in pie.by_id[f"{name}-panel"], name != "camera")
        self.assertEqual(pie.by_id["camera-tab"]["aria-pressed"], "true")
        self.assertEqual(pie.by_id["pc-tab"]["aria-pressed"], "false")
        self.assertNotIn("drive-tab", pie.by_id)
        self.assertIn("pause-video", pie.by_id)
        self.assertEqual(
            [(attrs["data-dir"], attrs["data-command"]) for attrs in pie.commands],
            [("E", "PL1#"), ("A", "PF1#"), ("F", "PR1#"), ("C", "PT1#"),
             ("0", "0#"), ("D", "PU1#"), ("B", "PB1#")],
        )
        self.assertEqual({attrs["data-command"] for attrs in pie.commands if "data-turn" in attrs},
                         {"PT1#", "PU1#"})
        self.assertTrue(all("disabled" in attrs for attrs in pie.commands))
        tiny = Shell((TINY / "index.html").read_text(encoding="utf-8"))
        for key, pie_settings, tiny_settings in [("data-speed", pie.speeds, tiny.speeds),
                                                 ("data-count", pie.counts, tiny.counts)]:
            self.assertEqual([(a[key],a["aria-pressed"]) for a in pie_settings],
                             [(a[key],a["aria-pressed"]) for a in tiny_settings])
            self.assertTrue(all("disabled" in a for a in pie_settings))


    def test_product_waiting_image_has_a_local_fallback(self):
        html = (PIE / "index.html").read_text(encoding="utf-8")
        dom = Shell(html)
        fallback = dom.by_id["product-illustration"]
        photo = dom.by_id["product-photo"]
        self.assertTrue((PIE / fallback["src"]).is_file())
        self.assertNotIn("hidden", fallback)
        self.assertIn("hidden", photo)
        self.assertEqual((PIE / photo["src"]).resolve(),
                         ROBO / "piecar/.piecar/assets/piecar-product.jpg")
        self.assertIn("img-src 'self' blob:;", html)
        self.assertIn("connect-src 'none'", html)
        self.assertNotIn("https://osoyoo.com", html)
        for name in ("pc-built-in.svg", "usb-camera.svg"):
            relative = f"../../../tinybit_plus/aidiy_tinybit/remote/{name}"
            self.assertIn(f'src="{relative}"', html)
            self.assertTrue((PIE / relative).is_file())

    def test_setup_photo_validates_and_reuses_local_asset(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            work = root / ".piecar"
            work.mkdir()
            jpeg = b"\xff\xd8mock-jpeg"
            sample = BytesIO(jpeg)
            sample.geturl = lambda: _robo_targets.PIECAR_PHOTO_URL
            with patch.object(_robo_targets, "urlopen", return_value=sample) as request, \
                    patch.object(_robo_targets, "PIECAR_PHOTO_SHA256", sha256(jpeg).hexdigest()):
                self.assertTrue(_robo_targets.prepare_piecar_photo(work, root))
                self.assertTrue(_robo_targets.prepare_piecar_photo(work, root))
                request.assert_called_once()
                photo = work / "assets/piecar-product.jpg"
                self.assertEqual(photo.read_bytes(), jpeg)
                photo.unlink()
                with patch.object(_robo_targets, "urlopen", side_effect=OSError("offline")):
                    self.assertFalse(_robo_targets.prepare_piecar_photo(work, root))
                self.assertFalse(photo.exists())

    @unittest.skipUnless(shutil.which("node"), "Node.js is required")
    def test_both_public_entry_points_report_electron_not_http(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copytree(ROBO / "desktop", root / "desktop")
            shutil.copytree(ASSETS, root / "piecar/assets")
            for app, env, command in ((TINY, ".tinybit", "aidiy_tinybit"), (PIE, ".piecar", "aidiy_piecar_bt")):
                copy = root / app.relative_to(ROBO)
                shutil.copytree(app, copy)
                runtime = (root / "piecar" if app == PIE else copy.parents[1]) / env / "node_modules/electron"
                (runtime / "dist").mkdir(parents=True)
                (runtime / "dist/mock-electron").touch()
                (runtime / "package.json").write_text(json.dumps({"version": "44.13.2"}))
                args = ([sys.executable, "-B", copy.parent / "launch.py"] if app == PIE
                        else [shutil.which("node"), copy / "launch.cjs"])
                if app == PIE:
                    shutil.copy(PIE.parent / "launch.py", copy.parent / "launch.py")
                missing = subprocess.run([*args, "--check"], capture_output=True)
                self.assertNotEqual(missing.returncode, 0)
                (runtime / "path.txt").write_text("mock-electron")
                result = subprocess.run([*args, "--check"], check=True, capture_output=True, text=True)
                self.assertEqual(result.stdout.strip(), f"{command} / Electron 44.13.2")
                self.assertNotIn("127.0.0.1", result.stdout)
                if app == PIE:
                    illustration = root / "piecar/assets/piecar-product.svg"
                    illustration.unlink()
                    missing = subprocess.run([*args, "--check"], capture_output=True, text=True)
                    self.assertNotEqual(missing.returncode, 0)
                    self.assertIn(command, missing.stderr)
                    shutil.copy(ASSETS / illustration.name, illustration)

                if os.name != "nt":
                    executable = runtime / "dist/mock-electron"
                    executable.write_text('#!/bin/sh\nprintf "%s\\n" "$1"\n')
                    executable.chmod(0o755)
                    started = subprocess.run(args, check=True, capture_output=True, text=True)
                    self.assertEqual(started.stdout.strip(), str(copy))

    def test_piecar_setup_uses_the_tinybit_electron_pin(self):
        version = json.loads((ROBO / "tinybit_plus/package.json").read_text(encoding="utf-8"))["devDependencies"]["electron"]
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            with patch.object(_robo_electron,"node_tools",return_value=("node","npm")), \
                    patch.object(_robo_electron.subprocess,"run") as run, \
                    patch.object(_robo_electron,"prepare") as prepare:
                _robo_electron.install_piecar(work)
                args = run.call_args.args[0]
                self.assertEqual(args[-1], f"electron@{version}")
                self.assertIn("--ignore-scripts",args)
                prepare.assert_called_once_with(work,"PieCar","node")
            (work / "running").touch()
            with self.assertRaises(ValueError):
                _robo_electron.check_closed(work,"PieCar")


if __name__ == "__main__":
    unittest.main()
