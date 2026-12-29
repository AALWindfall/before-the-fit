"""Read-only Python 3.10+ audit of the published 120-note priority experiment."""

import argparse
from collections import Counter
from datetime import datetime
from fractions import Fraction
from hashlib import sha256
from itertools import accumulate, combinations
import json
import math
from pathlib import Path
import re
import sys


N, SIZE, K = 120, 12, 3
METHODS = ("order", "keyword", "screen", "words", "first", "question", "stack")
LABELS = ("uncertain", "incident", "clear")
RULES = ("PROTOCOL.md", "priority.mjs", "signals.mjs", "ask.mjs", "source.mjs", "run.mjs",
         "score.mjs", "../reconsider.mjs", "../local-router.mjs", "../batch.mjs",
         "../../spark.mjs", "../../audit.mjs", "../../records.mjs", "../../upstream.json")
FILES = ("../QUEUE-PLAN.md", "inputs.json", "key.json", *RULES, "lock.json", "first.json",
         "repeat.json", "sealed.json", "summary.json")
# The scope is the pre-run commitment. The sealed-file pin was added after
# capture and identifies the two public runs, including their distinct timings.
PLAN_SHA = "3ba9690c8983342801a177c1c0ca9559eb5f52accf47ed3cbdc728dde64bb448"
SCOPE_SHA = "8af8105af9a33fb7146b7d06ea79526890cd7e976b478777291e6ffaa209f8d4"
SEALED_SHA = "158d64ac390abbe0f734f97f19590752127a4590c1c916210b0edd73fd0dca6c"
GENERATION = dict(temperature=0, seed=1207, max_tokens=104, stream=False,
                  chat_template_kwargs=dict(enable_thinking=False, reasoning_effort="none"))
WEIGHTS = dict(id="XHToken/Spark-X2.6-1.7B-GGUF", revision="547ea7e236a6021ff027eab8e393f1bc38b6de81",
               file="Spark-X2.6-1.7B-Q4_K_M.gguf",
               sha256="7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7")
ENV = dict(platform="win32", os="10.0.26100", arch="x64", cpu="Intel(R) Core(TM) Ultra 9 275HX",
           ramGiB=31.4, gpu="Vulkan0: NVIDIA GeForce RTX 5060 Laptop GPU", node="v24.22.1",
           harness="45b8d5fa06f744e035667becd115bef1b1b212e1",
           build="f0a99aabf082d42a7eb5cb3a605e8909a60cb547", weights=WEIGHTS,
           settings=dict(contextWindow=4096, outputTokenLimit=120, threads=4, device="Vulkan0",
                         gpuLayers=99, idleSeconds=300, kvCache="f16", generationAcceleration=False),
           generation=GENERATION)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def unique(pairs):
    result = dict(pairs)
    require(len(pairs) == len(result), "duplicate JSON field")
    return result


def finite(token):
    value = float(token)
    require(math.isfinite(value), "nonfinite JSON number")
    return value


def decode(blob):
    text = blob.decode("utf8") if isinstance(blob, bytes) else blob
    return json.loads(text, object_pairs_hook=unique, parse_constant=finite, parse_float=finite)


def compact(obj):
    # All numbers in these particular requests and capture seals use ordinary
    # decimal notation. Preserve insertion order and literal non-ASCII text.
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


def digest(obj):
    return sha256(compact(obj).encode("utf8")).hexdigest()


def same(got, want, where):
    """Compare the entire tree, distinguishing booleans from counts."""
    if isinstance(want, dict):
        require(type(got) is dict and got.keys() == want.keys(), where + ": unexpected fields")
        for key in want:
            same(got[key], want[key], where + "." + key)
    elif isinstance(want, list):
        require(type(got) is list and len(got) == len(want), where + ": length mismatch")
        for index, item in enumerate(want):
            same(got[index], item, f"{where}[{index}]")
    else:
        numeric = type(got) in (int, float) and type(want) in (int, float)
        require((numeric or type(got) is type(want)) and got == want, where + ": value mismatch")


def load(root):
    # File names are fixed here. No path from a supplied manifest is opened.
    result = {}
    for name in FILES:
        path = root / "field" / "queue" / name
        require(path.is_file() and path.stat().st_size <= 1_000_000, name + ": missing or oversized")
        result[name] = path.read_bytes()
    return result


