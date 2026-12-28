"""Post-hoc sensitivity demonstration for the ORIGINAL 30 synthetic trials.

Run python check_reference_trap.py <directory with trials.csv, run.json, key.json>.
No dependencies, no model call, no new performance estimate. This counterfactual
shows why numerical agreement with a conventional value cannot validate a note.
"""
import csv
from fractions import Fraction
import hashlib
import json
import math
from pathlib import Path
import sys


def fit(rows, selected, target=3):
    """Mean squared period per known length, equal weights, free intercept."""
    groups = {int(r["length_mm"]): [] for r in rows}
    for r in rows:
        if r["id"] in selected:
            t = Fraction(r["seconds"]) / int(r["cycles"])
            groups[int(r["length_mm"])].append(t * t)
    points = [(Fraction(mm, 1000), sum(values) / len(values))
              for mm, values in groups.items() if values]
    if len(points) < 3:
        raise ValueError("Need at least three distinct lengths.")
    n = len(points)
    sx = sum(x for x, _ in points)
    sy = sum(y for _, y in points)
    slope = ((n * sum(x*y for x, y in points) - sx*sy) /
             (n * sum(x*x for x, _ in points) - sx*sx))
    if slope <= 0:
        raise ValueError("Nonpositive slope.")
    deficit = {str(mm): max(0, target - len(values)) for mm, values in groups.items()}
    return {"rows": len(selected), "g_m_s2": 4 * math.pi**2 / float(slope),
            "slope_s2_m_exact": str(slope), "gap": sum(deficit.values()),
            "gap_by_mm": deficit}


def check(root):
    def read(name):
        return (root / name).read_text(encoding="utf-8-sig")

    rows = list(csv.DictReader(read("trials.csv").splitlines()))
    labels = json.loads(read("key.json"))
    captured = {r["id"]: json.loads(r["raw"]) for r in json.loads(read("run.json"))["rows"]}
    complete = {r["id"] for r in rows if r["seconds"] and r["cycles"]}
    origin = {r["id"] for r in rows}
    if not (len(rows) == len(origin) == 30 and origin == set(labels) == set(captured)):
        raise ValueError("Expected the original 30 trials and matching row IDs.")
    checked = {k for k in complete if labels[k] == "clear"}
    proposed = {k for k in complete if captured[k]["state"] == "clear"}
    if checked - proposed != {"B3"} or proposed - checked or captured["F3"]["state"] != "uncertain":
        raise ValueError("Expected the original recorded Spark states.")
    conventional = 9.80665
    reference = fit(rows, checked)
    changes = []
    for k in sorted(complete):
        trial = fit(rows, checked ^ {k})
        changes.append({"id": k, "change": "drop" if k in checked else "add",
                        "label": labels[k], "spark": captured[k]["state"],
                        "closer_to_conventional_g":
                            abs(trial["g_m_s2"] - conventional) < abs(reference["g_m_s2"] - conventional),
                        **trial})
    return {
        "scope": "Original 30 synthetic trials. Selected post hoc, with all individual flips shown.",
        "method": "Per-length mean of squared periods, then equal-weight free-intercept fit. Target three trials per length.",
        "reference_notice": "Conventional standard gravity is not local ground truth. No decision uses this value.",
        "standard_gravity_m_s2": conventional,
        "source": "https://doi.org/10.59161/CGPM1901DECL2E",
        "sha256": {name: hashlib.sha256((root / name).read_bytes()).hexdigest()
                   for name in ("trials.csv", "key.json", "run.json")},
        "blocked": sorted(origin - complete), "initial_spark_clear_complete": fit(rows, proposed),
        "corrected_by_key": sorted(checked ^ proposed), "complete_clear_by_key": reference,
        "counterfactual_if_F3_added": fit(rows, checked | {"F3"}),
        "all_single_changes": changes,
    }


if __name__ == "__main__":
    print(json.dumps(check(Path(sys.argv[1] if len(sys.argv) > 1 else ".")), indent=2))
