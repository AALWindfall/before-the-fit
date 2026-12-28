# Offline browser checks

Use Node.js 24, the `playwright` package (1.48 or later), and a compatible local Chromium executable. Use an existing installation. The test downloads no dependencies. If needed, point `NODE_PATH` at the directory containing `playwright` and `CHROMIUM_PATH` at the browser executable.

From the repository root, run either command.

```sh
node field/tooling/smoke.cjs
node field/tooling/smoke.cjs docs/index.html .
```

The optional arguments are the local public HTML file and repository root, in that order. The default root is two levels above the script. Use the public build paired with that checkout's captured data and example workbook.

Six groups check the notebook and history, manual CSV, both model studies, crossing counts, camera traces and narrow screens. The runner opens isolated offline contexts, blocks external requests and checks downloaded files in memory. It uses a print stub to inspect the repeat sheet. It closes the contexts and browser after the run.

Exit status 0 means all groups passed. These checks exercise the recorded answers and browser UI. Live inference, the Harness delivery gate, physical printing and real phones require separate checks.