def version(files):
    plan = files["../QUEUE-PLAN.md"]
    require(sha256(plan).hexdigest() == PLAN_SHA, "QUEUE-PLAN.md: version")
    declared = re.findall(r"^([0-9a-f]{64})  (\S+)$", plan.decode("utf8"), re.M)
    rules = {name: sha256(files[name]).hexdigest() for name in RULES}
    scope = dict(format="btf/priority-1", input=sha256(files["inputs.json"]).hexdigest(),
                 key=sha256(files["key.json"]).hexdigest(), rules=rules)
    actual = {"field/queue/inputs.json": scope["input"], "field/queue/key.json": scope["key"]}
    for name, value in rules.items():
        prefix = "" if name.startswith("../../") else "field/" if name.startswith("../") else "field/queue/"
        actual[prefix + name.lstrip("./")] = value
    require(len(declared) == len(actual) == 16, "plan file count")
    same({name: value for value, name in declared}, actual, "plan")
    require(digest(scope) == SCOPE_SHA and ("scope   " + SCOPE_SHA) in plan.decode("utf8"), "scope digest")
    lock, seal = decode(files["lock.json"]), decode(files["sealed.json"])
    require(sha256(files["sealed.json"]).hexdigest() == SEALED_SHA, "sealed.json: version")
    same(lock["scope"], scope, "lock.scope")
    require(digest(lock) == seal["lock"], "lock digest")
    return lock, seal


def prompt(blob, length):
    # Only literal lines in the two byte-checked arrays. No JavaScript runs.
    lines = re.findall(r"^ +'([^'\\\r\n]*)',?$", blob.decode("utf8"), re.M)
    require(len(lines) == length, "unexpected prompt literals")
    return "\n".join(lines)


def request_hash(note, task, system):
    if task == "first":
        name = "assessment"
        fields = {"state": {"type": "string", "enum": ["clear", "incident", "uncertain"]},
                  "quote": {"type": "string"}}
    else:
        name = "clarity"
        fields = {"原文": {"type": "string"}, "判定": {"type": "string", "enum": ["待问", "明确"]}}
    schema = dict(type="object", properties=fields, required=list(fields), additionalProperties=False)
    fmt = dict(type="json_schema", json_schema=dict(name=name, strict=True, schema=schema))
    messages = [dict(role="system", content=system), dict(role="user", content=compact({"note": note}))]
    return digest(dict(model=WEIGHTS["id"], **GENERATION, messages=messages, response_format=fmt))


def expressions(blob, count):
    # The pinned patterns use a subset common to both engines on this corpus.
    # JS word boundaries in the timing expression refer to ASCII word chars.
    parts = re.findall(r"/((?:\\.|[^/\\\r\n])+)/(iu|u)\b", blob.decode("utf8"))
    require(len(parts) == count, "unexpected expression count")
    return [re.compile(text, re.ASCII | re.I if flags == "iu" else 0) for text, flags in parts]


def cues(files, source):
    keyword, = expressions(files["../../audit.mjs"], 1)
    unknown, resolved, *topics = expressions(files["signals.mjs"], 6)
    (clock, delay, split_time, ignore_time, *positive, disagreement, incident,
     split_conflict, ignore_conflict) = expressions(files["../reconsider.mjs"], 12)

    def match(pattern, text):
        found = pattern.search(text)
        return found[0] if found else ""

    def extract(text):
        doubt, closed = match(unknown, text), match(resolved, text)
        proof = next((m[0] for p in positive if (m := p.search(text))), "")
        alarm = next((s for s in split_conflict.split(text) if disagreement.search(s)
                      or (incident.search(s) and not ignore_conflict.search(s))), "")
        if not alarm:
            alarm = next((s for s in split_time.split(text) if clock.search(s) and delay.search(s)
                          and not ignore_time.search(s)), "")
        rank = (2 if closed else 4) if doubt else int(not alarm and not proof)
        topic = next((t for t, p in zip(("scope", "count", "clock", "motion"), topics)
                      if p.search(text)), "source")
        return (dict(doubt=doubt, closed=closed, positive=proof, signal=alarm, rank=rank,
                     ruleHold=bool(alarm or not proof)), topic, int(bool(keyword.search(text))))

    return [extract(r["note"]) for r in source]


def answer(reply, names):
    if reply["finish"] == "stop":
        try:
            value = decode(reply["raw"])
        except ValueError:
            return {}
        if type(value) is dict and value.keys() == set(names):
            return value
    return {}


