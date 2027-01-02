# Two runs at 23.74 s · 两次都是 23.74 秒

[Try the handoff](https://aalwindfall.github.io/before-the-fit/#relay) · [中文演练](https://aalwindfall.github.io/before-the-fit/?lang=zh#relay) · [Original notes / 原始备注](../../trials.csv#L2-L3) · [Plan / 空单](example/Plan.json) · [Reply / 回单](example/Reply.json)

**A1** says the bob brushed the stand **last time**. **A2** says it did **this time**. Both runs took 23.74 s for 20 cycles at 350 mm. Swap which one you keep. All six mean T² values, the fitted *g* (9.8280141173 m/s²) and the three repeats (450, 750, 850 mm) stay identical. Which review did your partner answer?

**A1 上次蹭架，A2 这次蹭架。** 两条记录都是 350 mm、20 个周期、23.74 秒。互换采纳与暂缓后，六组 T² 均值、拟合的 *g* 和三项补测任务完全相同。搭档交回的读数究竟对应哪份复核记录？

## From phone to notebook · 从手机回到记录本

1. **Send blank sheet / 发给搭档** — Save your decision log. Share the QR code or link. Offline, open `Plan.json` in [partner.html](../../docs/partner.html).<br>
   自己保存原决定记录，只把空单发给搭档。手机扫码或打开链接即可。离线时用搭档端打开空单文件。
2. **Check & prepare reply / 核对并生成回单** — Enter full cycles and total seconds for at least one run. Notes are optional. Leave unmeasured rows empty. Send the code or `Reply.json` yourself.<br>
   至少填一条完整读数，记录完整周期数和总秒数。备注选填，没测的行留空。核对后自行发回回传码或文件。
3. **Read reply / 接收回单** — Paste the code or open the file. The sample arrives R003 → R002 → R001. Check that 36.98 s stays with R003 at 850 mm. Decide on each run separately.<br>
   粘贴回传码或选择文件。示例回单倒序到达，按编号还原后，36.98 秒仍属于 850 mm 的 R003。逐条决定采纳或暂缓。

**Spreadsheet / 表格填写** — Return the seven-column UTF-8 CSV from **Send blank sheet**. Edit only `cycles`, `seconds` and `note`. 使用“发给搭档”导出的七列带码 CSV，只填中间三列，另存为 UTF-8 CSV。保留原表头和其余四列。

```csv
id,length_mm,cycles,seconds,note,revision,plan
```

**What matches / 如何认定同一来源** — The [plan key](link.mjs) binds the slots to a [sealed review](../review.mjs). Copies of the same sealed review produce the same key, even on different devices. Changing just a reason or sealing a new revision changes it. Verify the sender and readings separately.<br>
核对码由封存记录和补测任务共同生成。同一封存版的副本在不同设备上仍可接收原回单。即使摆长相同，只改一个理由或另存为新版本也要另发空单。发件人和原始读数仍需另行核对。

**Privacy / 隐私** — Anyone with the link can read the blank plan. Earlier readings, notes and choices stay on the desk. The phone page neither uploads nor autosaves entries. Share replies privately.<br>
持链接者都能读取空单。原计时、备注和取舍留在电脑上。手机页不上传、不自动保存。回单包含新读数和备注，请勿填写姓名、学号，只发给搭档。

## One teaching notebook · 一份模拟记录本

The [test](stress.mjs) swaps each of 15 kept runs with each of 13 held runs. Each of the **195** replies passed on its own plan. Each alternate plan rejected the original reply, and the original plan rejected every alternate reply. [Results by first difference](example/controls.json)

将 [15 条采纳和 13 条暂缓](../example/Decisions.json)逐对互换。**195 份** 新回单都能由各自的补测单接收。与原单双向交叉导入时全部拒收。下表按首次出现差异的项目分类。

| First difference | 首个差异 | Pairs / 对数 |
|---|---|---:|
| Repeat count | 补测次数不同 | 72 |
| Lengths at equal count | 次数相同，摆长不同 | 91 |
| Fitted *g* at equal lengths | 清单相同，拟合值不同 | 31 |
| All three match | 三项均相同，仅 A1 与 A2 | 1 |

For the three original slots, all **15** nonempty ordered subsets mapped back to plan order. Across **78** keep/hold combinations the remaining gaps matched expectations and all 30 earlier decisions stayed intact.<br>
三项任务可回传一、二或三条，各有 3、6、6 种次序。共 **15** 种回单均按原单顺序归位。逐条取舍共 **3 × 2 + 6 × 4 + 6 × 8 = 78** 种情况，剩余缺口均符合预期，原有 30 条决定全部保留。

## Offline replay · 离线复查

Run from the repository root with Node.js 24.11+. The optional [independent calculation](slopes.py) uses Python 3.11+ and exact rational slopes.<br>
在仓库根目录运行。前五条命令仅需 Node.js，无需安装依赖或启动模型。最后一条可选，用 Python 独立复算斜率。

```sh
node field/relay/fixture.mjs
node --test field/relay/link.test.mjs
node field/relay/stress.mjs
node field/relay/spark/replay.mjs
node field/dispatch/replay.mjs --evidence
python -B field/relay/slopes.py
```

- [Local Spark / 本地星火](spark/README.md) replays two questions per nonblank note. Blank notes skip both questions. If all are blank, fresh inference skips runtime startup. 空备注跳过两问，读数照常保留。备注全空时无需启动模型。
- [Workbook check / 工作簿核对](../dispatch/README.md) replays four recorded checks against a reviewed export. It changes only A2’s reason for the other plan and separately swaps two times. 四次核对以已复核的导出件为参照。串单测试只改 A2 暂缓理由，另一次交换两项秒数，可定位到 `Trials!D35` 和 `D37`。
