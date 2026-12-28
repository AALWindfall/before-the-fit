"""Read-only Python 3.11+ replay of the frozen crossing-count exercise.

Run python field/check_counts.py . [--json] at the project root. Standard
library only. No model, Node, network or file writes. The portable checks
reuse the locked prompt strings and cue expressions, without executing JS.
They cover these archived responses, all of which ended normally and meet
their schemas. Hashes check internal consistency, not independent timestamps,
model identity, or authorship. A formula can check a supplied interpretation
of a note. It cannot certify that a human would choose that interpretation.
"""

import argparse
from collections import Counter
from datetime import datetime
from hashlib import sha256
from itertools import product
import json
import math
from pathlib import Path
import re
from statistics import median
import sys
from unicodedata import normalize


SEAL = "7f83272372ad7a0e5affdd652cdf46ab5772941729c8f163ab9f4bff0e5b0e9c"
ENV = "d7cea06b74cfd918d688e64ef633f90b372367ccbde57d8be190041b9b8a2948"
LABELS = ["match", "mismatch", "ask"]
FIELDS = ("start", "stride", "stop", "written")
METHODS = ("rules", "direct", "model", "arithmetic", "screened")
TASKS = ("direct", "slots")


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def unique(pairs):
    obj = dict(pairs)
    check(len(obj) == len(pairs), "Duplicate JSON key")
    return obj


def reject(value):
    raise ValueError("Invalid JSON number " + value)


def decode(text):
    return json.loads(text, object_pairs_hook=unique, parse_constant=reject)


def compact(obj):
    # Match JSON.stringify on these ordered objects, integer and decimal values.
    return json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


def digest(obj):
    return sha256(compact(obj).encode("utf-8")).hexdigest()


def frozen(folder):
    def read(name):
        return decode((folder / (name + ".json")).read_bytes().decode("utf-8"))

    seal = read("capture/sealed")
    lock = read("capture/lock")
    # Check both pins before consuming paths from the manifest.
    check(digest(seal) == SEAL, "Unrecognized archived seal")
    check(digest(lock) == seal["lock"], "Wrong policy lock")
    p = lock["policy"]
    raw = {}
    for name, expected in {**p["files"], "inputs.json": p["input"], "key.json": p["key"]}.items():
        raw[name] = (folder / name).read_bytes()
        check(sha256(raw[name]).hexdigest() == expected, "Changed locked file " + name)
    runs = [read("capture/" + name) for name in ("first", "repeat")]
    check(list(map(digest, runs)) == seal["captures"], "Capture hash mismatch")
    stamps = [lock["startUTC"], *(r["endUTC"] for r in runs), seal["endUTC"]]
    dates = [datetime.strptime(t, "%Y-%m-%dT%H:%M:%S.%fZ") for t in stamps]
    check(dates == sorted(dates), "Inconsistent recorded UTC order")
    return {k: v.decode("utf-8") for k, v in raw.items()}, runs, seal


def calculate(f):
    """Use integer cross-products for the verdict and keep half cycles exact."""
    a, b, end, n = (f[k] for k in FIELDS)
    if a not in (0, 1) or b not in (1, 2) or type(end) is not int or not a < end <= 999:
        return None, "ask"
    whole, half = divmod(end - a, b)
    cycles = whole + 0.5 if half else whole
    if type(n) is not int or not 1 <= n <= 999:
        return cycles, "ask"
    return cycles, "match" if end - a == b * n else "mismatch"


