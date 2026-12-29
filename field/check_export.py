"""Independently audit a five-sheet Before the Fit export against the public 30 trials.

Run: python check_export.py ROOT [XLSX LOG] [--delivery Delivery.json] [--legacy-formulas]
ROOT contains trials.csv and field/. Python 3.10+ standard library only.
No JavaScript, spreadsheet application, model, macros or formula evaluator runs.
"""
import argparse
import csv
from fractions import Fraction
import hashlib
import io
import json
import math
from pathlib import Path
import re
import stat
import struct
import sys
from xml.etree import ElementTree as ET
from zipfile import BadZipFile, ZipFile, ZIP_DEFLATED, ZIP_STORED
import zlib


# Fixed public capture. Another capture or a private CSV requires a separate audit.
SOURCE = "e3e97c3a0e350dc59ce3140986284b10a833e89681a578693ab56878a0c85acd"
SERIES = {
    "SHORT": "dados-quarto-esfera-37.3cm.txt",
    "LONG1": "dados-quarto-esfera-63.3_v1cm.txt",
    "LONG2": "dados-quarto-esfera-63.3_v2cm.txt",
    "ANCHOR": "L=45.8cm.txt", "DAMPED": "31.2cm.txt",
}
TITLES = ("Plan", "Trials", "Review log", "Revisions", "Camera")
WIDTHS = (8, 13, 10, 9, 13)
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
# Only the seven static container parts are pinned. Worksheet values and formulas
# are checked cell by cell, allowing a different review history on the same data.
STATIC = {
    "xl/workbook.xml": "2e5c399af6fdef6fa3ab89eef4ac56c616dbe329d5a22256f9c399900ea27c72",
    "xl/styles.xml": "9499f51c25f110c40987cc71fe431b9eac56fba3b6a7bce2b91accee3fb92787",
    "xl/theme/theme1.xml": "9e968b92413c2476890e4b0bd8d26b65f2062b211bde8ebb628ffdaafc6607b9",
    "xl/sharedStrings.xml": "188ef751ff00440752511a2b19781b8f4c4f53a52560765fc3c0cbef1fb25e4f",
    "_rels/.rels": "89fa78c42b073c6bb6e6e9fad321b2dc2e3b11ccb82d35950a9538db4690e6be",
    "xl/_rels/workbook.xml.rels": "9fb54468de6f1673c01f6df0e9e684979e3ff3a40c02be5c0ee99d3b273fa5d2",
    "[Content_Types].xml": "181bd5c4a28392d8ee9bb9c2e75369ed0886978831e55f07ba1f910382662513",
}


def require(ok, where):
    if not ok:
        raise ValueError(where)


def read(path, limit=1_000_000):
    require(stat.S_ISREG(path.stat().st_mode), f"{path.name}: expected a regular file")
    with path.open("rb") as f:
        data = f.read(limit + 1)
    require(len(data) <= limit, f"{path.name}: exceeds {limit} bytes")
    return data


def sha(data):
    return hashlib.sha256(data).hexdigest()


def pinned(path, expected):
    data = read(path)
    require(sha(data) == expected, f"{path.name}: source SHA-256 mismatch")
    return data


def finite(s):
    x = float(s)
    require(math.isfinite(x), "Non-finite numeric value")
    return x


def unique(items):
    d = dict(items)
    require(len(d) == len(items), "Duplicate JSON field")
    return d


def decode(raw):
    if isinstance(raw, bytes):
        raw = raw.decode("utf-8-sig")
    return json.loads(raw, object_pairs_hook=unique, parse_constant=finite, parse_float=finite)


def digest(obj, ordered=False):
    text = json.dumps(obj, separators=(",", ":"), ensure_ascii=False, allow_nan=False, sort_keys=not ordered)
    return sha(text.encode("utf-8"))


