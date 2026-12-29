# Three questions before the lab closes

This plan records a prospective test of the order in which a student should ask for clarification. The public submission already has separate experiments on decisions and counting. Their results stand.

The simulation writer worked in a separate AI context. At the time of this note the method developer has seen the requested design and file digests, without reading the new 120 notes or labels. The inference and scoring steps are still to come. These local checksums identify the versions and cannot prove blinding by themselves.

**Comparison and target.** Ten lists of 12, three questions per list. The primary result counts reference uncertainties in those 30 slots. The combined ordering must beat input order by at least five hits, beat the task-specific rule by at least one, match or beat that rule in expected hits under uniformly broken ties, and retain all 120 rows. The first run counts. A second run measures repeatability.

## File versions before the two runs

SHA-256 covers the exact UTF-8 bytes. The base tree is [7979f25](https://github.com/AALWindfall/before-the-fit/tree/7979f25c3f1c6edf028d1c77872b7baa3668763a). New files will be delivered under field/queue. The source will be published with the captures so the hashes can be checked independently.

~~~text
scope   8af8105af9a33fb7146b7d06ea79526890cd7e976b478777291e6ffaa209f8d4
dc6580a035f36073224418e2493264a9bf801c77b047f60edf7f0b7289de484c  field/queue/inputs.json
55e737d1ef320105d49671e3fcca208a674a7a4533aa23d21ffbfd3490f71d37  field/queue/key.json
8c2a86cc0f0bb4e09111aa42426f8e8386b859b88ec50adfb0519d3dfd6ed33d  field/queue/PROTOCOL.md
d642caab02b0f110265bfcee17fe60e521127f0c0274e92d58ec1b50be9a4dbd  field/queue/priority.mjs
e902e531a4d2d6b40741c98f5ed3cfc6186f630e19991c6598caa3cc47302a39  field/queue/signals.mjs
f417e4ea330e20be9c4fd2a7deea4f1e71af043b18b41a7adbe8bb032f53e11a  field/queue/ask.mjs
47e2811435076254401b28e433af262b05b1428deb41a069f6c9bbc48ce83e56  field/queue/source.mjs
3e2072df8113db868b556ec24a6a429df8be0af578e9665ef97f42bee9f3e451  field/queue/run.mjs
22ded6331ba32ca731287ee78768ae98ef77c304c4029cb7b548ab00ee9d4e55  field/queue/score.mjs
4093e875ef62587ed32e8e1f3d4c741ba503312b1a495428391e9499b316b44f  field/reconsider.mjs
56c2d91d51d69c15a09deeebcf612d00c0bd55b9f87da4dc749c11cbc5ae9bb3  field/local-router.mjs
b1a601222e11b5190e2a2f5dc5f59543bc662441f6a7149d28e7b508585d3805  field/batch.mjs
d44543b319d961477ea8bbb3fd2e314318d0e1563126f0f24d77bff7c99859e2  spark.mjs
ec266f7834a08766a6be101859475092b193e5a82b2a3e4f0332e2b040d28522  audit.mjs
71875b00760401a46637bc560b37349f35a4e0d3cf4c7868af9e04a5d8a9ad15  records.mjs
f211f43a2f367ec58617ee3d2ef498f2f732f226218bfa7723124194c01b4364  upstream.json
~~~

## Which three notes should I ask about first?

A partner is about to leave. They can answer three questions about a page of twelve timed runs. A confirmed mistake already calls for action. An unresolved note may lose its only witness. The goal is to put the latter near the front. A separate decision must still be made on each run. Order never changes a value, a hold, the fit or a workbook.

### Data and scope

A fresh context of the same AI system wrote 120 new short Chinese notes in ten fictional laboratory lists. It was given the task definition and label mix, with no access to the earlier notes, project, model or output. Each list was asked to contain 2–4 unresolved notes, 2–4 definite incidents and otherwise cleared runs. The writer used a seeded Fisher–Yates shuffle within lists and assigned the IDs afterwards (Mulberry32, 0x43A20C19). Each group of 12 consecutive IDs is one list. The developer knew this design and two digests in advance. Related notes and examples by the same writer cannot establish generalization to real labs. No human ratings or classroom outcomes enter this test.

The target is the label `uncertain` only. It means that a relevant fact is missing, unresolved or cannot be assigned to this run. Any confirmed error on the run is `incident`, even if another doubt remains. Supported normal operation or resolved suspicions are `clear`. The task assumes the numbers are recorded separately. Neutral numeric placeholders support the old parser and never reach the model or enter a fit.

### Method selected on older examples

The original 30 and the previously reported B set of 201 are development data here. We tried four follow-up prompt styles, including a three-action prompt and two binary tasks. The selected one asks whether the process is clear enough to classify, requiring a contiguous quote. This is narrower than asking whether to use a measurement. We tried multiple combinations on B and chose the one combining the old first reading with the Chinese binary question and surface cues. The earlier studies retain their original labels and results.

1. Use all 12 entries in source order. Never inspect a number, expected gravity, answer or another note when calling the model. Run the frozen original Spark request once per note, then the new request once per note. Each quote must be nonempty, copied verbatim and in a well-formed completed reply. A failed copy or invalid response contributes no model points, remains in the list and is reported for human inspection.
2. Report source order, the prior keyword flag, the stronger existing rule-only screening flag (a stated timing offset, lack of a positive span or a conflict), and a task-specific uncertainty rule. The latter gives four points to a doubt phrase, two if the text also contains a resolution, one for no positive or conflict signal, otherwise zero. See the fixed expressions in [signals.mjs](queue/signals.mjs). The binary doubt flag in the raw counts uses at least two points. Report each model question alone as well.
3. The combined ordering adds four points for a supported first-pass `uncertain` and three for a supported follow-up `待问` to the uncertainty rule. Larger scores go first. All methods, including the two binary model baselines, break ties by original row position. Scores are priorities, never estimated probabilities. Prompts asking about a particular detail in the UI come from topic templates. Their usefulness is unmeasured.
4. Use identical official 1.7B weights, quantization, settings, runtime, host and request order for two fresh serial captures. Before running, record raw file digests of the policy, inputs and answer file. Do not parse the answer key, inspect the unseen texts, select retries or adjust the method until both captures and their outputs have been sealed. The first run is primary. The local file checks do not prove identity or wall-clock priority.
5. Primary measure is how many reference uncertainties occur in the first three slots across ten lists. All 120 notes stay in the denominator for analysis. Report missed questions, slots spent on other rows, coverage at every budget 1–12, batch wins/ties/losses and the expected hits if ties at the cutoff were broken uniformly at random. In a tied group with U targets in N rows and K slots left, add K × U / N to the targets strictly above the tie. Also report raw question flags, invalid citations, first three-way accuracy, latency and run-to-run changes in request hashes, finishes, replies and order.
6. **Success requires all four checks.** At 30 available slots, retrieve at least five more target notes than source order and at least one more than the task-specific rule. The expected hit count under random tie breaking must also be at least as high as that rule (three decimals). All rows must be retained. Publish failures as well as gains. Do not infer that this outperforms every baseline or that people will save time. The ranking remains optional even if it passes.

After installation per [RUN.md](../RUN.md), replay the locked files with `node field/queue/replay.mjs`. For fresh local inference use `node field/queue/run.mjs queue-run` with verified weights and Harness, then `node field/queue/replay.mjs queue-run`. Both calls per note use the same Spark checkpoint. A second question is an extra cost, not an independent reviewer.
