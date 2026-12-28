"""Offline, independent check of the fixed SimuFísica exports used in Before the Fit.

Python 3.10+ and NumPy. Run python check.py from any directory.
Pass --write to rebuild the two derived tables. The raw files are never edited.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import re
from fractions import Fraction
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
SCALE = 10_000  # Fixed decimal precision of the source text, not instrumental accuracy.
QUARTO = "dados-quarto-esfera-"
ANCHOR = "L=45.8cm.txt"
DAMPED = "31.2cm.txt"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def parse_export(name, data):
    """Keep exactly the original decimal information in all three populated columns."""
    lines = data.decode("utf-8").splitlines()
    if name.endswith(".csv"):
        table = list(csv.reader(lines, delimiter=";", strict=True))
        require(all(len(row) == 5 and row[3:] == ["", ""] for row in table[1:]), name)
        headings = table[0]
        units = table[1][:3]
        rows = [[v.replace(",", ".") for v in row[:3]] for row in table[2:]]
    else:
        headings = lines[0].split()
        units = lines[1].split()
        rows = [line.split() for line in lines[2:]]
    require(headings[0] in ("Tempo", "Time") and headings[1] in ("Angle", "Ângulo")
            and headings[2:] == ["omega", "x", "y"], f"Unexpected columns in {name}")
    require(units in (["s", "degrees", "degrees/s"], ["s", "graus", "graus/s"]),
            f"Unexpected units in {name}")
    require(all(len(row) == 3 and all(re.fullmatch(r"-?\d+\.\d{4}", s) for s in row)
                for row in rows), f"Missing or malformed number in {name}")
    values = tuple(tuple(int(s.replace(".", "")) for s in row) for row in rows)
    require(len(values) > 1 and values[0][0] >= 0
            and all(b[0] > a[0] for a, b in zip(values, values[1:])),
            f"Non-increasing time in {name}")
    return values


def read_exports(raw):
    meta = json.loads((HERE / "manifest.json").read_text(encoding="utf8"))
    require(len(meta["files"]) == 19, "Expected all 19 data exports")
    result = {}
    for name, item in meta["files"].items():
        require(name == Path(name).name, "Invalid source path")
        data = (raw / name).read_bytes()
        require(len(data) == item["bytes"]
                and hashlib.sha256(data).hexdigest() == item["sha256"]
                and "md5:" + hashlib.md5(data, usedforsecurity=False).hexdigest()
                == item["zenodo_checksum"], f"Original bytes changed in {name}")
        result[name] = parse_export(name, data)
    return result


def events(rows, sign=1):
    """Pairs of left index and exact interpolated crossing time, in seconds."""
    out = []
    for i, (left, right) in enumerate(zip(rows, rows[1:])):
        t0, a0 = left[:2]
        t1, a1 = right[:2]
        if sign * a0 < 0 <= sign * a1:
            out.append((i, Fraction(t0 * a1 - t1 * a0, (a1 - a0) * SCALE)))
    return out


def period(crossings):
    require(len(crossings) >= 2, "No complete interval")
    return float((crossings[-1][1] - crossings[0][1]) / (len(crossings) - 1))


def rounded(x):
    return round(float(x), 9)


def harmonic_period(t, a):
    """Profile out offset, sin and cos by least squares at each trial frequency."""
    def error(f):
        w = 2 * np.pi * f * t
        X = np.column_stack((np.ones_like(w), np.sin(w), np.cos(w)))
        _, residual, rank, _ = np.linalg.lstsq(X, a, rcond=None)
        require(rank == 3, "Degenerate harmonic fit")
        return residual[0]

    grid = np.linspace(0.4, 1.4, 401)
    k = min(range(len(grid)), key=lambda j: error(grid[j]))
    require(0 < k < len(grid) - 1, "A spectral edge requires review")
    lo, hi = grid[k - 1], grid[k + 1]
    for _ in range(40):
        p, q = lo + (hi - lo) / 3, hi - (hi - lo) / 3
        if error(p) < error(q):
            hi = q
        else:
            lo = p
    return round(float(2 / (lo + hi)), 6)


def prefix60(rows):
    return tuple(row for row in rows if row[0] <= 60 * SCALE)


def check_anchor(rows):
    win = prefix60(rows)
    t, a, _ = np.asarray(win, dtype=float).T / SCALE
    rises = events(win)
    falls = events(win, -1)
    require(len(win) == 1776 and (t[0], t[-1]) == (0.015, 59.966), "Anchor window")
    require(len(rises) == len(falls) == 44, "Anchor crossing count")
    # Hold every observed crossing bracket and interpolation fraction fixed.
    # Only replace the observed time coordinates with an assumed 30 samples/s.
    regular = tuple((i, x, y) for i, (_, x, y) in enumerate(win))
    fixed30 = period(events(regular)) * SCALE / 30
    real = period(rises)
    harmonic = harmonic_period(t, a)
    require(abs(real - 1.367660333) < 1e-8 and abs(period(falls) - 1.367671659) < 1e-8,
            "Anchor crossings")
    require(abs(harmonic - 1.367601) <= 2e-6 and abs(harmonic - real) < 0.0001,
            "Independent fit disagrees with crossings")
    require(abs(fixed30 - 1.349010907) < 1e-8, "30 Hz counterfactual")
    return {
        "file": ANCHOR, "window_s": [0, 60], "rows": len(win),
        "observed_bounds_s": [float(t[0]), float(t[-1])],
        "min_median_max_step_s": [rounded(v) for v in np.percentile(np.diff(t), [0, 50, 100])],
        "peak_abs_deg": float(np.max(np.abs(a))),
        "rising_events": len(rises), "falling_events": len(falls),
        "first_last_rise_s": [rounded(rises[j][1]) for j in (0, -1)],
        "ascending_period_s": rounded(real), "descending_period_s": rounded(period(falls)),
        "harmonic_period_s": harmonic,
        "same_rises_assuming_30hz_s": rounded(fixed30),
        "assumed_30hz_minus_recorded_ms": rounded(1000 * (fixed30 - real)),
        "preprint_spectral_period_s": 1.3630,
        "ascending_minus_preprint_ms": rounded(1000 * (real - 1.3630))
    }


def check_damping(rows):
    tail = tuple(row for row in rows if row[0] >= 300 * SCALE)
    peak = max(row[1] for row in tail) / SCALE
    trough = min(row[1] for row in tail) / SCALE
    all_rises = events(rows)
    early = events(prefix60(rows))
    require(len(early) == 53 and abs(period(early) - 1.124) < 0.001, "Damping early window")
    require(len(tail) == 1451 and (trough, peak) == (-2.759, -0.3201)
            and not events(tail) and not events(tail, -1), "Damping tail")
    require(abs(float(all_rises[-1][1]) - 296.039024845) < 1e-8, "Last crossing")
    return {
        "file": DAMPED, "samples": len(rows), "early_window_s": [0, 60],
        "early_rises": len(early), "early_period_s": rounded(period(early)),
        "last_rise_s": rounded(all_rises[-1][1]),
        "tail_min_time_s": 300, "tail_samples": len(tail),
        "tail_observed_bounds_s": [tail[j][0] / SCALE for j in (0, -1)],
        "tail_angle_bounds_deg": [trough, peak],
        "tail_rises": 0, "tail_falls": 0, "tail_period_s": None
    }


def build(raw):
    tables = read_exports(raw)
    # Equality of complete tuples, not a match on a file name, length or rounded period.
    groups = {}
    for name, rows in tables.items():
        groups.setdefault(rows, []).append(name)
    aliases = sorted(sorted(names) for names in groups.values() if len(names) > 1)
    expected = sorted([[base + ".csv", base + ".txt"] for base in
                       [QUARTO + "37.3cm", "dados-sala-esfera-37.3cm", "dados-sala-cadeado-44.2cm"]])
    require(len(groups) == 16 and aliases == expected, "Unexpected duplicate structure")
    require(sum(map(len, tables.values())) == 37349 and sum(map(len, groups)) == 35312,
            "Unexpected sample totals")
    names = sorted(name for name in tables if name.endswith(".txt"))
    require(len(names) == len(groups) == len({tables[name] for name in names}), "TXT coverage")
    lengths = {name: int(round(10 * float(re.search(r"\d+(?:\.\d+)?", name)[0]))) for name in names}
    require(len(set(lengths.values())) == 14, "Nominal lengths")
    table = io.StringIO()
    writer = csv.writer(table, lineterminator="\n")
    writer.writerow(["file", "rise", "left_line", "right_line", "left_time_s", "right_time_s",
                     "left_deg", "right_deg", "crossing_s"])
    traces = {}
    for name in names:
        rows = tables[name]
        rises = events(rows)
        traces[name] = {
            "files": sorted(groups[rows]),
            "nominal_length_mm": lengths[name],
            "samples": len(rows),
            "observed_bounds_s": [rows[j][0] / SCALE for j in (0, -1)],
            "rising_events": len(rises)
        }
        if not name.startswith(QUARTO):
            continue
        # Cross-check every crossing against a second calculation using decimal
        # text as floats, vectorised sign tests and a different interpolation form.
        times, angles, _ = np.loadtxt(raw / name, skiprows=2).T
        idx = np.flatnonzero((angles[:-1] < 0) & (angles[1:] >= 0))
        times2 = times[idx] - angles[idx] * (times[idx+1] - times[idx]) / (angles[idx+1] - angles[idx])
        np.testing.assert_array_equal(idx, [i for i, _ in rises])
        np.testing.assert_allclose(times2, [float(z) for _, z in rises], atol=1e-11, rtol=0)
        require(len(rises) >= 11, f"No 10-cycle interval in {name}")
        for k, (i, z) in enumerate(rises[:21], 1):
            t0, a0, _ = rows[i]
            t1, a1, _ = rows[i+1]
            require(t0 <= z * SCALE <= t1 and a0 < 0 <= a1, f"Invalid event {name} #{k}")
            writer.writerow([name, k, i+3, i+4,
                             *(f"{v / SCALE:.4f}" for v in (t0, t1, a0, a1)), f"{float(z):.9f}"])
        traces[name].update({
            "first_11_rises_s": [rounded(z) for _, z in rises[:11]],
            "first_10_cycles_s": rounded(rises[10][1] - rises[0][1]),
            "rise_21_s": rounded(rises[20][1]) if len(rises) >= 21 else None,
            "first_20_cycles_s": rounded(rises[20][1] - rises[0][1]) if len(rises) >= 21 else None
        })
    subset = [name for name in names if name.startswith(QUARTO)]
    require(len(subset) == 12 and len(set(lengths[n] for n in subset)) == 11, "Subset")
    require([n for n in subset if traces[n]["first_20_cycles_s"] is None]
            == [QUARTO + "37.3cm.txt"] and traces[QUARTO+"37.3cm.txt"]["rising_events"] == 19,
            "20-cycle availability")
    return {
        "exports": len(tables), "export_rows": sum(map(len, tables.values())),
        "different_series": len(groups), "different_series_rows": sum(map(len, groups)),
        "nominal_length_count": len(set(lengths.values())), "equal_export_groups": aliases,
        "quarto_esfera_traces": subset, "traces": traces,
        "anchor": check_anchor(tables[ANCHOR]),
        "damped": check_damping(tables[DAMPED])
    }, table.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw", type=Path, default=HERE/"raw", help="Directory with original exports")
    parser.add_argument("--write", action="store_true", help="Regenerate derived reference files")
    args = parser.parse_args()
    audit, crossings = build(args.raw)
    outputs = {"audit.json": json.dumps(audit, ensure_ascii=False, allow_nan=False, indent=2) + "\n",
               "crossings.csv": crossings}
    for name, text in outputs.items():
        target = HERE / name
        if args.write:
            target.write_text(text, encoding="utf8", newline="\n")
        else:
            require(target.read_text(encoding="utf8") == text, f"Mismatch in {name}")
    print("PASS: 19 exports / 16 distinct series / 3 duplicate pairs")
    print("PASS: 12 quarto-esfera series, 132 initial rising times, 12 ten-cycle and 11 twenty-cycle intervals")
    print("PASS: 45.8 cm timebase comparison and 31.2 cm no-crossing tail")


if __name__ == "__main__":
    main()