def original(root):
    """Reconstruct the captured source packet in its required wire order."""
    desk = root / "field/data/desk"
    data = pinned(root / "trials.csv", "5d3dc896dec313b645d2d8de33109ab174fed7b55e2db9f1754a0f8c48f54366")
    rows = list(csv.DictReader(io.StringIO(data.decode("utf-8-sig")), strict=True))
    baseline = decode(read(root / "run.json"))["rows"]
    first = decode(read(desk / "base/first.json"))
    alt = decode(read(desk / "alternative.json"))["rows"]
    extra = decode(read(desk / "base/extra.json"))["rows"]
    require(len(rows) == len(first["rows"]) == len(alt) == len(baseline) == 30, "Original capture count")
    require(len(extra) == 42 and not decode(read(desk / "base/focus.json"))["rows"], "Follow-up count")
    keyword = re.compile("蹭|碰|撞|按|晚|停|漏|误|重做|不一致|不清楚|推|挪|扶|多摆|好像|是否|问号|纸条|说|差点|待")
    packet_rows = []
    for src, current, previous, other in zip(rows, first["rows"], baseline, alt):
        uid, length, cycles, seconds, note = src.values()
        require(all(current[k] == previous[k] for k in ("raw", "id", "request", "finish")),
                uid + ": original and repeated first pass differ")
        require(current["id"] == other["id"] == uid and current["finish"] == other["finish"] == "stop",
                uid + ": capture alignment")
        primary, second = decode(current["raw"]), decode(other["raw"])
        require(all(p["quote"].strip() and p["quote"] in note for p in (primary, second)),
                uid + ": missing source quotation")
        n, sec = int(cycles) if cycles else None, float(seconds) if seconds else None
        block = "cycles" if not n else "time" if not sec else ""
        state = primary["state"]
        proposed = not block and state == "clear"
        responses = [x for x in extra if x["id"] == uid]
        require(len(responses) == (3 if proposed else 0)
                and all(decode(x["raw"])["state"] == "none" for x in responses), uid + ": follow-up")
        # The frozen public desk contains one supported near miss. This checks
        # that packet only, without inferring a new model policy for other notes.
        appeal = (not block and state == "incident" and second["result"] == "可用"
                  and "差点" in second["quote"] and "没有接触" in second["quote"])
        t = sec/n if not block else None
        packet_rows.append(dict(
            id=uid, length=length, cycles=cycles, seconds=seconds, note=note,
            mm=int(length), n=n, sec=sec, block=block, t2=t*t if t else None,
            shape=True, quote=primary["quote"], copy=True, state=state,
            reason="check " + block if block else state, propose=proposed, keyword=bool(keyword.search(note)),
            response=current, alt=other, altQuote=second["quote"], appeal=appeal,
            candidate=proposed or appeal, earlierHold=not proposed, responses=responses))
    packet = dict(demo=True, csv=sha(data), rows=packet_rows, env=first["env"],
                  seal=decode(read(desk / "outcome.json")))
    require(digest(packet, ordered=True) == SOURCE, "Frozen public source packet SHA-256 mismatch")
    return packet


def squared(row):
    # Read the recorded decimal again as a rational. Never fit the wire-format float.
    return None if row["block"] else (Fraction(row["seconds"]) / int(row["cycles"]))**2


def resolved_gravity(xy, slope, pairwise_spread):
    """Check numerical resolution using exact squared spreads, without JS or Excel."""
    step, relative = Fraction(1, 10**10), Fraction(1, 10**12)
    if slope <= step or float(slope * step) >= 4 * math.pi**2:
        return None
    # sum_{i<j} (xi-xj)^2 = k^2 * population variance of the fitted lengths.
    variance = pairwise_spread / len(xy)**2
    mean_x = sum(x for x, _ in xy) / len(xy)
    min_change = max(step, relative * max(y for _, y in xy))
    if variance <= (relative * mean_x)**2 or slope**2 * variance <= min_change**2:
        return None
    return 4 * math.pi**2 / float(slope)


def fit(rows, selected):
    """Equal weight per length. Pairwise differences eliminate the free intercept."""
    groups = {mm: [] for mm in sorted({r["mm"] for r in rows})}
    for row in rows:
        if row["id"] in selected:
            value = squared(row)
            require(value is not None, row["id"] + ": incomplete trial selected")
            groups[row["mm"]].append(value)
    points = [dict(mm=mm, n=len(ys), meanT2=sum(ys)/len(ys) if ys else None)
              for mm, ys in groups.items()]
    xy = [(Fraction(p["mm"], 1000), p["meanT2"]) for p in points if p["n"]]
    k = len(xy)
    slope = intercept = gravity = None
    if k >= 3:
        cross = spread = Fraction(0)
        for i, (x, y) in enumerate(xy):
            for a, b in xy[:i]:
                cross += (x-a)*(y-b)
                spread += (x-a)**2
        slope = cross / spread
        intercept = sum(y - x*slope for x, y in xy)/k
        gravity = resolved_gravity(xy, slope, spread)
    return dict(slope=slope, intercept=intercept, g=gravity, k=k, points=points)


