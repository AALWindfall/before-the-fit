"""Independent numerical checks and in-memory template changes. No Office or model needed."""
import argparse
from fractions import Fraction
from itertools import combinations
import math
from pathlib import Path
from zipfile import ZipFile

import check_export as checker
from test_export import change_cell, repack, require_rejection


def numerical_checks():
    def fitted(values):
        rows = [dict(id=str(i), mm=Fraction(str(mm)), cycles=20, seconds=str(t), block="")
                for i, (mm, t) in enumerate(values)]
        return checker.fit(rows, {r["id"] for r in rows})

    horizontal = fitted([(300, 23.1), (400, 23.1), (500, 23.1)])
    checker.require(horizontal["slope"] == 0 and horizontal["intercept"] == Fraction("1.334025")
                    and horizontal["g"] is None, "Flat decimal series")
    for values in [
        [(300, 28), (400, 25), (500, 22)],
        [(300, 23.1), (400, 26), (500, 23.1)],
        [(300, 23.1), (400, 23.10000000001), (500, 23.10000000002)],
        [(300, 23.1), (301, 23.1000000001), (302, 23.1000000002)],
        [(300, 10**9), (400, "1000000000.0001"), (500, "1000000000.0002")],
        [(300, 23), ("300.0000000001", 24), ("300.0000000002", 25)],
        [(300, 10**7), (400, 2*10**7), (500, 3*10**7)],
        [(300, 23.1), (400, 23.1)],
    ]:
        checker.require(fitted(values)["g"] is None, f"Unresolved estimate for {values}")
    # This small but resolvable positive slope must survive. No reference g enters the test.
    small = fitted([(300, 23), (400, 23.01), (500, 23.02)])
    checker.require(small["slope"] == Fraction("0.011505")
                    and math.isclose(small["g"], 4*math.pi**2/.011505), "Small positive slope")
    print("PASS: independent rational checks for flat, unresolved, negative and positive slopes")


def public_bounds(rows):
    """Bound every possible public fit without enumerating 2**28 row selections."""
    groups = {}
    for row in rows:
        if not row["block"]:
            x = Fraction(row["mm"], 1000)
            groups.setdefault(x, []).append(checker.squared(row))
    count = 0
    for k in range(3, len(groups)+1):
        for xs in combinations(sorted(groups), k):
            centre = sum(xs)/k
            spread = sum((x-centre)**2 for x in xs)
            # At fixed lengths the slope is linear in each group mean. Every
            # possible mean lies between that group's individual extrema.
            for direction in (-1, 1):
                xy = [(x, (max if direction*(x-centre) > 0 else min)(groups[x])) for x in xs]
                slope = sum((x-centre)*y for x, y in xy)/spread
                checker.require(checker.resolved_gravity(xy, slope, k*spread) is not None,
                                f"Lost a public fit at {xs}")
            count += 1
    # All public mean squared periods are under 4, so their relative margin
    # can never exceed the absolute log step used at either slope bound.
    checker.require(count == 42 and all(max(v) < 4 for v in groups.values()), "Public data bounds")
    print("PASS: lower and upper slope bounds for all 42 public subsets of at least three lengths")


def template_checks(repo, xlsx):
    log = repo / "field/example/Decisions.json"
    result = checker.verify(repo, xlsx, log)
    checker.require(result["formula_contract"] == "precision-v1" and result["formulas"] == 117,
                    "Expected 117 current formulas")
    source = checker.original(repo)
    public_bounds(source["rows"])
    history, computed = checker.ledger(source["rows"], log.read_bytes())
    measures, _ = checker.camera(repo / "field")
    expected = checker.tables(source, history, computed, measures)
    with ZipFile(xlsx) as archive:
        parts = {name: archive.read(name) for name in archive.namelist()}

    def check(blob, legacy=False):
        return checker.workbook(blob, expected, len(history), legacy_formulas=legacy)

    current, old = checker.formulas()["Plan"], checker.formulas(True)["Plan"]
    changed = [addr for addr in current if current[addr] != old[addr]]
    checker.require(set(changed) == {"D8", "E8", "F8", "D9", "E9", "F9"}, "Unexpected template changes")
    for addr in changed:
        blob = repack(parts, 1, lambda xml: change_cell(xml, addr, old[addr], "f"))
        require_rejection("mixed formulas " + addr, "Plan!" + addr, lambda: check(blob))

    def old_sheet(xml):
        for addr in changed:
            xml = change_cell(xml, addr, old[addr], "f")
        return xml

    legacy = repack(parts, 1, old_sheet)
    require_rejection("legacy template in current mode", "Plan!D8", lambda: check(legacy))
    require_rejection("current template in legacy mode", "Plan!D8", lambda: check(xlsx.read_bytes(), True))
    checker.require(check(legacy, True) == 117, "Explicit legacy check")
    print("PASS: both templates require a complete matching formula set")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("root", type=Path)
    p.add_argument("--xlsx", type=Path, help="Rebuilt public workbook for the original decision log")
    args = p.parse_args()
    numerical_checks()
    template_checks(args.root, args.xlsx or args.root / "field/example/Before-the-Fit.xlsx")
