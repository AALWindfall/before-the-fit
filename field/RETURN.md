# Return to the pendulum

Take a sealed repeat sheet to the bench. Enter the new measurements, review each one and save an updated workbook. The earlier notebook stays open and unchanged.

[Open the desk](../docs/index.html) · [Example receipt](example/Repeat-receipt.json) · [Updated workbook](example/After-repeats.xlsx) · [中文步骤](#中文步骤)

## Try the three practice measurements

1. In the practice notebook, hold F3 and keep B3. Leave the target at three, then seal. Select **Enter repeats** on the result or repeat sheet.
2. Select **Load simulated repeats**. This button is available on the exercise with the three gaps below, only while the form is blank. No decision is preselected.
3. Review the times and notes. For the worked example choose **Keep** on each line, then **Seal & recalculate**. Download **Updated workbook** and **Repeat receipt · JSON**.

| ID | Length | Full cycles | Elapsed | Simulated note |
| --- | ---: | ---: | ---: | --- |
| R001 | 450 mm | 20 | 26.93 s | No contact |
| R002 | 750 mm | 20 | 34.74 s | Count verified |
| R003 | 850 mm | 20 | 36.98 s | Start and stop in the same direction |

The example keeps **18 runs** across six lengths, up from 15. The gap falls from three to zero. The fitted value is 9.824512 m/s². The result depends on these fictional measurements. Holding R003 instead leaves one 850 mm run to repeat.

In the updated workbook, look at `Trials!A35:I37`. The new readings are marked `manual` and **Keep** appears as `Use`. F3 remains on hold in `Trials!I32`. Check `Plan!F9` and `H9` for the working fit and gap. The four sheets are Plan, Trials, Review log and Revisions. The separate camera exercise stays in the original example.

## Take your own measurements

Use [your own CSV or local Spark page](../RUN.md#use-your-own-observations). On another device, open the same original source, then import the saved `Decisions.json` under **CSV & files → Open decision log**. Compare the original revision and the start of the decision digest on the repeat sheet. Check any unresolved earlier trials before repeating.

Enter full cycles and positive elapsed seconds with a decimal point. Notes are optional, single-line and limited to 240 UTF-16 units. Leave any unmeasured line completely blank. **Review readings** shows only the entries you filled. Choose **Keep** or **Hold** separately for each. Editing the readings clears those new choices. Only kept repeats enter the working fit. The original trials and the planned repeats must fit in 500 rows.

Save both files before closing the tab. Treat the new notes, IDs, decisions and measurements as private. No network or model call is made on these entries. Personal notebooks have no sample-fill button. New free text is stored in JSON and literal XLSX cells. The blank CSV still contains only the header, planned IDs and lengths.

## Restore or verify

Open the **same original source**. Use the practice notebook for the exercise, the identical CSV bytes for a manual review, or the original private page for a captured Spark review. Choose **CSV & files → Open repeat receipt · JSON**. The app replays the earlier history, checks each ID and length, reconstructs the combined source and recalculates the new decisions. **Verify updated workbook** compares the untouched export against the rebuild. Keep a separate copy for Excel edits.

The receipt contains the earlier decision log and fitted summaries, source fingerprints, new raw entries and the combined log. Original notes stay in the source and workbook. The receipt needs the original source to restore them. The combined log starts at V1 because the source changed. Its fingerprint includes the original revision, decision digest and input mode. Each new copy starts from that earlier review. Restoring a receipt opens a separate read-only result. Digests check consistency and cannot establish authorship or trusted time.

From the repository root, run the published example with Node.js 24.11+.

~~~sh
node field/verify-return.mjs
~~~

This verifies both histories, the two published file digests, the counts and a separate fit calculation. With the locked `fflate` dependency installed, it also rebuilds the workbook byte for byte and checks its parts. The command reports when this additional rebuild is skipped. No model weights are needed.

For a different pair, install the [root dependency](../RUN.md#build-the-page-and-test-the-local-delivery-gate) first. Choose the command matching the original source. Replace the example paths with local paths.

~~~sh
node field/verify-return.mjs Repeat-receipt.json After-repeats.xlsx
node field/verify-return.mjs Repeat-receipt.json After-repeats.xlsx my-trials.csv
node field/verify-return.mjs Repeat-receipt.json After-repeats.xlsx my-trials.csv my-run/capture
~~~

Run `node --test field/return.test.mjs` for the offline checks, including altered decisions, wrong sources, unfilled lines, unsafe-looking text and workbook reconstruction.

## 中文步骤

1. 在演练记录里暂缓 F3，采纳 B3，每组目标为三次。封存后点 **补测回填 → 载入模拟补测**。分别看三条备注，逐条点 **采纳**，再点 **封存并重算**。采纳数从 15 增至 18，待补测从 3 降至 0。若暂缓 R003，则 850 mm 仍缺一次。
2. 使用自己的记录时，在手机上打开相同的原始 CSV 或原星火专用页面。需要跨设备接续时，在 **CSV 与文件 → 打开复核记录** 中载入原 `Decisions.json`。核对版本和补测单上的决定摘要。个人记录不会出现模拟填充按钮。
3. 按补测单填写完整周期数、总秒数和可选备注。未测行整行留空。点 **预览并核对**，逐条采纳或暂缓，修改读数后须重新确认。只有采纳的补测进入拟合。原记录与计划补测合计最多 500 条。
4. 离开前下载 **补测后工作簿** 和 **补测回执 · JSON**。回执含原决定历史、新读数与备注，请保留在本机。补测不调用模型，也不会改写原始决定。合并来源从新的 V1 开始，原版本与摘要保留在回执中。
5. 恢复时先打开相同来源，再通过 **CSV 与文件 → 打开补测回执 · JSON** 读取。点击 **核对补测后工作簿**，选择未经 Excel 另存的原导出。恢复后的结果独立显示。原始 CSV 的字节、来源模式和本地推理记录须与首次一致。
