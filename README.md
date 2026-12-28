# Before the Fit

**A pendulum notebook for the last five minutes in the lab.** Decide what to repeat while the apparatus is still there. The fitted value stays hidden until you save your decisions.

[**Try it now**](https://aalwindfall.github.io/before-the-fit/) · [**Watch 2 min 31 s**](https://aalwindfall.github.io/before-the-fit/watch.html) · [**中文试用**](https://aalwindfall.github.io/before-the-fit/?lang=zh) · [中文说明](ZH.md) · [Reproduce](RUN.md)

[![A notebook with a question mark on a 37.06 second reading and an open choice of whether to keep it](docs/note.jpg)](https://aalwindfall.github.io/before-the-fit/)

## Two decisions before you see the answer

A lab partner has already left. On trial **F3** the recorder wrote a question mark beside 37.06 s. On **B3** the note says the bob nearly hit the ruler, then explicitly rules out contact. What would you repeat before dismantling the stand?

1. Open the [bilingual desk](https://aalwindfall.github.io/before-the-fit/). Read both notes. On B3 choose **See replies** to inspect the local model’s disagreement with itself.
2. Make both choices. The other 26 complete trials have example decisions based on initial suggestions. Two incomplete trials are blocked. You can also start blank.
3. Choose **Seal choices & reveal**. Open **Repeat sheet** to print a plan or get a blank CSV for the next runs. Download the workbook and decision log to keep the review. Later edits create another revision.

[Download the single offline HTML](https://raw.githubusercontent.com/AALWindfall/before-the-fit/main/docs/index.html) · [Workbook](https://aalwindfall.github.io/before-the-fit/Before-the-Fit.xlsx) · [Decision log](field/example/Decisions.json) · [Harness checks](field/example/Delivery.json) · [Video file](https://aalwindfall.github.io/before-the-fit/Before-the-Fit.mp4)

The page works locally after download. It contains a replay of actual local inference and makes no inference requests. Opening your own CSV starts a blank manual review. A separate [local command](RUN.md#optional-local-spark-inference) runs Spark on your own notes and builds a private version of the same page.

<details>
<summary><strong>Reveal the worked result and a tempting mistake</strong></summary>

Hold F3, keep B3, and leave the target at three per length. The browser produces the [same workbook](field/example/Before-the-Fit.xlsx) as the local Harness run.

| F3 decision | Runs used | Lengths | Fitted g (m/s²) | Repeats |
| --- | ---: | ---: | ---: | --- |
| Hold | 15 | 6 | 9.828014 | 450, 750 and 850 mm |
| Keep | 16 | 6 | 9.806502 | 450 and 750 mm |

Keeping the unexplained reading brings the estimate closer to **9.80665** and saves a repeat. The question mark is still unexplained. In [13 of 28 one-row errors](field/data/reference-trap.json) the estimate moved closer to that conventional reference. This example was selected after scoring. The reference does not establish local gravity or the validity of any trial.

For each length, average (seconds / complete cycles)². Regress these averages on length in metres, with equal weight per length and a free intercept. Compute g = 4π² / slope for at least three lengths and a positive slope. This teaching example assumes small angles and effective lengths to the bob centre. There is no instrument calibration or classroom effectiveness claim.

Expectation bias in experimental choices has been studied by [Smith, Stein & Holmes (2020)](https://doi.org/10.1103/PhysRevPhysEducRes.16.010113). Here the decision is recorded first so a reviewer can tell when it was revised. Local hashes check consistency. They cannot authenticate a person or establish a trusted time.

</details>

## Follow one model answer into an actual file

On B3 Spark’s [initial reply](field/data/desk/base/first.json) said `incident` (210.5 ms). A [second question](field/data/desk/alternative.json) returned `可用`, meaning usable (223.9 ms). Both copied the same Chinese note. These are two individual call times on the recorded machine.

![B3, local replies and elapsed time](docs/spark.jpg)

| Step | What ran | What to inspect |
| --- | --- | --- |
| Read one note | Official [Spark-X2.6-1.7B-GGUF](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/tree/547ea7e236a6021ff027eab8e393f1bc38b6de81), Q4_K_M, local Windows laptop | [Requests, quotes, token counts and timings](field/data/desk/) |
| Route and review | Node host with pinned [SparkACEHarness](https://github.com/XHToken/spark-ace-harness/tree/45b8d5fa06f744e035667becd115bef1b1b212e1) runtime and LocalModelGateway. The host checks copied spans, missing numbers and conflicts. The reviewer decides. | [Host](spark.mjs) · [Follow-ups](field/local-router.mjs) · [Decision history](field/review.mjs) |
| Write and check | The host creates OOXML. The Harness artifact tool publishes to a local path and its delivery gate examines the file. The host separately reconstructs the expected parts. | [Gate adapter](gate.mjs) · [Fault injection](field/deliver.mjs) · [Report](field/example/Delivery.json) |

**Try to break it.** A header-only workbook caused a repair request at the same path. In a second test, changing `Trials!I32` from **Hold** to **Use** passed the generic check. Rebuilding the workbook from the sealed decisions caught the difference in `sheet2.xml`. The final file was rebuilt and checked again. The [independent Python check](field/EXPORT_CHECK.md) identifies the exact cell, checks 117 formulas and their caches, and rejects 26 deliberate changes.

In the reopened workbook, inspect `Trials!E12` for B3, `Trials!E32` and `I32` for F3, `Plan!F9` for the fit and `Plan!H13,H16,H17` for the three gaps. **Review log** and **Revisions** are snapshots. Edits in Excel change the working calculation without changing the sealed history.

## Count the intervals on a real recording

[Open the camera view](https://aalwindfall.github.io/before-the-fit/#camera). Ask for 20 complete cycles on the 37.3 cm export. Spark reads the request correctly, but the 715 samples contain 19 rising crossings. Only 18 complete intervals are available, so duration stays blank. Ask for ten instead. The first and eleventh rises bracket lines **35–36** and **400–401** of the [original TXT](field/camera/raw/dados-quarto-esfera-37.3cm.txt). They give **12.31884 s**. Click an endpoint, download its evidence and check it against the source. Compare `Camera!G2:K3`.

![The two source brackets and the corresponding exported cells](docs/source.jpg)

The [19 camera exports](field/camera/SOURCES.md) contain 37,349 rows, with three duplicate TXT/CSV pairs and 16 distinct numerical series. Recorded timestamps and an assumed 30 Hz differ by 18.65 ms per cycle in one 60 s window. [Nine comparisons with a published plot](field/camera/FIGURE4.md) measure agreement with a figure from the same experiment. The camera traces are separate from the teaching fit.

The Chinese requests are synthetic. Spark matched 10/12 intended operations. A copied-span check routed four, of which only two yielded a complete interval. Five definite requests went back to a person. [Design](field/REQUESTS.md) · [Raw responses](field/data/briefs/run.json)

## Where the model failed

[Explore every note](https://aalwindfall.github.io/before-the-fit/#study) · [Try the counting test](https://aalwindfall.github.io/before-the-fit/#count)

A miss is a proposed inclusion that needed review. An extra hold is a clear case held for review. The two note sets and the counting set were written and labeled in separate AI contexts from the same system. There were no human annotators. Related notes share situations. These are stress tests, with no estimate of real classroom prevalence.

| Test | Observed outcome | Consequence |
| --- | --- | --- |
| [A · 132 notes](field/PROTOCOL.md) | First pass missed 1 and held 35 extra. The later screen still missed H102 and held 41 extra. | Target missed. This set then informed development. |
| [B · 201 notes in 68 clusters](field/FINAL.md) | Keywords missed 53 with 37 extra holds. Spark’s first pass missed 3 with 36 extra. The later screen missed 3 with 41 extra. Acting on every second opinion would miss **4** with 30 extra. | Target missed. Of 12 reopened suggestions, 11 were clear and U066 was a new miss. Second opinions stay advisory. |
| [Counting · 72 notes in 24 triples](field/counting/PROTOCOL.md) | Direct judgment matched 20/72. Recomputing from extracted fields gave 43/72. Additional checks gave 34/72 and reduced false agreements to three. | Only 21/56 definite answers matched, below the required 36. C029 used a draft figure. Check the source fields. |

In U066, counting “one” on starting and stopping at “twenty” gives **19** cycles. The alternate quote skipped the first call. A second local run matched the first on all 229 requests for A, 508 for B and 144 for counting, including the wrong answers. See [study results](field/data/summary.json) and [counting results](field/counting/summary.json).

The original 48 paired notes are now a regression set. The extra clause check caught the old P17 miss there. [Earlier workflow and limitations](LEGACY.md) · [P17 probes](field/data/probe/)

## Reproduce

Clone or [download this repository](https://github.com/AALWindfall/before-the-fit/archive/refs/heads/main.zip). Open `docs/index.html` or run the checks below from the root. The recorded replay uses Node.js 24.11+ and the independent verifier uses Python 3.11+. Neither needs a model download.

~~~sh
node field/replay.mjs
node field/counting/replay.mjs
python -B field/check_export.py .
python -B field/test_export.py .
~~~

[All checks and setup](RUN.md) · [Browser tests](field/tooling/SMOKE.md) · [Camera checks](field/camera/SOURCES.md)

<a id="personal"></a>
### Use your own data

Use **CSV & files** in the notebook. [Download a template](docs/trials-template.csv) or follow the [format and instructions](RUN.md#use-your-own-observations). Recording a fresh review creates a four-sheet personal workbook. Public camera examples stay separate. Keep private CSVs, generated pages and logs on your own device.

<a id="run-a-new-local-inference"></a>
For [fresh inference](RUN.md#optional-local-spark-inference), use the verified official weights and pinned runtime. On Windows x64 build 26100, Node 24.22.1 used the official runtime-v1 build with an Ultra 9 275HX, 31.4 GiB RAM and RTX 5060 Laptop GPU via Vulkan. The first weight download was approved after its size was shown and verified by hash. Subsequent runs reused that file.

### Credits

[AALWindfall](https://github.com/AALWindfall) is the individual entrant and directed the project, authorized the local work and publication, and reviewed the presentation direction. OpenAI Codex created the software, synthetic examples and labels, tests, written material and video, including an AI-generated English voice. Local Spark generated the recorded inferences. The illustrated walkthrough uses actual app captures, workbook renders and recorded outputs with explanatory overlays.

The [camera data](https://doi.org/10.5281/zenodo.15569631) are by Marco Polo Moreno de Souza (2025), *Pendulum Tracker – SimuFísica application data*, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The project added parsing, duplicate detection, crossing interpolation, comparisons and figures. See [attribution and changes](field/camera/SOURCES.md). The layout used OpenAI spreadsheet tooling. fflate and esbuild use MIT licenses, Manrope and Source Serif 4 use SIL OFL. Spark and SparkACEHarness are Apache-2.0. The runtime has separate upstream notices.

[Challenge](https://github.com/XHToken/spark-ace-harness/issues/7) · [Submission](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/discussions/36) · [Registration](https://github.com/XHToken/spark-ace-harness/issues/7#issuecomment-8025689017)
