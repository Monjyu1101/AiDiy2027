"""PieCar の日本語ガイドをセットアップ・通信・実機なしで検査する。"""
from html.parser import HTMLParser
from pathlib import Path
import unittest
from urllib.parse import unquote, urlsplit

ROBO = Path(__file__).resolve().parents[1]
HOME = ROBO / "piecar/_index.html"


class Guide(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids = []
        self.links = []
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        for key in ("src", "href"):
            if key in attrs:
                self.links.append((tag, attrs[key]))


class PieCarGuides(unittest.TestCase):
    def test_chapters_and_local_links(self):
        # リモコン本体の remote/index.html と生成物の .piecar は対象外。
        pages = {file.resolve(): Guide(file)
                 for folder in ("piecar", "piecar_bt", "piecar_direct")
                 for pattern in ("*.html", "*/*.html")
                 for file in (ROBO / folder).glob(pattern)
                 if file.parent.name != ".piecar"}
        pending = [HOME]
        visited = set()
        while pending:
            page = pending.pop()
            if page in visited:
                continue
            visited.add(page)
            guide = pages[page]
            self.assertEqual(len(guide.ids), len(set(guide.ids)), page)
            for tag, link in guide.links:
                with self.subTest(page=page.relative_to(ROBO), link=link):
                    ref = urlsplit(link)
                    if tag == "a" and ref.scheme == "https":
                        continue
                    self.assertFalse(ref.scheme or ref.netloc)
                    target = (page.parent / unquote(ref.path)).resolve() if ref.path else page
                    self.assertTrue(target.is_relative_to(ROBO) and target.is_file(), target)
                    if target.suffix == ".html":
                        self.assertIn(target, pages)
                        if ref.fragment:
                            self.assertIn(unquote(ref.fragment), pages[target].ids)
                        pending.append(target)
        self.assertEqual(visited, set(pages), "総合ガイドから開けない章があります")
