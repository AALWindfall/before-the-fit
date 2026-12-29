# Can I check the workbook without Excel?

Yes. From the repository root, run the following with Python 3.10 or later. Both commands work offline and use only the Python standard library. They read the original files without saving over them.

```sh
python -B field/check_export.py .
python -B field/test_export.py .
```

The first command checks the [public example](example/Before-the-Fit.xlsx), its [decisions](example/Decisions.json) and the [delivery report](example/Delivery.json). The second checks the original and runs 26 fault cases in memory.

Two additional checks exercise the numerical limits. The Python check also replaces each of the six updated formulas with its previous version while retaining the correct cache. Each substitution must fail at the edited cell. The Node check exercises the browser's shared calculation and, when the project dependency fflate is present, the workbook writer.

```sh
python -B field/test_precision.py .
node --test field/precision.test.mjs
```

To verify a different review of the **same public 30 rows**, export a fresh workbook and its matching log from the review desk. Supply both paths together.

```sh
python -B field/check_export.py . path/to/review.xlsx path/to/log.json
```

An explicit pair is checked against the public source and its own revision chain. If you also have a corresponding delivery report, add `--delivery path/to/Delivery.json`. A report for a previous workbook will fail. Private input files, legacy two-sheet exports and workbooks resaved by third-party software are outside this fixed-format check.

The default check requires the `precision-v1` formulas. For an earlier **five-sheet** workbook on the public trials use `python -B field/check_export.py . old.xlsx old-log.json --legacy-formulas`. This explicitly selects `legacy-positive-only` and reports that the earlier formulas lack the numerical safeguards below. Both modes reject a mixture of formula versions. The public decision log is unchanged.

## When gravity stays blank

Try 300, 400 and 500 mm with 20 cycles in 23.1 seconds at each length. All three squared periods equal 1.334025 s². A floating-point calculation once gave a slope near 1.23 × 10⁻³⁰ and thus an enormous positive gravity estimate, even though the recorded slope rounded to zero. The current calculation returns slope zero, intercept 1.334025 and a blank gravity cell.

The review and `Plan!D8:F9` use the same numerical checks. They leave all choices and repeat counts in place. Each fit uses only its own represented lengths. An exactly constant mean squared period gives a horizontal line. For other fits, let *m* denote the slope, *s* the population standard deviation of represented lengths in metres, and *y* the largest represented mean squared period.

- Require at least three represented lengths. Both *m* and the resulting *g* must exceed one step of the ten-decimal decision log, 10⁻¹⁰ in their respective units.
- Require *s* to exceed 10⁻¹² times the mean length. The fitted variation *m s* must exceed both 10⁻¹⁰ s² and 10⁻¹² times *y*.
- The relative margin covers roundoff when summing and centring decimal inputs. These checks address numerical resolution only. Instrument calibration, uncertainty and the small-angle assumption require separate evidence.

The Python calculation uses exact rational pairwise differences and compares squared quantities. The spreadsheet uses `AVERAGEIF` and `SUMPRODUCT` with a mask from the per-length counts. No comparison with standard gravity affects a trial or a fit.

The public example has six lengths, giving 42 ways to represent at least three. With the represented lengths fixed, the slope is linear in the group means. Every possible group mean lies between that group's smallest and largest squared periods. The Python test checks both extreme slopes for each of the 42 sets. All 84 bounds pass, so the numerical checks preserve every previously resolvable fit on the public rows.

## What the script checks

- **Trials.** Rebuild the public source packet from the [raw CSV](../trials.csv), first-pass replies, follow-ups and alternate replies. Match the recorded first-pass states and requests against the earlier run. Compare each source row, quote, proposed default, explicit decision and working status. Missing cycles in B4 and elapsed time in E2 must remain blank.
- **Plan.** Compute squared periods as exact rational numbers from the CSV decimals. Give each length one vote. Estimate the slope using pairwise differences with a free intercept. Verify the numerical-only and reviewed fits, including cached counts, shortfalls, slopes, intercepts and gravity estimates. Check the formula text and its cached result separately. Fewer than three represented lengths leave the fit blank.
- **Review log and Revisions.** Recompute each revision’s SHA-256 from its ordered decisions, schema, source, version and parent. Recalculate its result separately, including the case where every open decision is resolved in favour of use. Match all rows to the history, then match the last revision to the working sheets. The reference example scripts the two manual choices for B3 and F3. It contains 26 example choices and two blocked rows alongside those two simulated review actions.
- **Camera.** Match all 12 synthetic requests with their recorded Spark spans. Recompute eligible intervals from the original timestamp and angle columns. In T01 the 19 rises do not reach the 21st rise needed for 20 cycles. T02 spans lines 35–36 to 400–401 and yields 12.318836811 s for ten cycles. T11 has 1,451 samples with negative angles after 300 s. No 0° crossing means no period can be established by this convention. See [data credit and timing limits](camera/SOURCES.md).

In the example, changing F3 from Hold to Use fails at `Trials!I32`. The included tests also detect a formula change with the previous cache still present, a forged source-row reference in `Camera!K3`, and a changed fitted value even when the decision digest is intact.

## Boundaries

The workbook is parsed as a bounded twelve-part ZIP with five fixed sheets and seven pinned static parts. The checker restricts size and compression, rejects additional parts and XML declarations such as DTDs, and checks all 117 worksheet formulas against the fixed template. It neither launches an office application nor tests its recalculation behaviour. The script checks a specific captured set of responses and routes. It does not run a model or establish scientific validity.

SHA-256 provides consistency checks. The decision chain covers each draft and its ancestry. The numerical results are checked independently of that chain. The delivery report separately references the exact bytes of both files and the final decision digest. Recompressing an otherwise identical workbook changes its byte digest. These digests carry no signing key, identity proof or trusted timestamp.

**中文速查。** 第一条命令校验示例工作簿、决策日志和交付摘要。自己重新复核公开的 30 条记录后，可同时指定新工作簿及配套日志。新版对常量、非正斜率和数值上难以分辨的变化保留空白重力值。可用三个摆长均计 20 周期、总时长均为 23.1 秒来复查。旧版五表文件须显式添加 `--legacy-formulas`，新旧公式混用会被拒绝。日志记录的是各次导出时的选择。若在表格软件里直接修改单元格，需要回到复核台重新导出，才能得到匹配的新日志。摘要用来核对内容一致性，无法证明操作人的身份或时间。