def priority(row, cues_for_row, first, second):
    note = row["note"]
    a = answer(first, ("state", "quote"))
    shape = a.get("state") in LABELS and type(a.get("quote")) is str
    quote, state = (a["quote"], a["state"]) if shape else ("", "invalid")
    ok = bool(quote.strip() and quote in note)
    flagged = ok and state == "uncertain"
    b = answer(second, ("原文", "判定"))
    valid = bool(b.get("判定") in ("明确", "待问") and type(b.get("原文")) is str and b["原文"].strip())
    text, label = (b["原文"], b["判定"]) if valid else ("", "invalid")
    copied = valid and text in note
    q = dict(valid=valid, copied=copied, quote=text, flag=copied and label == "待问", label=label)
    hints, topic, keyword = cues_for_row
    scores = dict(order=0, keyword=keyword, screen=int(hints["ruleHold"]), words=hints["rank"],
                  first=int(flagged), question=int(q["flag"]), stack=4*flagged + 3*q["flag"] + hints["rank"])
    return dict(id=row["id"], hints=hints, topic=topic, ok=ok, flagged=flagged, q=q,
                usable=copied, scores=scores, state=state, quote=quote)


def utc(value):
    require(re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z", value), "UTC timestamp")
    return datetime.strptime(value, "%Y-%m-%dT%H:%M:%S.%fZ")


def capture(run, source, features, prompts, tag):
    same({k: v for k, v in run["env"].items() if k != "startedMs"}, ENV, tag + ".env")
    rows = run["rows"]
    require(len(rows) == run["acquired"] == run["released"] == 2*N, tag + ": lease or row count")
    for i, response in enumerate(rows):
        row = source[i % N]
        task = "first" if i < N else "clarify"
        where = f"{tag} {row['id']} {task}"
        require(set(response) == {"id", "task", "raw", "finish", "ms", "inTokens", "outTokens", "request"},
                where + ": fields")
        require(response["id"] == row["id"] and response["task"] == task, where + ": request order")
        require(request_hash(row["note"], task, prompts[task]) == response["request"], where + ": request")
        require(all(type(response[k]) is str for k in ("raw", "finish")), where + ": raw reply")
        require(type(response["ms"]) in (int, float) and response["ms"] >= 0, where + ": time")
        for key in ("inTokens", "outTokens"):
            x = response[key]
            require(x is None or (type(x) is int and 0 <= x < 2**53), where + ": " + key)
    return [priority(r, features[i], rows[i], rows[i+N]) for i, r in enumerate(source)]


def reconstruct(files):
    lock, seal = version(files)
    source = decode(files["inputs.json"])
    require(type(source) is list and len(source) == N, "expected 120 notes")
    for i, row in enumerate(source, 1):
        require(set(row) == {"id", "note"} and row["id"] == f"Q{i:03}", "input order")
        text = row["note"]
        require(type(text) is str and text.strip() and len(text.encode("utf-16-le")) <= 480
                and not re.search(r"[\x00-\x1f\u2028\u2029]", text), row["id"] + ": note")
    features = cues(files, source)
    prompts = dict(first=prompt(files["../../spark.mjs"], 9), clarify=prompt(files["ask.mjs"], 8))
    batches, records = [], []
    previous = utc(lock["startUTC"])
    for index, name in enumerate(("first", "repeat")):
        batch = decode(files[name + ".json"])
        batch_rows = capture(batch, source, features, prompts, name)
        require(digest(batch) == seal["runs"][index], name + ": capture digest")
        require(digest(batch_rows) == seal["answers"][index], name + ": priority digest")
        end = utc(batch["endUTC"])
        require(previous < end, name + ": timestamp order")
        previous = end
        batches.append(batch)
        records.append(batch_rows)
    require(previous <= utc(seal["endUTC"]), "seal time")
    return source, batches, records


def references(source, blob):
    key = decode(blob)
    require(type(key) is list and len(key) == N, "expected 120 references")
    for i, row in enumerate(key):
        where = f"key[{i}]"
        require(set(row) == {"id", "batch", "label", "reason", "axis"}, where + ": fields")
        require(row["id"] == source[i]["id"] and row["batch"] == f"L{i//SIZE+1:02}", where + ": order")
        require(row["label"] in LABELS and all(type(row[k]) is str and row[k].strip()
                for k in ("reason", "axis")), where + ": label or explanation")
    for i in range(0, N, SIZE):
        counts = Counter(item["label"] for item in key[i:i+SIZE])
        require(all(2 <= counts[k] <= 4 for k in ("uncertain", "incident")), key[i]["batch"] + ": mix")
    return key


def round3(x):
    # Math.round on nonnegative numbers. Use this only for reported totals.
    return math.floor(1000*x + .5)/1000


def ranking(items, targets, method, bounds=None):
    # Explicit source positions decide ties. Independently enumerate all
    # equally likely selections from the cutoff tie, at most C(12,3) = 220.
    base = [item["id"] for item in items]
    require(len(set(base)) == len(base) == SIZE, "duplicate or missing run in list")
    values = [item["scores"][method] for item in items]
    indices = sorted(range(SIZE), key=lambda j: (-values[j], j))
    order = [base[j] for j in indices]
    hits = list(accumulate(int(uid in targets) for uid in order))
    found = hits[K-1]
    threshold = values[indices[K-1]]
    fixed = [uid for uid, v in zip(base, values) if v > threshold]
    tied = [uid for uid, v in zip(base, values) if v == threshold]
    extra = [len(targets.intersection(group)) for group in combinations(tied, K-len(fixed))]
    guaranteed = len(targets.intersection(fixed))
    expected = guaranteed + float(Fraction(sum(extra), len(extra)))
    if bounds is not None:
        bounds.append((guaranteed + min(extra), guaranteed + max(extra)))
    return dict(order=order, found=found, missed=hits[-1]-found,
                wronglyPrioritized=K-found, hitAt=hits, meanAt3=expected)


def aggregate(results):
    hits = [sum(slot) for slot in zip(*(row["hitAt"] for row in results))]
    return dict(hitAt=hits, found=hits[K-1], missed=hits[-1]-hits[K-1],
                wronglyPrioritized=K*len(results)-hits[K-1],
                allFound=sum(row["missed"] == 0 for row in results),
                meanAt3=round3(sum(row["meanAt3"] for row in results)))


def score(records, key):
    require(len(records) == len(key) == N, "incomplete scoring data")
    same([r["id"] for r in records], [r["id"] for r in key], "record IDs")
    counts = {label: sum(x["label"] == label for x in key) for label in LABELS}
    targets = {x["id"] for x in key if x["label"] == "uncertain"}
    pages = []
    for i in range(0, N, SIZE):
        group = records[i:i+SIZE]
        results = {method: ranking(group, targets, method) for method in METHODS}
        pages.append(dict(batch=key[i]["batch"], need=sum(r["id"] in targets for r in group), results=results))
    totals = {m: aggregate([p["results"][m] for p in pages]) for m in METHODS}
    expected = Counter(r["id"] for r in key)
    for m in METHODS:
        actual = Counter(uid for p in pages for uid in p["results"][m]["order"])
        require(actual == expected and len(actual) == N and totals[m]["hitAt"][-1] == len(targets),
                m + ": lost or duplicated rows")
    stack, words = totals["stack"], totals["words"]
    checks = dict(extraOverOrder=stack["found"]-totals["order"]["found"],
                  extraOverWords=stack["found"]-words["found"],
                  allRetained=stack["hitAt"][-1] == counts["uncertain"] and len(expected) == N,
                  noLowerTieMean=stack["meanAt3"] >= words["meanAt3"])
    passed = (checks["extraOverOrder"] >= 5 and checks["extraOverWords"] >= 1
              and checks["allRetained"] and checks["noLowerTieMean"])
    deltas = [p["results"]["stack"]["found"]-p["results"]["words"]["found"] for p in pages]
    blocks = dict(better=sum(v > 0 for v in deltas), tied=deltas.count(0), worse=sum(v < 0 for v in deltas))
    invalid = dict(first=[r["id"] for r in records if not r["ok"]],
                   clarify=[r["id"] for r in records if not r["usable"]])

    def raw_flags(method, threshold=1):
        selected = {r["id"] for r in records if r["scores"][method] >= threshold}
        return dict(selected=len(selected), matched=len(targets & selected),
                    notFlagged=len(targets-selected), unnecessary=len(selected-targets))

    raw = dict(first=raw_flags("first"), clarify=raw_flags("question"), words=raw_flags("words", 2),
               firstThreeWayCorrect=sum(r["ok"] and r["state"] == k["label"] for r, k in zip(records, key)))
    return dict(counts=counts, checked=len(records), budget=K*len(pages), totals=totals, checks=checks,
                passed=passed, blocksVsWords=blocks, invalidOrUncopied=invalid, raw=raw, perBatch=pages)


def latency(run):
    result = {}
    for task in ("first", "clarify"):
        times = sorted(item["ms"] for item in run["rows"] if item["task"] == task)
        require(len(times) == N, "latency: task count")
        result[task] = dict(n=N, total=round3(math.fsum(times)), median=round3((times[59]+times[60])/2),
                            p95=times[math.ceil(.95*N)-1])
    return result


def calculate(files):
    source, runs, records = reconstruct(files)
    # Use reference labels only after both independent record digests match.
    key = references(source, files["key.json"])
    first, second = (score(rows, key) for rows in records)
    changed = [[a["id"], a["task"]] for a, b in zip(runs[0]["rows"], runs[1]["rows"])
               if any(a[x] != b[x] for x in ("id", "task", "request", "raw", "finish"))]
    repeat = dict(requests=len(runs[0]["rows"]), changed=changed,
                  identicalRankings=first["perBatch"] == second["perBatch"],
                  secondTotals=second["totals"], secondPassed=second["passed"])
    return dict(**first, repeat=repeat, latency=[latency(r) for r in runs]), records[0], key


def verify(files):
    summary, rows, key = calculate(files)
    same(decode(files["summary.json"]), summary, "summary")
    return summary, rows, key


def bounded_replay(rows):
    """How many stored follow-ups are needed to reproduce the first three?"""
    counts = []
    for start in range(0, N, SIZE):
        page = rows[start:start+SIZE]
        base = [4*r["scores"]["first"] + r["scores"]["words"] for r in page]
        seen = {}
        for i in sorted(range(SIZE), key=lambda j: (-base[j], j)):
            # Stop only on a strict gap. A tie can still affect the order
            # and must remain in the random-cutoff calculation.
            if len(seen) >= K and base[i] + 3 < sorted(seen.values(), reverse=True)[K-1]:
                break
            seen[i] = base[i] + 3*page[i]["scores"]["question"]
        # Consult the full recorded ranking only after choosing where to stop.
        full = {i: item["scores"]["stack"] for i, item in enumerate(page)}
        top = sorted(seen, key=lambda j: (-seen[j], j))[:K]
        threshold = seen[top[-1]]
        require(top == sorted(full, key=lambda j: (-full[j], j))[:K], "bounded replay: top three")
        require({i for i in seen if seen[i] == threshold} == {i for i in full if full[i] == threshold},
                "bounded replay: cutoff tie")
        counts.append(len(seen))
    return dict(firstReplies=N, followUpsConsulted=sum(counts), followUpsByList=counts,
                sameTopThreeAndCutoffTies=True)


def explore(summary, rows, key):
    """Post hoc only. Do not add these numbers to the protocol summary."""
    targets = {item["id"] for item in key if item["label"] == "uncertain"}
    pages = summary["perBatch"]
    slots = {uid for p in pages for uid in p["results"]["stack"]["order"][:K]}
    limits, omitted = {}, {}
    for method in ("words", "stack"):
        bounds = []
        for i in range(0, N, SIZE):
            ranking(rows[i:i+SIZE], targets, method, bounds)
        limits[method] = [sum(lo for lo, _ in bounds), sum(hi for _, hi in bounds)]
    for signal, weight in (("words", 1), ("first", 4), ("question", 3)):
        reduced = [dict(id=r["id"], scores={"stack": r["scores"]["stack"] - weight*r["scores"][signal]})
                   for r in rows]
        results = [ranking(reduced[i:i+SIZE], targets, "stack") for i in range(0, N, SIZE)]
        total = aggregate(results)
        change = {p["batch"]: r["found"]-p["results"]["stack"]["found"]
                  for p, r in zip(pages, results) if r["found"] != p["results"]["stack"]["found"]}
        omitted[signal] = dict(found=total["found"], meanAt3=total["meanAt3"], changeByList=change)

    # One target membership at a time, even if the hypothetical list would
    # fall outside the author's original mix. Never modify the reference.
    sensitivity = []
    for i, original in enumerate(key):
        trial = key.copy()
        trial[i] = dict(original, label="clear" if original["label"] == "uncertain" else "uncertain")
        result = score(rows, trial)
        comparison, totals = result["checks"], result["totals"]
        sensitivity.append((comparison["extraOverOrder"], comparison["extraOverWords"],
                            totals["stack"]["meanAt3"]-totals["words"]["meanAt3"], result["passed"]))
    return dict(maxReachable=sum(min(K, p["need"]) for p in pages),
                missedIDs=sorted(targets-slots), otherSlots=sorted(slots-targets),
                otherSlotLabels=dict(Counter(item["label"] for item in key if item["id"] in slots-targets)),
                possibleHitsIfTiesReordered=limits, withoutSignal=omitted,
                fixedReplyReplay=bounded_replay(rows),
                singleTargetFlip=dict(cases=len(key), passed=sum(t[3] for t in sensitivity),
                                      minOverOrder=min(t[0] for t in sensitivity),
                                      minOverWords=min(t[1] for t in sensitivity),
                                      minTieMeanDifference=round(min(t[2] for t in sensitivity), 3)))


def self_test(files, summary):
    """Corrupt copies in memory. A rejection at an unrelated check is a failure."""
    rejected = []

    def reject(file, blob, reason):
        try:
            verify({**files, file: blob})
        except ValueError as error:
            require(reason in str(error), f"{file}: wrong rejection ({error})")
            rejected.append(reason)
            return
        raise ValueError(file + ": accepted mutation " + reason)

    def edit(file, trail, replacement, reason):
        obj = decode(files[file])
        entry = obj
        for name in trail[:-1]:
            entry = entry[name]
        require(type(entry[trail[-1]]) is not type(replacement) or entry[trail[-1]] != replacement,
                "self-test expected a real edit")
        entry[trail[-1]] = replacement
        reject(file, compact(obj).encode("utf8"), reason)

    reject("../QUEUE-PLAN.md", files["../QUEUE-PLAN.md"] + b"\n", "QUEUE-PLAN.md: version")
    for file in ("signals.mjs", "inputs.json", "key.json"):
        reject(file, files[file] + b" ", "plan.field/queue/" + file)
    edit("inputs.json", [0, "note"], "single edit", "plan.field/queue/inputs.json")
    edit("key.json", [0, "label"], "uncertain", "plan.field/queue/key.json")
    reject("sealed.json", files["sealed.json"] + b"\n", "sealed.json: version")
    edit("lock.json", ["scope", "format"], "wrong", "lock.scope.format")
    batch = decode(files["first.json"])
    edit("first.json", ["rows"], batch["rows"][:-1], "lease or row count")
    edit("repeat.json", ["rows"], [], "lease or row count")
    edit("first.json", ["rows", 1], batch["rows"][0], "Q002 first: request order")
    edit("first.json", ["env", "weights", "revision"], "0"*40, "env.weights.revision")
    edit("repeat.json", ["env", "generation", "seed"], 0, "env.generation.seed")
    edit("repeat.json", ["released"], 239, "lease or row count")
    edit("repeat.json", ["rows", 120, "request"], "0"*64, "Q001 clarify: request")
    edit("repeat.json", ["rows", 120, "raw"], "{}", "repeat: capture digest")
    edit("first.json", ["rows", 0, "finish"], "length", "first: capture digest")
    edit("first.json", ["rows", 0, "ms"], -1, "Q001 first: time")
    reject("summary.json", b'{"counts":{},' + files["summary.json"].lstrip()[1:], "duplicate JSON field")
    edit("summary.json", ["passed"], int(summary["passed"]), "summary.passed")
    edit("summary.json", ["perBatch", 0, "results", "order", "order", 0], "Q002", "order.order[0]")
    edit("summary.json", ["totals", "words", "meanAt3"], -1, "words.meanAt3")
    edit("summary.json", ["repeat", "secondTotals", "stack", "hitAt", 11], 0, "stack.hitAt[11]")
    edit("summary.json", ["latency", 0, "clarify", "p95"], -1, "clarify.p95")
    edit("summary.json", ["invalidOrUncopied", "clarify"], [], "invalidOrUncopied.clarify")
    losing = next(i for i, p in enumerate(summary["perBatch"])
                  if p["results"]["stack"]["found"] < p["results"]["words"]["found"])
    edit("summary.json", ["perBatch", losing, "results", "stack", "found"], K, "stack.found")

    # Separate parser checks. A malformed reply contributes no points on its
    # own branch, without suppressing the other reply or the surface cues.
    row = {"id": "dummy", "note": "要再问吗？"}
    local = cues(files, [row])[0]
    a = dict(finish="stop", raw=compact(dict(state="uncertain", quote="问吗")))
    b = dict(finish="stop", raw=compact({"判定": "待问", "原文": "问吗"}))
    require(priority(row, local, a, b)["scores"]["stack"] == 11, "two supported replies")
    for bad in (dict(a, raw="{"), dict(a, finish="length"),
                dict(a, raw=compact(dict(state="uncertain", quote="")))):
        require(priority(row, local, bad, b)["scores"]["stack"] == 7, "first reply gate")
    for bad in (dict(b, raw="{"), dict(b, finish="length"),
                dict(b, raw=compact({"判定": "待问", "原文": "我猜的"}))):
        require(priority(row, local, a, bad)["scores"]["stack"] == 8, "second reply gate")
    fixture = [dict(id=j, scores=dict(test=2 if j == 0 else int(j < 5))) for j in range(SIZE)]
    tie = ranking(fixture, {0, 3, 4}, "test")
    require(tie["order"] == list(range(SIZE)) and tie["found"] == 1 and tie["meanAt3"] == 2,
            "cutoff tie example")
    return dict(rejected=len(rejected), replyCases=7, tieCases=1)


def report(summary):
    print("Verified all 16 planned file digests, 480 request bodies, both priority seals and all summary fields.")
    counts = summary["counts"]
    print(f"{summary['checked']} rows, {summary['budget']} slots, {counts['uncertain']} uncertainties,"
          f" {counts['incident']} incidents and {counts['clear']} clear runs.")
    print("method     hits   missed   other slots   tie mean   complete lists")
    for name, r in summary["totals"].items():
        print(f"{name:9} {r['found']:5} {r['missed']:8} {r['wronglyPrioritized']:13}"
              f" {r['meanAt3']:10.3f} {r['allFound']:16}")
    delta = summary["blocksVsWords"]
    print(f"Stack beat words on {delta['better']} lists, tied on {delta['tied']} and trailed on {delta['worse']}.")
    for p in summary["perBatch"]:
        s, w = p["results"]["stack"], p["results"]["words"]
        if s["found"] < w["found"]:
            print(f"{p['batch']} had {s['found']} stack hits ({', '.join(s['order'][:K])})"
                  f" and {w['found']} words hits ({', '.join(w['order'][:K])}).")
    for task, ids in summary["invalidOrUncopied"].items():
        question = "first" if task == "first" else "clarification"
        if ids:
            print(f"The {question} reply failed validation on {', '.join(ids)}.")
        else:
            print(f"All {N} replies to the {question} prompt passed validation.")
    print(f"The first three-way judgment matched {summary['raw']['firstThreeWayCorrect']} of {N} labels.")
    print(f"{len(summary['repeat']['changed'])} requests or replies changed across runs."
          f" Rankings {'matched' if summary['repeat']['identicalRankings'] else 'differed'}.")
    print("Primary target", "met." if summary["passed"] else "unmet.")
    print("Local consistency only. No new inference, human annotation or trusted timestamps.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, nargs="?", default=Path(__file__).resolve().parents[2])
    parser.add_argument("--self-test", action="store_true", help="Exercise in-memory corruptions and edge cases")
    parser.add_argument("--explore", action="store_true", help="Add separate post hoc sensitivity checks")
    parser.add_argument("--json", action="store_true", help="Print machine-readable results")
    args = parser.parse_args()
    try:
        files = load(args.root)
        summary, rows, key = verify(files)
        extras = {}
        if args.self_test:
            extras["selfTest"] = self_test(files, summary)
        if args.explore:
            extras["postHoc"] = explore(summary, rows, key)
    except (ValueError, OSError, TypeError, KeyError, IndexError, OverflowError, RecursionError, re.error) as exc:
        print("FAIL:", str(exc).encode("ascii", "backslashreplace").decode()[:300], file=sys.stderr)
        return 1
    if args.json:
        print(json.dumps(dict(summary=summary, **extras), indent=2, allow_nan=False))
    else:
        report(summary)
        if extras:
            print(json.dumps(extras, indent=2, allow_nan=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