def validate_key(notes, key):
    check(len(notes) == len(key) == len({r["note"] for r in notes}) == 72, "Note count")
    # For an incomplete row demonstrate two possible outcomes. Alternatives
    # explicitly named in the note constrain the missing field on three rows.
    choices = {"start": (0, 1), "stride": (1, 2), "stop": range(1, 1000), "written": range(1, 1000)}
    named = {"C026": (30, 31), "C053": (30, 60), "C072": (12, 13)}
    for i, (x, r) in enumerate(zip(notes, key)):
        uid = f"C{i+1:03d}"
        check(x["id"] == r["id"] == uid and r["group"] == f"G{i//3+1:02d}", uid + " ID/group")
        check(set(x) == {"id", "note"} and 0 < len(x["note"]) <= 240 and x["note"].strip()
              and not re.search(r"[\x00-\x1f]", x["note"]), uid + " note")
        check(set(r) == {"id", "group", *FIELDS, "label", "why"} and r["why"].strip(), uid + " key")
        for k in FIELDS:
            v = r[k]
            check(v is None or (type(v) is int and v in choices[k]), uid + " key " + k)
        check(calculate(r)[1] == r["label"], uid + " reference arithmetic")
        if r["label"] == "ask":
            options = [(r[k],) if r[k] is not None else named.get(uid, choices[k]) for k in FIELDS]
            outcomes = {calculate(dict(zip(FIELDS, values)))[1] for values in product(*options)}
            check({"match", "mismatch"} <= outcomes, uid + " no opposing completions")
    check(Counter(r["label"] for r in key) == dict(match=28, mismatch=28, ask=16), "Reference counts")


def prompt_text(source):
    def block(name):
        block_text = source.split("const " + name + "=[", 1)[1].split("\n]", 1)[0]
        return re.findall(r"^ '([^'\\]*)',?$", block_text, re.M)

    return {k: "\n".join(block("context") + block(k)) for k in TASKS}


def request(task, prompt, note, env):
    text = {"type": "string"}
    judgment = dict(text, enum=LABELS)
    if task == "direct":
        fields = dict(quote=text, judgment=judgment)
        name = "judgment"
    else:
        fields = dict(start=dict(text, enum=["0", "1", "?"]), stride=dict(text, enum=["1", "2", "?"]),
                      stop=text, written=text, judgment=judgment)
        name = "count"
    schema = dict(type="object", properties=fields, required=list(fields), additionalProperties=False)
    response = dict(type="json_schema", json_schema=dict(name=name, strict=True, schema=schema))
    messages = [dict(role="system", content=prompt), dict(role="user", content=compact(dict(note=note)))]
    body = dict(model=env["weights"]["id"], **env["generation"], messages=messages, response_format=response)
    return digest(body), fields


def replies(notes, run, prompts):
    env, rows = run["env"], run["rows"]
    check(digest({k: v for k, v in env.items() if k != "startedMs"}) == ENV, "Runtime or parameters")
    check(math.isfinite(env["startedMs"]) and env["startedMs"] > 0, "Startup time")
    check(len(rows) == run["acquired"] == run["released"] == 2 * len(notes), "Request / lease totals")
    for i, row in enumerate(rows):
        batch, j = divmod(i, len(notes))
        task, uid, note = TASKS[batch], notes[j]["id"], notes[j]["note"]
        expected, schema = request(task, prompts[task], note, env)
        where = f"{uid} {task}"
        check((row["id"], row["task"], row["request"]) == (uid, task, expected), where + " request")
        check(row["finish"] == "stop" and isinstance(row["raw"], str), where + " incomplete")
        check(math.isfinite(row["ms"]) and row["ms"] >= 0 and round(row["ms"], 1) == row["ms"],
              where + " time")
        check(all(type(row[k]) is int and row[k] > 0 for k in ("inTokens", "outTokens"))
              and row["outTokens"] <= env["generation"]["max_tokens"], where + " usage")
        out = decode(row["raw"])
        check(set(out) == set(schema), where + " shape")
        for k, spec in schema.items():
            check(isinstance(out[k], str) and ("enum" not in spec or out[k] in spec["enum"]),
                  where + " invalid " + k)
        yield out


def mentions(text):
    # Keep repeated values at separate positions. Patterns only use BMP text.
    digits = "零一二三四五六七八九"
    for m in re.finditer(r"[0-9０-９]+|[零〇一二两三四五六七八九十百]+", text):
        word = normalize("NFKC", m[0]).replace("两", "二").replace("〇", "零")
        if re.fullmatch("[0-9]{1,3}", word):
            yield int(word)
        elif len(word) == 1 and word in digits:
            yield digits.index(word)
        elif parts := re.fullmatch(r"([一二三四五六七八九]?)十([一二三四五六七八九]?)", word):
            yield 10 * digits.index(parts[1] or "一") + digits.index(parts[2] or "零")


