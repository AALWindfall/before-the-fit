# Did the partner answer this repeat sheet?

One partner tests the 850 mm pendulum first. The other person’s sheet starts at 450 mm. Pasting the times from top to bottom would put two of the three readings on the wrong lengths.

[Original decisions](../example/Decisions.json) · [Blank plan](../relay/example/Plan.json) · [Partner’s reply](../relay/example/Reply.json) · [Review receipt](../example/Repeat-receipt.json) · [Final workbook](../example/After-repeats.xlsx)

The reply arrives **R003, R002, R001**. Open **Trials** and compare the IDs in column A with the times in column D and decisions in column I.

| Reply position | Run | Length | Time | Workbook | Reviewed choice |
|---:|---|---:|---:|---|---|
| 3 | R001 | 450 mm | 26.93 s | `D35` | `I35` Use |
| 2 | R002 | 750 mm | 34.74 s | `D36` | `I36` Use |
| 1 | R003 | 850 mm | 36.98 s | `D37` | `I37` Use |

Each repeat needs its own decision. This simulated exercise keeps all three. All 30 earlier decisions stay intact. The kept count in `Plan!B9` goes from 15 to 18. The gap in `H9` goes from three to zero. In `F9` the illustrative fit moves from 9.8280141173 to 9.8245121127 m/s².

## Four runs on a fixed export

| Incoming reply | Result from the read-only check |
|---|---|
| [Reverse order](receipt.json#L39-L104) | **MATCH**. Each ID reaches the correct row. |
| [A different plan](receipt.json#L197-L243) | **WRONG_PLAN**. The same three IDs, lengths and values belong to another decision record. No incoming row is mapped. |
| [Two transposed times](receipt.json#L336-L412) | **READING_DIFFERS**. The sum is unchanged. Comparing the reply with the saved receipt and workbook identifies `Trials!D35` and `D37`. |
| [Original reply restored](receipt.json#L505-L570) | **MATCH**. The original result and executor receipt return. |

The [Node host](replay.mjs) generates the two controls with the same [plan and reply code](../relay/link.mjs) as the desk. To get another valid plan with the same slots, it keeps A2 on hold and changes the reason from a prefilled example to interference. The alternate review is also V1. The two plans have different keys. For the time swap it exchanges only the two seconds fields, then calculates a valid digest for the new reply. The original files stay untouched.

A plan key catches a mix-up between reviews. A reply from the correct review can still contain a transcription error. The time-swap test uses the earlier **reviewed export** as a reference. Before such a reference exists, the recorder and reviewer must check the measurements. A digest checks consistency without identifying the sender.

## What ran locally

- The official [StructuredSkillExecutor](https://github.com/XHToken/spark-ace-harness/blob/45b8d5fa06f744e035667becd115bef1b1b212e1/packages/core/src/skills/structured-executor.js) checks the [contract](operations.json), requests the five reads separately and invokes [our Python operation](check.py). No writes or mutations are authorized. The [first receipt](receipt.json#L106-L194) shows the authorizations and file digests. The host checks full paths before abbreviating them to filenames.
- The operation reads the fixed four-sheet workbook and reconstructs the original and combined CSV digests from its literal cells. It checks both decision seals, the inherited choices, the returned readings and their destinations. The original times use two decimals. It fits the mean squared period at each length with exact rational pairwise differences before evaluating gravity. It compares the stored summary values separately.
- This replay uses the published simulated return and the existing local Spark review. It does not run new inference or Excel. The [earlier handoff](../handoff/) checks the upstream Spark quotations. The [Excel test](../DESKTOP_EXCEL.md) covers formula recalculation. These four comparisons exercise a known workbook. The published receipt contains only the public example.

## Reproduce from the repository root

Use Node 24.11+ to verify the stored controls, file digests, operation and expected results without a model, npm packages or Python. This mode reads the saved evidence. The optional Python 3.11+ tests exercise the checker directly, including all 15 nonempty orders and subsets of the three slots.

~~~sh
node field/dispatch/replay.mjs --evidence
python -B field/dispatch/test_dispatch.py
~~~

For four live Harness calls, use the existing [pinned setup](../handoff/README.md#reproduce). The first command prepares missing files and runs the comparison. Later runs work offline. Set `SPARK_HARNESS` to reuse a matching cache and `HANDOFF_PYTHON` to select Python. The final command saves a fresh report under a new filename.

~~~sh
node field/dispatch/replay.mjs --prepare
node field/dispatch/replay.mjs
node field/dispatch/replay.mjs --save new-dispatch.json
~~~

## 中文复查

搭档先测 850 毫米，最后才测 450 毫米。打开[回单](../relay/example/Reply.json)和[补测后工作簿](../example/After-repeats.xlsx)，沿编号找读数。回单第一条 R003 应落到 `Trials!D37`，最后一条 R001 应落到 `D35`。原来 30 条决定全部保留，补测另作三次判断。

四次实跑依次核对倒序回单、另一张计划的回单、交换两项秒数的回单和恢复的原件。第二张计划只改了 A2 暂缓的依据，三个补测编号、摆长和读数都相同，仍能识别串单。第三份回单的计划正确，秒数合计也没变。用已复核过的工作簿与回执逐项对照，才能定位到 `D35` 和 `D37`。首次录入时仍需核对原始读数。官方执行器每次只授权读五个文件，项目提供核对逻辑。上面的 `--evidence` 只读存档，去掉该参数可用已准备好的环境离线实跑。
