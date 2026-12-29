# How many second questions did the top three need?

**One fresh local run needed 41 of 120 follow-ups.** It reproduced the first full capture's ordered top three, third-place score and every note tied at that score on all ten pages. SparkACEHarness handled 161 requests in place of 240, a reduction of 79 (32.9% overall, 65.8% of follow-ups).

This post hoc experiment followed the [stored-reply analysis](CHECK.md). It reuses the same synthetic pages after their results were known. The original [protocol](PROTOCOL.md) and both full captures remain unchanged. This experiment measures request cost and agreement on a fixed shortlist. It supplies no independent test of accuracy, classroom time saved or the rest of the ranking.

## Why stopping works

Start with the cue score and add four for a supported first-pass `uncertain`. The second question can add three points for a supported `待问`, or zero. An incomplete response or an inexact quote adds zero. The [runner](sparse.mjs) sends all 120 first requests in source order. On each page it then asks for clarifications in descending base score, breaking ties by source position.

After at least three replies, let **T** be the third-highest completed score and **U** the highest remaining base plus three. Stop only when **U < T** or the page is exhausted. Every unasked note must then finish below the three leaders and below every note tied at T. When U equals T, even a note that cannot win a slot could still join the tie. The runner keeps asking and uses original page position for final ties. On a page of twelve equal scores it may need every reply.

That argument holds for fixed replies. Changing the request order can change model output, so the capture checks agreement again. Skipped notes have no second reply or inferred final score.

## Recorded comparison

| Serial local calls | [Full first run](first.json) | [On demand](sparse.json) |
| --- | ---: | ---: |
| First questions | 120 | 120 |
| Clarifications | 120 | 41 |
| Harness acquisitions / releases | 240 / 240 | 161 / 161 |
| Startup (ms) | 1,981.6 | 1,900.4 |
| First requests (ms) | 28,154.9 | 28,251.7 |
| Clarification requests (ms) | 27,953.1 | 9,635.3 |
| Sum of request times (ms) | 56,108.0 | 37,887.0 |

The request sums differ by 18,221.0 ms (32.5%). These are separate runs on one RTX 5060 Laptop GPU with the same recorded runtime settings, Spark-X2.6-1.7B Q4_K_M, seed 1207 and temperature zero. Hardware load was uncontrolled. The on-demand call to `collect` took 41,624.3 ms including file checks, startup and shutdown. The full capture lacks a comparable elapsed timer.

All 161 request body hashes matched by task and ID, with identical visible responses, finish reasons and token counts. Q002 again omitted a closing quotation mark and earned zero clarification points. On L01, Q011 tied with Q002 and Q004 for the last two slots. Source position left Q011 outside the top three. A complete tie set preserves that evidence.

| Page | Follow-ups | U | T | Three in order | All at T |
| --- | ---: | ---: | ---: | --- | --- |
| L01 | 5 | 7 | 8 | Q008, Q002, Q004 | Q002, Q004, Q011 |
| L02 | 3 | 7 | 8 | Q024, Q016, Q022 | Q016, Q022 |
| L03 | 3 | 7 | 8 | Q025, Q027, Q036 | Q036 |
| L04 | 3 | 8 | 9 | Q038, Q040, Q046 | Q046 |
| L05 | 3 | 8 | 11 | Q052, Q056, Q058 | Q052, Q056, Q058 |
| L06 | 6 | 4 | 8 | Q067, Q071, Q064 | Q064, Q066, Q068 |
| L07 | 4 | 7 | 8 | Q073, Q084, Q076 | Q076, Q083 |
| L08 | 6 | 4 | 7 | Q087, Q095, Q086 | Q086, Q090 |
| L09 | 5 | 5 | 7 | Q097, Q101, Q103 | Q101, Q103, Q107 |
| L10 | 3 | 8 | 11 | Q113, Q114, Q120 | Q113, Q114, Q120 |

## Verify or rerun

Run from the repository root with Node.js 24.11+. Replay and tests need no model, installed packages, network or answer file.

~~~sh
node field/queue/sparse.mjs
node --test field/queue/sparse.test.mjs
~~~

Replay checks the runner and rule digests, input, request bodies, order, lease counts, timings, every stop and each tie. The tests compare 10,000 seeded pages against exhaustive scoring, cover equality at the boundary, inject malformed replies, exercise changed selections and reject 21 corrupted captures even with recomputed outer digests. Local digests detect inconsistency but cannot authenticate who ran a model.

For another live capture, follow the local model setup in [RUN.md](../../RUN.md) and choose an unused JSON file.

~~~sh
node field/queue/sparse.mjs run sparse-new.json
node field/queue/sparse.mjs replay sparse-new.json
~~~

The runner saves the fresh responses and choices before it reads the full capture for comparison. It never reads the answer key. Check `differences`, `changedEnvironment` and the per-page comparisons for any changes. The original 41 calls are an observation. Each run decides its own count.

**中文速查。** 这次事后实测对 120 条记录逐一首问，再按每页前三名的需要追问 41 条。共 161 次本地请求，比全量少 79 次。10 页的前三顺序、第三名分数和所有同分记录都与原首轮一致。只有剩余记录的最高可能分严格低于当前第三名时才提前停止。两次请求计时之和分别为 56.108 秒和 37.887 秒，按需运行含启动和退出共 41.624 秒。结果只覆盖这批数据的前三及同分情况，不能据此推断完整排名、独立新成绩或课堂节时。
