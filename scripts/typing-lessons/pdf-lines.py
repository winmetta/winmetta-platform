#!/usr/bin/env -S uv run --quiet --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["pymupdf", "fonttools"]
# ///
"""Reads a class PDF that has a text layer and prints its lines as JSON, with each piece of text tagged by the
embedded font's real family (docs/typing-lessons.md section 5): `innwa` for Win Innwa, `latin` for anything else.

The PDFs hide the real font names (CIDFont+F1, F2, ...) and Win Innwa text is made of ASCII letters, so the text
alone cannot tell English from Burmese; the family name inside each embedded font file can.

Usage: pdf-lines.py FILE.pdf > lines.json
Output: {"pages": [[{"bbox": [x0, y0, x1, y1], "segments": [{"font": "innwa"|"latin", "text": "..."}]}, ...], ...]}
The bounding box is in PDF points from the top left, so a later step can pair a word with its gloss by row.
"""
import io
import json
import sys

import pymupdf
from fontTools.ttLib import TTFont

INNWA = ("win innwa", "win   innwa")


def family_of(doc, xref, cache):
    if xref not in cache:
        try:
            name = TTFont(io.BytesIO(doc.extract_font(xref)[3]))["name"].getDebugName(1) or ""
        except Exception:
            name = ""
        cache[xref] = name.lower()
    return cache[xref]


def main(path):
    doc = pymupdf.open(path)
    cache = {}
    pages = []
    for page in doc:
        # The base font names repeat on a page only for fonts of one family (checked on the Practice PDF).
        kinds = {}
        for f in page.get_fonts():
            fam = family_of(doc, f[0], cache)
            kinds[f[3]] = "innwa" if fam.startswith(INNWA) else "latin"
        lines = []
        for block in page.get_text("dict")["blocks"]:
            for line in block.get("lines", []):
                segments = []
                for span in line["spans"]:
                    text = span["text"]
                    if not text.strip():
                        continue
                    kind = kinds.get(span["font"], "latin")
                    if segments and segments[-1]["font"] == kind:
                        segments[-1]["text"] += text
                    else:
                        segments.append({"font": kind, "text": text})
                if segments:
                    lines.append({"bbox": [round(v, 1) for v in line["bbox"]], "segments": segments})
        pages.append(lines)
    json.dump({"pages": pages}, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: pdf-lines.py FILE.pdf")
    main(sys.argv[1])
