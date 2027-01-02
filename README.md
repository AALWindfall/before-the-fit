# Before the Fit

**Two stopwatch readings. Both 23.74 seconds. Only one run belongs in the fit.** Swap the decisions and even the fitted value of *g* stays the same. Can you tell which review your partner answered?

[**Try the handoff**](https://aalwindfall.github.io/before-the-fit/#relay) · [Try one question](https://aalwindfall.github.io/before-the-fit/#start) · [**Follow 36.98 s · 1 min film**](https://aalwindfall.github.io/before-the-fit/handoff.html) · [2 min 31 s walkthrough](https://aalwindfall.github.io/before-the-fit/watch.html) · [中文演练](https://aalwindfall.github.io/before-the-fit/?lang=zh#relay) · [中文说明](ZH.md)

[![The same fit and repeat lengths, but the reply belongs to the review that kept A2](docs/relay.jpg)](https://aalwindfall.github.io/before-the-fit/#relay)

You and a partner are measuring gravity with a pendulum. What do you need to ask before they leave? The local **Spark-X2.6 1.7B** model reads one Chinese note at a time. Check the excerpts, decide which measurements to use and send a repeat sheet before packing up. Save the original decisions with an editable Excel workbook. Bring back new readings without rewriting the earlier review.

| Try it | What to look for |
| --- | --- |
| [Ask first](https://aalwindfall.github.io/before-the-fit/#ask) · [Test the order](https://aalwindfall.github.io/before-the-fit/#queue) | Change the number of questions. With three slots per page across ten simulated pages, Spark plus cues found **21 of 30** unresolved notes. Cues alone found **16**. Open L05 to see why a two-finger signal made the list. |
| [Make two decisions](https://aalwindfall.github.io/before-the-fit/#notes) · [Enter repeats](field/RETURN.md) | The fitted value stays hidden until you seal your choices. Check what happens when a questionable time improves the result. |
| [Swap two cells](https://aalwindfall.github.io/before-the-fit/#proof) | The total stays at three repeats. The student would return to the wrong length. Check the [SparkACEHarness receipts](field/handoff/). |
| [Time a real trace](https://aalwindfall.github.io/before-the-fit/#bench) | Ask for twenty cycles. One row must stay blank. Find the original timestamps for ten instead. |

**One offline command.** After [downloading the repository](https://github.com/AALWindfall/before-the-fit/archive/refs/heads/main.zip), run `node field/quick.mjs` with Node 24.11+ from the root. It runs **nine checks** against saved evidence. No package install, model download or network is needed. [Reproduce the runs](RUN.md)

## Follow a reply from phone to workbook

1. In the [handoff exercise](https://aalwindfall.github.io/before-the-fit/#relay), choose **Try the other reply**. A1 mentions contact *last time*, A2 *this time*. All six mean T² values and the repeat list match. The sheet code catches the switch and imports zero rows.
2. Choose **Read matching reply**. The simulated readings arrive in reverse order. Inspect the [recorded local Spark answers](field/relay/spark/) and decide on each run. Follow R003 from 850 mm and 36.98 s to `Trials!D37` in the [updated workbook](field/example/After-repeats.xlsx).
3. Back on the handoff page, choose **Send blank sheet**. Scan the QR code, enter full cycles and total seconds on the phone, then send back the return code or JSON file. Earlier notes and decisions stay on the desk. [Try two readings solo](https://aalwindfall.github.io/before-the-fit/partner.html#try) · [Offline instructions](field/RETURN.md)

[![Phone entry and the reviewer's check of the returned readings](docs/partner.jpg)](https://aalwindfall.github.io/before-the-fit/partner.html#try)

In [195 swaps on one simulated notebook](field/relay/), every reply passed on its own sheet and failed on the original. [Four SparkACEHarness checks](field/dispatch/) also show how a previously reviewed workbook reveals two transposed times on a matching sheet.

## Two decisions before you see the answer

[One-minute tour of the original notebook](https://aalwindfall.github.io/before-the-fit/minute.html)

A lab partner has already left. On trial **F3** the recorder wrote a question mark beside 37.06 s. On **B3** the note says the bob nearly hit the ruler, then explicitly rules out contact. What would you repeat before dismantling the stand?

1. Open the [bilingual desk](https://aalwindfall.github.io/before-the-fit/). Read both notes. On B3 choose **See replies** to compare two local replies with the original wording.
2. Make both choices. The other 26 complete trials have example decisions based on initial suggestions. Two incomplete trials are blocked. You can also start blank.
3. Choose **Seal choices & reveal**. Open **Repeat sheet** to print a plan or get a blank CSV for the next runs. Download the workbook and decision log to keep the review. Later edits create another revision.

[Download the standalone HTML](https://raw.githubusercontent.com/AALWindfall/before-the-fit/main/docs/index.html) · [Workbook](https://aalwindfall.github.io/before-the-fit/Before-the-Fit.xlsx) · [Decision log](field/example/Decisions.json) · [Harness checks](field/example/Delivery.json) · [After repeats](field/example/After-repeats.xlsx) · [Repeat receipt](field/example/Repeat-receipt.json)

The page works locally after download. It contains a replay of actual local inference and makes no inference requests. Opening your own CSV starts a blank manual review. The printable question list then uses only text rules. A separate [local command](RUN.md#optional-local-spark-inference) runs Spark on your own notes and builds a private version of the same page.

<details>
<summary><strong>Reveal the worked result and a tempting mistake</strong></summary>

Hold F3, keep B3, and leave the target at three per length. The browser produces the [same workbook](field/example/Before-the-Fit.xlsx) as the local Harness run.

| F3 decision | Runs used | Lengths | Fitted g (m/s²) | Repeats |
| --- | ---: | ---: | ---: | --- |
| Hold | 15 | 6 | 9.828014 | 450, 750 and 850 mm |
| Keep | 16 | 6 | 9.806502 | 450 and 750 mm |

Keeping the unexplained reading brings the estimate closer to **9.80665** and saves a repeat. The question mark is still unexplained. In [13 of 28 one-row errors](field/data/reference-trap.json) the estimate moved closer to that conventional reference. This example was selected after scoring. The reference does not establish local gravity or the validity of any trial.

For each length, average (seconds / complete cycles)². Regress these averages on length in metres, with equal weight per length and a free intercept. Compute g = 4π² / slope for at least three lengths and a [numerically resolved positive slope](field/EXPORT_CHECK.md). The teaching fit assumes small angles and an effective length measured from the pivot to the centre of the bob.

Expectation bias in experimental choices has been studied by [Smith, Stein & Holmes (2020)](https://doi.org/10.1103/PhysRevPhysEducRes.16.010113). Here the decision is recorded first so a reviewer can tell when it was revised. Local hashes check consistency. They cannot authenticate a person or establish a trusted time.

</details>

## Which three questions should come first?

A confirmed collision already calls for action. A possible late start still needs a witness. The [printable list](https://aalwindfall.github.io/before-the-fit/#ask) orders the questions separately from the keep or hold decisions. Read the original, inspect each quote and set the number of questions to print. Question wording comes from templates.

On A4, someone thought they saw contact. Did they see which group? Choose **Add a reply** to record the partner’s words or mark the question **Unconfirmed**. [Save or print the replies](field/WITNESS.md) separately. Writing “20” in a reply leaves a missing cycle count blank.

We chose the method on older examples, then [published the test plan and 16 file digests](https://github.com/AALWindfall/before-the-fit/blob/898d29bd42f0855ceb061082342387d303d0cd2f/field/QUEUE-PLAN.md) before the two new runs. Ten simulated pages contain 120 notes, including **30 unresolved**. Each page has three slots. A hit means a selected note actually needs clarification under the fixed labels.

| Order | Source | Keywords | Earlier screen | Uncertainty rule | First Spark reply | Clarification reply | Both replies + rule |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Hits in 30 slots | 6 | 8 | 8 | 16 | 16 | 10 | **21** |

The rule supplies 0, 1, 2 or 4 points. Spark adds four for `uncertain` and three for `待问` if each answer quotes the source exactly. Source position resolves ties. All four planned conditions passed. The two local runs matched on all 240 requests, replies, finish reasons and rankings.

**Two done or two left?** On page L05, a student took over the count when a partner held up two fingers. The note in [Q058](https://aalwindfall.github.io/before-the-fit/#queue) offers both interpretations. Both Spark replies quote the ambiguity. The combined list includes Q058 as its third question and finds all three unresolved notes on the page. The rule alone finds two.

**Ask only as needed.** A subsequent run on the same ten pages used **161 calls instead of 240**. It reproduced the ordered top three and the ties at the cutoff on every page. The shortcut computes a shortlist.

This test measures ranking on simulated notes. The same AI system produced the notes and reference labels in a separate context. [Full results and raw replies](field/queue/) · [Independent Python reconstruction](field/queue/CHECK.md) · [Post hoc cost comparison](field/queue/SPARSE.md)

## Follow one model answer into an actual file

On B3 Spark’s [initial reply](field/data/desk/base/first.json) said `incident` (210.5 ms). A [second question](field/data/desk/alternative.json) returned `可用`, meaning usable (223.9 ms). Both copied the same Chinese note. These are two individual call times on the recorded machine.

![B3, local replies and elapsed time](docs/spark.jpg)

| Step | What ran | What to inspect |
| --- | --- | --- |
| Read one note | Official [Spark-X2.6-1.7B-GGUF](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/tree/547ea7e236a6021ff027eab8e393f1bc38b6de81), Q4_K_M, local Windows laptop | [Requests, quotes, token counts and timings](field/data/desk/) |
| Route and review | Node host with pinned [SparkACEHarness](https://github.com/XHToken/spark-ace-harness/tree/45b8d5fa06f744e035667becd115bef1b1b212e1) runtime and LocalModelGateway. The host checks copied spans, missing numbers and conflicts. The reviewer decides. | [Host](spark.mjs) · [Follow-ups](field/local-router.mjs) · [Decision history](field/review.mjs) |
| Write and check | The host creates OOXML. The Harness artifact tool publishes to a local path and its delivery gate examines the file. The host separately reconstructs the expected parts. | [Gate adapter](gate.mjs) · [Fault injection](field/deliver.mjs) · [Report](field/example/Delivery.json) |

**Check the file, then the decisions.** The Harness requested a same-path repair for a header-only workbook. A separate content check traced an edit in `Trials!I32` to `sheet2.xml`, rebuilt the file from the sealed decisions and checked it again. The [independent Python check](field/EXPORT_CHECK.md) identifies the exact cell, checks 117 formulas and their caches, and rejects 26 deliberate changes.

In the reopened workbook, inspect `Trials!E12` for B3, `Trials!E32` and `I32` for F3, `Plan!F9` for the fit and `Plan!H13,H16,H17` for the three gaps. **Review log** and **Revisions** are snapshots. Edits in Excel change the working calculation without changing the sealed history.

## Would you go back to the right stand?

In the [handoff exercise](https://aalwindfall.github.io/before-the-fit/#proof), swap `Trials!I12` and `I32` in an in-memory copy. The cached plan still says **450, 750, 850 mm**. Reading the two choices back gives **450, 450, 750 mm**. The totals still say 15 kept and 3 to repeat. Restore the file to recover the original.

![The swap changes the lengths while preserving the total](docs/swap.jpg)

The [official StructuredSkillExecutor](field/handoff/) ran a custom Python check against five authorized files with zero write targets. It returned three receipts for the original, changed and restored files. The browser rebuilds those workbook bytes locally. A separate [desktop Excel run](field/DESKTOP_EXCEL.md) compared 12,153 formula results over 101 recalculations of the two example workbooks.

[Enter the simulated repeats](field/RETURN.md) at the original three lengths and explicitly keep each one. The [new workbook](field/example/After-repeats.xlsx) has 18 kept runs and no gap. Hold R003 instead and 850 mm is still short. A [repeat receipt](field/example/Repeat-receipt.json) ties the new rows to the original decisions. No model chooses these values or overwrites the record.

## Count the intervals on a real recording

[Open the camera view](https://aalwindfall.github.io/before-the-fit/#camera). Ask for 20 complete cycles on the 37.3 cm export. Spark reads the request correctly, but the 715 samples contain 19 rising crossings. Only 18 complete intervals are available, so duration stays blank. Ask for ten instead. The first and eleventh rises bracket lines **35–36** and **400–401** of the [original TXT](field/camera/raw/dados-quarto-esfera-37.3cm.txt). They give **12.31884 s**. Click an endpoint, download its evidence and check it against the source. Compare `Camera!G2:K3`.

![The two source brackets and the corresponding exported cells](docs/source.jpg)

The [19 camera exports](field/camera/SOURCES.md) contain 37,349 rows, with three duplicate TXT/CSV pairs and 16 distinct numerical series. Recorded timestamps and an assumed 30 Hz differ by 18.65 ms per cycle in one 60 s window. [Nine comparisons with a published plot](field/camera/FIGURE4.md) measure agreement with a figure from the same experiment. The camera traces are separate from the teaching fit.

[Generate a review table](https://aalwindfall.github.io/before-the-fit/#bench) for 12 distinct traces at 11 nominal lengths. All 12 give a ten-cycle time. Only 11 give a twenty-cycle time. Send one table into a new blank review. These 23 windows exceed the 5° teaching assumption. Keep the overlapping windows separate and use the nominal lengths for illustration only. [Row-by-row check and attribution](field/camera/BRIDGE.md)

[Timing requests](field/REQUESTS.md) · [Recorded local responses](field/data/briefs/run.json)

## Did twenty calls mean twenty cycles?

[Try the counter on U066](https://aalwindfall.github.io/before-the-fit/#study). The recorder called “one” on starting the stopwatch. The last call was “twenty.” There are **19 intervals**. Spark’s second opinion proposed using the run from an excerpt that starts with the second call. The original note stays on screen, and only the reviewer can change the decision.

[Check the words behind each number](https://aalwindfall.github.io/before-the-fit/#count). Choose C029, open **Check the note** and compare the draft 16 with the submitted 32. Select the original words for each field to recalculate the count. You can leave an uncertain field open.

[Screening study A · 132 notes](field/PROTOCOL.md) · [Study B · 201 notes](field/FINAL.md) · [Counting · 72 notes](field/counting/PROTOCOL.md) · [Source exercise](field/counting/CONFIRM.md) · [Earlier work](LEGACY.md)

## Reproduce

Clone or [download this repository](https://github.com/AALWindfall/before-the-fit/archive/refs/heads/main.zip). Open `docs/index.html` or run the checks below from the root. The recorded replay uses Node.js 24.11+ and the independent verifier uses Python 3.11+. Neither needs a model download.

~~~sh
node field/quick.mjs
python -B field/relay/slopes.py
python -B field/queue/check.py --self-test --explore
python -B field/check_export.py .
python -B field/camera/check_bridge.py
~~~

[All checks and setup](RUN.md) · [Browser tests](field/tooling/SMOKE.md) · [Lab tests](field/tooling/LAB_TEST.md) · [Camera checks](field/camera/SOURCES.md)

<a id="personal"></a>
### Use your own data

Use **CSV & files** in the notebook. [Download a template](docs/trials-template.csv) or follow the [format and instructions](RUN.md#use-your-own-observations). Recording a fresh review creates a four-sheet personal workbook. Public camera examples stay separate. Keep private CSVs, generated pages and logs on your own device.

<a id="run-a-new-local-inference"></a>
For [fresh inference](RUN.md#optional-local-spark-inference), use the verified official weights and pinned runtime. On Windows x64 build 26100, Node 24.22.1 used the official runtime-v1 build with an Ultra 9 275HX, 31.4 GiB RAM and RTX 5060 Laptop GPU via Vulkan. The first weight download was approved after its size was shown and verified by hash. Subsequent runs reused that file.

### Credits

[AALWindfall](https://github.com/AALWindfall) is the individual entrant and directed the project, authorized the local work and publication, and reviewed the presentation direction. OpenAI Codex created the software, synthetic examples and labels, tests, written material, the submission text and videos, including the synthetic English voice in the longer walkthrough. Local Spark generated the recorded inferences. The illustrated walkthrough uses actual app captures, workbook renders and recorded outputs with explanatory overlays.

The [camera data](https://doi.org/10.5281/zenodo.15569631) are by Marco Polo Moreno de Souza (2025), *Pendulum Tracker – SimuFísica application data*, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The project added parsing, duplicate detection, crossing interpolation, comparisons and figures. See [attribution and changes](field/camera/SOURCES.md). The layout used OpenAI spreadsheet tooling. fflate, esbuild and [qrcode-generator](field/tooling/QR-LICENSE.txt) use MIT licenses. Manrope and Source Serif 4 use SIL OFL. Spark and SparkACEHarness are Apache-2.0. The runtime has separate upstream notices.

[Challenge](https://github.com/XHToken/spark-ace-harness/issues/7) · [Submission](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/discussions/36) · [Registration](https://github.com/XHToken/spark-ace-harness/issues/7#issuecomment-8025689017)
