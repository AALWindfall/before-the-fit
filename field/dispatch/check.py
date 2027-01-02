"""Read-only SparkACEHarness operation for the published, fixed teaching export.

Rebuild both CSV fingerprints, both decisions and both fits independently of the
web app. A valid reply to a different plan is an ordinary comparison outcome.
"""
import csv
import hashlib
import io
import json
import math
import re
from decimal import Decimal
from fractions import Fraction
from xml.etree import ElementTree as ET
from zipfile import ZipFile


BOOK = "13b9bc17324bbb7d9b6ddb3e18b67b144a617619dcc8837219acbd22b9cfc5a2"
SOURCE = "e3e97c3a0e350dc59ce3140986284b10a833e89681a578693ab56878a0c85acd"
COLUMNS = ("id", "length", "cycles", "seconds", "note")
NAMES = ("Plan", "Trials", "Review log", "Revisions")
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def distinct(pairs):
    result = dict(pairs)
    require(len(pairs) == len(result), "Repeated JSON field")
    return result


def load(path):
    require(0 < path.stat().st_size < 200_000, "Unexpected fixture size")
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=distinct)


def digest(value):
    # The sealed objects use ASCII keys, strings, integers, booleans and null.
    body = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(body.encode("utf-8")).hexdigest()


def check_revision(item, source):
    keys = ("schema", "source", "revision", "parent", "draft")
    require(item["schema"] == "before-the-fit/receipt-1" and item["source"] == source,
            "Wrong revision source")
    require(item["revision"] == 1 and item["parent"] is None, "Expected a first revision")
    require(item["seal"] == digest({k: item[k] for k in keys}), "Decision digest mismatch")


def align(plan, reply):
    """Validate a reply on its own terms before comparing it to the saved export."""
    require(isinstance(reply, dict) and set(reply) == {"schema", "plan", "readings", "digest"} and
            reply["schema"] == "before-the-fit/reply-1", "Unexpected reply")
    require(isinstance(reply["plan"], str) and re.fullmatch("[0-9a-f]{64}", reply["plan"]),
            "Invalid reply plan key")
    require(digest({k: reply[k] for k in ("schema", "plan", "readings")}) == reply["digest"],
            "Reply digest mismatch")
    slots = {row["id"]: row["length"] for row in plan["slots"]}
    entries = reply["readings"]
    require(isinstance(entries, list) and 0 < len(entries) <= len(slots), "Invalid row count")
    found = {}
    for row in entries:
        require(isinstance(row, dict) and set(row) == set(COLUMNS) and
                all(isinstance(v, str) for v in row.values()), "Unexpected reading fields")
        key = row["id"]
        require(key in slots and key not in found, "Unknown or repeated ID")
        require(row["length"] == slots[key], "Wrong length")
        for field in ("cycles", "seconds"):
            value = row[field]
            require(len(value) <= 20 and re.fullmatch(r"[0-9]+(?:\.[0-9]+)?", value) and
                    len(value.replace(".", "").strip("0")) <= 15 and Decimal(value) > 0,
                    "Invalid measurement")
        cycles = Decimal(row["cycles"])
        require(int(cycles) == cycles and cycles <= 2**53 - 1, "Invalid count")
        note = row["note"]
        require(not re.search(r"[\x00-\x1f\ud800-\udfff\ufffe\uffff]", note) and
                len(note.encode("utf-16-le")) <= 480, "Invalid note")
        found[key] = row
    return [found[key] for key in slots if key in found]


def sheet(archive, number):
    xml = ET.fromstring(archive.read(f"xl/worksheets/sheet{number}.xml"))
    cells = {}
    for item in xml.iter(NS + "c"):
        ref = item.attrib["r"]
        require(ref not in cells, "Duplicate cell")
        field = NS + "is/" + NS + "t" if item.get("t") == "inlineStr" else NS + "v"
        cells[ref] = (item.findtext(field) or "", item.find(NS + "f") is not None)

    def value(ref, formula=False):
        where = NAMES[number - 1] + "!" + ref
        require(ref in cells and cells[ref][1] == formula, "Expected cell type at " + where)
        return cells[ref][0]
    return value


def csv_hash(rows, ending):
    text = io.StringIO(newline="")
    out = csv.writer(text, lineterminator=ending)
    out.writerow(("id", "length_mm", "cycles", "seconds", "note"))
    out.writerows([row[k] for k in COLUMNS] for row in rows)
    return hashlib.sha256(text.getvalue().encode("utf-8")).hexdigest()


def measure(rows, revision):
    """Use literal decimal times and exact rational differences before the final π."""
    groups = {}
    target = revision["draft"]["target"]
    for row, item in zip(rows, revision["draft"]["items"], strict=True):
        require(row["id"] == item["id"], "Decision order mismatch")
        group = groups.setdefault(int(row["length"]), [])
        if item["choice"] == "use":
            group.append((Fraction(row["seconds"]) / int(row["cycles"])) ** 2)
    points, gaps, counts = [], [], []
    for mm, values in sorted(groups.items()):
        n = len(values)
        gaps.extend([mm] * max(0, target - n))
        counts.append(n)
        require(n > 0, "Expected a represented length")
        points.append((Fraction(mm, 1000), sum(values) / n))
    require(len(points) == 6, "Expected six lengths in the public example")
    pairs = [(x - u, y - v) for x, y in points for u, v in points if x > u]
    slope = sum(dx * dy for dx, dy in pairs) / sum(dx * dx for dx, dy in pairs)
    require(slope > 0, "Expected a positive slope")
    gravity = round(4 * math.pi ** 2 / float(slope), 10)
    recorded = revision["result"]
    require((sum(counts), len(gaps), gravity) ==
            (recorded["accepted"], recorded["gap"], recorded["g"]), "Stored total or fit mismatch")
    require([(r["mm"], len(r["use"]), r["gap"]) for r in recorded["lengths"]] ==
            [(mm, n, gaps.count(mm)) for mm, n in zip(sorted(groups), counts, strict=True)],
            "Per-length counts differ")
    return {"kept": sum(counts), "repeats": gaps, "g": gravity}


