"""Check the PieCar browser shell through its actual loopback entry point."""
from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess
import sys
import unittest
import urllib.error
import urllib.request

HERE = Path(__file__).resolve().parent
LAUNCH = HERE.parent / "aidiy_piecar/launch.py"
TINY_STYLE = HERE.parents[1] / "tinybit_plus/aidiy_tinybit/remote/style.css"


class Shell(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.by_id = {}
        self.styles = []
        self.commands = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            if attrs["id"] in self.by_id:
                raise ValueError(f"Duplicate element id: {attrs['id']}")
            self.by_id[attrs["id"]] = attrs
        if tag == "link" and attrs.get("rel") == "stylesheet":
            self.styles.append(attrs["href"])
        if "data-command" in attrs:
            self.commands.append(attrs)


class RemoteUI(unittest.TestCase):
    def test_launcher_styles_and_shell(self):
        with subprocess.Popen([sys.executable, "-B", str(LAUNCH), "--no-browser"],
                              stdout=subprocess.PIPE, encoding="utf-8") as process:
            try:
                started = process.stdout.readline()
                url = re.search(r"http://127\.0\.0\.1:\d+/", started).group()
                with urllib.request.urlopen(url, timeout=3) as response:
                    html = response.read().decode()
                dom = Shell(html)
                self.assertEqual(dom.styles, ["/robo-style.css", "/piecar.css"])
                for path in dom.styles:
                    with urllib.request.urlopen(url + path.lstrip("/"), timeout=3) as response:
                        self.assertEqual(response.headers.get_content_type(), "text/css")
                        css = response.read()
                    if path == "/robo-style.css":
                        self.assertEqual(css, TINY_STYLE.read_bytes())
                for name in ("camera", "pc"):
                    self.assertEqual(dom.by_id[f"{name}-tab"]["aria-controls"], f"{name}-panel")
                    self.assertEqual("hidden" in dom.by_id[f"{name}-panel"], name != "camera")
                self.assertEqual(dom.by_id["camera-tab"]["aria-pressed"], "true")
                self.assertEqual(dom.by_id["pc-tab"]["aria-pressed"], "false")
                self.assertNotIn("drive-tab", dom.by_id)
                self.assertIn("pause-video", dom.by_id)
                self.assertEqual({item["data-command"] for item in dom.commands},
                                 {"PF1#", "PL1#", "0#", "PR1#", "PB1#"})
                self.assertTrue(all("disabled" in item for item in dom.commands))
                with urllib.request.urlopen(url + "remote.js", timeout=3) as response:
                    self.assertEqual(response.headers.get_content_type(), "text/javascript")
                with self.assertRaises(urllib.error.HTTPError) as e:
                    urllib.request.urlopen(url + "tinybit_plus/aidiy_tinybit/remote/style.css", timeout=3)
                self.assertEqual(e.exception.code, 404)
            finally:
                process.terminate()
                process.wait(timeout=5)


if __name__ == "__main__":
    unittest.main()
