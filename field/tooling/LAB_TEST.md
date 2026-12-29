# Offline lab checks

Run these checks alongside [the original smoke tests](SMOKE.md). Use Node.js 24, Playwright 1.48 or later and a compatible local Chromium browser. If needed, set `NODE_PATH` to the directory containing `playwright` and `CHROMIUM_PATH` to the browser executable. The script installs nothing.

From the repository root, use either command.

```sh
node field/tooling/lab-smoke.cjs
node field/tooling/lab-smoke.cjs docs/index.html .
```

The optional arguments select a local public HTML build and its matching repository root. Defaults are `docs/index.html` and the checkout containing the script. Exit code 0 means all seven groups passed.

| Group | Evidence checked |
| --- | --- |
| `#start` | Both languages, original notes and replies, unchanged notebook decisions after practice, local player links for the bundled index |
| `#ask` | Ranked list, print selection, manual CSV and isolation from public examples |
| `#queue` | 120 notes and translations, 240 recorded replies, scores and missed cases at 12 budgets across 10 pages |
| `#proof` | Rebuilt workbook digest, cell swap, changed repeat lengths, restoration and downloaded receipts |
| `#bench` | Exact 10- and 20-cycle CSV files, C04 source lines and the blocked 20-cycle measurement and the archive warning through typed repeats and receipt reload |
| `#count` | Separate citations for two mentions of 32, recalculation, reset and unchanged study data |
| Repeats | Three explicit choices, updated workbook, receipt reload and original log |

Each group uses a fresh offline browser context. Downloads are read in memory and discarded when the context closes. The runner simulates narrow screens and inspects the print DOM with a stub. It exercises recorded inference and receipts. Live model calls, Harness execution, physical phones and printers require separate checks.