def result(rows, draft, where):
    target, items = draft["target"], draft["items"]
    require(set(draft) == {"target", "items"} and type(target) is int and 1 <= target <= 10,
            where + ".draft.target")
    require(isinstance(items, list) and len(items) == 30, where + ".draft.items")
    groups = {mm: dict(mm=mm, use=[], hold=[], open=[], block=[]) for mm in sorted({r["mm"] for r in rows})}
    selected = set()
    for r, item in zip(rows, items):
        uid = r["id"]
        loc = where + ".draft " + uid
        require(set(item) == {"id", "choice", "reason"} and item["id"] == uid, loc + " row order")
        c, reason = item["choice"], item["reason"]
        if r["block"]:
            require((c, reason) == ("block", "incomplete"), loc + " missing measurement")
        elif reason == "example":
            require(uid not in ("B3", "F3") and c == ("use" if r["propose"] else "hold"),
                    loc + " example choice")
        else:
            require((c, reason) in (("open", "pending"), ("use", "checked"))
                    or (c == "hold" and reason in ("unclear", "count", "timing", "interference", "other")),
                    loc + " choice / reason")
        groups[r["mm"]][c].append(uid)
        if c == "use":
            selected.add(uid)
    for group in groups.values():
        group["gap"] = max(0, target - len(group["use"]))
        group["low"] = max(0, group["gap"] - len(group["open"]))
    return dict(lengths=list(groups.values()), missing=[],
                gap=sum(g["gap"] for g in groups.values()), low=sum(g["low"] for g in groups.values()),
                open=sum(len(g["open"]) for g in groups.values()), accepted=len(selected),
                examples=sum(x["reason"] == "example" for x in items), **fit(rows, selected))


def compare_value(actual, expected, where, tolerance=5.1e-11):
    if isinstance(expected, dict):
        require(isinstance(actual, dict) and set(actual) == set(expected), where + " fields")
        for k, value in expected.items():
            compare_value(actual[k], value, where + "." + k, tolerance)
    elif isinstance(expected, list):
        require(isinstance(actual, list) and len(actual) == len(expected), where + " count")
        for i, value in enumerate(expected):
            compare_value(actual[i], value, f"{where}[{i}]", tolerance)
    elif isinstance(expected, (float, Fraction)):
        require(type(actual) in (int, float) and actual == round(actual, 10)
                and abs(actual - float(expected)) <= tolerance,
                where + ": numeric mismatch")
    else:
        require(type(actual) == type(expected) and actual == expected, where + ": value mismatch")


def ledger(rows, log_bytes):
    history = decode(log_bytes)
    require(isinstance(history, list) and 1 <= len(history) <= 100, "Expected 1–100 revisions")
    previous = None
    calculated = []
    for i, record in enumerate(history, 1):
        loc = f"Revision {i}"
        require(set(record) == {"schema", "source", "revision", "parent", "draft", "seal", "result"},
                loc + " fields")
        decision = dict(schema="before-the-fit/receipt-1", source=SOURCE, revision=i,
                        parent=previous, draft=record["draft"])
        for k in ("schema", "source", "revision", "parent"):
            compare_value(record[k], decision[k], loc + "." + k)
        calculated.append(result(rows, record["draft"], loc))
        previous = digest(decision)
        require(record["seal"] == previous, loc + ": decision SHA-256 mismatch")
        # The seal covers the draft and ancestry. The result is verified separately.
        compare_value(record["result"], calculated[-1], loc + ".result")
    return history, calculated


def read_trace(folder, filename, hashes):
    data = pinned(folder/"raw"/filename, hashes[filename]["sha256"])
    lines = data.decode("utf-8-sig").splitlines()
    require(lines[0].split()[1] in ("Angle", "Ângulo") and
            lines[1].split()[:2] in (["s", "degrees"], ["s", "graus"]), filename + ": units")
    values = []
    for i, line in enumerate(lines[2:], 3):
        t, a, _ = line.split()
        stamp = Fraction(t)
        require(not values or values[-1][1] < stamp, f"{filename} line {i}: timestamp")
        values.append((i, stamp, Fraction(a)))
    return values