def check_dispatch(decisions, plan, reply, receipt, workbook):
    """The caller supplies only the five checked files from the public exercise."""
    history, request, answer, receipt = map(load, (decisions, plan, reply, receipt))
    original, = history
    check_revision(original, SOURCE)
    require(history == receipt["history"] and receipt["schema"] == "before-the-fit/return-1",
            "Original review differs")
    child, = receipt["ledger"]
    require(workbook.stat().st_size < 100_000, "Unexpected workbook size")
    payload = workbook.read_bytes()
    require(hashlib.sha256(payload).hexdigest() == BOOK, "Expected the unchanged teaching export")
    with ZipFile(io.BytesIO(payload)) as archive:
        summary, trials, log, versions = [sheet(archive, i) for i in range(1, 5)]
    # All original seconds in this fixture use two decimal places, including 29.80.
    rows = []
    for i in range(5, 38):
        row = dict(zip(COLUMNS, (trials(f"{column}{i}") for column in "ABCDE"), strict=True))
        if row["seconds"]:
            row["seconds"] = format(Decimal(row["seconds"]), ".2f")
        rows.append(row)
    require(len({r["id"] for r in rows}) == 33, "Duplicate trial ID")
    parent = {"source": SOURCE, "csv": csv_hash(rows[:30], "\n"), "revision": 1,
              "seal": original["seal"], "mode": "practice"}
    require(receipt["parent"] == parent, "Parent link or original source differs")
    combined = csv_hash(rows, "\r\n")
    require(receipt["combinedCsv"] == combined and rows[30:] == receipt["readings"],
            "Workbook and repeat receipt disagree")
    new_source = digest({"schema": receipt["schema"], "returned": parent, "csv": combined})
    check_revision(child, new_source)
    choices = child["draft"]["items"]
    target = original["draft"]["target"]
    require(choices[:30] == original["draft"]["items"] and child["draft"]["target"] == target,
            "Changed inherited choices or target")
    for i, item in enumerate(choices):
        n, j = i + 5, i + 2
        choice = item["choice"]
        require(trials(f"I{n}") == ("" if choice == "block" else choice.title())
                and trials(f"J{n}", True) == choice.title(), f"Choice mismatch at Trials!I{n}")
        require((item["id"], choice, item["reason"], child["seal"]) ==
                tuple(log(f"{col}{j}") for col in "BCDJ"), f"Review log mismatch in row {j}")
        if i >= 30:
            require(trials(f"F{n}") == "manual" and not log(f"I{j}") and choice in ("use", "hold"),
                    "Each extra run requires its own decision")
    before, after = measure(rows[:30], original), measure(rows, child)
    require(int(summary("B5")) == target and int(summary("B9", True)) == after["kept"] and
            int(summary("H9", True)) == len(after["repeats"]) and
            round(float(summary("F9", True)), 10) == after["g"], "Plan cache mismatch")
    require(versions("G2") == child["seal"] and versions("I2") == new_source,
            "Revision sheet mismatch")
    slots = [{"id": f"R{i:03}", "length": str(mm)} for i, mm in enumerate(before["repeats"], 1)]
    expected = {"schema": "before-the-fit/plan-1", "revision": 1, "demo": True,
                "seal": original["seal"], "slots": slots}
    expected["key"] = digest(expected)
    # JSON distinguishes true and 1 even when Python would compare them as equal.
    require(digest(request) == digest(expected), "Plan differs from decisions")
    ordered = align(request, answer)
    incoming = [r["id"] for r in answer["readings"]]
    report = {
        "expectedPlan": request["key"], "receivedPlan": answer["plan"],
        "replyDigest": answer["digest"], "replyOrder": incoming, "slots": slots,
        "verifiedExport": {"before": before, "after": after, "preservedDecisions": 30,
                           "decision": child["seal"], "source": new_source},
        "matches": False, "mapping": [], "differences": [],
    }
    # Stop before attaching any incoming readings to another plan's workbook.
    if answer["plan"] != request["key"]:
        return {**report, "status": "WRONG_PLAN"}
    if len(ordered) != len(receipt["readings"]):
        return {**report, "status": "DIFFERENT_COVERAGE"}
    for i, (returned, stored) in enumerate(zip(ordered, rows[30:], strict=True)):
        key, n = returned["id"], i + 35
        require(key == stored["id"], "Unexpected workbook order")
        report["mapping"].append({"id": key, "replyPosition": incoming.index(key) + 1,
                                  "cells": f"Trials!A{n}:I{n}", "decision": trials(f"I{n}")})
        for field, col in zip(COLUMNS, "ABCDE", strict=True):
            if returned[field] != stored[field]:
                report["differences"].append({"id": key, "field": field, "cell": f"Trials!{col}{n}"})
    ok = not report["differences"]
    return {**report, "matches": ok, "status": "MATCH" if ok else "READING_DIFFERS"}
