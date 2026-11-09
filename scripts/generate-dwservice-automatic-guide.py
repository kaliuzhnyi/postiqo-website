"""Build the two-page automatic setup guide in the manual guide's visual style.

Preserved Publisher and Windows screenshots are embedded unchanged, with vector
annotations. Requires ReportLab, Pillow and pypdf; render with Poppler for review.
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

from pypdf import PdfReader
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs/support/dwservice-windows-automatic"
MANUAL = ROOT / "docs/support/dwservice-windows"
MANUAL_URL = "https://postiqo.io/support/dwservice-windows.pdf"
PUBLIC_URL = "https://postiqo.io/support/dwservice-windows-automatic.pdf"

spec = importlib.util.spec_from_file_location("manual_guide", ROOT / "scripts/generate-dwservice-guide.py")
guide = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guide)
guide.PAGE_COUNT = 2


def title(c, number, heading, subtitle):
    guide.base(c, number, "AUTOMATIC INSTALLATION")
    c.bookmarkPage(f"step-{number}")
    c.addOutlineEntry(heading, f"step-{number}", 0)
    c.setFillColor(guide.BLUE)
    c.roundRect(40, 535, 58, 51, 12, stroke=0, fill=1)
    c.setFont("GuideBold", 23)
    c.setFillColor(guide.WHITE)
    c.drawCentredString(69, 551, f"{number:02d}")
    guide.paragraph(c, heading, 116, 585, 804, 25.5, 31, bold=True)
    guide.paragraph(c, subtitle, 116, 546, 804, 11.5, 16, color=guide.MUTED)


def strip(c, heading, text):
    c.setFillColor(guide.PALE)
    c.roundRect(40, 61, 880, 39, 8, stroke=0, fill=1)
    guide.label(c, heading, 54, 76, 9, guide.BLUE, True)
    guide.paragraph(c, text, 107, 86, 793, 10.5, 14)


def start_page(c, metadata):
    title(c, 1, "Install DWService automatically",
          "Silent setup from Publisher. No installer forms or support credentials to enter.")
    guide.action_list(c, [
        ("1", "Open About", "In Postiqo Publisher, choose <b>About</b> in the left sidebar."),
    ], 491)
    guide.screenshot(c, SOURCE / "screenshots/01-about.png", (40, 346, 256, 77), marks=[
        guide.mark(1, (3, 3, 428, 90), (0, 48)),
    ])
    y = guide.action_list(c, [
        ("2", "Choose automatic setup", "Under <b>Support</b>, find <b>2. Install automatically</b>. Click <b>Install automatically</b> once."),
    ], 323)
    y = guide.note(c, "Before you start", "Use Windows and keep an internet connection. Publisher supplies the support account details and computer name for you.", 40, y - 2, 256)
    guide.label(c, "ABOUT > SUPPORT", 338, 515, 8.5, guide.BLUE, True)
    guide.screenshot(c, SOURCE / "screenshots/02-support-options.png", (326, 130, 594, 372), marks=[
        guide.mark(2, metadata["button_box"], (400, 580)),
    ])
    guide.label(c, "Publisher downloads the official DWService installer and starts setup.", 338, 115, 8.3)
    strip(c, "NEXT", "If Windows asks for permission, follow page 2. Keep Publisher open while installation runs.")
    c.linkRect("", "step-2", (40, 61, 920, 100), relative=0, thickness=0)
    c.showPage()


def finish_page(c):
    title(c, 2, "Approve Windows and wait",
          "The installation is automatic. A Windows administrator prompt may still appear.")
    y = guide.action_list(c, [
        ("3", "Approve if Windows asks", "Check <b>DWAgent installer</b> and publisher <b>DWSNET s.r.l.</b>, then click <b>Yes</b>. If an administrator password is required, ask your administrator."),
        ("4", "Leave Publisher open", "Wait while Publisher downloads, verifies and installs DWAgent. Do not click the install button again."),
        ("5", "Check the result", "Wait for <b>Support Tools installed.</b> in Publisher. Send the computer name shown there to <b>support@postiqo.io</b>."),
    ], 491, kinds={"4": "wait", "5": "check"})
    guide.paragraph(c, "If DWAgent is already installed or an error appears, send the message to Support. Do not uninstall an existing agent just to retry.", 40, y + 2, 256, 10.4, 14.5, color=guide.MUTED)
    guide.screenshot(c, MANUAL / "screenshots/06.png", (326, 216, 594, 299), marks=[
        guide.mark(3, (22, 334, 208, 41), (125, 302)),
    ])
    guide.label(c, "Windows asks for permission before setup can continue.", 338, 201, 8.3)
    guide.note(c, "You control remote access", "DWAgent keeps remote support available even when Publisher is closed. You can <b>disable</b> or <b>uninstall</b> it in DWAgent - Monitor. See <link href=\"" + MANUAL_URL + "#page=17\" color=\"#0866D9\"><b>access controls in the full guide</b></link>.", 326, 185, 594)
    strip(c, "HELP", "For manual setup, open the full guide. For assistance, email support@postiqo.io.")
    c.linkURL(MANUAL_URL, (107, 66, 410, 95), relative=0)
    c.linkURL("mailto:support@postiqo.io", (575, 66, 905, 95), relative=0)
    c.showPage()


def build(output):
    metadata = json.loads((SOURCE / "sources.json").read_text(encoding="utf-8"))
    for item in metadata["screenshots"]:
        source = SOURCE / "screenshots" / item["file"]
        assert hashlib.sha256(source.read_bytes()).hexdigest() == item["sha256"], source
    guide.validate_sources(MANUAL / "screenshots")
    guide.register_fonts()
    output.parent.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(output), pagesize=(guide.W, guide.H), pageCompression=1, invariant=1)
    c.setTitle("Postiqo - Automatic DWService installation for Windows")
    c.setAuthor("Postiqo Support")
    c.setSubject("Two-page silent installation guide with Publisher screenshots and Windows approval")
    c.setCreator("Postiqo support documentation")
    c.setViewerPreference("DisplayDocTitle", "true")
    start_page(c, metadata)
    finish_page(c)
    c.save()
    reader = PdfReader(output)
    assert len(reader.pages) == 2
    text = "\n".join(page.extract_text() or "" for page in reader.pages)
    assert all(value in text for value in ("Install DWService automatically", "Approve Windows and wait", "DWSNET s.r.l.", "Support Tools installed."))
    assert not any(value in text for value in ("\u2013", "\u2014"))
    print(f"Created {output}: 2 pages, {output.stat().st_size:,} bytes")
    print(f"Permanent public URL: {PUBLIC_URL}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "output/pdf/dwservice-windows-automatic.pdf")
    build(parser.parse_args().output)
