# From a camera trace to a row you can review

[Try the timing table](https://aalwindfall.github.io/before-the-fit/#bench) · [10 cycles](../example/camera-10.csv) · [20 cycles](../example/camera-20.csv) · [Raw files and credits](SOURCES.md)

Choose **20 cycles** and find C04. The [373 mm recording](raw/dados-quarto-esfera-37.3cm.txt) contains 19 rising zero crossings. That makes 18 complete intervals. The row stays in the table with both count and duration blank. Change to ten cycles. Interpolate the first rising crossing at source lines 35–36 and the eleventh at lines 400–401. Subtract before rounding to get **12.318836811 s**. The extra digits let two implementations check each other.

| Window | Timed rows / all | Distinct lengths timed | Conditional g if every timed row is kept (m/s²) |
| --- | ---: | ---: | ---: |
| First 10 full cycles | 12 / 12 | 11 | 9.7780587712 |
| First 20 full cycles | 11 / 12 | 10 | 9.7592011058 |
| First 10 on the common traces only | 11 / 11 | 10 | 9.7754540987 |

**Use these numbers to check arithmetic only.** All 23 timed windows have observed absolute angles above the teaching model's 5° assumption. Filenames give nominal lengths. The pivot-to-centre distance is unverified. The ten-cycle window is nested inside the twenty-cycle window. Never pool them as independent trials. Even the sets of lengths differ. The desk opens with every usable row undecided.

[intervals.mjs](intervals.mjs) derives these tables from the 13 `dados-quarto-esfera` exports in a larger 19-file archive. Deduplicating ordered time, angle and angular-velocity triples leaves 12 traces with 22,080 samples. The 373 mm TXT and CSV describe the same series. Two different 633 mm series share one nominal length. Their independence is unknown. The table below includes both header lines in source numbering. The conversion uses rising crossings and the original timestamps. It preserves the source reference in each note. The warning in the review desk is bound to the exact bytes of these two derived CSVs.

Run `python -B field/camera/check_bridge.py --details` in the repository root. The independent [Python reader](check_bridge.py) verifies file digests, both CSVs byte for byte and the conditional fits for the two full tables. The [JavaScript implementation](../trace.mjs) and this reader use no model to invent or complete measurements.

Source and derived timing tables under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · Marco Polo Moreno de Souza (2025), [Pendulum Tracker – SimuFísica application data](https://doi.org/10.5281/zenodo.15569631). This project deduplicated, interpolated, selected windows and computed grouped fits.

## 公开单摆轨迹独立复算

两份 CSV 均通过逐字节核对。**23 个可计时窗口的观测角度绝对值峰值都超过了工作簿假设的 5°。** 因此可演示从逐行证据到人工选择、从总用时到分组拟合的过程。现有材料不足以把拟合值当作可信的重力测量或仪器校准。

在仓库根目录运行以下命令。校验器只使用 Python 3.10 及以上版本的标准库，不写入文件。

~~~sh
python -B field/camera/check_bridge.py --details
~~~

校验器固定了 `manifest.json` 的 SHA-256，再检查每份原始导出的字节数和 SHA-256。它独立解析表头、单位、时间、角度及角速度，用完整有序三元组去重。13 份导出中只有 373 mm 的 TXT 和 CSV 完全相同。保留 12 条轨迹、22,080 个样本、11 个名义摆长。633 mm 两条轨迹数据不同，是否属于独立重复测量还需要实验记录确认。

### 对照原始行

文件名均以 `dados-quarto-esfera-` 开头，后缀为 `cm.txt`。下表给出中间的名称标识。行号含两行表头，区间包含两端。每条轨迹取原始时间戳，按角度从负到非负判定上穿并线性插值。第 11 或第 21 个上穿时刻减第 1 个上穿时刻，最后一次性舍入到秒的小数点后九位。

| 编号 | 标识 | 样本数 | 上穿数 | 第 1 次 | 第 11 次 | 10 周期秒数 | 第 21 次 | 20 周期秒数 | 峰值 °（10 / 20） |
| --- | --- | ---: | ---: | --- | --- | ---: | --- | ---: | --- |
| C01 | 23.5 | 1923 | 66 | 21–22 | 314–315 | 9.825447932 | 604–605 | 19.625907555 | 9.8459 / 9.8459 |
| C02 | 28.8 | 1894 | 59 | 28–29 | 351–352 | 10.840231348 | 673–674 | 21.660331688 | 11.1965 / 11.1965 |
| C03 | 34.2 | 1879 | 54 | 33–34 | 380–381 | 11.770913888 | 727–728 | 23.549953129 | 10.1057 / 10.1057 |
| C04 | 37.3 | 715 | 19 | 35–36 | 400–401 | 12.318836811 | 缺失 | — | 15.0066 / — |
| C05 | 40.2 | 1867 | 50 | 26–27 | 401–402 | 12.756098456 | 779–780 | 25.513814428 | 8.4223 / 8.4223 |
| C06 | 46.6 | 1885 | 47 | 9–10 | 413–414 | 13.722756188 | 817–818 | 27.468477993 | 12.6330 / 12.8933 |
| C07 | 51.7 | 1884 | 44 | 10–11 | 437–438 | 14.460782375 | 865–866 | 28.904775722 | 13.5670 / 13.5670 |
| C08 | 57.3 | 1876 | 41 | 36–37 | 490–491 | 15.240584056 | 938–939 | 30.507333539 | 14.5703 / 14.5703 |
| C09 | 61.5 | 1941 | 41 | 34–35 | 504–505 | 15.826849605 | 973–974 | 31.633463377 | 17.3785 / 17.3785 |
| C10 | 63.3_v1 | 1931 | 40 | 27–28 | 506–507 | 16.014430621 | 985–986 | 32.019808501 | 16.4768 / 16.4768 |
| C11 | 63.3_v2 | 1902 | 41 | 19–20 | 491–492 | 15.965779083 | 955–956 | 31.958524216 | 16.9855 / 16.9855 |
| C12 | 69 | 2383 | 48 | 7–8 | 503–504 | 16.736159908 | 1000–1001 | 33.488286632 | 15.0826 / 15.0826 |

1. C04 最后一次上穿在 692–693 行，全程只能取得 18 个完整上穿间隔。20 周期表中保留这条记录，周期数与秒数都为空。不能改用 10 周期、补齐或外推。
2. 峰值从第一个上穿的左行算到终点上穿的右行，取角度绝对值的最大值。它受零位偏移、采样和成像影响。即使用窗口内观测角度最大值与最小值之差的一半作粗查，最小值也有 8.0305°。未做有限摆角校正。
3. 23 个可用窗口均没有触发现有计时器的不均匀间隔或大缺口警告。窗口内最大采样步长在 0.067 至 0.086 秒之间。九位小数仅用于程序核对。若先舍入两端再相减，10 周期的 C02、C03、C11 和 20 周期的 C03、C06、C11 会差最后一位。
4. 导入使用精确的 UTF-8 BOM 和 CRLF 字节，末行保留 CRLF。现有人工复核台允许毫米正小数，要求完整周期为安全正整数。此固定档案所有长度均恰好换算为整数毫米。校验器遇到非整数毫米会拒绝，不做任意取整。

### 仅作条件演算

假设手动采用全部可计时行。每条记录先算 (总用时 / 周期数)²，同一摆长求其均值，摆长以米计。不同长度等权、自由截距线性拟合。下列值用于软件核对，未做任何预选。

| 选取方式 | 行数 | 摆长组 | 斜率 s²/m | 截距 s² | 条件估计 g (m/s²) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 10 周期 | 12 | 11 | 4.0374494088 | 0.0092960425 | 9.7780587712 |
| 20 周期 | 11 | 10 | 4.0452509562 | 0.0055687767 | 9.7592011058 |
| 10 周期仅取两表都有计时的轨迹 | 11 | 10 | 4.0385251882 | 0.0085565907 | 9.7754540987 |

10 周期窗口嵌套在 20 周期窗口内，且两张表中有计时的样本不同。因此不能把两次拟合的差异完全归因于周期数，也不能推断哪次更准确。文件名给出的名义长度是否等于悬点到摆球质心的有效摆长尚未核实。初始决策应保持人工待审，条件估计不能替代复核。

原始数据由 Marco Polo Moreno de Souza 于 2025 年发布，[Pendulum Tracker – SimuFísica application data](https://doi.org/10.5281/zenodo.15569631)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。本表及 CSV 为去重、插值、时间窗选择和分组计算的派生数据，沿用该许可。原作者没有提供本项目的行编号或人工采纳判断。
