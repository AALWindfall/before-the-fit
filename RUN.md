# Run Before the Fit

Open [docs/index.html](docs/index.html) locally in a current Chromium browser. Append `#relay` to its address for the [handoff exercise](https://aalwindfall.github.io/before-the-fit/#relay). The notebook includes the captured replies, workbook code, phone page and camera examples. It works offline. For the earlier two-sheet workflow see [LEGACY.md](LEGACY.md).

## One command, no installation

With Node.js 24.11+ available, run this from the extracted repository. Use the complete checkout. A download of only the HTML page is enough to try the desk, but lacks the independent files used by this check.

~~~sh
node field/quick.mjs
~~~

Expect **nine PASS lines**. The [script](field/quick.mjs) reads the embedded data without executing the page, checks the 16 planned digests, recomputes the rankings and verifies the decision and repeat examples, Excel evidence and timing tables. **Partner** checks 195 decision swaps, 15 ways to return one or more readings, 78 sets of decisions, four saved Harness runs and two local Spark captures. It uses the Node standard library. It does not run Spark, the Harness, Excel or a browser. For a separately built public page use `node field/quick.mjs rebuilt.html`.

| Goal | Entry point | Needs |
| --- | --- | --- |
| Check a reply against a sealed review | [Handoff](https://aalwindfall.github.io/before-the-fit/#relay) · [Phone practice](https://aalwindfall.github.io/before-the-fit/partner.html#try) · [Steps](field/RETURN.md) | Browser. For offline exchange, open `Plan.json` in `partner.html` |
| Keep a partner’s clarification with a trial | [Ask first](https://aalwindfall.github.io/before-the-fit/#ask) · [Save, print and restore replies](field/WITNESS.md) | Browser and the same original notebook |
| Try the two 23.74 s notes | [Start](https://aalwindfall.github.io/before-the-fit/#start) or open `docs/index.html` and select **Try two notes** | Current browser |
| Watch without a server | `docs/minute.html` or `docs/watch.html` | Keep the matching MP4s, covers and subtitles alongside the players |
| Independently reconstruct the question test | [Check](field/queue/CHECK.md) | Python standard library |
| Use a real recording | [Window checks](field/camera/BRIDGE.md) | Browser or Python standard library |
| Rerun the official sheet executor | [Read-only handoff](field/handoff/) | Node, Python with venv and one-time dependency setup |
| Exercise the formulas | [Desktop Excel](field/DESKTOP_EXCEL.md) | Windows, PowerShell 7.2+, installed desktop Excel |
| Run Spark on new notes | [Local setup](#optional-local-spark-inference) | Verified weights, Harness, runtime and npm dependencies |

## Verify the recorded experiments

Run commands from the repository root. Preserve line endings and input bytes. The first two blocks need only Node.js 24.11+ and Python 3.11+ respectively. Use your interpreter path in place of `python` if needed.

~~~sh
node field/queue/replay.mjs
node field/queue/sparse.mjs
node field/replay.mjs
node field/counting/replay.mjs
node field/verify-return.mjs
node field/relay/fixture.mjs
node --test field/witness.test.mjs field/relay/link.test.mjs field/relay/spark/spark.test.mjs field/return.test.mjs
node --test field/field.test.mjs field/queue/sparse.test.mjs field/counting/confirm.test.mjs
~~~

~~~sh
python -B field/queue/check.py --self-test --explore
python -B field/relay/slopes.py
python -B field/dispatch/test_dispatch.py
python -B field/camera/check_bridge.py --details
python -B field/verify_studies.py .
python -B field/check_counts.py .
python -B field/check_reference_trap.py .
python -B field/check_export.py .
python -B field/test_export.py .
python -B field/test_precision.py .
~~~

The optional workbook rebuild and writer tests need fflate. The commands report any skipped checks. The Python [export checks](field/EXPORT_CHECK.md) cover the public workbook, its log and 26 deliberate faults. For the optional camera timing and plot checks use NumPy (tested with Python 3.12.14 and NumPy 2.3.5).

~~~sh
python -B field/camera/check.py
python -B field/camera/spectrum.py
python -B field/camera/figure4.py
~~~

**What to expect.** Keep the 26 prefilled choices, hold F3 and keep B3. At the default target of three per length the [example](field/example/) has 15 accepted runs across six lengths, three repeats and 9.8280141173 m/s². Of 19 camera exports, 16 series are distinct. [T01](field/REQUESTS.md) has only 19 rises for a request of 20 cycles. T02 uses ten cycles on the same trace and gives 12.318836811 s.

Replay checks that the recorded results agree with the source files. Each linked study includes its own criteria and outcomes. The notes and labels are synthetic, and related examples can share a situation.

| Study | Recorded inputs and runs | Expected result |
| --- | --- | --- |
| [One simulated notebook](field/relay/) | `node field/relay/stress.mjs` · [Python cross-check](field/relay/slopes.py) | Each of the 195 alternate replies passes on its own plan and fails on the original. Only the A1/A2 swap preserves the lengths and exact slope. |
| [Returned notes](field/relay/spark/) | `node field/relay/spark/replay.mjs` | Two questions per simulated note. All six request hashes, raw answers and finish reasons matched across the two local runs. |
| [120 notes, ten pages](field/queue/) | `field/queue/{first,repeat,sealed,summary}.json` | With three slots per page, the combined order found 21 of 30 unresolved notes, the uncertainty rule 16 and input order 6. |
| [Later cost check](field/queue/SPARSE.md) | `field/queue/sparse.json` | 161 local calls vs 240 on the same pages. The ten ordered shortlists and their cutoff ties agreed. |
| [132 notes](field/PROTOCOL.md) | `field/data/{unseen,run-a,run-b}` | Compare the initial and context checks against the [recorded counts](field/data/summary.json) and inspect H102. |
| [201 notes](field/FINAL.md) | `field/data/{holdout,test-a,test-b}` | Reproduce 12 second opinions. Check U066 against the starting count before deciding. |
| [72 counting examples](field/counting/PROTOCOL.md) | `field/counting/inputs.json`, `key.json` and `capture/` | Screened arithmetic matched 34/72 labels, including 21 correct definite answers |

## Use your own observations

Choose **CSV & files → Blank CSV** or prepare a UTF-8 file ending in `.csv`. Use exactly this header and one line per trial.

~~~csv
id,length_mm,cycles,seconds,note
N01,350,20,23.74,本轮正常
N02,450,20,26.91,"差点碰尺,实际未接触"
N03,550,20,29.77,计时正常
N04,550,,29.80,计数待核对
~~~

Use 1–500 rows and unique IDs ignoring case. Start with an ASCII letter and use up to 20 letters, digits, hyphens or underscores in total. Quote fields containing commas and double internal quotes. Notes may contain up to 240 UTF-16 units. Use positive decimals with a point, up to 20 characters and 15 significant digits, and whole cycles. Missing or invalid measurements block inclusion. The browser accepts up to 1.5 MB.

1. Choose **CSV & files → Open CSV → Open this notebook**. This starts a manual review with no model calls or prefilled decisions. Save the previous review first.
2. Set the target per length (1–10). Choose **Keep this run** or **Hold for review**, then **Seal choices & reveal**. Only kept rows enter the fit. The fit uses mean squared period per length, a free intercept and lengths in metres. Gravity stays blank unless at least three lengths yield a [numerically resolved positive slope](field/EXPORT_CHECK.md).
3. Download **Workbook** and **Decision log** before leaving. To resume, reopen the identical source in the same mode, then **CSV & files → Open decision log**. Check the untouched workbook against that revision with **Verify workbook**. Resaving in Excel can change its bytes.
4. **Repeat sheet** lists the missing lengths. With at least one gap and at most 500 original and planned rows combined, choose **Enter repeats** or **Send blank sheet**. For a partner, save the original log and share only the blank plan. Use **Read reply** on the same sealed revision. Leave unmeasured rows blank. Choose Keep or Hold on each filled line. Download the new workbook and repeat receipt. Reopen the identical starting source, then choose **Open repeat receipt · JSON**. [Phone, spreadsheet and receipt instructions](field/RETURN.md)

**Ask first** prints a short list of questions. A manual CSV uses text rules alone. The fresh local Spark command below adds the model replies. Use **Add a reply** for the recorder’s own words. Save [partner notes](field/WITNESS.md) with **Save JSON** before leaving or changing sources. Reopen the same source in the same mode and use **Open JSON** to preview and add them. The answers, prompts and rankings leave measurements and choices unchanged. To practice checking a written count against its source, see the [citation exercise](field/counting/CONFIRM.md).

For camera data choose **Traces → Open trace**. Use an original SimuFísica Pendulum Tracker TXT or semicolon CSV with both headers, increasing timestamps and four decimal places (2–50,000 samples, ≤3 MB). Check the crossing direction and count. Save **Evidence** and use **Check a receipt** with the same named trace. These custom trace checks stay separate from the notebook fit.

For the [public subset](field/camera/BRIDGE.md), open the timing sheet and choose 10 or 20 periods. You may open one derived CSV as its own manual notebook with one target per length. At 20 periods C04 lacks two intervals. Its count and time remain blank. All 23 timed windows exceed the 5° teaching assumption. The lengths in filenames are nominal. Never pool overlapping windows or interpret the example fits as calibrated gravity. The archive warning is keyed to the original CSV bytes. An edited CSV is a different source.

## Build the page and test the local delivery gate

Use a fresh checkout. Installation may need network access. The root lockfile pins fflate 0.8.3. The tooling lockfile pins esbuild 0.28.1 and [qrcode-generator 2.0.4](field/tooling/QR-LICENSE.txt). All three use the MIT license. Keep platform-specific optional dependencies enabled. Use a new output name for each build or run.

~~~sh
npm ci --ignore-scripts --no-audit --no-fund
npm ci --prefix field/tooling --ignore-scripts --no-audit --no-fund
node --test tests.mjs second.test.mjs field/field.test.mjs field/precision.test.mjs field/return.test.mjs field/counting/confirm.test.mjs field/queue/sparse.test.mjs field/lab.test.mjs
node --test field/witness.test.mjs field/relay/link.test.mjs field/relay/spark/spark.test.mjs
node field/verify-return.mjs
node field/tooling/build-partner.mjs rebuilt-partner.html
node field/tooling/build.mjs rebuilt.html
node field/quick.mjs rebuilt.html
~~~

The [notebook build](field/relay/site.mjs) embeds the checked-in `docs/partner.html`. The [handoff browser test](field/tooling/relay-smoke.cjs) compares that embedded download byte for byte with the second HTML file below. Use the public build from the same checkout.

Use [Playwright and local Chromium](field/tooling/SMOKE.md) for the browser tests. The first two scripts take the notebook and repository root. The third takes **two HTML files**. Its optional `--scan` flag also needs `jsqr` and `sharp`. It decodes screenshots of the rendered QR codes and compares each result with the link on screen. For a separate installation set `NODE_PATH` to the directory containing these packages and `CHROMIUM_PATH` to the browser executable.

~~~sh
node field/tooling/smoke.cjs rebuilt.html .
node field/tooling/lab-smoke.cjs rebuilt.html .
node field/tooling/relay-smoke.cjs rebuilt.html rebuilt-partner.html --scan
~~~

Omit the paths to check the shipped pages. For example, `node field/tooling/relay-smoke.cjs --scan` exercises the English and Chinese handoffs, partial replies, CSV entry and matching Spark captures in two offline browser tabs. It compares the exported workbook and receipt with the examples. The phone view uses a narrow browser viewport. [Additional lab checks](field/tooling/LAB_TEST.md)

For gate checks or new inference, run `node local.mjs prepare` once. It fetches missing files from [SparkACEHarness 45b8d5f](https://github.com/XHToken/spark-ace-harness/tree/45b8d5fa06f744e035667becd115bef1b1b212e1) into `.harness` and checks all 17 SHA-256 entries in [upstream.json](upstream.json). To reuse an exact local tree set `SPARK_HARNESS` to its root first. Both trees must resolve fflate.

~~~sh
node field/deliver.mjs delivery-test
node field/finish.mjs rechecked field/example/Decisions.json
~~~

Both commands run offline without a model. The first tests headers-only and altered workbooks, then writes the repaired workbook, log and `Delivery.json`. The second rebuilds from a verified log and writes `Verification.json`. For a manual CSV use `node field/finish.mjs manual-output Decisions.json my-trials.csv`. Place the corresponding downloaded log at the indicated path.

## Rerun the worksheet handoff

From a checkout with Node 24.11+ and Python 3.11+ with venv, the first command prepares the pinned executor files and environment. Use the second command for later offline checks. The default cache is `.harness`. Set `HANDOFF_PYTHON` to a Python executable or `SPARK_HARNESS` to another cache if necessary. This independent exercise requires no npm packages, Excel or model download.

~~~sh
node field/handoff/replay.mjs --prepare
node field/handoff/replay.mjs
~~~

Expected sequence **MATCH → MISMATCH → MATCH**. Five inputs and no write targets per invocation. The official executor handles authorization and execution. The [project operation](field/handoff/readback.py) checks the actual choices and recomputes gaps. The host edits and restores only a temporary copy. Compare [the receipt](field/handoff/receipt.json) with the [browser exercise](https://aalwindfall.github.io/before-the-fit/#proof). In a separate check, [Excel on Windows](field/DESKTOP_EXCEL.md) recalculated both published workbooks.

### Check the returned readings

The [second operation](field/dispatch/) uses five files including a previously reviewed workbook. Run `node field/dispatch/replay.mjs --evidence` with Node alone to verify its four saved receipts. To invoke the official executor again, run `node field/dispatch/replay.mjs` with the prepared cache above, or add `--prepare` for the first run.

Expect **MATCH → WRONG_PLAN → READING_DIFFERS → MATCH**. The reversed reply goes back to the right rows. Changing only the reason for holding A2 produces a different plan. With the correct plan, swapping the times still changes `Trials!D35` and `D37` against the reviewed export. Restoring the original reply restores the match.

## Optional local Spark inference

Complete both npm installs and Harness preparation first. The recorded Windows x64 setup used Node 24.22.1, Vulkan0, runtime commit `f0a99aabf082d42a7eb5cb3a605e8909a60cb547` and the following official assets. Check existing copies before downloading. Show the operator the chosen file and byte count and obtain consent before fetching the weights. The scripts do not download model weights.

- [Spark-X2.6-1.7B Q4_K_M GGUF](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/resolve/547ea7e236a6021ff027eab8e393f1bc38b6de81/Spark-X2.6-1.7B-Q4_K_M.gguf), 1,768,720,512 bytes
- [Harness runtime-v1 Windows x64](https://github.com/XHToken/spark-ace-harness/releases/download/runtime-v1/sparkaceharness-runtime-win32-x64.zip), 23,010,674 bytes

In PowerShell use your local paths. Extract into a fresh directory with `runtime-manifest.json` at its root.

~~~powershell
$env:SPARK_GGUF = (Resolve-Path '../weights/Spark-X2.6-1.7B-Q4_K_M.gguf').Path
$zip = (Resolve-Path '../sparkaceharness-runtime-win32-x64.zip').Path
if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne 'ffee0456cdedf496a567ec07362069dc31032588b11d207207915b26d38159cf') { throw 'Runtime mismatch' }
if ((Get-FileHash -LiteralPath $env:SPARK_GGUF -Algorithm SHA256).Hash -ne '7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7') { throw 'Model mismatch' }
Expand-Archive -LiteralPath $zip -DestinationPath '../runtime-verified'
$env:SPARK_RUNTIME = (Resolve-Path '../runtime-verified').Path
$env:SPARK_DEVICE = 'Vulkan0'
node field/local-desk.mjs my-trials.csv ../my-run
~~~

Provide a nonempty Chinese note on every row for inference. Each request carries one note or excerpt over loopback. The host controls measurements and calculations. [Settings](spark.mjs) include context 4096, four threads, 99 requested GPU layers, temperature 0, seed 1207, 104 generated tokens maximum and thinking disabled. Device IDs vary. Setting `SPARK_DEVICE` to `none` requests CPU execution, which was not benchmarked here.

Open `../my-run/review.html`, make your decisions and save the log. To resume use this page and log together. Opening the CSV manually creates a different source identity. Keep the original CSV, capture directory, page and exports private. The page embeds notes and replies. Rebuild without another inference using the matching files.

~~~sh
node field/tooling/build.mjs ../private-copy.html ../my-run/capture my-trials.csv
node field/finish.mjs ../private-output Decisions.json my-trials.csv ../my-run/capture
~~~

The capture root holds `policy.json`, `alternative.json`, `outcome.json` and `clarify.json`. The last file adds one new question per note to the printable priority list. It cannot change the decision log. Its `base/` holds `lock.json`, `first.json`, `extra.json`, `focus.json` and `sealed.json`. The decision log links revisions to their source and parent. Digests check consistency without authenticating identity or time.

### Read a returned note with Spark

On **Read reply**, open the Spark section under the readings and save the matching `Plan.json` and `Reply.json`. With the local setup above, run these commands from the root using your own paths and a new output file.

~~~sh
node field/relay/spark/run.mjs Plan.json Reply.json fresh.json
node field/relay/spark/replay.mjs Plan.json Reply.json fresh.json
~~~

Use **Open local capture** on the same reply to inspect the excerpts. [Two local prompts](field/relay/spark/) ask about an incident and the need for clarification. Empty notes skip both questions. With all notes blank, the runtime stays closed. The browser makes no inference requests. Keep these three files private.

### Repeat the public captures

These commands run the model again. Use separate destinations and keep both captures for comparison. Published replay reads the bundled evidence.

~~~sh
node field/queue/run.mjs queue-new
node field/queue/replay.mjs queue-new
node field/queue/sparse.mjs run short-new.json
node field/queue/sparse.mjs replay short-new.json
node field/run.mjs unseen-a unseen field/data/unseen/inputs.json field/data/unseen/key.json
node field/run.mjs unseen-b unseen field/data/unseen/inputs.json field/data/unseen/key.json
node field/final-run.mjs holdout-a field/data/holdout/inputs.json field/data/holdout/key.json
node field/final-run.mjs holdout-b field/data/holdout/inputs.json field/data/holdout/key.json
node field/counting/run.mjs counts-new
node field/counting/replay.mjs counts-new
node field/run-briefs.mjs requests-new
~~~

The [question runner](field/queue/run.mjs) captures two rounds of 240 local requests before scoring. Use its separate replay command to open the reference key. The later [cost experiment](field/queue/SPARSE.md) compares a new on-demand shortlist against the first published capture. The number of calls can vary. The timing measurement covers serial requests separately from startup.

The counting command captures both runs. To check your own counting notes use `node field/counting/run.mjs counts-private my-trials.csv` and inspect `checks.json`. Private rows have no reference key.

After both note captures finish, score the fresh directories in PowerShell. This keeps the archived results intact.

~~~powershell
@'
import {scoreRecorded} from './field/grade.mjs';
import {finalEvidence,summarizeFinal} from './field/read-again.mjs';
import {getJSON} from './field/batch.mjs';
import {cameraData} from './field/measure.mjs';
const a='field/data/unseen/', b='field/data/holdout/';
for (const run of ['a','b']) {
  const x=scoreRecorded('unseen-'+run,a+'inputs.json',a+'key.json');
  const y=finalEvidence('holdout-'+run,b+'inputs.json',b+'key.json');
  const r=summarizeFinal(y.g,y.decisions,getJSON(b+'key.json'));
  console.log(run,x.summary.scores.methods.final,r.scores.methods.final,r.newMisses);
}
console.log(cameraData('requests-new').summary);
'@ | node --input-type=module
~~~

### Credits

[Spark GGUF](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/tree/547ea7e236a6021ff027eab8e393f1bc38b6de81) and SparkACEHarness are Apache-2.0 under their publisher terms. Retain the separate runtime notices. Manrope and Source Serif 4 use the SIL Open Font License 1.1. [Camera exports](field/camera/SOURCES.md) by Marco Polo Moreno de Souza, *Pendulum Tracker – SimuFísica application data* (2025), [Zenodo 15569631](https://doi.org/10.5281/zenodo.15569631), and the derived timing tables use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit the author and identify changes.
