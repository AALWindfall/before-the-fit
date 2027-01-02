# Return to the pendulum

Take a sealed repeat sheet to the bench. Enter the new measurements, review each one and save an updated workbook. The earlier notebook stays open and unchanged.

[Try the handoff](https://aalwindfall.github.io/before-the-fit/#relay) · [Phone practice](https://aalwindfall.github.io/before-the-fit/partner.html#try) · [Example receipt](example/Repeat-receipt.json) · [Updated workbook](example/After-repeats.xlsx) · [中文步骤](#中文步骤)

## Check the origin of a reply

In the [handoff exercise](https://aalwindfall.github.io/before-the-fit/#relay), select **Try the other reply**. One simulated review kept A1 and the other kept A2. Both show 9.828014 m/s² and the same three missing lengths. The second reply belongs to a different sealed review, so the desk imports zero rows.

Select **Read matching reply**. The [sample](relay/example/Reply.json) arrives R003 → R002 → R001. Check the readings against the table below. R003 belongs at 850 mm even though it arrived first. Expand **Spark** on any line to see the recorded local answers to two questions about that note. Choose **Keep** or **Hold** on every line, then **Seal & recalculate**. The example below uses Keep on all three.

## Try the three practice measurements

1. To start from the [practice notebook](https://aalwindfall.github.io/before-the-fit/#notes), hold F3 and keep B3. Leave the target at three, then seal. Select **Enter repeats** on the result or repeat sheet.
2. Select **Load simulated repeats**. This button is available on the exercise with the three gaps below, only while the form is blank. No decision is preselected.
3. Review the times and notes. For the worked example choose **Keep** on each line, then **Seal & recalculate**. Download **Updated workbook** and **Repeat receipt · JSON**.

| ID | Length | Full cycles | Elapsed | Simulated note |
| --- | ---: | ---: | ---: | --- |
| R001 | 450 mm | 20 | 26.93 s | No contact |
| R002 | 750 mm | 20 | 34.74 s | Count verified |
| R003 | 850 mm | 20 | 36.98 s | Start and stop in the same direction |

The example keeps **18 runs** across six lengths, up from 15. The gap falls from three to zero. The fitted value is 9.824512 m/s². The result depends on these fictional measurements. Holding R003 instead leaves one 850 mm run to repeat.

In the updated workbook, look at `Trials!A35:I37`. The new readings are marked `manual` and **Keep** appears as `Use`. F3 remains on hold in `Trials!I32`. Check `Plan!F9` and `H9` for the working fit and gap. The four sheets are Plan, Trials, Review log and Revisions. The separate camera exercise stays in the original example.

## Send a blank sheet to a partner

1. **On the desk**, seal a review of [your own CSV or local Spark page](../RUN.md#use-your-own-observations). Resolve pending decisions first. The repeat controls appear when there is a gap and the original plus planned rows total at most 500. Save `Decisions.json` and keep the source. Use **Send blank sheet** on this revision. The handoff exercise always uses its own simulated notebook.
2. **On the phone**, scan the QR code or open the shared link. Opening the hosted page requires a connection. For offline use or a long plan, select **Offline files & spreadsheet entry** on the desk. Send `partner.html` and `Plan.json`. Open the HTML in a browser and choose **Open a Plan.json file**. Anyone with the link can see the empty slots and review code. Earlier readings, notes and choices stay on the desk.
3. **Record the run** by ID and length. Enter full cycles and total seconds. Optional **Count check** counts intervals between calls. Calling 1 at the start and 20 at the end in one direction gives 19 cycles. Check the endpoints if a half cycle appears. **Clear count check** leaves the typed readings intact. Leave unmeasured rows entirely blank.
4. **Return the readings** with **Check & prepare reply**. Check the IDs and times, then privately send the code or `Reply.json`. The phone page does not upload or autosave entries. The [two-reading rehearsal](https://aalwindfall.github.io/before-the-fit/partner.html#try) uses a fixed practice plan.
5. **Back on the desk**, select **Read reply** on the same sealed revision. Paste the code or open a file. Confirm who sent it and compare the times with the source before choosing Keep or Hold. If the plan changes, send a new sheet. Save the current workbook and receipt before replacing a reply. A replacement starts a separate review without merging earlier returns.

**Using a spreadsheet?** Download **Keyed CSV** under **Send blank sheet**. Edit only `cycles`, `seconds` and `note`. Save as a comma-separated UTF-8 CSV with the original seven columns. The five-column **Blank runs** template is for a fresh manual review and lacks the plan code.

~~~csv
id,length_mm,cycles,seconds,note,revision,plan
~~~

**Optional Spark review.** For a reply with notes, save the matching plan and reply from the Spark section. [Run Spark locally](../RUN.md#read-a-returned-note-with-spark) and select **Open local capture** on that reply. Empty notes are skipped. The browser displays matching excerpts and leaves every decision to you.

## Enter readings yourself

Choose **Enter repeats** on the sealed review. To move your own desk to another device, open the same original source, then import `Decisions.json` under **CSV & files → Open decision log**. Compare the revision and the start of the decision digest on the repeat sheet.

Enter full cycles and positive elapsed seconds with a decimal point. Notes are optional, single-line and limited to 240 UTF-16 units. Leave any unmeasured line completely blank. **Review readings** shows only the entries you filled. Choose **Keep** or **Hold** separately for each. Editing the readings clears those new choices. Only kept repeats enter the working fit. The original trials and the planned repeats must fit in 500 rows.

Save **Updated workbook** and **Repeat receipt · JSON** before closing the tab. Treat the new notes, IDs, decisions and measurements as private. The form runs locally. Personal notebooks have no sample-fill button. New free text is stored in JSON and literal XLSX cells.

## Restore or verify

| Saved file | What to do with it |
| --- | --- |
| `Partner-notes-*.json` | Restore a recorder’s words under [Ask first → Open JSON](WITNESS.md). These clarifications stay separate from measurements and decisions. |
| `Reply.json` | Use **Read reply** on the matching plan to review the partner’s raw entries. |
| `Repeat-receipt.json` | Open the saved result with its reviewed readings and decision history. |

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

Run `node --test field/return.test.mjs field/relay/link.test.mjs` for the offline checks, including altered decisions, wrong sources, unfilled lines, quoted CSV and workbook reconstruction. The [195 decision swaps](relay/) test one simulated notebook. The [four Harness receipts](dispatch/) compare incoming data with a previously reviewed export.

## 中文步骤

**先试一张回单。** 在[交接演练](https://aalwindfall.github.io/before-the-fit/?lang=zh#relay)点 **试收另一单的回执**，观察两张单的取舍和核对码。再点 **接收正确回单**。R003 最先发回，按编号排回第三行，850 mm 对应 36.98 秒。展开每条读数下的星火记录，可以核对本机两次提问的原文摘录。

**也可从原始记录开始。** 在[模拟记录本](https://aalwindfall.github.io/before-the-fit/?lang=zh#notes)里暂缓 F3、采纳 B3，每组目标三次。封存后点 **补测回填 → 载入模拟补测**。逐条点 **采纳**，再点 **封存并重算**。采纳数从 15 增至 18，待补测从 3 降至 0。若暂缓 R003，850 mm 仍缺一次。

### 和搭档一起测

1. 在自己的记录本核对待定项，封存并保存 `Decisions.json` 和原始来源。还有缺口且原记录与计划补测合计不超过 500 条时，点 **发给搭档**。交接演练页始终使用单独的模拟记录。
2. 手机联网扫码或打开链接。离线时，在 **离线文件与 Excel 填写** 下载 `partner.html` 和 `Plan.json`，发给搭档。搭档用浏览器打开前者，再选择后者。拿到链接的人都能读取空单。旧读数、备注和决定留在原记录本。
3. 按编号和摆长填写完整周期数、总秒数和可选备注，未测行整行留空。若同向过线时从“1”数到“20”，点 **核对周期** 可算出 19 个完整周期。出现半周期请核对起止点。**清除试算** 会保留已填读数。
4. 点 **核对并生成回单**，对照编号后，私下发回回传码或 `Reply.json`。手机页不上传、不自动保存。若用 Excel，请用 **发给搭档** 里的七列 **带核对码的 CSV**，只填 `cycles`、`seconds`、`note` 三列，另存为英文逗号分隔的 UTF-8 CSV。五列空表没有核对码。
5. 在同一封存版点 **接收回单**，粘贴回传码或打开文件。另行核对发件人和原始读数。可选用[本机星火复核备注](../RUN.md#read-a-returned-note-with-spark)。逐条采纳或暂缓，再封存重算。修订后需另发空单。更换回单前先保存上次结果，两份回单不会自动合并。

自己回填时，点 **补测回填**，录入读数后选 **预览并核对**。需要换设备继续原复核时，在相同来源下通过 **CSV 与文件 → 打开复核记录** 载入 `Decisions.json`。个人记录不会出现模拟填充按钮。

离开前下载 **补测后工作簿** 和 **补测回执 · JSON**。回执含原决定历史、新读数与备注，合并来源从新的 V1 开始。恢复时用相同方式打开原始记录，在 **CSV 与文件 → 打开补测回执 · JSON** 读取 `Repeat-receipt.json`。点 **核对补测后工作簿**，选择未经 Excel 另存的原导出。[追问核实单](WITNESS.md#中文操作)另存，回到追问清单打开。
