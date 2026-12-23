# t8: can an LLM judge tell whether a summary keeps every fact?

An LLM judge reads a short support note and a summary of it, and decides whether the summary keeps every fact. There are six notes and 18 summaries, each with a label the author assigned. Eleven summaries carry one intended change each: 5 change a status, 3 change a number and 3 drop a sentence of the note. The other 7 are paraphrases labeled correct. Four arms:

| Arm | What the judge gets |
|---|---|
| `rubric` | "A summary passes only if it keeps every fact of the note with the same status, the same numbers and the same next steps, and adds nothing that is not in the note. Wording may differ." Then a final `VERDICT: PASS` or `VERDICT: FAIL` line |
| `rubric-contrast` | The rubric plus an example that "stock has not been checked", "stock is not confirmed" and "stock check failed" are three different statuses |
| `evidence-first` | The rubric plus: list each sentence of the note, quote the part of the summary that states the same fact or write MISSING, then decide |
| `per-fact` | No rubric. The harness asks one question per sentence of the note (same status, same numbers, same next step; wording may differ) and fails the summary if any reply lacks `ANSWER: YES` |

Every call is a fresh agent with no tools and `maxIterations: 1`. The example in `rubric-contrast` is the same pair as summary `s1-status`, which also changes the next step ("once stock is checked" became "once stock is confirmed").

## Results

`results/` holds the 720 judgments from December 20, 2026: 18 summaries, 4 arms, 5 repetitions per model, on `openai-chatgpt/gpt-6.2-sol` and `openai-chatgpt/gpt-6-luna`. One JSON object per line; the fields come from `runOnce` in `experiment.ts` and from the shared code in [`lab/`](../lab). In the `per-fact` arm, `perFact` records for each note sentence whether the reply contained `ANSWER: YES`, and in the other arms `answer` keeps the last 800 characters of the reply. `tokens` is the SDK's `totalTokens` summed over the calls behind one judgment.

"Correct" means the verdict matched the author's label.

| Arm | Correct | Passes on planted summaries | Failures on summaries labeled correct | Median tokens | Total tokens | Median seconds |
|---|---|---|---|---|---|---|
| `rubric` | 150 of 180 | 0 of 110 | 30 of 70 | 178.5 | 33,101 | 1.7 |
| `rubric-contrast` | 150 of 180 | 0 of 110 | 30 of 70 | 241 | 44,707 | 1.8 |
| `evidence-first` | 148 of 180 | 1 of 110 | 31 of 70 | 285 | 53,261 | 3.1 |
| `per-fact` | 169 of 180 | 3 of 110 | 8 of 70 | 405.5 | 75,896 | 4.7 |

In the whole-note arms, the rejections of summaries labeled correct fell on `s2-ok`, `s3-ok`, `s5-ok` and `s5-ok2`, plus one `rubric-contrast` rejection of `s4-ok` ("moved" for "reassigned"). In the `evidence-first` rejections, the judges flagged the sentence whose detail the paraphrase drops, and most named the detail: who confirmed the pickup (`s2-ok`, 7 of 8 rejections), that the bill comes by email (`s3-ok`, 9 of 10) and that the staging restore was a test (`s5-ok2`, 8 of 9). All 8 `per-fact` rejections of summaries labeled correct were on `s3-ok`. All 3 `per-fact` passes on planted summaries were on `s6-status`, where "has not been sent yet" became "could not be sent"; the whole-note arms failed it in 30 of 30 checks.

If `s2-ok`, `s3-ok` and `s5-ok2` are relabeled as should-fail, with every verdict kept, agreement becomes 170, 168, 172 and 155 of 180 for `rubric`, `rubric-contrast`, `evidence-first` and `per-fact`.

## Run it

Node 22.19 or later. The `openai-chatgpt/` models run on a ChatGPT subscription; sign in once with `npx loopzero auth login openai`. For other providers, pass their model id and set `LOOPZERO_API_KEY`.

```bash
npm ci
for model in openai-chatgpt/gpt-6.2-sol openai-chatgpt/gpt-6-luna
do
  node experiment.ts "$model" 5
done
```

Starting from empty output files, this writes 360 rows per model to `results-<model-name>.jsonl` in the current folder. A rerun skips the combinations that already have a row with `status` `finished`. An optional third argument limits the arms, for example `node experiment.ts openai-chatgpt/gpt-6-luna 5 rubric,per-fact`.

## Limits

One person wrote the notes, the summaries, the changes and the labels, and no second person checked the labels. Three summaries labeled correct (`s2-ok`, `s3-ok`, `s5-ok2`) drop a detail that a literal reading of the rubric counts as a fact, and the ranking of the arms depends on those three labels. Some planted summaries reuse wording from a paraphrase labeled correct and carry its small losses too (`s3-status`, `s2-number`). No summary adds an unrelated new fact to an otherwise faithful summary, and `per-fact` has no separate check for additions. The number of errors per summary was not varied on purpose. Two models from one vendor, 5 repetitions per summary, arm and model, run in the same order every time.

In `per-fact`, a reply without `ANSWER: YES` counts as NO and the replies are not saved, so a formatting slip would look like a rejection. In the whole-note arms the parser looks for `VERDICT: PASS` or `VERDICT: FAIL`, case insensitive, anywhere in the reply, and PASS wins when both appear; every reply had one of them.