def cues(source):
    def extract(prefix):
        pattern = source.split(prefix + "/", 1)[1].split("/u", 1)[0]
        return re.compile(pattern, re.ASCII).search

    c = {k: extract("const " + k + "=") for k in ("initial", "oneWay", "twoWays", "doubtful")}
    c["zero"], c["one"] = extract("return null;\n  if("), extract("return 0;\n  if(")
    c.update({k: extract("const " + k + "=infer(") for k in ("stop", "written")})
    return c


def rules(note, c):
    if c["doubtful"](note) or sum(n >= 2 for n in mentions(note)) < 2:
        return "ask"
    clauses = re.split(r"[，。！？、,;；]", note)
    starts = set()
    for part in clauses:
        if c["initial"](part):
            if c["zero"](re.sub(r"[1-9][0-9]+", "", part)):
                starts.add(0)
            elif c["one"](part):
                starts.add(1)

    def only(values):
        return next(iter(values)) if len(values) == 1 else None

    def value(k):
        return only({n for part in clauses if c[k](part) for n in mentions(part) if n >= 2})

    stride = 2 if c["twoWays"](note) else 1 if c["oneWay"](note) else None
    return calculate(dict(start=only(starts), stride=stride, stop=value("stop"), written=value("written")))[1]


def decision(x, direct, slots, c):
    note, quote = x["note"], direct["quote"]
    fields = {k: int(slots[k]) if re.fullmatch("[0-9]{1,3}", slots[k]) else None for k in FIELDS}
    cycles, arithmetic = calculate(fields)
    # The original filter looks for two distinct occurrences, not correct roles.
    words = Counter(mentions(note))
    needed = Counter((fields["stop"], fields["written"]))
    flags = {"incomplete": arithmetic == "ask", "two numbers": not needed <= words,
             "start": not c["initial"](note), "direction": not (c["oneWay"](note) or c["twoWays"](note)),
             "ambiguous": c["doubtful"](note)}
    issues = [key for key, hit in flags.items() if hit]
    labels = dict(rules=rules(note, c), direct=direct["judgment"], model=slots["judgment"],
                  arithmetic=arithmetic, screened="ask" if issues else arithmetic)
    return dict(id=x["id"], directCopy=bool(quote.strip() and quote in note),
                fields=fields, cycles=cycles, issues=issues, labels=labels)


def times(run):
    result = {}
    for task in TASKS:
        rows = [x for x in run["rows"] if x["task"] == task]
        # Recorded latencies have one decimal place. Sum integer tenths first.
        tenths = [round(x["ms"] * 10) for x in rows]
        result[task] = dict(n=len(rows), medianMs=median(tenths) / 10, totalMs=sum(tenths) / 10,
                            inTokens=sum(r["inTokens"] for r in rows), outTokens=sum(r["outTokens"] for r in rows),
                            nonStop=[r["id"] for r in rows if r["finish"] != "stop"])
    return result


