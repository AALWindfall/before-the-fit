# Keep a partner’s answer with the right trial

[Ask the recorder](https://aalwindfall.github.io/before-the-fit/#ask) · [中文追问清单](https://aalwindfall.github.io/before-the-fit/?lang=zh#ask)

**A4** says someone saw possible contact with the stand. They could not tell which group. What if the recorder can point to the other group’s bench? Save their words next to the original, then make a separate decision about the reading.

## Try it offline

1. Open `docs/index.html`, choose **Ask first**, then **A4 → Add a reply**. In the exercise, enter “That was the next group. I checked their sheet.” Select **Record reply**. Choose **B5** and mark **Unconfirmed** if the original slip is unavailable. An unconfirmed reply may be blank.
2. Select **B4** under **Check these values**. Its measurement lacks a cycle count. **E2** lacks the elapsed time. Even a written reply of “20” cannot fill B4. Check the original sheet and correct the source separately. The numeric reminders leave the ranked slots intact.
3. Choose **Review A4** to read the reply beside the note. The ranking, recorded Spark answers, current choices and workbook stay as they were. Only your notebook decisions affect the fit.
4. On **Ask first**, select **Save JSON**. **Print top 3** prints the current shortlist with space for unanswered questions. **Replies → Print replies** prints every recorded reply with its source note, including entries outside the shortlist.
5. Keep the original notebook. After reloading, open that same source and choose **Ask first → Open JSON**. Inspect the preview and select **Add replies**. Replies survive a reload only through an exported file. Save them before changing notebooks.

## What the file contains

`Partner-notes-….json` includes trial IDs, statuses, the words you entered, source and CSV fingerprints, and a consistency digest. It omits the original notes, model responses, measurements and decisions. The printed sheet includes the original notes. Leave names out of replies and keep both formats private.

The desk checks the same source, including the CSV bytes and capture mode. It checks the digest over entries in source order. Unknown IDs, duplicate rows in a file and edited text with a stale digest stop the import. An identical existing reply stays in place. If two saved versions disagree on a trial, the entire import stops until you review that ID. The digest cannot identify the speaker or establish that an answer is correct.

Run `node --test field/witness.test.mjs` from the repository root with Node.js 24.11+ to replay the synthetic checks without model weights. See [file checks](witness.mjs) and [browser controls](ui/witness.mjs).

## 中文操作

1. 打开“追问清单”，点 **A4 → 记下答复**。演练时可以填写“对照了原表，蹭架的是隔壁组”。再选 **B5**，如果没找到纸条，点“未确认”，可以留空。
2. “数值待核”单列缺失或无效的读数。**B4** 缺完整周期数，**E2** 缺总时间。即便在答复中写了“20”，B4 的原始读数仍然空着。请核对原表，需要修订时更正来源。
3. 点“核对 A4”，对照同伴的说法与原始备注，自己决定是否采纳。答复不改变追问顺序、模型建议或已有决定。
4. 在切换记录本或关闭页面前点 **保存核实单**。核实单与工作簿分别保存。“打印前 3 条”按当前名单打印，“核实单 → 打印核实单”打印全部已记录的答复和对应原文。请去除姓名并妥善保管。
5. 恢复时，用原来的方式打开相同的记录本，在追问清单点 **打开核实单**，核对预览后导入。来源不符、编号重复、答复冲突或文件内容改变时，当前记录保留。
