"""In-memory fault checks for the public five-sheet example. Run python -B test_export.py ROOT."""
import argparse
import copy
import io
import json
from pathlib import Path
import sys
from unittest.mock import patch
from xml.etree import ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_export as checker


def require_rejection(label, needle, call):
    try:
        call()
    except ValueError as exc:
        if needle not in str(exc):
            raise AssertionError(f"{label}: unexpected reason {exc}") from exc
        print(f"PASS {label} -> {exc}")
        return 1
    raise AssertionError(f"Unexpectedly accepted {label}")


def change_cell(data, addr, value, field):
    root = ET.fromstring(data)
    cell = root.find(f'.//{checker.NS}c[@r="{addr}"]')
    if cell is None:
        raise AssertionError("Fixture has no " + addr)
    if field == "fill":
        if len(cell):
            raise AssertionError("Expected blank " + addr)
        cell.set("t", "n")
        target = ET.SubElement(cell, checker.NS + "v")
    else:
        target = cell.find(".//" + checker.NS + field)
        if target is None or target.text == value:
            raise AssertionError("Fixture differs at " + addr)
    target.text = value
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def repack(parts, number=0, edit=None):
    raw = io.BytesIO()
    with ZipFile(raw, "w", ZIP_DEFLATED) as z:
        for name, blob in parts.items():
            if name == f"xl/worksheets/sheet{number}.xml":
                blob = edit(blob)
            z.writestr(name, blob)
    return raw.getvalue()


def test(root):
    repo = Path(root)
    original = checker.verify(repo)
    directory = repo/"field/example"
    xlsx, log = directory/"Before-the-Fit.xlsx", directory/"Decisions.json"
    with ZipFile(xlsx) as z:
        parts = {name: z.read(name) for name in z.namelist()}
    rows = checker.original(repo)["rows"]
    history, computations = checker.ledger(rows, log.read_bytes())
    measures, _ = checker.camera(repo/"field")
    expected = checker.tables(checker.original(repo), history, computations, measures)

    def book(blob):
        checker.workbook(blob, expected, len(history))

    def check_log(records):
        checker.ledger(rows, json.dumps(records).encode("utf8"))

    cases = [
        (1, "A3", "t", "All decisions manual"),
        (1, "B5", "v", "4"),
        (1, "F9", "f", "0"),
        (1, "F9", "v", "9.80665"),
        (1, "H13", "v", "0"),
        (2, "C13", "fill", "20"),
        (2, "D26", "fill", "34.70"),
        (2, "I32", "t", "Use"),
        (2, "J32", "v", "Use"),
        (2, "K5", "v", "2"),
        (3, "C9", "t", "hold"),
        (3, "I9", "t", "0"*64),
        (4, "G2", "t", "0"*64),
        (5, "H2", "v", "21"),
        (5, "I2", "fill", "25"),
        (5, "K3", "t", "35, 36, 399, 400"),
        (5, "F4", "t", "ten"),
        (5, "H12", "v", "1"),
    ]
    count = 0
    for number, address, tag, value in cases:
        where = f"{checker.TITLES[number-1]}!{address}"
        blob = repack(parts, number, lambda data: change_cell(data, address, value, tag))
        count += require_rejection(f"{where} ({tag})", where, lambda: book(blob))

    for label, needle, edit in [
        ("extra XML declaration", "unexpected or excessive XML",
         lambda data: data.replace(b"<worksheet ", b"<!DOCTYPE worksheet><worksheet ", 1)),
        ("excessive compression ratio", "Unsupported ZIP entry", lambda data: b" "*100000),
    ]:
        damaged = repack(parts, 5, edit)
        count += require_rejection(label, needle, lambda: book(damaged))

    for label, needle, fields, value in [
        ("changed result with intact seal", ".result.g", ["result", "g"], 9.80665),
        ("changed target", "decision SHA-256", ["draft", "target"], 8),
        ("accept incomplete B4", "B4 missing measurement", ["draft", "items", 8, "choice"], "use"),
        ("unrelated source", ".source", ["source"], "0"*64),
    ]:
        altered = copy.deepcopy(history)
        target = altered[0]
        for key in fields[:-1]:
            target = target[key]
        target[fields[-1]] = value
        count += require_rejection(label, needle, lambda: check_log(altered))

    # Recompressing unmodified parts preserves the cell values, but changes the byte receipt.
    # A trailing space in the JSON also preserves the decisions while changing the file digest.
    repacked = repack(parts)
    book(repacked)
    if checker.sha(repacked) == original["book_sha256"]:
        raise AssertionError("Expected a different ZIP encoding")
    read_original = checker.read
    for file, new_bytes, reason in [(xlsx, repacked, "workbook SHA-256"),
                                   (log, log.read_bytes()+b" ", "ledger byte SHA-256")]:
        def read_override(path, *args):
            return new_bytes if path == file else read_original(path, *args)
        with patch.object(checker, "read", read_override):
            count += require_rejection("byte change, values intact", reason, lambda: checker.verify(repo))
    print(f"PASS: original example and {count} targeted rejections. All mutations were in memory.")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("root", type=Path)
    test(p.parse_args().root)
