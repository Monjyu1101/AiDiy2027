# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""Coreホスト上でPDFを作成し、選択したOS印刷キューへ渡す。"""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory

from .paper import 用紙, 用紙サイズ型

PDF_LIMIT = 10 * 1024 * 1024


class DeviceError(Exception):
    """依頼内容やローカルの実行パスを画面に漏らさないエラー。"""


def command(argv, timeout=12, locale=None, variables=None):
    env = dict(os.environ) if locale or variables else None
    if locale:
        env["LC_ALL"] = locale
    if variables:
        env.update(variables)
    return subprocess.run(argv, stdin=subprocess.DEVNULL, capture_output=True, timeout=timeout,
                          env=env, creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)


def executable(env_name, names, extra=()):
    if override := os.environ.get(env_name):
        path = Path(override)
        return str(path.resolve()) if path.is_absolute() and path.is_file() else None
    return next((p for n in names if (p := shutil.which(n))), None) or next(
        (str(p) for p in extra if p.is_file()), None)


def browser():
    roots = [Path(p) for name in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA") if (p := os.environ.get(name))]
    return executable("AIDIY_PDF_BROWSER", ("chrome", "google-chrome", "chromium", "msedge"),
                      [r / p for r in roots for p in ("Google/Chrome/Application/chrome.exe",
                                                      "Microsoft/Edge/Application/msedge.exe")])


def render(html):
    exe = browser()
    if not exe:
        raise DeviceError("PDF生成にはCoreホストにChrome、EdgeまたはChromiumが必要です。")
    try:
        with TemporaryDirectory(prefix="aidiy-pdf-") as tmp:
            folder = Path(tmp)
            source, output = folder / "view.html", folder / "slip.pdf"
            source.write_text(html, encoding="utf-8")
            p = command([exe, "--headless", "--disable-background-networking", "--no-first-run",
                         "--disable-extensions", "--no-pdf-header-footer",
                         f"--user-data-dir={folder / 'profile'}",
                         f"--print-to-pdf={output}", source.as_uri()], timeout=75)
            if p.returncode != 0:
                raise DeviceError("PDFを生成できませんでした。Coreホストのブラウザーを確認してください。")
            with output.open("rb") as file:
                pdf = file.read(PDF_LIMIT + 1)
            if not valid_pdf(pdf):
                raise DeviceError("生成されたPDFが不正か、10 MiBを超えています。")
            return pdf
    except (OSError, subprocess.TimeoutExpired):
        raise DeviceError("PDF生成に失敗しました。Coreホストのブラウザーを確認してください。") from None


def valid_pdf(content):
    return len(content) <= PDF_LIMIT and content.startswith(b"%PDF-") and content.rstrip().endswith(b"%%EOF")


def sumatra():
    roots = [Path(p) for name in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA") if (p := os.environ.get(name))]
    managed = Path.home() / ".aidiy" / "bin" / "sumatrapdf" / "SumatraPDF.exe"
    if not os.environ.get("AIDIY_PRINT_SUMATRA") and managed.is_file():
        return str(managed)
    return executable("AIDIY_PRINT_SUMATRA", ("SumatraPDF.exe",),
                      [r / p for r in roots for p in ("SumatraPDF/SumatraPDF.exe",
                                                     "Programs/SumatraPDF/SumatraPDF.exe")])


def printers():
    try:
        if os.name == "nt":
            exe = shutil.which("powershell.exe")
            if not exe:
                return []
            result = command([exe, "-NoProfile", "-NonInteractive", "-Command",
                              "[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); "
                              "ConvertTo-Json -InputObject @((Get-Printer -ErrorAction Stop).Name) -Compress"])
            if result.returncode != 0:
                raise DeviceError("Coreホストのプリンターを取得できません。")
            names = json.loads(result.stdout.decode("utf-8-sig"))
        else:
            exe = shutil.which("lpstat")
            if not exe:
                return []
            result = command([exe, "-p"], locale="C")
            if result.returncode != 0:
                return []
            names = re.findall(r"^printer ([^\s]+) ", result.stdout.decode("utf-8", "replace"), re.M)
        return sorted({n for n in (names or []) if isinstance(n, str) and 0 < len(n) <= 240
                       and not n.startswith("-") and n.isprintable()})
    except (OSError, ValueError, subprocess.TimeoutExpired):
        raise DeviceError("Coreホストのプリンターを取得できません。") from None


def print_command(printer, copies, path, 用紙サイズ: 用紙サイズ型 | None = None):
    if os.name == "nt":
        if not (exe := sumatra()):
            raise DeviceError("WindowsのCore / AppsセットアップでSumatraPDFを配置してください。")
        settings = f"{copies}x"
        if 用紙サイズ is not None:
            settings += f",fit,portrait,{用紙[用紙サイズ][2]}"
        return [exe, "-silent", "-print-to", printer, "-print-settings", settings, str(path)]
    if not (exe := shutil.which("lp")):
        raise DeviceError("印刷にはCoreホストにCUPSのlpコマンドが必要です。")
    argv = [exe, "-d", printer, "-n", str(copies)]
    if 用紙サイズ is not None:
        argv.extend(["-o", f"media={用紙[用紙サイズ][3]}", "-o", "orientation-requested=3", "-o", "fit-to-page"])
    return [*argv, "--", str(path)]


def queue_idle(printer):
    """指定先に未処理のOSジョブがない場合のみ送信を許可する。"""
    try:
        if os.name == "nt":
            if not (exe := shutil.which("powershell.exe")):
                raise DeviceError("OSの印刷キューを確認できません。")
            checked = command([exe, "-NoProfile", "-NonInteractive", "-Command",
                               "@(Get-PrintJob -PrinterName $env:AIDIY_QUEUE_PRINTER -ErrorAction Stop | "
                               "Where-Object { $_.JobStatus -notin @('Printed','Completed') }).Count"],
                              timeout=8, variables={"AIDIY_QUEUE_PRINTER": printer})
            if checked.returncode != 0 or not checked.stdout.strip().isdigit():
                raise DeviceError("OSの印刷キューを確認できません。")
            return int(checked.stdout.strip()) == 0
        if not (exe := shutil.which("lpstat")):
            raise DeviceError("OSの印刷キューを確認できません。")
        checked = command([exe, "-W", "not-completed", "-o", printer], timeout=8, locale="C")
        if checked.returncode != 0:
            raise DeviceError("OSの印刷キューを確認できません。")
        return not checked.stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        raise DeviceError("OSの印刷キューを確認できません。") from None


def spool(argv):
    # 起動後の非ゼロ・タイムアウトは、一部が送信済みの可能性もある。
    result = command(argv, timeout=60, locale="C" if os.name != "nt" else None)
    if result.returncode != 0:
        raise DeviceError("スプーラー受付を確認できません。再印刷前にプリンターを確認してください。")
    if os.name == "nt":
        return None
    match = re.search(rb"^request id is ([^\s]+)", result.stdout, re.M)
    return match.group(1).decode("utf-8", "replace")[:240] if match else None
