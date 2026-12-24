# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
from html.parser import HTMLParser
from pathlib import Path
import unittest
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
PAGES = [ROOT / "_index.html", ROOT / "aidiy_esp32dsp/_index.html",
         ROOT / "0_hardware/初回設定メモ.html", *sorted(ROOT.glob("[0-3]_*/_index.html"))]


class Guide(HTMLParser):
    def __init__(self, file):
        super().__init__()
        self.refs, self.ids, self.active = [], set(), []
        self.feed(file.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.add(attrs["id"])
        if attrs.get("aria-current") == "page":
            self.active.append(attrs.get("href"))
        for key in ("href", "src"):
            if key in attrs:
                self.refs.append(attrs[key])


class Guides(unittest.TestCase):
    def test_local_files_and_anchors(self):
        self.assertEqual(len(PAGES), 7)
        pages = {file.resolve(): Guide(file) for file in PAGES}
        for file, page in pages.items():
            with self.subTest(page=file):
                self.assertEqual(len(page.active), 1)
                self.assertIn("top", page.ids)
                for ref in page.refs:
                    url = urlsplit(ref)
                    if url.scheme:
                        self.assertEqual(url.scheme, "https")
                        continue
                    target = (file.parent / unquote(url.path)).resolve() if url.path else file
                    self.assertTrue(target.is_file(), ref)
                    self.assertNotEqual(target.suffix.lower(), ".md", ref)
                    if target.suffix == ".html" and url.fragment:
                        self.assertIn(unquote(url.fragment), pages[target].ids, ref)


if __name__ == "__main__":
    unittest.main()
