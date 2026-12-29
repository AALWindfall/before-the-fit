# Check the note · 核实原话

Open `#count`, choose C029 and select **Check the note**. Pick the source phrase for the start and the counting direction, then choose what it means. For the last call and the written count, tap the actual number in context. Choose **Unknown** to keep a citation without committing to a number. **Review all** lets you revise a field and save a local JSON file. Choices live only in the open page.

- C029 has two separate mentions of 32. The last call is “到32停” and the submitted count is “最后交的N还是32”. The 16 on the draft is tempting because it agrees with the calculation. The submitted 32 conflicts with the calculated 16.
- In C006, all four Spark fields reproduce (31 − 1) ÷ 2 = 15. Compare that with Spark’s own verdict.
- In C026 the last call is uncertain. C030 has conflicting accounts of direction. Either can remain unresolved.

这是模拟教学练习。打开 `#count`，选案例后点 **核实原话**。起号和方向先选原话，再判断含义。末号和实填直接点选对应的数字。点 **未知** 可保留引文而不填数，点 **查看汇总** 可以逐项返回、复算和下载。C029 的两处 32 分别表示实填和末号，16 写在草稿上。C006 用原字段重算得到 15，与星火原判断有分歧。C026 和 C030 可以保留疑问。

## Offline replay

From the repository root, replace `Counting-practice-C029.json` with your download path.

```sh
node --input-type=module -e "import {readFileSync} from 'node:fs'; import {replayPractice} from './field/counting/confirm.mjs'; console.log(replayPractice(JSON.parse(readFileSync(process.argv[1],'utf8'))))" Counting-practice-C029.json
node --test field/counting/confirm.test.mjs
```

Each `answers` entry has a `value` and an exact `source`. Either may be null when unknown. The UI numbers characters from 1. The JSON uses Unicode code points with zero-based, end-exclusive offsets. In JavaScript, `[...note].slice(from,to).join('')` reproduces the quote. The exercise reuses the original number recognizer and arithmetic. Only distinct numeric mentions can supply both stop and written. Some words can be read as numbers even when they describe a direction or group.

Replay checks quotations and arithmetic against the included note. It cannot authenticate the note, verify meaning, or prove that a person made the choices. This teaching exercise was added after the study. It changes no Spark scores or workbook decisions and supplies no human evaluation.

页面位置从 1 起算。JSON 按 Unicode 码点从 0 起算，包含起点、不含终点。复算只检查文件内的引文位置、取值范围和算术。原话中的组别、方向或草稿也可能含数字，需要自行辨别。练习不保证语义正确，不作为人工评测，不改动星火成绩或工作簿。
