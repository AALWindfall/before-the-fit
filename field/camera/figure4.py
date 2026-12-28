"""Offline comparison against nine vector markers from SimuFísica figure 4.

Keep next to check.py and spectrum.py. See FIGURE4.md for rationale and limits.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
import struct
import zipfile

import numpy as np

from check import HERE, SCALE, QUARTO, events, period, read_exports, require
from spectrum import compare

SLIDES = "fb306f9e2793d6e14a8af78409ff8ecde2dc2cbf3ca31c4ad6eb3e12deb258bf"
# Axis tick coordinates, numeric labels and nine marker centres in EMF logical units.
# Original data by Marco Polo Moreno de Souza, doi:10.5281/zenodo.15569631, CC BY 4.0.
PANELS = [
    ([1561, 2269, 2977, 3685, 4393, 5100], [20, 30, 40, 50, 60, 70],
     [3602, 2928, 2254, 1581, 907], [1, 1.2, 1.4, 1.6, 1.8],
     [(1808.5, 3664.5), (2183.5, 3333.5), (2565.5, 2996.5), (2990.5, 2682.5),
      (3443.5, 2361.5), (3804.5, 2087.5), (4200.5, 1859.5), (4498.5, 1633.5),
      (5029.5, 1322.5)]),
    ([2026, 3018, 3787, 4416, 4947], [30, 40, 50, 60, 70],
     [3525, 2564, 1751, 1048, 427], [1, 1.2, 1.4, 1.6, 1.8],
     [(1183.5, 3624.5), (1884.5, 3121.5), (2477.5, 2654.5), (3034.5, 2253.5),
      (3543.5, 1872.5), (3901.5, 1568.5), (4256.5, 1327.5), (4500.5, 1099.5),
      (4897.5, 801.5)])
]


def read_marks(data):
    # This extractor is specific to the hash-checked source file.
    pos = 0
    x_ticks, y_ticks, labels, circles = [], [], [], []
    while pos < len(data):
        kind, count = struct.unpack_from("<II", data, pos)
        require(8 <= count <= len(data)-pos, "Invalid EMF record")
        rec = data[pos:pos+count]
        pos += count
        if kind == 42:  # EMR_ELLIPSE
            l, t, r, b = struct.unpack_from("<iiii", rec, 8)
            circles.append(((l+r)/2, (t+b)/2))
        elif kind == 87 and struct.unpack_from("<I", rec, 24)[0] == 2:  # EMR_POLYLINE16
            x, y, x2, y2 = struct.unpack_from("<hhhh", rec, 28)
            if x == x2 and abs(y-y2) == 69:
                x_ticks.append(x)
            if y == y2 and abs(x-x2) == 69:
                y_ticks.append(y)
        elif kind == 84:  # EMR_EXTTEXTOUTW
            length, offset = struct.unpack_from("<II", rec, 44)
            s = rec[offset:offset+2*length].decode("utf-16-le")
            try:
                labels.append(float(s))
            except ValueError:
                pass
    require(len(circles) == 10, "Expected nine measurements and one legend symbol")
    require(all(x[0] < y[0] for x, y in zip(circles[:8], circles[1:9])), "Marker order")
    n = len(x_ticks)
    return x_ticks, labels[:n], y_ticks, labels[n:n+len(y_ticks)], circles[:9]


def check_slides(path):
    raw = path.read_bytes()
    require(hashlib.sha256(raw).hexdigest() == SLIDES, "Expected original fig4.pptx")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        for i, expected in enumerate(PANELS, 1):
            actual = read_marks(z.read(f"ppt/media/image{i}.emf"))
            require(actual == expected, f"Different ticks or markers in image{i}.emf")
    print("PASS: exact vectors and labels checked against the original two panels")


def calibrate(panel, logarithmic):
    x, lx, y, ly, points = panel
    coords = np.array(points).T
    out = []
    for ticks, labels, pos in [(x, lx, coords[0]), (y, ly, coords[1])]:
        values = np.log(labels) if logarithmic else labels
        estimates = np.polyval(np.polyfit(ticks, values, 1), pos)
        out.append(np.exp(estimates) if logarithmic else estimates)
    return np.column_stack(out)


def build(raw):
    tables = read_exports(raw)
    traces = {name: rows for name, rows in tables.items()
              if name.startswith(QUARTO) and name.endswith(".txt")}
    linear = calibrate(PANELS[0], False)
    loglog = calibrate(PANELS[1], True)
    require(np.max(abs(linear[:, 1] - loglog[:, 1])) < 0.0002, "Panel disagreement")
    ledger = {}
    for (l1, t1), (l2, t2) in zip(linear, loglog):
        mm = int(round(10*l1))
        require(mm == round(10*l2), "Length disagreement")
        name = f"{QUARTO}{mm/10:g}cm.txt"
        require(name in traces and name not in ledger, "Ambiguous match")
        rows = traces[name]
        real = period(events(rows)[:11])
        index = tuple((i, a, w) for i, (_, a, w) in enumerate(rows))
        fixed = period(events(index)[:11]) * SCALE / 30
        fft = compare(rows)["inverse_center_s"]
        ledger[name] = {
            "nominal_mm": mm,
            "figure_4a_s": round(float(t1), 7), "figure_4b_s": round(float(t2), 7),
            "first_10_mean_period_s": round(real, 7),
            "first_10_assume_30hz_s": round(fixed, 7),
            "whole_file_spectrum_s": round(fft, 7)
        }
    require(len(ledger) == 9 and len(traces) == 12, "Coverage")
    summary = {}
    for axis in ("figure_4a_s", "figure_4b_s"):
        def gap(item, key):
            return abs(item[key] - item[axis]) * 1000

        keys = ["first_10_mean_period_s", "first_10_assume_30hz_s", "whole_file_spectrum_s"]
        summary[axis] = {
            "mean_absolute_gap_ms": {key: round(float(np.mean([gap(row, key) for row in ledger.values()])), 3)
                                     for key in keys},
            "fixed_30hz_closer_mm": [row["nominal_mm"] for row in ledger.values()
                                     if gap(row, keys[1]) < gap(row, keys[0])]
        }
        require(summary[axis]["fixed_30hz_closer_mm"] == [288, 573], "Case reversal")
    return {"source": "https://doi.org/10.5281/zenodo.15569631",
            "summary": summary, "periods": ledger, "unmatched": sorted(set(traces)-set(ledger))}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--raw", type=Path, default=HERE / "raw")
    p.add_argument("--slides", type=Path, help="Optional original fig4.pptx from Zenodo")
    p.add_argument("--write", action="store_true", help="Regenerate figure4.json")
    args = p.parse_args()
    if args.slides:
        check_slides(args.slides)
    result = build(args.raw)
    path = Path(__file__).resolve().with_suffix(".json")
    if args.write:
        path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf8", newline="\n")
    else:
        require(json.loads(path.read_text(encoding="utf8")) == result, "Unexpected comparison")
    print(json.dumps(result["summary"], indent=2))
    print("PASS: 9 length matches and 3 unmatched traces, both panels")


if __name__ == "__main__":
    main()
