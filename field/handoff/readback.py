"""Project-owned, read-only operation for the public, single-revision example.

The Harness supplies five authorized paths. Do not import the writer or its
verifiers. Parse the literal choices before looking at any formula cache.
"""
import csv
import hashlib
import json
import math
from fractions import Fraction
from xml.etree import ElementTree as ET
from zipfile import ZipFile


NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
HARN = "45b8d5fa06f744e035667becd115bef1b1b212e1"
SOURCE = "e3e97c3a0e350dc59ce3140986284b10a833e89681a578693ab56878a0c85acd"
TITLES = ("Plan", "Trials", "Review log", "Revisions", "Camera")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def digest(value):
    wire = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(wire.encode("utf-8")).hexdigest()


def read_sheet(archive, index):
    """Only the pinned export format is supported. No spreadsheet code runs."""
    xml = ET.fromstring(archive.read(f"xl/worksheets/sheet{index}.xml"))
    cells = {}
    for row in xml.find(NS + "sheetData"):
        for cell in row.findall(NS + "c"):
            ref = cell.attrib["r"]
            require(ref not in cells, "Repeated cell " + ref)
            if cell.get("t") == "inlineStr":
                value = cell.findtext(NS + "is/" + NS + "t")
            else:
                value = cell.findtext(NS + "v")
            cells[ref] = (value or "", cell.find(NS + "f") is not None)

    def get(address, cached=False):
        where = TITLES[index - 1] + "!" + address
        require(address in cells, "Missing " + where)
        value, formula = cells[address]
        require(formula == cached, "Unexpected cell type at " + where)
        return value

    return get


def read_public_book(workbook):
    with ZipFile(workbook) as archive:
        parts = archive.infolist()
        require(len(parts) == len(set(archive.namelist())) == 12, "Unexpected XLSX parts")
        require(sum(part.file_size for part in parts) <= 1_000_000, "Oversized example")
        # The fixed workbook and relationship map bind sheet numbers to names.
        for part, expected in (
            ("xl/workbook.xml", "2e5c399af6fdef6fa3ab89eef4ac56c616dbe329d5a22256f9c399900ea27c72"),
            ("xl/_rels/workbook.xml.rels", "9fb54468de6f1673c01f6df0e9e684979e3ff3a40c02be5c0ee99d3b273fa5d2"),
        ):
            require(hashlib.sha256(archive.read(part)).hexdigest() == expected, "Sheet map changed")
        return [read_sheet(archive, i) for i in range(1, 5)]


def rebuild(rows, choices, target):
    """Treat each represented length equally, including when just one run survives."""
    groups = {int(row["length_mm"]): [] for row in rows}
    for row, choice in zip(rows, choices, strict=True):
        if choice == "use":
            period = Fraction(row["seconds"]) / int(row["cycles"])
            groups[int(row["length_mm"])].append(period ** 2)
    means, by_length, repeats = [], [], []
    for mm, values in sorted(groups.items()):
        n = len(values)
        gap = max(0, target - n)
        by_length.append({"mm": mm, "used": n, "repeat": gap})
        repeats.extend([mm] * gap)
        if n:
            means.append((Fraction(mm, 1000), sum(values) / n))
    k = len(means)
    require(k >= 3, "Expected at least three represented lengths")
    xbar, ybar = (sum(column) / k for column in zip(*means))
    slope = sum((x - xbar) * (y - ybar) for x, y in means) / sum((x - xbar) ** 2 for x, _ in means)
    require(slope > 0, "Expected a positive slope")
    return {
        "used": choices.count("use"), "repeats": len(repeats), "repeatMm": repeats,
        "byLength": by_length, "g": round(4 * math.pi ** 2 / float(slope), 10),
    }


def read_cache(plan, target, mm_list):
    require(int(plan("B5")) == target, "Plan!B5 differs from the sealed target")
    by_length, repeats = [], []
    for row, mm in enumerate(mm_list, 12):
        require(int(plan(f"A{row}")) == mm, f"Plan!A{row} length mismatch")
        used = int(plan(f"E{row}", True))
        gap = int(plan(f"H{row}", True))
        require(0 <= gap <= target, f"Plan!H{row} outside target")
        by_length.append({"mm": mm, "used": used, "repeat": gap})
        repeats.extend([mm] * gap)
    return {
        "used": int(plan("B9", True)), "repeats": int(plan("H9", True)), "repeatMm": repeats,
        "byLength": by_length, "g": round(float(plan("F9", True)), 10),
    }


