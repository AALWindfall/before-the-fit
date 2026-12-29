"""Recompute the fixed quarto/esfera camera sample. Python 3.10+, standard library.

Read-only. Uses the original TXT/CSV and a pinned source manifest. No generated
study tables, JavaScript, model, labels, user decisions or network calls.
"""
from __future__ import annotations

import argparse
import codecs
import csv
import hashlib
import json
import math
import re
from collections import defaultdict
from fractions import Fraction
from pathlib import Path

PREFIX = "dados-quarto-esfera-"
MANIFEST = "3afeca8f449b63ff389c80d4db4b4c54534fa0e6ca0e828bba5ed571954eaf14"
DOI = "10.5281/zenodo.15569631"
LICENSE = "https://creativecommons.org/licenses/by/4.0/"
SCALE = 10000
HEADER = "id,length_mm,cycles,seconds,note"


def check(ok, why):
    if not ok:
        raise ValueError(why)


def sha(blob):
    return hashlib.sha256(blob).hexdigest()


def nominal(name):
    match = re.fullmatch(PREFIX + r"([0-9]+(?:\.[0-9]+)?)(?:_v[12])?cm\.(txt|csv)", name)
    check(match, "Unexpected length label " + name)
    mm = 10 * Fraction(match[1])
    check(mm > 0 and mm.denominator == 1, "Need whole nominal mm for this sample " + name)
    return int(mm)


def parse(name, blob):
    lines = blob.decode("utf8").splitlines()
    if name.endswith(".csv"):
        table = list(csv.reader(lines, delimiter=";", strict=True))
        check(all(len(r) == 5 and r[3:] == ["", ""] for r in table[1:]), name)
        table = [[s.replace(",", ".") for s in row[:3]] if n else row
                 for n, row in enumerate(table)]
    else:
        table = [line.split() for line in lines]
    check(table[:2] == [["Tempo", "Angle", "omega", "x", "y"],
                        ["s", "degrees", "degrees/s"]], "Units or headings " + name)
    rows = []
    for line, triple in enumerate(table[2:], 3):
        check(len(triple) == 3 and all(re.fullmatch(r"-?[0-9]+\.[0-9]{4}", s) for s in triple),
              f"Decimal fields in {name} line {line}")
        item = tuple(int(s.replace(".", "")) for s in triple)
        check(item[0] >= 0 and (not rows or item[0] > rows[-1][0]), f"Time in {name} line {line}")
        rows.append(item)
    check(len(rows) >= 2, "Short export " + name)
    return tuple(rows)


def originals(camera):
    manifest = (camera / "manifest.json").read_bytes()
    check(sha(manifest) == MANIFEST, "Source manifest bytes differ")
    meta = json.loads(manifest)
    check(meta["version_doi"] == DOI and meta["license"] == LICENSE, "Source credit")
    files = {n: v for n, v in meta["files"].items() if n.startswith(PREFIX)}
    raw = camera / "raw"
    check(set(files) == {f.name for f in raw.glob(PREFIX+"*")} and len(files) == 13,
          "Missing or unexpected quarto/esfera export")
    groups = defaultdict(list)
    for name, entry in files.items():
        data = (raw / name).read_bytes()
        check(len(data) == entry["bytes"] and sha(data) == entry["sha256"], "Changed file " + name)
        # The key contains every ordered time, angle and angular velocity.
        groups[parse(name, data)].append(name)
    check(len(groups) == 12 and sum(map(len, groups)) == 22080, "Series or sample totals")
    check([sorted(v) for v in groups.values() if len(v) > 1] ==
          [[PREFIX+"37.3cm.csv", PREFIX+"37.3cm.txt"]], "Duplicate sets")
    result = []
    for series, names in groups.items():
        (txt,) = [n for n in names if n.endswith(".txt")]
        check(all(nominal(n) == nominal(txt) for n in names), "Conflicting nominal lengths")
        result.append((nominal(txt), txt, sorted(names), series))
    return sorted(result)


def rises(rows):
    # Both header lines count. A zero sample is counted only on arrival from below.
    for line, (a, b) in enumerate(zip(rows, rows[1:]), 3):
        t, y = a[:2]
        u, z = b[:2]
        if y < 0 <= z:
            yield line, Fraction(t*z - u*y, (z-y)*SCALE)


def fixed(value, places=9):
    # Round the exact rational once. No intermediate event rounding.
    units = 10**places
    n = round(value * units)
    return f"{'-' if n < 0 else ''}{abs(n)//units}.{abs(n)%units:0{places}d}"


