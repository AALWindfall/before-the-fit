# Which questions reached the first three slots?

In ten simulated lab lists, the combined order put **21 of 30 unresolved notes** in the 30 available slots. The task-specific rule found 16 and the original order found six. The combined order met all four conditions in the [published plan](../QUEUE-PLAN.md). On one list it did worse than the rule.

## Run the independent check

From the repository root, use Python 3.10 or later. The [checker](check.py) uses the standard library, reads local files and makes no model calls. It works without Node, network access or an installed spreadsheet application.

~~~sh
python -B field/queue/check.py
~~~

Add `--json` for the reconstructed summary, including all 70 rankings, hits at every budget from 1 to 12, timing statistics and second-run results. Add `--self-test` for 26 in-memory corruption tests, seven reply cases and a cutoff tie. Add `--explore` for the separate checks below. A nonzero exit status means verification failed.

### What is verified

1. Match all 16 byte digests and the ordered scope digest in the plan. Check the [run lock](lock.json), the [seal](sealed.json) and the chronology recorded in the files. Preserve original line endings. The checker pins the public seal **after** capture to identify this pair of runs.
2. Rebuild the 480 request bodies from the two pinned prompt arrays, the individual [notes](inputs.json), the model settings and the two response schemas. Verify request hashes, row order, the recorded host and runtime, token fields and request counts in [run one](first.json) and [run two](repeat.json).
3. Read the fixed regular expressions as data. Python independently computes the two quote checks, cue scores, topic, seven priority scores and both complete answer digests. The checker executes no JavaScript. Only then does it parse the [reference labels](key.json).
4. Sort each list by descending score and original position. At the third slot, enumerate every possible choice from the tied group and average the hits. Compare every field of the reconstructed results with [summary.json](summary.json), including the unsuccessful list and all repeat comparisons.

The hashes establish local consistency. They cannot authenticate the recorded times, prove who saw the labels or certify what ran on the original computer. The notes and labels were written in a separate context of the same AI system. No human annotations or student outcomes were measured.

## Planned results

Each list has 12 notes and three slots. A hit means the reference label was `uncertain`. A definite mistake already warrants action and does not count as a hit. The tie mean is an expected count across all ten lists under uniform tie breaking.

| Ordering | Hits | Unresolved notes missed | Slots on other notes | Tie mean |
| --- | ---: | ---: | ---: | ---: |
| Source order | 6 | 24 | 24 | 7.500 |
| Original keywords | 8 | 22 | 22 | 8.450 |
| Earlier screening rule | 8 | 22 | 22 | 7.796 |
| Task-specific rule | 16 | 14 | 14 | 16.567 |
| First Spark prompt | 16 | 14 | 14 | 15.850 |
| Clarification prompt | 10 | 20 | 20 | 11.174 |
| **Combined** | **21** | **9** | **9** | **22.000** |

The combined order gained 15 hits over source order and five over the task-specific rule, exceeded the rule's tie mean and retained all 120 rows. Against that rule it won on six lists, tied on three and lost on one. Both runs matched on all 240 requests, visible replies, finishes and rankings. The original three-way classification matched 86 of 120 labels.

**Where the rule won.** On L03 both approaches selected Q025 and Q027. The rule then chose Q031, where a sleeve blocked the camera and the timekeeper was unsure about the stop. The first prompt called it an incident. It received four cue points and three clarification points. Q036 described a stuttering preview, but the original footage showed continuous crossings. Both prompts still flagged it, giving it eight points including one cue point. Q036 took third place and the combined order found two targets to the rule's three.

**Where a quotation failed.** The Q002 follow-up copied `手滑，两把` from a passage containing `手滑”，两把`. The missing closing quotation mark cost that reply all three points in both runs. The cue and first reply still supplied eight points, so Q002 stayed in the first three. The topic template matched the character `滑` and suggested motion. The actual question is which run the note belongs to. The experiment scores ordering only.

## Post hoc checks

These checks use the fixed first capture and are outside the original success criterion. They leave the labels, archived rankings and scores unchanged.

**Two labels worth discussing.** Q079 reports a definite physical disturbance and an unresolved last digit. The protocol gives the confirmed incident priority. Q117 says the distance from a knot to the ball's centre stayed the same before and after the run. This supports stability. To use that distance as the effective pendulum length, a teacher would also need to know whether the knot marks the pivot. Q117 retains its original clear label.

~~~sh
python -B field/queue/check.py --self-test --explore
~~~

- **Capacity.** Three lists each have four targets and three lists each have two. With slots fixed per list, even a perfect ranking could find at most 27. Nine targets were missed and nine selected rows were marked clear.
- **Ties.** Varying only cutoff ties permits 21–24 hits for the combined method and 13–24 for the task-specific rule. The reported stable ordering uses source position. The two ranges overlap.
- **One signal removed.** Without the cue score the combined order found 18 targets. Without the first prompt it found 16. Without the clarification prompt it found 19, losing one each on L08 and L09. The first capture spent 27,953.1 ms on the 120 clarification requests, excluding startup.
- **One label changed.** Temporarily toggling target membership for one ID at a time preserved the four conditions in all 120 scenarios. Some hypothetical lists fall outside the original label mix. This check says nothing about several correlated annotation errors.
- **How much of the stored record is needed?** Start with cue points plus four for an eligible first-prompt flag. Visit notes in descending order of this base score. A clarification can add at most three. Once the largest unseen base score plus three falls strictly below the current third score, stop. Keep ties. Reading 41 of the 120 recorded follow-ups this way reproduced all ten ordered top threes and their cutoff tie sets. Both original captures used all 120 follow-ups. A [later local run](SPARSE.md) asked 41 follow-ups and timed the requests. The rest of the ranking remains undetermined when replies are skipped.

**中文速查。** 在项目根目录运行 `python -B field/queue/check.py` 即可离线复算。每页 12 条，只能问 3 条。组合排序在 30 个位置中命中 21 条待澄清记录，专项规则命中 16 条，原顺序命中 6 条。对比专项规则为 6 胜、3 平、1 负。L03 把原片已经澄清的 Q036 排在了停表时机仍不确定的 Q031 前。Q002 追问漏抄右引号，该路得零分，原记录仍保留。附加参数 `--self-test --explore` 检查错误输入、同分、去除单项信号及标签敏感性。事后回放只读取了 41 条追问就能恢复前三及其同分集合。最初两轮推理都执行了全部 120 条追问，后续单独实测的 41 条追问及耗时见 [SPARSE.md](SPARSE.md)。
