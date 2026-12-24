# Second look · protocol 2

## Question and limits

Can we catch unsafe first-pass inclusions without sending every row back for review? The motivating error is S10 in [the original stress set](edge.csv). Its note explicitly reports contact with one object while denying contact with another. A correct count says nothing about contact.

Development included A1, B1, F4, the four recorded stress-set inclusions including S10, seven extra sentences and short variants. A pilot with no examples said “none” on all 42 questions. More focused prompts helped on development examples but still missed S10. This led to a separate local check for competing clauses. The new rules saw the old data during development. Results on those two old sets are regression checks. The additional 48 notes and labels were written after development and before the new run, by the same AI assistant. There is no external annotation or independently timestamped registration.

## Fixed comparisons

Use the original unmodified first-pass classifier on [pairs.csv](pairs.csv). Preserve the two earlier captures. The new rows form 24 adjacent pairs with matching measurements. In each pair one note is clear and one requires review. Eight pairs change contact or apparatus motion, eight change timing, eight change counting. The [key](pairs-key.json) specifies 24 clear, 18 incident, 6 uncertain. It gives one intended axis per pair. The source text is Chinese. All numbers and observations are fictional.

- Save a digest manifest before new calls. Use the same GGUF, Harness, Windows device, runtime, decoding parameters and first-pass prompts as in [protocol 1](PROTOCOL.md). Run in file order with no retries for scoring. Record the visible text, finish reason, usage, request digest and timing. One Chinese note per call. Keep row IDs, measurements, other answers and labels outside the model.
- Limit extra calls to numerically complete proposals with a valid first-pass quote and class clear. Three separate requests ask about mechanical contact, clock operation and counting, in that order. Each receives the full note. A returned flag, doubt or invalid response holds the row. Require an exact, nonblank excerpt for flag and doubt. For none, allow either an empty quote or a copied excerpt. No model call can release a previously held row. The three calls share one checkpoint and may share the same mistake.
- Independently split the same source note on punctuation. A literal [clause check](questions.mjs) looks for a possible fault and a separate reassuring or negative clause. It skips a short list of prior, other-group and setup cues, and screens for nearby negation. Show both excerpts. It cannot establish whether the fault happened. It can still flag resolved events or miss an unfamiliar phrase. It never reads a row ID, label or model answer.
- Compare numbers, the original keyword list, the original workflow, the original workflow plus clauses alone, plus the three questions alone, and plus both. All use the same numeric and review labels. Apply the last three only to first-pass proposals. No manual choice in scoring. Report all misses, unnecessary holds, invalid checks and total review load separately for each set. Keep original three-way classification scores separate from the binary review decisions.
- Report exact first-pass labels, exact label pairs, and pairs with both review decisions correct before and after both checks. For each axis report how many problem rows reached the second pass, how many that same question directly flagged (flag or doubt), how many the combination caught, and new holds of usable rows. If no such cases arrive there is no evidence for the question on that category. Do not treat unasked questions as successes.

## Target and action

S10 must be held for the competing source clauses. On the 48 new rows, target **zero remaining false passes and at most two additional unnecessary holds** for the combination relative to the original workflow. Also report whether the extra calls caught anything the local rule missed. Keep a failed target visible. An empty change is not evidence of improvement. Report all three datasets separately.

The second look can withhold a proposal. Only a person can explicitly include it again. Invalid or missing numbers stay blocked. Before removing the apparatus, check the gap based on explicit inclusions separately from the provisional plan.
