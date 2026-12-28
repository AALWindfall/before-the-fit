# Run Before the Fit

Open [docs/index.html](docs/index.html) locally in a current Chromium browser. The page includes the captured replies, workbook code and camera examples. It works offline. For the earlier two-sheet workflow see [LEGACY.md](LEGACY.md).

## Verify the recorded experiments

Run commands from the repository root. Preserve line endings and input bytes. The first two blocks need only Node.js 24.11+ and Python 3.11+ respectively. Use your interpreter path in place of `python` if needed.

~~~sh
node field/replay.mjs
node field/counting/replay.mjs
node --test field/field.test.mjs
~~~

~~~sh
python -B field/verify_studies.py .
python -B field/check_counts.py .
python -B field/check_reference_trap.py .
python -B field/check_export.py .
python -B field/test_export.py .
~~~

Three workbook writer tests skip when fflate is absent. The Python [export checks](field/EXPORT_CHECK.md) cover the public workbook, its log and 26 deliberate faults. For the optional camera timing and plot checks use NumPy (tested with Python 3.12.14 and NumPy 2.3.5).

~~~sh
python -B field/camera/check.py
python -B field/camera/spectrum.py
python -B field/camera/figure4.py
~~~

**What to expect.** Keep the 26 prefilled choices, hold F3 and keep B3. At the default target of three per length the [example](field/example/) has 15 accepted runs across six lengths, three repeats and 9.8280141173 m/s². Of 19 camera exports, 16 series are distinct. [T01](field/REQUESTS.md) has only 19 rises for a request of 20 cycles. T02 uses ten cycles on the same trace and gives 12.318836811 s.

Successful replay means the recorded results agree. All three synthetic studies missed their predefined targets.

| Study | Recorded inputs and runs | Expected result |
| --- | --- | --- |
| [132 notes](field/PROTOCOL.md) | `field/data/{unseen,run-a,run-b}` | Third pass missed H102 and made 41 extra holds |
| [201 notes](field/FINAL.md) | `field/data/{holdout,test-a,test-b}` | Reopening 12 suggestions removed 11 extra holds and introduced a fourth miss, U066 |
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
2. Set the target per length (1–10). Choose **Keep this run** or **Hold for review**, then **Seal choices & reveal**. Only kept rows enter the fit. The fit uses mean squared period per length, a free intercept and lengths in metres. Gravity stays blank unless at least three lengths yield a positive slope.
3. Download **Workbook** and **Decision log** before leaving. To resume, reopen the identical source in the same mode, then **CSV & files → Open decision log**. Check the untouched workbook against that revision with **Verify workbook**. Resaving in Excel can change its bytes.
4. **Repeat sheet** provides blank runs. Append completed rows without the extra header to a copy of the original CSV. Treat it as a new source and review again.

For camera data choose **Real traces → Open trace**. Use an original SimuFísica Pendulum Tracker TXT or semicolon CSV with both headers, increasing timestamps and four decimal places (2–50,000 samples, ≤3 MB). Check the crossing direction and count. Save **Evidence** and use **Check a receipt** with the same named trace. Camera timings stay separate from the notebook fit.

## Build the page and test the local delivery gate

Use a fresh checkout. Installation may need network access. The root lockfile pins fflate 0.8.3 and the tooling lockfile pins esbuild 0.28.1, both MIT. Keep platform-specific optional dependencies enabled. Use a new output name for each build or run.

~~~sh
npm ci --ignore-scripts --no-audit --no-fund
npm ci --prefix field/tooling --ignore-scripts --no-audit --no-fund
node --test tests.mjs second.test.mjs field/field.test.mjs
node field/tooling/build.mjs rebuilt.html
~~~

With Playwright and a local Chromium executable, run `node field/tooling/smoke.cjs rebuilt.html .` as described in [SMOKE.md](field/tooling/SMOKE.md). These browser tests use the public build.

For gate checks or new inference, run `node local.mjs prepare` once. It fetches missing files from [SparkACEHarness 45b8d5f](https://github.com/XHToken/spark-ace-harness/tree/45b8d5fa06f744e035667becd115bef1b1b212e1) into `.harness` and checks all 17 SHA-256 entries in [upstream.json](upstream.json). To reuse an exact local tree set `SPARK_HARNESS` to its root first. Both trees must resolve fflate.

~~~sh
node field/deliver.mjs delivery-test
node field/finish.mjs rechecked field/example/Decisions.json
~~~

Both commands run offline without a model. The first tests headers-only and altered workbooks, then writes the repaired workbook, log and `Delivery.json`. The second rebuilds from a verified log and writes `Verification.json`. For a manual CSV use `node field/finish.mjs manual-output Decisions.json my-trials.csv`. Place the corresponding downloaded log at the indicated path.

## Optional local Spark inference

Complete both npm installs and Harness preparation first. The recorded Windows x64 setup used Node 24.22.1, Vulkan0, runtime commit `f0a99aabf082d42a7eb5cb3a605e8909a60cb547` and the following official assets. Check existing copies before downloading.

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

The capture root holds `policy.json`, `alternative.json` and `outcome.json`. Its `base/` holds `lock.json`, `first.json`, `extra.json`, `focus.json` and `sealed.json`. The decision log links revisions to their source and parent. Digests check consistency without authenticating identity or time.

### Repeat the public captures

These commands run the model again. Use separate destinations and keep both captures for comparison. Published replay reads the bundled evidence.

~~~sh
node field/run.mjs unseen-a unseen field/data/unseen/inputs.json field/data/unseen/key.json
node field/run.mjs unseen-b unseen field/data/unseen/inputs.json field/data/unseen/key.json
node field/final-run.mjs holdout-a field/data/holdout/inputs.json field/data/holdout/key.json
node field/final-run.mjs holdout-b field/data/holdout/inputs.json field/data/holdout/key.json
node field/counting/run.mjs counts-new
node field/counting/replay.mjs counts-new
node field/run-briefs.mjs requests-new
~~~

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
