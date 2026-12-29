# Three questions before your partner leaves

A note confirms that the bob hit a ruler. A different note says that the stopwatch might have started late. Both matter, but only the second still needs a witness. **Which three notes would you ask about on a page of twelve?**

[Choose a budget and examine a page](https://aalwindfall.github.io/before-the-fit/#queue) · [Try it on the example notebook](https://aalwindfall.github.io/before-the-fit/#ask) · [中文互动](https://aalwindfall.github.io/before-the-fit/?lang=zh#queue)

## One fixed test

Ten simulated pages contain 30 unresolved notes, 31 confirmed incidents and 59 clear notes. Each page gets three slots. The combined ranking brought **21 of the 30 unresolved notes** into those slots. Nine were missed. Choices, times and fits stay untouched.

| Priority | Hits in 30 slots | Expected hits if cutoff ties were random |
| --- | ---: | ---: |
| Source order | 6 | 7.500 |
| Keywords | 8 | 8.450 |
| Existing screening rule | 8 | 7.796 |
| Task-specific uncertainty rule | 16 | 16.567 |
| First Spark question | 16 | 15.850 |
| Clarification question | 10 | 11.174 |
| **Rule + both Spark questions** | **21** | **22.000** |

Each local Spark call gets one Chinese note. A supported `uncertain` adds four points to the rule's 0, 1, 2 or 4. A supported `待问` adds three. Each reply must copy a continuous span exactly. Source position breaks ties. The two questions use the same model. They can also repeat the same mistake.

- **Where it helped.** On L05 the combined order found all three targets. The task-specific rule found two.
- **Where it hurt.** On L03, a stuttering preview pushed Q036 ahead of Q031 even though the original footage had resolved the issue. The rule won 3–2. On Q002, a dropped quotation mark invalidated one reply.
- **What was fixed in advance.** The [published plan and 16 digests](https://github.com/AALWindfall/before-the-fit/blob/898d29bd42f0855ceb061082342387d303d0cd2f/field/QUEUE-PLAN.md) define the target, baselines, tie policy and four success conditions. All four passed on the first run. The [second run](repeat.json) matched all 240 request hashes, visible replies, finishes and all orderings. It repeats the same pages.
- **What is still unknown.** The writing and labeling came from a separate context of the same AI system. The original 30 notes and earlier B set informed development. This is a small synthetic ordering test. Neither the value of each suggested question nor a gain in classroom time has been measured. The [earlier screening and counting targets](../../README.md) remain missed.

## Check it locally

Use the repository root. Each of the first two commands independently scores the saved runs. Either works offline without installed packages, model files or an answer service.

~~~sh
node field/queue/replay.mjs
python -B field/queue/check.py --self-test --explore
node field/queue/sparse.mjs
~~~

See the [protocol](PROTOCOL.md), [notes](inputs.json), [key](key.json), [first capture](first.json), [scores](summary.json) and [independent check](CHECK.md). A [later cost experiment](SPARSE.md) on these same pages used 161 local requests instead of 240 and preserved all ten ordered top threes and their cutoff ties. It cannot recover the full ordering. For new inference see [RUN.md](../../RUN.md).

**中文速查**　每页只能问三次，优先找还缺关键信息的记录。组合排序命中 21 条，专项规则命中 16 条。L03 上，原片已排除问题的 Q036 挤掉了停表时机仍不确定的 Q031。把名额调到不同数值，就能检查每页漏掉了谁。排序不会替你决定取舍。