def check_handoff(trials, first, second, decisions, workbook):
    """Return a normal receipt even for a detected business mismatch."""
    with trials.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream, strict=True))
    initial, alternate = load(first), load(second)
    require(initial["env"]["harness"] == alternate["env"]["harness"] == HARN, "Wrong Harness capture")
    require(initial["env"]["weights"] == alternate["env"]["weights"], "Different captured weights")
    revision, = load(decisions)
    sealed = {k: revision[k] for k in ("schema", "source", "revision", "parent", "draft")}
    require(revision["schema"] == "before-the-fit/receipt-1" and revision["source"] == SOURCE,
            "Wrong public capture")
    require(revision["revision"] == 1 and revision["parent"] is None, "Expected the first revision")
    require(digest(sealed) == revision["seal"], "Decision digest mismatch")
    draft, recorded = revision["draft"], revision["result"]
    require(len(rows) == len({row["id"] for row in rows}) == 30, "Expected 30 distinct trials")
    plan, book, log, versions = read_public_book(workbook)
    expected, entered, edits, witnesses, blocked = [], [], [], [], []
    sources = zip(rows, initial["rows"], alternate["rows"], draft["items"], strict=True)
    for i, (row, one, two, item) in enumerate(sources):
        n, j, key = i + 5, i + 2, row["id"]
        require(key == one["id"] == two["id"] == item["id"] == book(f"A{n}") == log(f"B{j}"),
                f"ID mismatch at Trials!A{n}")
        for col, field in (("B", "length_mm"), ("C", "cycles"), ("D", "seconds")):
            raw, saved = row[field], book(f"{col}{n}")
            require((not raw and not saved) or (raw and saved and Fraction(raw) == Fraction(saved)),
                    f"Source mismatch at Trials!{col}{n}")
        note = row["note"]
        require(note == book(f"E{n}"), f"Note mismatch at Trials!E{n}")
        a, b = json.loads(one["raw"]), json.loads(two["raw"])
        require(one["finish"] == two["finish"] == "stop", "Incomplete reply " + key)
        require(all(answer["quote"] and answer["quote"] in note for answer in (a, b)),
                "Missing source span " + key)
        require(a["state"] == book(f"F{n}") == log(f"E{j}") and book(f"G{n}") == "yes" and
                a["quote"] == book(f"L{n}") == log(f"F{j}") and b["quote"] == log(f"G{j}") and
                one["request"] == log(f"I{j}"), "Captured reply mismatch " + key)
        require(log(f"A{j}") == "1" and item["choice"] == log(f"C{j}") and
                item["reason"] == log(f"D{j}") and revision["seal"] == log(f"J{j}"),
                "Decision log mismatch " + key)
        literal = book(f"I{n}")
        if not row["cycles"] or not row["seconds"]:
            require(not literal and item["choice"] == "block", "Incomplete trial released " + key)
            choice = "block"
            blocked.append(key)
        else:
            require(literal in ("Use", "Hold"), f"Invalid entry at Trials!I{n}")
            choice = literal.lower()
        expected.append(item["choice"])
        entered.append(choice)
        cached = book(f"J{n}", True)
        require(cached == item["choice"].title(), f"Original working cache differs at Trials!J{n}")
        if choice != item["choice"]:
            edits.append({"id": key, "cell": f"Trials!I{n}", "sealed": item["choice"].title(),
                          "read": literal, "cachedCell": f"Trials!J{n}", "cached": cached})
        if key in ("B3", "F3"):
            witnesses.append({
                "id": key, "csvLine": i + 2, "noteCell": f"Trials!E{n}", "note": note,
                "first": a, "alternate": b, "firstRequest": one["request"], "secondRequest": two["request"],
                "logCell": f"Review log!C{j}", "sealed": item["choice"], "basis": item["reason"],
                "choiceCell": f"Trials!I{n}", "read": literal,
                "cacheCell": f"Trials!J{n}", "cached": cached,
            })
    require(blocked == ["B4", "E2"] and len(witnesses) == 2, "Unexpected example rows")
    original = rebuild(rows, expected, draft["target"])
    current = rebuild(rows, entered, draft["target"])
    saved = read_cache(plan, draft["target"], [item["mm"] for item in original["byLength"]])
    bins = [{"mm": item["mm"], "used": len(item["use"]), "repeat": item["gap"]}
            for item in recorded["lengths"]]
    require(bins == original["byLength"] and recorded["accepted"] == original["used"] and
            recorded["gap"] == original["repeats"] and recorded["g"] == original["g"],
            "Stored result differs from the sealed choices")
    require(versions("G2") == revision["seal"] and versions("I2") == SOURCE and
            int(versions("C2")) == original["used"] and int(versions("E2")) == original["repeats"],
            "Revision worksheet differs from the decision log")
    require(saved == original, "Expected the original Plan caches in this controlled exercise")
    return {
        "matchesSeal": not edits, "notesChecked": len(rows), "quotesChecked": 2 * len(rows),
        "blocked": blocked, "decision": revision["seal"], "target": draft["target"],
        "changes": edits, "witnesses": witnesses, "fromSeal": original, "fromColumnI": current,
        "cachedPlan": saved, "cacheMatchesColumnI": current == saved,
    }
