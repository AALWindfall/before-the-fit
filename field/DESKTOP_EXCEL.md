# Desktop Excel recalculation

Microsoft Excel 16.0 build 20625 recalculated both example workbooks on Windows. The [recorded results](example/native-excel.json) contain **12,153 formula comparisons** across 101 full recalculations, including the initial and restored workbooks.

| Workbook | Formulas per run | Recalculations | Individual choices flipped | Largest absolute difference |
| --- | ---: | ---: | ---: | ---: |
| Before-the-Fit.xlsx | 117 | 45 | 28 | 7.11 × 10⁻¹⁵ |
| After-repeats.xlsx | 123 | 56 | 31 | 5.33 × 10⁻¹⁵ |

Changing F3 to Use in the original moves the fit from 9.828014 to 9.806502 m/s² and removes the 850 mm repeat. In 13 of 28 single-choice changes, the estimate moved closer to conventional gravity. Both incomplete rows stayed blocked, separately and together.

The second workbook covers all eight combinations of the three simulated repeats. Keeping all three gives 18 runs and no gap. Holding R003 leaves just the 850 mm gap. Holding all three restores the original fit and repeat plan. The checks also cover missing and invalid measurements, invalid targets and zero to three active lengths. Review log and Revisions stayed unchanged.

## Reproduce

From the repository root, use PowerShell 7.2+ and desktop Excel on Windows. Choose a new report filename in an existing folder.

~~~powershell
pwsh -NoProfile -STA -File ./field/tooling/check-excel.ps1 -Report ./my-excel-run.json
~~~

The [script](tooling/check-excel.ps1) verifies five pinned input hashes. It requires a new empty, hidden Excel process and opens randomly named copies read-only. It changes cells in memory, calls `CalculateFullRebuild`, closes without saving, checks the file hashes again and verifies process exit.

The reference calculation starts from the CSV, recorded choices and simulated return entries. It averages squared periods per length and fits a line with a free intercept using pairwise differences. Every formula value is compared after each recalculation. Text and blank values must match. Numeric tolerance is 10⁻⁹ absolute. The script also compares the saved formula caches and checks the original displayed formula cells for clipping or errors.

With PowerShell alone, add `-CheckCachesOnly` to check the two sets of saved values without starting Excel. This mode does not exercise edits or produce a native Excel report.
