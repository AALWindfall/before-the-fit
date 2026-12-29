# Three repeats, wrong lengths

The student has time for three more measurements. One unrecorded swap sends them back to the 450 mm stand twice and leaves the 850 mm gap unfilled.

Open the [workbook](../example/Before-the-Fit.xlsx) beside the [sealed decisions](../example/Decisions.json). In a temporary copy the replay swaps two entries in **Trials** column I, leaving the formulas and their stored results untouched. A second read after restoring the original bytes reproduces the original receipt.

| Trial | CSV line | Sealed choice | Changed cell | Old working cache |
|---|---:|---|---|---|
| B3, 450 mm | [9](../../trials.csv#L9) | Review log!C9 · use | I12 · Hold | J12 · Use |
| F3, 850 mm | [29](../../trials.csv#L29) | Review log!C29 · hold | I32 · Use | J32 · Hold |

On B3 the [first local Spark response](../data/desk/base/first.json) said `incident`. The [second](../data/desk/alternative.json) said `可用` (usable). Both quoted the note that explicitly rules out contact. F3 has an unexplained question mark. The sealed example keeps B3 and holds F3.

| What was read | Used | Repeat lengths in mm | g in m/s² |
|---|---:|---|---:|
| Original, then restored | 15 | 450, 750, 850 | 9.8280141173 |
| Changed I column, calculated from source times | 15 | 450, 450, 750 | 9.8135316628 |
| Old Plan cache in the changed copy | 15 | 450, 750, 850 | 9.8280141173 |

Both plans total **three**. At 450 mm the usable count falls from two to one. At 850 mm it rises from two to three. The cached gaps in `Plan!H13` and `H17` still say one each. We recompute from the literal decisions, average squared periods by length and fit a line with a free intercept. The stored `Plan!F9` is a separate observation. All displayed g values are rounded to ten decimal places.

[Two edits and source quotes](receipt.json#L299-L374) · [Rebuilt and cached plans](receipt.json#L418-L502) · [Actual authorizations and receipt](receipt.json#L504-L593) · [Restored file](receipt.json#L595-L606)

## What the Harness did

1. The [Node host](replay.mjs) verifies the public inputs by digest, stages five copies and runs the official [StructuredSkillExecutor](https://github.com/XHToken/spark-ace-harness/blob/45b8d5fa06f744e035667becd115bef1b1b212e1/packages/core/src/skills/structured-executor.js) three times. Only the host [swaps](swap.py) and restores the temporary workbook. The swap repacks the ZIP without compression so its bytes can be reproduced.
2. SparkACEHarness validates the [operation contract](operations.json), requests read access for each input and executes the prepared operation. The host accepts exactly the five known paths and requires an empty write list. The [official Python executor](https://github.com/XHToken/spark-ace-harness/blob/45b8d5fa06f744e035667becd115bef1b1b212e1/resources/python/execute.py#L209-L243) checks the inputs again and returns digests of the five files and four execution files. The published receipts replace absolute paths with filenames after checking both paths and digests.
3. **Our custom operation** [check_handoff](readback.py) compares the CSV, both recorded Spark replies per row, the decisions and workbook. It checks 30 source rows and 60 quoted spans on each pass. It locates the changed cells and calculates the repeat plan from column I. A completed Harness invocation can report a business mismatch. See `runs[1].result.matchesSeal` in the [evidence](receipt.json).

This exercise uses one fixed teaching example, two controlled edits and existing local Spark replies. It runs no new model inference or Excel formula engine. The two missing measurements remain blocked. The [separate export audit](../EXPORT_CHECK.md) covers the workbook formulas and other worksheets.

## Reproduce

From the repository root, use Node 24.11+ and Python 3.11+ with venv. The first command prepares the optional tools and runs all three checks.

~~~sh
node field/handoff/replay.mjs --prepare
~~~

After preparation, run offline. Add `--save NEW_FILE.json` to capture a new report instead of comparing with the published one.

~~~sh
node field/handoff/replay.mjs
~~~

The expected sequence is **MATCH → MISMATCH → MATCH**. Each run checks five authorized inputs and zero output or mutation targets. The offline comparison skips the machine's software-version block. A changed source, outcome, authorization list or receipt fails the replay.

[Setup code and exact SHA-256 values](runtime.mjs) use Harness [45b8d5fa](https://github.com/XHToken/spark-ace-harness/tree/45b8d5fa06f744e035667becd115bef1b1b212e1), Apache-2.0. The default cache is `.harness`. `SPARK_HARNESS` selects another cache. `HANDOFF_PYTHON` selects a Python executable. Existing assets from `node local.mjs prepare` are reused. The six additional upstream files are the two JS executor modules, Python manifest, executor, tabular module and requirements lock. The executor records the digest of tabular.py even though our operation uses only the standard library.

On a clean Windows run the [pinned files](receipt.json#L874-L884) totaled 152,006 bytes. If a matching Python environment is unavailable, `--prepare` creates a dedicated virtual environment within the cache. It installs only the six hash-checked wheels required for the executor's JSON Schema validation, about 468 kB on the tested Python 3.12.14 setup. The [official dependency lock](https://github.com/XHToken/spark-ace-harness/blob/45b8d5fa06f744e035667becd115bef1b1b212e1/resources/python/requirements.lock) pins jsonschema, jsonschema-specifications, attrs, referencing and rpds-py (MIT), plus typing-extensions (PSF-2.0). No model weights, npm packages, DuckDB or LibreOffice are needed for this replay.

## 中文复核

**补测总数相同，摆长却错了。** 原记录保留 B3，暂缓 F3。测试宿主在临时副本中交换 `Trials!I12` 和 `I32`，仍有 15 条入选，仍需补测 3 次。直接读 I 列重算，450 毫米从可用 2 条变成 1 条，850 毫米从 2 条变成 3 条。新补测单成了 450、450、750 毫米。旧公式缓存仍显示 450、750、850 毫米。

官方执行器负责参数检查、逐项请求读取许可、调用操作和生成回执。项目自写的只读检查负责对照原始备注、两次模型引文、复核记录和工作簿，找出这两格，并从实际选择重算缺口与拟合。复原临时副本后，原始结果和回执均可复现。上面的第一条命令用于首次准备并运行，第二条可离线复查。