def score(key, outputs, runs):
    first, repeat = outputs
    gold = {r["id"]: r["label"] for r in key}
    truth = {r["id"]: {k: r[k] for k in FIELDS} for r in key}
    predictions = {d["id"]: d["labels"] for d in first}
    groups = {r["group"] for r in key}
    methods = {}
    for method in METHODS:
        pred = {i: v[method] for i, v in predictions.items()}
        right = {i for i in gold if pred[i] == gold[i]}
        failed_groups = {r["group"] for r in key if r["id"] not in right}
        methods[method] = dict(
            correct=len(right), correctDefinite=sum(gold[i] != "ask" for i in right),
            badMatch=[i for i in gold if i not in right and pred[i] == "match"],
            wrong=[i for i in gold if i not in right and pred[i] != "ask"],
            missed=[i for i in gold if i not in right and pred[i] == "ask"],
            ask=sum(v == "ask" for v in pred.values()), intact=len(groups - failed_groups))
    change = dict(improved=[], regressed=[], other=[])
    for i, pair in predictions.items():
        if pair["model"] != pair["screened"]:
            bucket = "improved" if pair["screened"] == gold[i] else "regressed" if pair["model"] == gold[i] else "other"
            change[bucket].append(i)
    baseline, screened = methods["model"], methods["screened"]
    target = (screened["correct"] >= baseline["correct"] + 8
              and len(screened["badMatch"]) <= len(baseline["badMatch"])
              and screened["correctDefinite"] >= 36)
    changes = [[a["id"], a["task"], k] for a, b in zip(*(run["rows"] for run in runs))
               for k in ("id", "request", "finish", "raw") if a[k] != b[k]]
    flips = [a["id"] for a, b in zip(first, repeat) if a != b]
    exact = {d["id"] for d in first if d["fields"] == truth[d["id"]] and gold[d["id"]] != "ask"}
    summary = dict(n=len(gold), counts=dict(Counter(gold.values())), groups=len(groups), methods=methods,
                   **change, fieldExact=len(exact), directUnsupportedQuote=[d["id"] for d in first if not d["directCopy"]],
                   met=target, repeat=dict(requests=len(runs[0]["rows"]), changes=changes, flips=flips),
                   times=list(map(times, runs)))
    # Post hoc, conditional on reference fields. An exact tuple makes the
    # formula correct by definition. Correct labels alone cannot prove extraction.
    strata = {}
    for name, subset in (("exact", exact), ("other", {i for i in gold if gold[i] != "ask"} - exact)):
        strata[name] = dict(n=len(subset), **{m: sum(predictions[i][m] == gold[i] for i in subset)
                                              for m in ("model", "arithmetic", "screened")})
    return summary, strata


def compare(got, expected, name="summary"):
    if isinstance(expected, dict):
        check(type(got) is dict and set(got) == set(expected), name + " fields differ")
        for k in expected:
            compare(got[k], expected[k], name + "." + k)
    elif isinstance(expected, list):
        check(type(got) is list and len(got) == len(expected), name + " length differs")
        for i, (a, b) in enumerate(zip(got, expected)):
            compare(a, b, f"{name}[{i}]")
    else:
        check(got == expected and isinstance(got, bool) == isinstance(expected, bool), name + " differs")


def conflicts(key, run):
    """Post hoc ceiling if a deterministic function sees ONLY this fixed input.

    Each group has a single input. At best its most frequent reference label
    wins. This is a label-aware ceiling on this archive, never a predictor.
    A screen reading the original note does not have this restriction.
    """
    answer_groups = {"rawSlots": {}, "fourStrings": {}}
    for k, response in zip(key, run["rows"][len(key):]):
        raw = response["raw"]
        slots = decode(raw)
        for name, value in (("rawSlots", raw), ("fourStrings", tuple(slots[f] for f in FIELDS))):
            answer_groups[name].setdefault(value, {})[k["id"]] = k["label"]
    result = {}
    for name, groups in answer_groups.items():
        mixed = [g for g in groups.values() if len(set(g.values())) > 1]
        ceiling = sum(max(Counter(g.values()).values()) for g in groups.values())
        result[name] = dict(distinct=len(groups), conflictingReferences=mixed, maxCorrect=ceiling)
    return result


