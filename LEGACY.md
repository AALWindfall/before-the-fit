# Before the Fit · 先看备注，再拟合

**Which pendulum lengths need another run before the stand comes down?**

A1 and A2 both took 23.74 s for 20 oscillations at 350 mm. One note says the bob grazed the stand last time. The other says it happened this time. A numeric check treats them alike. A keyword search flags both. A local Spark run proposed opposite decisions.

[Download the offline review](https://raw.githubusercontent.com/AALWindfall/before-the-fit/main/Review.html) · [Download the original XLSX](https://raw.githubusercontent.com/AALWindfall/before-the-fit/main/Review.xlsx) · [Illustrated run](#illustrated-run) · [中文说明](#中文说明)

[Download the entire project](https://github.com/AALWindfall/before-the-fit/archive/refs/heads/main.zip) or save Review.html locally and open it in a browser. If your browser displays source code, use **Save link as**. The file contains the workbook and recorded responses. No server, external scripts, accounts or model files are needed to review it.

![Repeat plan and fitted line for the initial working set](04-plan.png)

## One minute at the bench

**Start with the late stopwatch.** Select **New 48** at the top, open **Pack up** and choose P17. Read the note before deciding. The count was correct, but the start was late. Both automated checks missed it. Hold the row, then open **Second look**. Compare S10, P10 and P17 to see exactly what each check caught.

The [48-row follow-up](#second-look) reduced first-pass misses from five to one. The original and stress sets remain separate. Try the [three simulated choices](pair-decisions.json) by choosing **New 48 → Load**. Switch back to **Original 30** for the first experiment.

1. Open **Input & run**, then **Model output**. Look at which run involved contact. Compare A1 and A2 with [trials.csv](trials.csv), [run.json](run.json) and cells E5–J6 on Trials.
2. In **Results**, open B3. Spark says incident. The original note says the bob almost hit a ruler and never touched it. Choose **Include**. At a planning target of three observations per length, 450 mm now needs one more run instead of two. Total shortfall drops from four to three.
3. Search for B4 and E2. The missing count and time remain blank. A decision cannot supply a number. Change the source and run again if a real observation becomes available.
4. On **Plan**, switch between all usable numbers, the working set, and your own checked inclusions. **Checked only** starts empty. The default target of three is adjustable from 1 to 10. It is a planning aid added after the primary evaluation.
5. **Save review** writes a JSON decision log. **Load review** checks the source workbook digest and rebuilds decisions from the log. **Working XLSX** exports the current working set and target, independent of the chart view. The top Original button always gives the active workbook’s untouched first proposal. Keep the JSON if you need the history of overrides. Nothing is saved silently.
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

**5 · Correction.** B3 was a genuine model error. The screenshots show a simulated reviewer choice on the synthetic data. The source note, original response and proposal survive the override. The working fit and gap change.

![B3 held because the model misread a near miss](05-review.png)

![B3 included after checking the source. 15 rows now contribute and three more are needed](06-decision.png)

**6 · Counterexample.** A harder follow-up exposed a false pass. S10 says the bob hit the clamp even though it missed the ruler. Spark copied the entire note and labeled it clear. Review even the proposed inclusions.

![Separate scores for the original and harder sets, with the S10 false pass](07-results.png)

## Second look

The same note can deny one collision and report another. A general answer and a verbatim quote both failed on S10. Two additional checks now examine only first-pass inclusions.

- A local [clause screen](questions.mjs) shows a possible fault alongside a separate reassuring or negative clause. It is literal. It caught [S10](08-clamp.png), but also held S3 and S7, which described a previous problem and a resolved suspicion.
- Spark receives the original note in three separate calls about contact, timing and counting. A flag, doubt or invalid answer holds the proposal. In [P10](09-crossbar.png) only the contact question caught the crossbar. A quiet reply means no flag was raised. The model still missed S10 when asked about contact directly.

![P10 first answer, contact follow-up and results with either or both checks](09-crossbar.png)

**Before inference** we recorded [the plan](SECOND.md), [input](pairs.csv), [labels](pairs-key.json), prompts and scorer in a [local manifest](challenge-lock.json). The new 24 pairs are synthetic, written and labeled by the same assistant. The earlier sets informed development. All counts below precede any manual choices.

| Set | Stage | Held | Missed problems | Extra holds |
| --- | --- | ---: | ---: | ---: |
| Original 30 | First pass and combined, each | 16 | 0 | 1 |
| Hard 16 | First pass | 12 | 1 | 5 |
| Hard 16 | Combined | 15 | 0 | 7 |
| New 48 | Keyword baseline | 27 | 9 | 12 |
| New 48 | First pass | 21 | 5 | 2 |
| New 48 | First + clause screen | 24 | 2 | 2 |
| New 48 | First + three questions | 25 | 1 | 2 |
| New 48 | Combined | 25 | 1 | 2 |

The new first pass matched 40/48 exact classes and both classes in 17/24 pairs. Both **binary review decisions** were right in 17/24 pairs before and 21/24 after screening. Contact questions flagged 3/3 initially missed contact problems, timing 1/2. No missed counting problem reached the second pass, so recovery on counting remains untested. The clause screen added no further recovery over the three questions on the new set.

**The target of zero misses failed.** [P17](10-late.png) still got through, and P19 and P25 remained unnecessary holds. In **Pack up**, the model suggestion stays out of view until the reviewer chooses. For each length the lower gap assumes all open, numerically complete trials can be included. The upper gap counts explicit inclusions only. The field note keeps IDs and gaps without copying the prose.

![P17 with no model suggestion shown, and the possible repeat range at each length](11-paper.png)

### Inspect the files

Each synthetic length in the new set deliberately uses one repeated reading. Different selections yield exactly the same fitted g as long as every length remains represented. A plausible plot cannot settle the notes.

| File | Decisions applied | Rows used | Gap to three per length | Provisional g (m/s²) |
| --- | --- | ---: | ---: | ---: |
| [Pairs.xlsx](Pairs.xlsx) | First pass | 27 | 0 | 9.71495 |
| New 48 on opening | Second look | 23 | 2 | 9.71495 |
| [Working.xlsx](Working.xlsx) | Screen, hold P17, include P19 and P25 | 24 | 0 | 9.71495 |
| [Checked.xlsx](Checked.xlsx) | Only the two explicit inclusions | 2 | 22 | Blank |

These three decisions were scripted after scoring to demonstrate the UI. [Load the example log](pair-decisions.json) in the New 48 workbook. In Checked.xlsx, Trials row 21 holds P17. Rows 23 and 29 include P19 and P25. All other pending decisions default to Hold. Two distinct lengths give no fitted g under this protocol. Clearing column I in that file restores Hold. In Working.xlsx clearing I restores the screened suggestion in H. The Original button always exports the first pass.

![Three selections, two different repeat plans and one identical value of g](12-fit.png)

### Recorded runs

[All new calls](challenge.json) · [Scores and IDs](challenge-summary.json) · [Separate repeat](challenge-repeat.json) · [Questions and clause rules](questions.mjs) · [Scoring](compare.mjs)

| Stage | Requests | Startup | First | Median | Sum of request times |
| --- | ---: | ---: | ---: | ---: | ---: |
| New pairs, original classifier | 48 | 2.0363 s | 233.9 ms | 220.4 ms | 10.4943 s |
| Three questions on 14 + 4 + 27 proposals | 135 | 2.0437 s | 216.2 ms | 249.2 ms | 31.7965 s |

A second run reproduced all 183 request digests, visible replies and finish reasons on this machine. The 135 calls span all three sets. These timings reflect the local cache state. The repeat did not replace the first run.

## Reproduce without downloading weights

Use the repository root. Use LF checkouts for byte-for-byte HTML comparison. All required upstream code is fetched from one pinned SparkACEHarness commit in a separate step. Node 24.11+ is required for this host. The optional independent check uses Python 3.11+ with only its standard library.

~~~sh
python verify.py
python verify.py --pairs
python verify.py --pairs . . Working.xlsx
python verify.py --pairs . . Checked.xlsx
npm ci --ignore-scripts --no-audit --no-fund
node --test tests.mjs second.test.mjs
node local.mjs prepare
node local.mjs replay rebuilt
python verify.py rebuilt
python verify.py --pairs rebuilt
~~~

The Python checks read ZIP/XML and recompute group counts and fits independently. The 22 Node tests cover both protocols, raw requests, paired decisions, failure cases, repeat bounds, the checked-only fallback and saved choices. The prepare command retrieves 17 pinned core, metadata and license files into .harness and checks their SHA-256 digests against [upstream.json](upstream.json). An existing exact source tree can be used via SPARK_HARNESS. The host needs fflate 0.8.3 resolvable from both trees.

Replay requires no network after setup. It uses recorded responses, performs real gate calls, creates a **new** directory and writes Review.html, Review.xlsx and delivery.json. The full demonstration also writes the second workbook under rebuilt/pairs/Review.xlsx and embeds it in the HTML as Pairs.xlsx. With Playwright separately available, set CHROMIUM_PATH to an installed Chromium browser and run `node workshop.cjs browser-output` from the repository root to exercise the shipped HTML offline. It writes the example exports and screenshots to a fresh directory. Both the original capture and local repeat produced the same primary workbook bytes here. The HTML includes timing data and will differ after a new capture.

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
node local.mjs challenge new-comparison
~~~

Use a new directory for each capture, follow-up or replay. Device enumeration varies. The measured system used Vulkan0. The upstream CPU option is SPARK_DEVICE=none and was not benchmarked here. Do not compare timings from different configurations as if they represented the same run.

To process a different local file, run **node local.mjs capture my-run my-trials.csv** followed by **node local.mjs replay my-result my-run**. Use UTF-8 with header id,length_mm,cycles,seconds,note and 1–500 one-line trials. Use unique ASCII IDs beginning with a letter (up to 20 characters, letters, digits, underscores and hyphens). Use ordinary positive decimals, integral full cycles and short Chinese notes up to 240 UTF-16 units. Quote fields containing commas and double any internal quotation marks. Outputs retain the notes, recorded responses and measurements. Use shareable data for public runs. Custom inputs have no answer key.

For three extra calls per proposed inclusion run `node local.mjs second my-check my-run` and then `node local.mjs replay screened my-run my-check`. Without the optional model calls a custom replay uses only the clause screen on top of the first pass. The first workbook remains unchanged. Use the HTML to download the working or checked-only workbook. A saved decision log binds the source workbook and checks and is recalculated on load. It is a local convenience file and carries no signature.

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

The harder, separately frozen set was written **after** observing the first failure. Only 10/16 labels and 4/8 complete pairs matched, with one false pass and five extra holds. S10 passed incorrectly despite a verbatim quote. S11 lost a closing quote mark and was held by the substring check despite the correct class. See [edge.csv](edge.csv), [answers](edge-key.json), [pre-run digests](edge-pre.json) and [responses](edge-run.json). [The follow-up](#second-look) separates the three questions. Independent labeling and evaluation on real notebooks remain open.

For each valid trial T² = (seconds / full cycles)². Average T² at each effective length, then fit one point per length with a free intercept. Use metres and g = 4π² / slope for a positive slope with at least three lengths. The numeric-only result is 9.63656 m/s², the initial working result 9.83507 and the B3 override 9.82801. These are sensitivity checks on artificial data. No row was chosen by proximity to a reference g. Small angles (≤5°) are assumed. The workflow does not estimate measurement uncertainty or calibrate apparatus.

| Same setup, 30 sequential calls each | Startup | First call | Median call | Sum of request times |
|---|---:|---:|---:|---:|
| [Primary](run.json) | 4.1412 s | 14.4949 s | 213.3 ms | 21.3101 s |
| [Repeat](repeat-run.json) | 4.1285 s | 12.2386 s | 287.1 ms | 20.1763 s |

Startup excludes the GGUF hash. Request wall time includes reading each gateway response and the median includes the slow first call. All 30 request digests and raw visible replies matched on this repeat. Other hardware or versions may diverge.

Windows x64 build 26100, Intel Core Ultra 9 275HX, 31.4 GiB RAM, NVIDIA GeForce RTX 5060 Laptop GPU, Vulkan0. Runtime commit f0a99aabf082d42a7eb5cb3a605e8909a60cb547. Official Spark-X2.6-1.7B GGUF Q4_K_M revision 547ea7e236a6021ff027eab8e393f1bc38b6de81. Context 4096, four CPU threads, requested 99 GPU layers, FP16 KV, 128 MiB prompt cache, no draft acceleration, temperature 0, seed 1207, output request limit 104, thinking disabled.

## Related work

[Pendulum Gravity Lab](https://github.com/eahmeddarwish/pendulum-gravity-lab) and [Stopwatch vs Camera](https://github.com/bkht17/pendulumAnalyzer) address pendulum measurement. [Experiment Data Analyzer](https://github.com/SafraNako/experiment-data-analyzer) covers uncertainty and statistical checks. Before the Fit addresses what happens when the numbers agree but the Chinese notes give different reasons to repeat a run.

## People and materials

[AALWindfall](https://github.com/AALWindfall) entered individually and authorized the local run and publication. OpenAI Codex designed the example, generated the synthetic data and labels, wrote the code and documentation, ran the tests and demo, and posted the entry. Local Spark produced the recorded classifications and quotes.

Spark GGUF and SparkACEHarness use Apache-2.0 under their respective publisher terms. The official runtime is a separate upstream release with its own notices. fflate 0.8.3 is an MIT dependency installed separately. [Challenge rules](https://github.com/XHToken/spark-ace-harness/issues/7)

## 中文说明

下载 Review.html 后用浏览器打开，右上角切换中文。先在“输入与推理”对照 A1、A2，再到“评估”里打开 B3。它只是差点碰尺，模型却把它当成了事故。点击“确认采纳”，450 mm 这一组的缺口就会从两轮变成一轮。次数或用时空缺的 B4、E2 始终不能靠改判补数。

“当前暂算”保留未复核行的模型建议。“仅已确认”只使用明确采纳的行。复核决定可以存成 JSON 后重新载入，也能导出当前表。右上角“原始表”保留第一次模型判断。示例数据和标签均为合成。

在“二次核验”对照三条记录。S10 的摆球擦到了夹子，分句规则找到了前后的区别。P10 的摆球敲到横档，专门追问碰撞时模型才注意到。P17 计数正确，起表却慢了半拍，两项检查都漏掉了它。

切换到“新增 48 条”，在“拆台前”先看原话再做决定。也可以读取 [示例复核文件](pair-decisions.json)。它演示暂缓 P17、采纳 P19 和 P25。当前暂算共纳入 24 条，只有 2 条是明确采纳的。“仅已确认表”只用后者，摆长种类不足，g 保持空白。