def measurement(samples, route, uid, evidence):
    if route == "ask":
        return ["confirm", None, None, None, None]
    cycles = {"ten": 10, "twenty": 20}[route]
    rises = []
    for (i, t, a), (j, u, b) in zip(samples, samples[1:]):
        if a < 0 <= b:
            rises.append(((t*b - u*a)/(b-a), i, j))
    if uid == "T01":
        require(len(rises) == 19 and rises[0][1:] == (35, 36) and rises[-1][1:] == (692, 693),
                "Camera!H2: T01 first or last available rise")
        evidence.append("T01: 19 rises, lines 35-36 to 692-693. No 21st rise for 20 cycles.")
    if uid == "T11":
        require(len(samples) == 1451 and (samples[0][0], samples[-1][0]) == (8295, 9745)
                and max(a for _, _, a in samples) < 0 and not rises, "Camera!H12: T11 late interval")
        evidence.append("T11: lines 8295-9745, 1451 samples after 300 s, all angles negative.")
    if len(rises) <= cycles:
        return ["short" if rises else "no-crossing", len(rises), None, None, None]
    first, last = rises[0], rises[cycles]
    gaps = [b[0]-a[0] for a, b in zip(rises, rises[1:cycles+1])]
    mid = sorted(gaps)[cycles//2]
    require(all(3*mid <= 4*gap <= 5*mid for gap in gaps)
            and all(4*(v[1]-u[1]) <= mid for u, v in zip(samples, samples[1:])
                    if u[1] < last[0] and v[1] > first[0]), uid + ": unexpected sampling anomaly")
    elapsed = last[0]-first[0]
    ends = first[1:] + last[1:]
    if uid == "T02":
        require(ends == (35, 36, 400, 401), "Camera!K3: T02 source bracket")
        evidence.append(f"T02: lines 35-36 to 400-401, {float(elapsed):.9f} s for 10 cycles.")
    return ["available", len(rises), round(float(elapsed), 9), round(float(elapsed/cycles), 9),
            ", ".join(map(str, ends))]


def camera(field):
    spec = pinned(field/"briefs.mjs", "014478d4cd74916beb41709a2b0ed0bfc8ffdd873bdb5dee30e9d70c540dccc8")
    # Read only the fixed, quoted brief table. Never execute source code.
    tasks = re.findall(r"\[([A-Z0-9]+),'([^']+)','(ten|twenty|ask)'\]", spec.decode("utf-8"))
    recorded = decode(pinned(field/"data/briefs/run.json",
                            "a7d574ab1097d387fa9e025eed2bba1b0fccb1ed7b44cb28cdaa4e8f4bf807fb"))
    require(len(tasks) == len(recorded["rows"]) == 12, "Camera: expected 12 requests")
    folder = field/"camera"
    hashes = decode(pinned(folder/"manifest.json",
                           "3afeca8f449b63ff389c80d4db4b4c54534fa0e6ca0e828bba5ed571954eaf14"))["files"]
    inputs = {key: read_trace(folder, name, hashes) for key, name in SERIES.items()}
    values, evidence = [], []
    for i, ((key, note, answer), record) in enumerate(zip(tasks, recorded["rows"]), 1):
        uid = f"T{i:02}"
        require(record["id"] == uid and record["finish"] == "stop", uid + " request order")
        obj = decode(record["raw"])
        quote, intent = obj["quote"], obj["intent"]
        require(quote.strip() and quote in note, f"Camera!E{i+1}: copied span")
        number = {"十": "ten", "二十": "twenty", "10": "ten", "20": "twenty"}
        def amounts(s):
            return {number[t] for t in re.findall(r"[一二三四五六七八九十百千万]+|[0-9]+", s) if t in number}
        route = intent if (amounts(note) == {intent} and intent in amounts(quote)
                           and not re.search("别处理|没说|答复|[?？]", note)) else "ask"
        samples = inputs[key]
        if key == "DAMPED":
            samples = [s for s in samples if s[1] >= 300]
        if key == "ANCHOR":
            samples = [s for s in samples if s[1] <= 60]
        observed = measurement(samples, route, uid, evidence)
        values.append([uid, note, answer, intent, quote, route, *observed, SERIES[key], CREDIT])
    require(len(evidence) == 3, "Missing physical evidence for T01, T02 or T11")
    return values, evidence


# Export wording is kept here so editorial changes do not affect numerical checks.
# Cells not listed here or filled by the calculations below must remain blank.
CREDIT = "M. P. Moreno de Souza · Zenodo 15569631 · CC BY 4.0 · derived"
LABELS = {
    "Plan": {
        "A2": "Before the Fit", "D2": "Synthetic data", "F2": "Checked only",
        "A3": "V{rev} | {prefix}{manual} manual. Only Use in Trials I counts. Open rows stay out.",
        "A5": "Target per length", "C5": "Excluded", "E5": "Decisions", "G5": "Blocked",
        "A8": "Numbers only", "A9": "Checked only",
        "A19": "Edits affect the working fit. Review log and Revisions are snapshots. Re-export to seal changes.",
        "A20": "Shortfall is the gap to your target (1–10) after review. Recheck notes first. Rows without a valid length are ungrouped.",
        "A21": "Each length has one vote. Fit mean T² against length in metres with a free intercept. Require three lengths and a positive slope for g.",
        "A22": "Small angles (≤5°) assumed. Length runs to the bob centre. The comparison shows sensitivity to selection.",
    },
    "Trials": {
        "A1": "Trials", "E1": "Synthetic pendulum trials",
        "E2": "Source   CSV SHA-256     /     {csv}",
        "E3": "I = Use to include. See Review log for manual vs demo choices.",
    }
}
HEADERS = {
    ("Plan", 7): "Selection|Trials|Lengths|Slope (s²/m)|Intercept (s²)|g (m/s²)|Held at L|Shortfall",
    ("Plan", 11): "Length (mm)|L (m)|Numeric n|All avg T² (s²)|Working n|Set avg T² (s²)|Held at L|Shortfall",
    ("Trials", 4): "ID|L (mm)|Cycles|Time (s)|Original note|Spark|Copied?|Default|Review|Working|T² (s²)|Quoted text|Reason",
    ("Review log", 1): "Version|ID|Choice|Basis|Initial Spark|First quote|Alternate quote|Suggestion|Request SHA-256|Decision SHA-256",
    ("Revisions", 1): "Revision|Target|Used|Open|Gap|g (m/s²)|Decision SHA-256|Previous|Source SHA-256",
    ("Camera", 1): "ID|Synthetic request|Reference|Spark|Copied span|Route|Status|Crossings|Elapsed (s)|Period (s)|Rows at ends|Camera file|Credit"
}


def put_row(table, r, cells):
    for j, value in enumerate(cells):
        table[f"{chr(65+j)}{r}"] = value


def tables(packet, history, computed, measures):
    sheets = {name: dict(LABELS.get(name, {})) for name in TITLES}
    for (name, r), header in HEADERS.items():
        put_row(sheets[name], r, header.split("|"))
    plan, trials, actions, revisions, camera_sheet = sheets.values()
    trials["E2"] = trials["E2"].format(csv=packet["csv"][:12])
    rows = packet["rows"]
    for i, (receipt, calc) in enumerate(zip(history, computed)):
        for j, (row, item) in enumerate(zip(rows, receipt["draft"]["items"])):
            put_row(actions, 2 + i*30 + j, [
                i+1, row["id"], item["choice"], item["reason"], row["state"],
                row["quote"], row["altQuote"], "check to use" if row["candidate"] else "hold",
                row["response"]["request"], receipt["seal"]])
        put_row(revisions, i+2, [i+1, receipt["draft"]["target"], calc["accepted"], calc["open"],
                                  calc["gap"], receipt["result"]["g"], receipt["seal"],
                                  receipt["parent"] or "First", SOURCE])
    draft, last = history[-1]["draft"], computed[-1]
    manual_count = sum(item["choice"] in ("use", "hold") and item["reason"] != "example"
                       for item in draft["items"])
    prefix = f"{last['examples']} demo choices + " if last["examples"] else ""
    plan["A3"] = plan["A3"].format(rev=len(history), prefix=prefix, manual=manual_count)
    for i, (row, item) in enumerate(zip(rows, draft["items"]), 5):
        default = "Block" if row["block"] else "Hold"
        manual = {"use": "Use", "hold": "Hold"}.get(item["choice"])
        put_row(trials, i, [row["id"], row["mm"], row["n"], row["sec"], row["note"],
                            row["state"], "yes", default, manual, manual or default,
                            squared(row), row["quote"], "Second opinion" if row["appeal"] else row["reason"]])
    complete = {r["id"] for r in rows if not r["block"]}
    all_fit = fit(rows, complete)
    plan.update(B5=draft["target"], D5=30-last["accepted"], F5=len(complete)-last["open"],
                H5=30-len(complete), G9=30-last["accepted"], H9=last["gap"])
    for r, stats in [(8, all_fit), (9, last)]:
        for c, v in zip("BCDEF", [sum(p["n"] for p in stats["points"]), stats["k"], stats["slope"],
                                  stats["intercept"], stats["g"]]):
            plan[f"{c}{r}"] = v
    for i, (a, b, group) in enumerate(zip(all_fit["points"], last["points"], last["lengths"]), 12):
        total = sum(row["mm"] == a["mm"] for row in rows)
        put_row(plan, i, [a["mm"], Fraction(a["mm"], 1000), a["n"], a["meanT2"],
                          b["n"], b["meanT2"], total-b["n"], group["gap"]])
    for i, row in enumerate(measures, 2):
        put_row(camera_sheet, i, row)
    return sheets


def formulas(legacy_formulas=False):
    """Fixed public workbook contract. A correct cache cannot excuse a changed formula."""
    plan = {
        "D5": "COUNTA('Trials'!$A$5:$A$34)-B9",
        "F5": """COUNTIFS('Trials'!$I$5:$I$34,"Use",'Trials'!$J$5:$J$34,"Use")+COUNTIFS('Trials'!$I$5:$I$34,"Hold",'Trials'!$J$5:$J$34,"Hold")""",
        "H5": """COUNTIFS('Trials'!$J$5:$J$34,"Block")""",
        "G9": "SUM(G12:G17)", "H9": 'IF(COUNT(H12:H17)>0,SUM(H12:H17),"")',
    }
    for n, cnt, avg in [(8, "C", "D"), (9, "E", "F")]:
        plan[f"B{n}"] = f"SUM({cnt}12:{cnt}17)"
        plan[f"C{n}"] = f"COUNT({avg}12:{avg}17)"
        values, counts = f"{avg}12:{avg}17", f"{cnt}12:{cnt}17"
        if legacy_formulas:
            plan[f"D{n}"] = f'IF(C{n}>=3,SLOPE({values},B12:B17),"")'
            plan[f"E{n}"] = f'IF(C{n}>=3,INTERCEPT({values},B12:B17),"")'
            plan[f"F{n}"] = f'IF(AND(ISNUMBER(D{n}),D{n}>0),4*PI()^2/D{n},"")'
            continue
        flat = f"MAX({values})=MIN({values})"
        plan[f"D{n}"] = f'IF(C{n}>=3,IF({flat},0,SLOPE({values},B12:B17)),"")'
        plan[f"E{n}"] = f'IF(C{n}>=3,IF({flat},MAX({values}),INTERCEPT({values},B12:B17)),"")'
        mean = f'AVERAGEIF({counts},">0",B12:B17)'
        sd = f"SQRT(SUMPRODUCT(--({counts}>0),(B12:B17-{mean})^2)/C{n})"
        plan[f"F{n}"] = (f'IF(ISNUMBER(D{n}),IF(AND(D{n}>1E-10,D{n}*1E-10<4*PI()^2,'
                         f'{sd}>1E-12*{mean},D{n}*{sd}>MAX(1E-10,1E-12*MAX({values}))),'
                         f'4*PI()^2/D{n},""),"")')
    for n in range(12, 18):
        length = f"'Trials'!$B$5:$B$34,$A{n}"
        chosen = length + ",'Trials'!$J$5:$J$34,\"Use\""
        plan[f"B{n}"] = f"$A{n}/1000"
        plan[f"C{n}"] = f"""COUNTIFS({length},'Trials'!$K$5:$K$34,">0")"""
        plan[f"D{n}"] = f"""IF(C{n}>0,SUMIFS('Trials'!$K$5:$K$34,{length})/C{n},"")"""
        plan[f"E{n}"] = f"COUNTIFS({chosen})"
        plan[f"F{n}"] = f"""IF(E{n}>0,SUMIFS('Trials'!$K$5:$K$34,{chosen})/E{n},"")"""
        plan[f"G{n}"] = f"COUNTIFS({length})-E{n}"
        plan[f"H{n}"] = f'IF(AND(ISNUMBER($B$5),$B$5>0,$B$5<=10),IF(INT($B$5)=$B$5,MAX(0,$B$5-E{n}),""),"")'
    trials = {}
    for n in range(5, 35):
        trials[f"J{n}"] = (f'IF(OR(H{n}="Block",NOT(ISNUMBER(K{n}))),"Block",'
                           f'IF(I{n}="",H{n},IF(I{n}="Use","Use","Hold")))')
        trials[f"K{n}"] = (f'IF(AND(COUNT(B{n}:D{n})=3,MIN(B{n}:D{n})>0),'
                           f'IF(INT(C{n})=C{n},(D{n}/C{n})^2,""),"")')
    return {"Plan": plan, "Trials": trials}


def cell(c, label, address, expected, formula):
    where = f"{label}!{address}"
    require(c.tag == NS+"c" and c.get("r") == address, where + ": missing or misplaced cell")
    require(set(c.attrib) <= {"s", "r", "t"}, where + ": unexpected cell attributes")
    if expected is None and not formula:
        require(len(c) == 0 and c.get("t") is None and not c.text, where + ": must be blank")
        return
    if formula:
        require(len(c) == 2 and c[0].tag == NS+"f" and not c[0].attrib and not len(c[0])
                and c[0].text == formula, where + ": wrong formula")
    if isinstance(expected, str) and not formula:
        require(c.get("t") == "inlineStr" and len(c) == 1 and c[0].tag == NS+"is"
                and len(c[0]) == 1 and c[0][0].tag == NS+"t" and not len(c[0][0])
                and c[0][0].text == expected, where + ": text mismatch")
        return
    require(len(c) == 1 + int(bool(formula)) and c[-1].tag == NS+"v" and not len(c[-1]),
            where + ": missing value or cached result")
    token = c[-1].text or ""
    if expected is None or isinstance(expected, str):
        require(c.get("t") == "str" and token == (expected or ""), where + ": cached text mismatch")
        return
    require(c.get("t") == "n" and len(token) <= 40
            and re.fullmatch(r"-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?", token),
            where + ": expected a number")
    if isinstance(expected, int):
        require(token == str(expected), f"{where}: expected {expected}, found {token}")
    else:
        require(math.isclose(float(token), float(expected), abs_tol=1e-12, rel_tol=1e-13),
                f"{where}: expected {float(expected):.12g}, found {token}")


def worksheet(blob, name, width, height, expected, rules):
    text = blob.decode("utf-8-sig")
    require("<!" not in text and "\x00" not in text and text.count("<") <= 280_000,
            name + ": unexpected or excessive XML")
    root = ET.fromstring(text)
    require(root.tag == NS+"worksheet" and len(root.findall(NS+"sheetData")) == 1,
            name + ": missing or repeated grid")
    grid = root.find(NS+"sheetData")
    require(len(grid) == height, f"{name}: expected {height} rows, found {len(grid)}")
    require(all(col.get("hidden") in (None, "0", "false") for col in root.iter(NS+"col")),
            name + ": hidden column")
    for n, row in enumerate(grid, 1):
        require(row.tag == NS+"row" and row.get("r") == str(n) and row.get("hidden") is None,
                f"{name}!A{n}: missing, out-of-order or hidden row")
        for i in range(width):
            addr = chr(65+i) + str(n)
            require(i < len(row), f"{name}!{addr}: missing cell")
            cell(row[i], name, addr, expected.get(addr), rules.get(addr))
        require(len(row) == width, f"{name} row {n}: unexpected extra cell")
    require(len(list(root.iter(NS+"c"))) == width*height and len(list(root.iter(NS+"f"))) == len(rules),
            name + ": unexpected cells or formulas outside the grid")


def workbook(data, expected, n, *, legacy_formulas=False):
    # Validate a small, fixed non-ZIP64 container before materialising any XML.
    # The official writer emits one local file per part, no comments or paths outside the whitelist.
    require(len(data) >= 22 and data[:4] == b"PK\x03\x04" and data[-22:-18] == b"PK\x05\x06",
            "Expected the plain 12-part workbook container")
    disk, first, n1, n2, size, start, comment = struct.unpack_from("<4H2IH", data, len(data)-18)
    require((disk, first, n1, n2, comment) == (0, 0, 12, 12, 0)
            and size < 8192 and size + start == len(data)-22, "Unexpected ZIP directory")
    paths = [f"xl/worksheets/sheet{i}.xml" for i in range(1, 6)]
    with ZipFile(io.BytesIO(data)) as archive:
        infos = archive.infolist()
        require(len(infos) == 12 and {info.orig_filename for info in infos} == set(STATIC).union(paths),
                "Missing, additional or duplicate ZIP parts")
        require(sum(i.file_size for i in infos) <= 6_000_000, "Oversized expanded ZIP")
        for info in infos:
            require(info.compress_type in (ZIP_STORED, ZIP_DEFLATED) and info.flag_bits in (0, 0x800)
                    and 0 < info.file_size <= 4_000_000 and info.compress_size > 0
                    and info.file_size <= 250*info.compress_size, "Unsupported ZIP entry: " + info.filename)
        for path, fingerprint in STATIC.items():
            require(sha(archive.read(path)) == fingerprint, "Different workbook metadata: " + path)
        rules = formulas(legacy_formulas)
        heights = (22, 34, 1+30*n, 1+n, 13)
        for path, name, w, h in zip(paths, TITLES, WIDTHS, heights):
            worksheet(archive.read(path), name, w, h, expected[name], rules.get(name, {}))
    return sum(len(x) for x in rules.values())


def verify(root, xlsx=None, log=None, delivery=None, *, legacy_formulas=False):
    field = root/"field"
    require((xlsx is None) == (log is None), "Supply XLSX and LOG together")
    if xlsx is None:
        xlsx, log = field/"example/Before-the-Fit.xlsx", field/"example/Decisions.json"
        if delivery is None:
            delivery = field/"example/Delivery.json"
    packet = original(root)
    book_bytes, log_bytes = read(xlsx, 5_000_000), read(log, 2_000_000)
    history, calc = ledger(packet["rows"], log_bytes)
    measures, evidence = camera(field)
    num_formulas = workbook(book_bytes, tables(packet, history, calc, measures), len(history),
                            legacy_formulas=legacy_formulas)
    book_sha, log_sha = sha(book_bytes), sha(log_bytes)
    if delivery is not None:
        report = decode(read(delivery))
        require(report["book"] == book_sha, "Delivery.json: workbook SHA-256 mismatch")
        require(report["receipt"] == log_sha, "Delivery.json: ledger byte SHA-256 mismatch")
        compare_value(report["valid"], dict(parts=12, rows=30, version=len(history),
                                             seal=history[-1]["seal"]), "Delivery.json.valid")
        require(report["harness"] == packet["env"]["harness"] and report["fresh"]["continue"] is False,
                "Delivery.json: final stage or Harness mismatch")
        compare_value(report["fresh"]["published"], [dict(path="Before-the-Fit.xlsx", size=len(book_bytes))],
                      "Delivery.json.fresh.published")
    current = calc[-1]
    return dict(revisions=len(history), target=history[-1]["draft"]["target"], accepted=current["accepted"],
                open=current["open"], gap=current["gap"], g=current["g"], formulas=num_formulas,
                formula_contract="legacy-positive-only" if legacy_formulas else "precision-v1",
                book_sha256=book_sha, log_sha256=log_sha, seal=history[-1]["seal"],
                delivery_checked=delivery is not None, evidence=evidence)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("root", type=Path, help="Repository root containing trials.csv and field/")
    p.add_argument("xlsx", nargs="?", type=Path)
    p.add_argument("log", nargs="?", type=Path)
    p.add_argument("--delivery", type=Path, help="Check these exact file bytes against a delivery report")
    p.add_argument("--legacy-formulas", action="store_true",
                   help="Require the older five-sheet template without the numerical resolution checks")
    options = p.parse_args()
    try:
        result = verify(**vars(options))
    except (ValueError, OSError, KeyError, IndexError, TypeError, OverflowError, RecursionError,
            BadZipFile, ET.ParseError, EOFError, zlib.error, struct.error, csv.Error) as exc:
        print("FAIL:", str(exc).encode("ascii", "backslashreplace").decode()[:300], file=sys.stderr)
        return 1
    print("PASS: five sheets, 30 original trials, all revisions, 12 camera requests and",
          result["formulas"], "formula caches")
    print(json.dumps(result, indent=2, ensure_ascii=True))
    if result["formula_contract"] == "legacy-positive-only":
        print("Legacy formula check only. This workbook does not guard against unresolved positive slopes.")
    if not result["delivery_checked"]:
        print("Explicit pair checked against the public inputs and ledger only. No delivery report supplied.")
    print("Checksums test consistency. They do not establish who made a decision or when.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