def verify(root):
    folder = root / "field" / "counting"
    raw, runs, seal = frozen(folder)
    notes = decode(raw["inputs.json"])
    prompts, patterns = prompt_text(raw["prompts.mjs"]), cues(raw["count.mjs"])
    outputs = []
    for run in runs:
        responses = list(replies(notes, run, prompts))
        outputs.append([decision(x, responses[i], responses[i+len(notes)], patterns) for i, x in enumerate(notes)])
    check(list(map(digest, outputs)) == seal["decisions"], "Decision seal mismatch")
    key = decode(raw["key.json"])
    validate_key(notes, key)
    summary, strata = score(key, outputs, runs)
    compare(decode((folder / "summary.json").read_text(encoding="utf-8")), summary)
    cases = {}
    for i, x in enumerate(notes):
        if x["id"] in ("C006", "C029"):
            cases[x["id"]] = dict(note=x["note"], reference={k: key[i][k] for k in FIELDS},
                                  referenceCycles=calculate(key[i])[0], referenceLabel=key[i]["label"],
                                  rawSlots=runs[0]["rows"][i+len(notes)]["raw"], decision=outputs[0][i])
    return dict(summary=summary, resolvableByFieldRecovery=strata,
                postHocInputOnlyCeilings=conflicts(key, runs[0]), cases=cases)


def report(result):
    s = result["summary"]
    print("72 synthetic notes in 24 related triples. All 16 ask rows admit both outcomes.")
    print("Two captures of 144 requests each. Request, finish or raw changes:",
          len(s["repeat"]["changes"]), "Decision changes:", len(s["repeat"]["flips"]))
    print("method      right/72  definite right/56  bad match  wrong definite  extra ask  all ask  triples/24")
    for name, m in s["methods"].items():
        print(f"{name:12}{m['correct']:8}{m['correctDefinite']:19}{len(m['badMatch']):11}"
              f"{len(m['wrong']):16}{len(m['missed']):11}{m['ask']:9}{m['intact']:12}")
    print("Screened vs same-response model:", *(f"{k}={len(s[k])}" for k in ("improved", "regressed", "other")))
    print("Unsupported screened matches:", *s["methods"]["screened"]["badMatch"])
    print("Nonverbatim or empty direct quotes:", *s["directUnsupportedQuote"])
    print("Primary target (+8 right, no extra unsupported matches, >=36 definite right):",
          "MET" if s["met"] else "NOT MET")
    print("Post hoc field recovery among 56 resolvable cases. Exact fields guarantee correct arithmetic.")
    for name, m in result["resolvableByFieldRecovery"].items():
        print(f"  {name:5} n={m['n']}, correct labels: model={m['model']}, "
              f"arithmetic={m['arithmetic']}, screened={m['screened']}")
    print("Post hoc ceilings for deterministic functions of the specified input alone, on these 72 rows.")
    print("The screen also reads the note, so these ceilings do not apply to it.")
    for name, m in result["postHocInputOnlyCeilings"].items():
        pairs = ["/".join(g) for g in m["conflictingReferences"]]
        print(f"  {name:11} at most {m['maxCorrect']}/72. Identical input, conflicting labels:", *pairs)
    for uid, case in result["cases"].items():
        d, r = case["decision"], case["reference"]
        print(f"\n{uid} {case['note']}")
        print(f"  reference: ({r['stop']}-{r['start']})/{r['stride']} = {case['referenceCycles']}, "
              f"written {r['written']} -> {case['referenceLabel']}")
        print("  slots:", case["rawSlots"])
        print(f"  computed {d['cycles']} vs extracted {d['fields']['written']} -> {d['labels']['arithmetic']}, "
              f"screened {d['labels']['screened']}, issues {d['issues']}")
    print("\nPASS: archived requests, replies, decisions and full summary agree.")
    print("This verifies local consistency only. No inference rerun, human labels or independent timestamp.")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("root", type=Path, nargs="?", default=Path(__file__).resolve().parents[1],
                     help="Before the Fit repository root")
    cli.add_argument("--json", action="store_true", help="Include full metrics, IDs, timing and case details")
    args = cli.parse_args()
    try:
        if hasattr(sys.stdout, "reconfigure"):
            sys.stdout.reconfigure(encoding="utf-8")
        result = verify(args.root)
        if args.json:
            print(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False))
        else:
            report(result)
    except (OSError, ValueError, TypeError, KeyError, IndexError, AttributeError, OverflowError) as exc:
        sys.exit("FAIL: " + str(exc))
