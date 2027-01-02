# Two local questions for a returned note

A partner records **未触架** (“no contact with the stand”). Is there an incident in this note? Would you ask a follow-up before the partner leaves? The two prompts give different information. Read the original note beside both answers, then decide whether to keep the trial.

## Replay the example offline

From the repository root, with Node.js 24.11+ and no additional packages, run

~~~sh
node field/relay/spark/replay.mjs
node --test field/relay/spark/spark.test.mjs
~~~

The [plan](../example/Plan.json) requests three simulated repeats. The [reply](../example/Reply.json) returns them in reverse order. The host restores the order on the plan before asking the two questions. Both local captures gave the following answers.

| Row | [Current trial](../../../spark.mjs) | [Clarification](../../queue/ask.mjs) | Verbatim excerpt for clarification |
| --- | --- | --- | --- |
| R001 | clear | 待问 · ask | 未触架 |
| R002 | clear | 明确 · clear | 计数已复核 |
| R003 | uncertain | 待问 · ask | 模拟补测 · 同向启停 |

| Fresh process | Runtime startup | Six serial requests | Exact excerpts |
| --- | ---: | ---: | ---: |
| [First](first.json) | 5,910.3 ms | 14,556.8 ms | 6/6 |
| [Repeat](repeat.json) | 4,790.5 ms | 14,232.3 ms | 6/6 |

The request total includes the first generation and excludes startup. The RTX 5060 Laptop GPU ran the same Windows x64 configuration in both processes. Six of six matching requests returned identical raw text and finish reasons. Excerpt counts measure literal copying. The reviewer chooses which trials enter the fit.

## Run on a new reply

Follow [Optional local Spark inference](../../../RUN.md#optional-local-spark-inference) to prepare SparkACEHarness, the Windows x64 runtime and the Spark-X2.6-1.7B Q4_K_M weights. Save the matching plan and reply JSON files. Choose a new output path.

~~~sh
node field/relay/spark/run.mjs Plan.json Reply.json new-capture.json
node field/relay/spark/replay.mjs Plan.json Reply.json new-capture.json
~~~

The optional command adds a separate record after the return. It leaves the workbook, readings and decisions untouched. [Validation](../link.mjs) precedes model startup. An empty note gets two null answers. With all notes blank, no runtime starts. Each [local request](../../local-router.mjs) carries a single note. Keep the files private because a reply can quote an entire note and the capture includes device details.

Replay checks the plan key, reply digest, ordered IDs, skipped notes, raw response seal, runtime settings and request hashes rebuilt from the text. Pass another capture as the last argument to compare raw answers. The [public example](evidence.mjs) also has fixed file hashes. Local checksums detect accidental edits and do not authenticate the sender.

For a compact display use `await publicCards()` from [evidence.mjs](evidence.mjs) at build time or `await readCards(plan, reply, capture)` from [cards.mjs](cards.mjs) with the desk's browser bundle. Match both keys and the row ID. Display each excerpt as text only when `copied` is true.
