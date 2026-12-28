# Checking the camera exports

The screen says 37.3 cm twice. Are there two runs? Open the [TXT](raw/dados-quarto-esfera-37.3cm.txt) and [CSV](raw/dados-quarto-esfera-37.3cm.csv) in a text editor. Once the decimal separator and column separators are accounted for, all 715 rows agree in time, angle and angular velocity. Count this trace once. Two different files at 63.3 cm have 1,931 and 1,902 samples, with different readings. Retain both for review.

## Data and credit

Marco Polo Moreno de Souza, *Pendulum Tracker – SimuFísica application data*, 1 June 2025. [Zenodo record 15569631](https://doi.org/10.5281/zenodo.15569631) · [Metadata and original checksums](https://zenodo.org/api/records/15569631) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

[raw/](raw/) includes the record’s 19 original TXT and CSV exports, byte-for-byte. Plot workspaces and slide files are omitted. [manifest.json](manifest.json) records source URLs, the depositor’s file checksums as reported by Zenodo, byte counts and our SHA-256 hashes. This project created the grouping, timing analysis and derived tables [audit.json](audit.json) and [crossings.csv](crossings.csv). The source exports and these derived tables are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Please retain credit and identify changes when reusing them. Any scenarios, annotations and review actions introduced in Before the Fit belong to this demonstration. The archive supplies measurements, without Chinese lab notes or human judgments of which runs to accept.

The [published article](https://doi.org/10.1088/1361-6552/adf406) by Marco P M de Souza, Juciane G Maia and Lilian N de Andrade, *Physics Education* 60, 055024 (2025), links to the same dataset. The [open preprint, version 1](https://arxiv.org/html/2506.07301v1) describes the camera setup, calibration, examples and comparison values in §§2–3. [Pendulum Tracker](https://simufisica.com/en/pendulum-tracker/) performs the capture. We work with its exported time series.

## Rebuild or verify offline

Run `python check.py` in this directory with Python 3.10+ and NumPy (tested with Python 3.12.14 and NumPy 2.3.5). Use `python check.py --raw PATH` to supply a fresh copy of the 19 exports. The default check reads and compares both derived tables. `python check.py --write` explicitly regenerates those two tables. No network access or model is required for these measurement checks.

- Source headings vary between Portuguese and English. Both time columns are in seconds. The other populated columns contain angle in degrees and angular velocity in degrees/s. CSV uses semicolons, decimal commas and two blank columns. TXT uses whitespace and decimal points. The checker validates the units, four-place decimal fields and increasing timestamps, then compares complete ordered sequences of integer-scaled triples. A period match alone cannot establish duplication.
- **19 exports → 16 distinct series at 14 nominal lengths.** The three equal TXT/CSV pairs are the 37.3 cm `quarto/esfera`, 37.3 cm `sala/esfera` and 44.2 cm `sala/cadeado` files. There are 37,349 exported rows and 35,312 rows after collapsing exact duplicates. Identical series cannot add replication. Different series can still share trials, equipment or systematic errors.
- The `dados-quarto-esfera-` filename prefix defines the demonstration subset. All 13 matching exports reduce to 12 series at 11 nominal lengths, containing 22,080 rows. The two files marked v1 and v2 remain distinct. The source names provide nominal lengths and grouping clues. Their exact experimental histories and membership in any published fit remain unverified.
- **Ten cycles require eleven same-direction crossings.** For consecutive observations with angle a₀ < 0 ≤ a₁, interpolate t* = t₀ − a₀(t₁ − t₀)/(a₁ − a₀). Subtract the first rising time from the eleventh. Twenty cycles require the twenty-first rise. The checker uses exact fractions for decimal inputs and independently recomputes the events with NumPy. The [crossing ledger](crossings.csv) retains up to 21 events per subset trace with original line numbers, counting both header lines. Nine fractional digits support software comparisons. The camera resolution is much coarser.
- All 12 subset series have a ten-cycle interval. Eleven supply twenty cycles. The 37.3 cm series has 19 rising events, yielding 18 complete rising-to-rising intervals. Lines 35–36 bracket the first rise (1.108014 s) and 400–401 bracket the eleventh (13.426850 s). The first ten cycles take 12.318837 s. A request for twenty cycles remains unresolved.

## Two checks outside the subset

**45.8 cm · follow the clock.** Section 3.1 of the preprint describes a hanging aluminium cylinder, measured to its centre of mass, at 45.8 ± 0.1 cm. In [the matching export](raw/L=45.8cm.txt) use 0 ≤ t ≤ 60 s. The 1,776 timestamps span 0.015–59.966 s. Observed steps range from 13 to 68 ms, with a 33 ms median. The maximum absolute reported angle is 15.7672°. The 44 rising events give 43 complete intervals.

| Calculation | Estimated period |
| --- | ---: |
| Rising intervals with the recorded clock | 1.367660 s |
| Falling intervals with the recorded clock | 1.367672 s |
| Sinusoidal fit to observed times and angles | 1.367601 s |
| Same rising brackets, replacing times with sample index / 30 | 1.349011 s |

The last row is a deliberate counterfactual. It shortens the estimate by 18.65 ms. The sinusoidal check fits a constant plus sine and cosine by least squares at each trial frequency, searching 0.4–1.4 Hz in 0.0025 Hz steps and refining the best interior neighbourhood. It uses the measured timestamps independently of any crossing choices. These checks share the same camera and calibration.

The preprint reports a five-cycle display range of 1.367–1.374 s and a separate Fourier peak estimate of 1.3630 ± 0.0004 s (Eq. 3). Our rising estimate is 4.66 ms above the latter. We retain this discrepancy.

**Optional frequency check.** Run `python spectrum.py`. This second calculation replaces the irregular intervals with their mean, takes a one-sided FFT of the angle and fits a Gaussian plus constant background to the amplitude spectrum. Its initial centre is the strongest bin. The program keeps the observed-clock estimate beside it for each window.

| Sample window | FFT bins | Fitted centre | Reciprocal | Observed-clock rising period |
| --- | ---: | ---: | ---: | ---: |
| 0–60 s, 1,776 samples | 889 | 0.733825 Hz | 1.362723 s | 1.367660 s |
| Entire 2,167 samples, 0.015–73.267 s | 1,084 | 0.733707 Hz | 1.362941 s | 1.367422 s |

The [preprint’s Fig. 3 caption](https://arxiv.org/html/2506.07301v1#S3.F3) specifies 60 s. The public [fig3.opju file](https://zenodo.org/records/15569631/files/fig3.opju?download=1) stores a 45.8 cm FFT interval of 0.0338190212373 s, an output range of 1,084 bins and a nearby fitted centre parameter of 0.733707427 Hz. Those values match the whole-file calculation closely. The original processing sequence remains unverified. The window difference and the two period estimates remain visible. Neither method establishes the true physical period by itself.

To check the stored markers, download that optional file and run `python spectrum.py --origin PATH_TO_fig3.opju`. The program checks its digest and reads only stored byte strings. Origin software is unnecessary.

**31.2 cm · when the signal stops crossing zero.** The [long export](raw/31.2cm.txt) contains 9,743 samples through 381.148 s. Its first 60 s contain 53 rises and give 1.124085 s per interval. The last rise occurs around 296.039 s. All 1,451 samples at t ≥ 300 s lie between −2.7590° and −0.3201°. Keep the late-window period blank. A zero-crossing counter cannot establish a period there, and absence of a crossing cannot tell us whether motion ceased. The late window is our own stress check, beyond the first 150 s discussed in §3.3 of the preprint.

**Scope.** Camera timing, smoothing, offset, changing amplitude and attachment geometry can affect the estimates. A detected sign change is an observable convention. Sampling gaps can hide events and noise can generate spurious ones. Treat the counts as reviewable candidates. The published camera records validate the inputs to this calculation. They supply no independent labels for a language model or evidence of classroom outcomes for Before the Fit.

## 中文速查

[原始数据](https://doi.org/10.5281/zenodo.15569631)由 Marco Polo Moreno de Souza 以 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 发布。这里原样保留了 19 份摄像测量导出，另列本项目计算的分组、上穿过零时刻和周期。情景说明与中文备注由本项目另行编写。

- 19 份文件按时间、角度、角速度全表比对，得到 16 条不同轨迹，涵盖 14 个名义长度。只按 `dados-quarto-esfera-` 文件名前缀取数，得到 12 条轨迹、11 个长度。两份 63.3 cm 文件读数不同，仍须根据实验记录判断独立性。
- 在 37.3 cm 的 `quarto` 轨迹里，第 35–36 行和第 400–401 行分别夹住第 1 和第 11 次上穿，十周期约 12.319 秒。全程只找到 19 次上穿。目标改为二十周期时，需要另测或取回更长的记录。
- 45.8 cm 记录若按每秒 30 个样本换算，所得周期比按原时间戳计算短约 18.65 毫秒。原时间戳上穿法与预印本频谱结果仍差约 4.66 毫秒。此处保留差异。
- 31.2 cm 文件的 300 秒以后仍有 1,451 个观测值，但角度始终为负。该窗口无法按 0° 上穿法计次，不能据此认定摆已停止。
