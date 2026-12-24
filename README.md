# Before the Fit · 先看备注，再拟合

A pendulum lab partner has one decision to make before the stand comes down. **Which lengths might need another run?**

A1 and A2 both took 23.74 s for 20 oscillations at 350 mm. One note says the bob grazed the stand last time. The other says it happened this time. A numeric check treats them alike. A keyword search flags both. A local Spark run proposed opposite decisions.

[Download the offline review](https://raw.githubusercontent.com/AALWindfall/before-the-fit/main/Review.html) · [Download the original XLSX](https://raw.githubusercontent.com/AALWindfall/before-the-fit/main/Review.xlsx) · [Illustrated run](#illustrated-run) · [中文说明](#中文说明)

[Download the entire project](https://github.com/AALWindfall/before-the-fit/archive/refs/heads/main.zip) or save Review.html locally and open it in a browser. If your browser displays source code, use **Save link as**. The file contains the workbook and recorded responses. No server, external scripts, accounts or model files are needed to review it.

![Repeat plan and fitted line for the initial working set](04-plan.png)

## One minute at the bench

1. Open **Input & run**, then **Model output**. Look at which run involved contact. Compare A1 and A2 with [trials.csv](trials.csv), [run.json](run.json) and cells E5–J6 on Trials.
2. In **Results**, open B3. Spark says incident. The original note says the bob almost hit a ruler and never touched it. Choose **Include**. At a planning target of three observations per length, 450 mm now needs one more run instead of two. Total shortfall drops from four to three.
3. Search for B4 and E2. The missing count and time remain blank. A decision cannot supply a number. Change the source and run again if a real observation becomes available.
4. On **Plan**, switch between all usable numbers, the working set, and your own checked inclusions. **Checked only** starts empty. The default target of three is adjustable from 1 to 10. It is a planning aid added after the primary evaluation.
5. **Save review** writes a JSON decision log. **Load review** checks the source workbook digest and rebuilds decisions from the log. **Working XLSX** exports the current working set and target, independent of the chart view. The top XLSX button always gives the untouched proposal. Keep the JSON if you need the history of overrides. Nothing is saved silently.
6. In the workbook, change only the yellow target (Plan B5) and decision cells (Trials I). Use or Hold overrides the original suggestion. Clear a choice to undo it. A numeric block still wins. The sheet contains live formulas and cached initial values. Read from the source CSV for full measurement precision.

## Illustrated run

**1 · Source.** Two rows from the same synthetic notebook. Only the Chinese note enters the user message. English glosses in the interface help readers inspect the example.

![A1 and A2 before inference](01-input.png)

**2 · Local inference.** The two requests returned clear and incident. The visible raw JSON, finish status, token counts and gateway timings come from the captured responses. The HTML is a replay of the captured run.

![Raw responses from a pinned local Spark 1.7B checkpoint, including the first slow request](02-output.png)

**3 · Harness.** Two faults were injected deliberately. The real delivery gate asked for a correction when both sheets contained only headers. The host rebuilt the same file, published it to the local Harness and checked it again with a fresh gate. A later missing trial passed that gate. The application rejected it by comparing the disk rows and cell contents against the intended export. The complete file was regenerated and checked before delivery. See [delivery.json](delivery.json).

![Actual delivery findings and byte counts, with separate workbook content check](03-gate.png)

**4 · Workbook.** These are renders of the reopened XLSX. The original A1 and A2 notes survive in E5 and E6. H contains opposite proposals, I is empty and J shows the working status. B4 has no cycles in C13 and stays blocked.

![Trials sheet reopened from the delivered workbook](trials-sheet.png)

![Plan sheet, including both regressions and the per-length gaps](plan-sheet.png)

**5 · Correction.** B3 was a genuine model error. The screenshots show a simulated reviewer choice on this teaching fixture. The source note, original response and proposal survive the override. The working fit and gap change.

![B3 held because the model misread a near miss](05-review.png)

![B3 included after checking the source. 15 rows now contribute and three more are needed](06-decision.png)

**6 · Counterexample.** A harder follow-up exposed a false pass. S10 says the bob hit the clamp even though it missed the ruler. Spark copied the entire note and labeled it clear. Review even the proposed inclusions.

![Separate scores for the original and harder sets, with the S10 false pass](07-results.png)

## Reproduce without downloading weights

Use the repository root. Use LF checkouts for byte-for-byte HTML comparison. All required upstream code is fetched from one pinned SparkACEHarness commit in a separate step. Node 24.11+ is required for this host. The optional independent check uses Python 3.11+ with only its standard library.

~~~sh
python verify.py
npm ci --ignore-scripts --no-audit --no-fund
node --test tests.mjs
node local.mjs prepare
node local.mjs replay rebuilt
python verify.py rebuilt
~~~

The first command reads the checked-in files with an independent ZIP/XML reader. The twelve Node tests cover the two captures, the harder set, invalid replies, CSV rules, forced blocks, equal length weights and a same-size data mutation. The prepare command retrieves 17 pinned core, metadata and license files into .harness and checks their SHA-256 digests against [upstream.json](upstream.json). An existing exact source tree can be used via SPARK_HARNESS. The host needs fflate 0.8.3 resolvable from both trees.

Replay requires no network after setup. It uses recorded responses, performs real gate calls, creates a **new** directory and writes Review.html, Review.xlsx and delivery.json. Both the original and independent repeat produced the same workbook bytes here. The HTML includes timing data and will differ after a new capture.

## Run a new local inference

Read the [official model card](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/tree/547ea7e236a6021ff027eab8e393f1bc38b6de81) and the [Harness source](https://github.com/XHToken/spark-ace-harness/tree/45b8d5fa06f744e035667becd115bef1b1b212e1). Inspect existing caches first. Use this tested Windows x64 configuration only after the device owner approves the downloads. The repo contains no native executables or model weights.

| Asset | Size | SHA-256 |
|---|---:|---|
| [Official Q4_K_M GGUF](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/resolve/547ea7e236a6021ff027eab8e393f1bc38b6de81/Spark-X2.6-1.7B-Q4_K_M.gguf) | 1,768,720,512 B | 7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7 |
| [Harness runtime-v1 Windows x64](https://github.com/XHToken/spark-ace-harness/releases/download/runtime-v1/sparkaceharness-runtime-win32-x64.zip) | 23,010,674 B | ffee0456cdedf496a567ec07362069dc31032588b11d207207915b26d38159cf |

Use the prepare steps above. In PowerShell point to your approved files. Verify the archive before extracting it into a fresh directory with runtime-manifest.json at its root.

~~~powershell
$env:SPARK_GGUF = (Resolve-Path '..\weights\Spark-X2.6-1.7B-Q4_K_M.gguf').Path
$zip = (Resolve-Path '..\sparkaceharness-runtime-win32-x64.zip').Path
if ((Get-FileHash -LiteralPath $zip).Hash -ne 'ffee0456cdedf496a567ec07362069dc31032588b11d207207915b26d38159cf') { throw 'Runtime mismatch' }
if ((Get-FileHash -LiteralPath $env:SPARK_GGUF).Hash -ne '7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7') { throw 'Model mismatch' }
Expand-Archive -LiteralPath $zip -DestinationPath '..\runtime-verified'
$env:SPARK_RUNTIME = (Resolve-Path '..\runtime-verified').Path
$env:SPARK_DEVICE = 'Vulkan0'
node local.mjs capture fresh
node local.mjs replay fresh-result fresh
python verify.py fresh-result fresh
node local.mjs edge hard
~~~

Use a new directory for each capture, follow-up or replay. Device enumeration varies. The measured system used Vulkan0. The upstream CPU option is SPARK_DEVICE=none and was not benchmarked here. Do not compare timings from different configurations as if they represented the same run.

To process a different local file, run **node local.mjs capture my-run my-trials.csv** followed by **node local.mjs replay my-result my-run**. Use UTF-8 with header id,length_mm,cycles,seconds,note and 1–500 one-line trials. Use unique ASCII IDs beginning with a letter (up to 20 characters, letters, digits, underscores and hyphens). Use ordinary positive decimals, integral full cycles and short Chinese notes up to 240 UTF-16 units. Quote fields containing commas and double any internal quotation marks. Do not give it secrets or private student data. The outputs retain the notes, local recordings and measurements. Keep private runs outside public repositories. Custom inputs have no answer key.

## How the run works

- [spark.mjs](spark.mjs) loads the unmodified SparkACEHarness core modules directly from **45b8d5fa06f744e035667becd115bef1b1b212e1**. This is a narrow Node v24.22.1 host. LlamaRuntime checks manifest files and launches the local server. LocalModelGateway leases and releases it for one note at a time on loopback. The host closes both processes after the batch. The web workbench and general agent kernel were not used.
- Local Spark saw one note per call. It returned a class and a quote through a JSON schema. The host checks the finish reason, shape and exact substring. It owns all numeric validation, grouping and calculations. The key is read for scoring after the working set is computed. [lock.json](lock.json) captures local digests before the main run, including a digest of the answer key. [PROTOCOL.md](PROTOCOL.md) gives criteria and the exact baseline. Digests aid replay and do not independently establish chronology.
- [gate.mjs](gate.mjs) registers the upstream artifact tool and delivery gate on a minimal event adapter. It supplies input, tool start, tool end and agent_before_settle events. The host handles the repair deterministically. A fresh gate guards against repeated findings being suppressed. The generic gate checks the workbook structure. Application comparison, [verify.py](verify.py) and offline browser tests cover content and behavior.
- [plan.mjs](plan.mjs) supplies workbook formulas and cached values. [layout.json](layout.json) contains presentation metadata from an original spreadsheet template made with OpenAI's spreadsheet tooling. [pack.mjs](pack.mjs) writes these cells into standard OOXML. Node uses fflate and the browser can export an uncompressed workbook without fetching libraries. Trials keeps the manual decision column visible. Plan shows the working totals.

## Observations and boundaries

| Route | Sent for review | Problems missed | Unnecessary holds |
|---|---:|---:|---:|
| Positive numeric fields only | 2 | 13 | 0 |
| Numbers and a fixed keyword list | 24 | 0 | 9 |
| Numbers and Spark with quote checks | 16 | 0 | 1 |

The primary set has 30 synthetic rows, 15 requiring review by design. 29/30 labels matched the intended classes against a target of at least 24. All 30 responses stopped with the required JSON shape and a verbatim quote. Primary false passes were 0 against a target of 0. B3 was the one unnecessary hold. No time-saving claim follows from these counts.

The harder, separately frozen set was written **after** observing the first failure. Only 10/16 labels and 4/8 complete pairs matched, with one false pass and five extra holds. S10 passed incorrectly despite a verbatim quote. S11 lost a closing quote mark and was held by the substring check despite the correct class. See [edge.csv](edge.csv), [answers](edge-key.json), [pre-run digests](edge-pre.json) and [responses](edge-run.json). A follow-up should use independently labeled, consented classroom records and separate checks for timing, counting and contact. No actual student performance was measured.

For each valid trial T² = (seconds / full cycles)². Average T² at each effective length, then fit one point per length with a free intercept. Use metres and g = 4π² / slope for a positive slope with at least three lengths. The numeric-only result is 9.63656 m/s², the initial working result 9.83507 and the B3 override 9.82801. These are sensitivity checks on artificial data. No row was chosen by proximity to a reference g. Small angles (≤5°) are assumed. The workflow does not estimate measurement uncertainty or calibrate apparatus.

| Same setup, 30 sequential calls each | Startup | First call | Median call | Sum of request times |
|---|---:|---:|---:|---:|
| [Primary](run.json) | 4.1412 s | 14.4949 s | 213.3 ms | 21.3101 s |
| [Repeat](repeat-run.json) | 4.1285 s | 12.2386 s | 287.1 ms | 20.1763 s |

Startup excludes the GGUF hash. Request wall time includes reading each gateway response and the median includes the slow first call. All 30 request digests and raw visible replies matched on this repeat. Other hardware or versions may diverge.

Windows x64 build 26100, Intel Core Ultra 9 275HX, 31.4 GiB RAM, NVIDIA GeForce RTX 5060 Laptop GPU, Vulkan0. Runtime commit f0a99aabf082d42a7eb5cb3a605e8909a60cb547. Official Spark-X2.6-1.7B GGUF Q4_K_M revision 547ea7e236a6021ff027eab8e393f1bc38b6de81. Context 4096, four CPU threads, requested 99 GPU layers, FP16 KV, 128 MiB prompt cache, no draft acceleration, temperature 0, seed 1207, output request limit 104, thinking disabled.

## People and materials

Individual entrant [AALWindfall](https://github.com/AALWindfall) supplied the general lab-report context, computer, account permissions and approval for the first official Hugging Face download after the size was shown. OpenAI Codex designed the example, wrote the synthetic data and keys, code and documentation, operated the tests and interfaces, and prepared and posted the entry with permission. Local Spark alone generated the captured classifications and quotes. Screenshots use the offline page and reopened workbook. No real lab report, private correspondence, weights or third-party executables are included.

Spark GGUF and SparkACEHarness use Apache-2.0 under their respective publisher terms. The official runtime is a separate upstream release with its own notices. fflate 0.8.3 is an MIT dependency installed separately. The raw inputs, labels and examples were created for this demonstration. This is an independent [challenge submission](https://github.com/XHToken/spark-ace-harness/issues/7).

## 中文说明

下载 Review.html 后用浏览器打开，右上角切换中文。先在“输入与推理”对照 A1、A2，再到“评估”里打开 B3。它只是差点碰尺，模型却把它当成了事故。点击“确认采纳”，450 mm 这一组的缺口就会从两轮变成一轮。次数或用时空缺的 B4、E2 始终不能靠改判补数。

“当前暂算”保留未复核行的模型建议。“仅已确认”只使用明确采纳的行。复核决定可以存成 JSON 后重新载入，也能导出当前表。右上角的 XLSX 始终是初始工作簿。压力测试中的 S10 提醒我们，逐字引用原话仍可能判断错误，正式报告前要逐条看过。全部读数和标签均为教学用合成材料。
