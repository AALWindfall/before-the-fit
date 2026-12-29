# Three questions before your partner leaves

A note confirms that the bob hit a ruler. A different note says that the stopwatch might have started late. Both matter, but only the second still needs a witness. **Which three notes would you ask about on a page of twelve?**

[Choose a budget and examine a page](https://aalwindfall.github.io/before-the-fit/#queue) · [Try it on the example notebook](https://aalwindfall.github.io/before-the-fit/#ask) · [中文互动](https://aalwindfall.github.io/before-the-fit/?lang=zh#queue)

## One fixed test

Ten simulated pages contain 30 unresolved notes, 31 confirmed incidents and 59 clear notes. Each page gets three slots. The combined ranking brought **21 of the 30 unresolved notes** into those slots. Choices, times and fits stay untouched.

| Priority | Hits in 30 slots | Expected hits if cutoff ties were random |
| --- | ---: | ---: |
| Source order | 6 | 7.500 |
| Keywords | 8 | 8.450 |
| Existing screening rule | 8 | 7.796 |
| Task-specific uncertainty rule | 16 | 16.567 |
| First Spark question | 16 | 15.850 |
| Clarification question | 10 | 11.174 |
| **Rule + both Spark questions** | **21** | **22.000** |

Each local Spark call gets one Chinese note. A supported `uncertain` adds four points to the rule's 0, 1, 2 or 4. A supported `待问` adds three. Each reply must copy a continuous span exactly. Source position breaks ties. Both questions use the same local model.

- **Try the handoff on L05.** A partner held up two fingers. Did that mean two cycles already counted or two left? Q058 reached the third slot. The combined list found all three unresolved notes on L05 and the task-specific rule found two.
- **Inspect the cutoff.** Change the number of slots. Compare the original notes on L03, or open Q002 to inspect the verbatim quote check. The [independent reconstruction](CHECK.md) includes the page-by-page comparison.
- **What was fixed in advance.** The [published plan and 16 digests](https://github.com/AALWindfall/before-the-fit/blob/898d29bd42f0855ceb061082342387d303d0cd2f/field/QUEUE-PLAN.md) define the target, baselines, tie policy and four success conditions. All four passed on the first run. The [second run](repeat.json) matched all 240 request hashes, visible replies, finishes and all orderings. It repeats the same pages.
- **What the results measure.** This is a ranking test on a fixed set of simulated notes. A separate context of the same AI system supplied the notes and reference labels. Earlier examples, including the original 30 notes and study B, informed development. See the original [screening](../data/summary.json) and [counting](../counting/summary.json) results for those separate tasks.

## Check it locally

Use the repository root. Each of the first two commands independently scores the saved runs. Either works offline without installed packages, model files or an answer service.

~~~sh
node field/queue/replay.mjs
python -B field/queue/check.py --self-test --explore
node field/queue/sparse.mjs
~~~

See the [protocol](PROTOCOL.md), [notes](inputs.json), [key](key.json), [first capture](first.json), [scores](summary.json) and [independent check](CHECK.md). A [later cost experiment](SPARSE.md) on these same pages used 161 local requests instead of 240 and preserved all ten ordered top threes and their cutoff ties. It cannot recover the full ordering. For new inference see [RUN.md](../../RUN.md).

**中文速查**　每页只能问三次，优先找还缺关键信息的记录。十页模拟记录共 30 条待问。组合排序找到 21 条，专项规则找到 16 条。选 L05 的 Q058，看看交接时的手势为什么值得占一个名额。改变名额后，可以重新核对每一页。