def observe(source, count):
    mm, name, names, rows = source
    events = list(rises(rows))
    start = events[0]
    stop = events[count] if count < len(events) else None
    info = dict(file=name, files=names, mm=mm, samples=len(rows), rises=len(events),
                requested=count, start=start[0], end=stop[0] if stop else None,
                lastAvailable=events[-1][0], seconds=None, peak=None, maxGap=None, warnings=[])
    if stop is None:
        info["warnings"].append("short")
        return info
    # Include both endpoints of both crossing brackets. This is the peak
    # absolute observed angle in the window, without an amplitude correction.
    a, b = start[1] * SCALE, stop[1] * SCALE
    peak = max(abs(y) for _, y, _ in rows[start[0]-3:stop[0]-1])
    gap = max(v[0]-u[0] for u, v in zip(rows, rows[1:]) if u[0] < b and v[0] > a)
    dt = sorted(events[i+1][1]-events[i][1] for i in range(count))
    mid = dt[count//2]
    if 4*dt[0] < 3*mid or 4*dt[-1] > 5*mid:
        info["warnings"].append("uneven")
    if 4*gap > mid*SCALE:
        info["warnings"].append("gap")
    info.update(seconds=fixed(stop[1]-start[1]), peak=fixed(Fraction(peak, SCALE), 4),
                maxGap=fixed(Fraction(gap, SCALE), 4))
    return info


def conditional_fit(timings):
    # Hypothetical manual choice of every measurable interval, including both
    # 633 mm runs. Re-read the rounded CSV seconds as exact decimal fractions.
    grouped = defaultdict(list)
    for row in timings:
        if row["seconds"] is not None:
            grouped[Fraction(row["mm"], 1000)].append(
                (Fraction(row["seconds"])/row["requested"])**2)
    means = [(length, sum(values)/len(values)) for length, values in grouped.items()]
    k = len(means)
    x, y = (sum(p[j] for p in means)/k for j in (0, 1))
    slope = sum((a-x)*(b-y) for a, b in means) / sum((a-x)**2 for a, b in means)
    return dict(rows=sum(map(len, grouped.values())), lengths=k, slope=fixed(slope, 10),
                intercept=fixed(y-slope*x, 10), g=f"{4*math.pi**2/float(slope):.10f}")


def expected_rows(timings):
    credit = f"nominal mm | M. P. Moreno de Souza (2025) CC BY 4.0 doi:{DOI}"
    for i, row in enumerate(timings, 1):
        name, cycles = row["file"], row["requested"]
        a, b = row["start"], row["end"]
        if b is None:
            n = row["rises"]
            check(i == 4 and n == 19 and cycles == 20 and row["warnings"] == ["short"],
                  "Unexpected missing interval")
            note = (f"Timing withheld | {name} | requested {cycles} cycles | "
                    f"{n} rises = {n-1} intervals | {credit}")
            count, seconds = "", ""
        else:
            check(not row["warnings"], "Review sampling or interval gaps in " + name)
            check(Fraction(row["peak"]) > 5, "Unexpected peak in " + name)
            note = (f"Derived timing | {name} | rising #1 L{a}-{a+1} to #{cycles+1} L{b}-{b+1} | "
                    f"peak {row['peak']} deg >5 | {credit}")
            count, seconds = str(cycles), row["seconds"]
        check(len(note.encode("utf-16-le")) <= 480 and not re.search(r'[,\r\n"]', note),
              "Unexpected CSV note")
        yield [f"C{i:02d}", str(row["mm"]), count, seconds, note]


def verify_csv(blob, timings):
    # The manual desk seals the exact CSV bytes. Check line endings and BOM too.
    rows = [HEADER] + [",".join(r) for r in expected_rows(timings)]
    expected = codecs.BOM_UTF8 + ("\r\n".join(rows) + "\r\n").encode("utf8")
    if blob != expected:
        mismatch = next((i for i, (a, b) in enumerate(zip(blob, expected)) if a != b),
                        min(len(blob), len(expected)))
        line = expected[:mismatch].count(b"\n")+1
        raise ValueError(f"CSV differs at byte {mismatch+1}, expected line {line}. "
                         "Check UTF-8 BOM, CRLF, row order, source lines and numbers.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--camera", type=Path, default=Path(__file__).resolve().parent,
                        help="Directory with raw/ and manifest.json")
    parser.add_argument("--example", type=Path, help="Directory with camera-10.csv and camera-20.csv")
    parser.add_argument("--details", action="store_true", help="List all endpoint lines and peaks")
    args = parser.parse_args()
    source = originals(args.camera)
    example = args.example or args.camera.resolve().parent / "example"
    print("PASS  13 exports, 12 distinct traces, 22080 samples, 11 nominal lengths.")
    print("One 373 mm TXT/CSV duplicate. Two different 633 mm series share one length.")
    for count in (10, 20):
        rows = [observe(src, count) for src in source]
        name = f"camera-{count}.csv"
        data = (example / name).read_bytes()
        verify_csv(data, rows)
        fit = conditional_fit(rows)
        check((fit["rows"], fit["lengths"]) == ((12, 11) if count == 10 else (11, 10)),
              "Unexpected timing totals")
        print(f"PASS  {name}  SHA-256 {sha(data)}")
        if args.details:
            for i, r in enumerate(rows, 1):
                print(f"C{i:02d} {r['file']}  n={r['samples']}  rises={r['rises']}  "
                      f"L{r['start']}-{r['start']+1} to " +
                      (f"L{r['end']}-{r['end']+1}  {r['seconds']} s  peak={r['peak']} deg  "
                       f"max step={r['maxGap']} s" if r["end"] else
                       f"blank  last rise L{r['lastAvailable']}-{r['lastAvailable']+1}"))
        print("If every timed row is used, one vote per nominal length", json.dumps(fit))
    print("All timed windows exceed 5 degrees. Nominal lengths and conditional fits are for illustration.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, csv.Error) as error:
        raise SystemExit(f"FAIL  {error}") from error
