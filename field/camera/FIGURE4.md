# Do the first ten cycles agree with the published plot?

At 51.7 cm the [public recording](raw/dados-quarto-esfera-51.7cm.txt) gives 1.4461 s per cycle from the first eleven rising zero crossings. Pretending the samples were evenly spaced at 30 Hz gives 1.4227 s. The point in the author’s linear plot sits near 1.4495 s. At 28.8 cm the fixed-rate calculation happens to land closer.

We compared **all nine plotted lengths** against the matching traces in [SOURCES.md](SOURCES.md). Values below are mean absolute differences from plotted periods, with equal weight per length.

| Timing method | Linear panel 4a | Log panel 4b |
| --- | ---: | ---: |
| First ten cycles, assuming 30 samples per second | 16.70 ms | 16.63 ms |
| Same ten cycles using recorded times | 3.32 ms | 3.31 ms |
| Full recording, FFT and Gaussian peak fit | 0.24 ms | 0.18 ms |

Using the clock in the export was closer in seven of nine comparisons in both panels. At 28.8 and 57.3 cm the fixed-rate estimate was closer. For the first two rows only the time coordinates change. The last row changes the estimator and window together to check against the authors’ spectral analysis. The two panels show the same study. This comparison measures agreement with a plot. It cannot isolate hardware error, certify absolute accuracy, establish independent replication or score language-model predictions.

## Verify offline

Run `python figure4.py` beside [check.py](check.py) and [spectrum.py](spectrum.py). It compares the results to [figure4.json](figure4.json), which preserves every length, time and unmatched filename. To verify the marker extraction too, obtain the [original fig4.pptx](https://zenodo.org/records/15569631/files/fig4.pptx?download=1) and run `python figure4.py --slides PATH_TO_fig4.pptx`. The script checks SHA-256 and reads the two vector files inside the archive. No slide software is required.

1. Read the nine measurement circle centres from each panel of the source slide. The last circle is the legend symbol. The saved numeric coordinates and tick labels are in the script. An optional read of the original slide checks them exactly.
2. Use all labelled ticks for a linear calibration in each coordinate. The second panel uses log length and log period. Round lengths to the nearest millimetre. Each match requires the same length in both panels and a unique corresponding TXT export under `dados-quarto-esfera-`.
3. The match uses length alone. The 37.3 cm trace and both 63.3 cm traces have no marker. Keep them visible as unmatched. The 45.8 cm and 31.2 cm examples are outside the subset.
4. For each of the nine matches, compare three estimates with each digitised period. Independent readings of the two panels differ by less than 0.2 ms throughout. A logical drawing unit on the first vertical axis corresponds to roughly 0.30 ms. Extra digits in the JSON support computation. Sub-millisecond differences approach plot-reading precision.

## Attribution

Marco Polo Moreno de Souza, *Pendulum Tracker – SimuFísica application data* (2025), [Zenodo 15569631](https://doi.org/10.5281/zenodo.15569631), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source objects are the camera exports and `fig4.pptx`, specifically `ppt/media/image1.emf` and `image2.emf`. We derived marker coordinates, calibrated lengths and periods, and the comparison ledger. The extracted coordinates and derived table retain the same [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) terms. See [Fig. 4 and §3.2 of the open preprint](https://arxiv.org/html/2506.07301v1#S3.F4) for context.

**中文速查。** 归档中的图 4 有九个可按摆长匹配的实测点。首十个周期若假定每秒固定采样 30 次，与线性图约读值的平均绝对差约 16.70 毫秒。改用导出时间戳后约 3.32 毫秒，九项中七项更接近。28.8 和 57.3 厘米两项反而更远。37.3 和 63.3 厘米缺少参照点。图表与原始记录来自同一研究，此比较只衡量方法间的一致程度。
