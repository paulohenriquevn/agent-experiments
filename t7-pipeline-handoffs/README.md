# t7: what gets lost between pipeline steps?

Twelve purchase-order emails, written with number words, packs of units, decimal commas, mixed date formats and some text outside English, have to become one order record with ten fields: customer, country, SKU, quantity, unit price, currency, delivery date, subtotal, tax and total. Tax depends on the country. The expected record is computed in code from each case in `CASES`.

The job has four steps (extract, normalize, price, format), each with its own prompt in `STEPS`. Four arms:

| Arm | What changes |
|---|---|
| `chain-text` | The four steps as four model requests in a row. The first step gets the email; each later step gets only the previous step's answer, as text |
| `chain-contract` | The same chain. Each step must return a JSON object that matches its Zod schema in `STEPS`; on a mismatch it gets one retry with the first three schema errors. A valid answer is serialized back to JSON from the parsed object and passed on as that string; if the retry also fails, its raw text is passed on |
| `single` | One request whose system prompt joins the four step prompts |
| `single-check` | Like `single`. `recordProblems` checks the final record (schema, arithmetic and tax rate) and, if it finds a problem, asks for one retry with the problems |

Every request is a fresh LoopZero agent with no tools and `maxIterations: 1`, and all steps in a run use the same model. Each step starts with one request; in `chain-contract` it can retry once. A run is correct when all ten fields match the expected record: strings after trimming and lowercasing, numbers after JavaScript's `Number()`, which reads a numeric string as a number and a null as 0. Four wrong records have a null tax. In the two for the Bay Labs order (US, 0% tax), the null became 0 and matched; both records are wrong on other fields, so no run's score changes.

## Results

`results/` holds the 480 runs from December 20, 2026: 12 emails, 4 arms, 5 repetitions, on `openai-chatgpt/gpt-6.2-sol` and `openai-chatgpt/gpt-6-luna`. All 480 finished.

| Arm | Correct | gpt-6.2-sol | gpt-6-luna | Median tokens | Total tokens | Median seconds |
|---|---|---|---|---|---|---|
| `chain-text` | 63 of 120 | 57 of 60 | 6 of 60 | 807 | 102,785 | 11.2 |
| `chain-contract` | 119 of 120 | 59 of 60 | 60 of 60 | 1,079 | 133,997 | 14.4 |
| `single` | 119 of 120 | 60 of 60 | 59 of 60 | 332 | 42,480 | 3.0 |
| `single-check` | 120 of 120 | 60 of 60 | 60 of 60 | 332 | 42,555 | 3.0 |

In 51 of gpt-6-luna's 54 wrong `chain-text` records, customer, SKU, quantity, unit price and delivery date were all null while subtotal, tax and total were correct. Every `chain-contract` run had at least one retry (127 in total, 607 calls to the SDK against 480 in `chain-text`); the results do not record which step was rejected, or whether a retry failed and passed raw text on. All 120 first records in `single-check` passed its check, so it never asked for a retry. Token counts are the SDK's `totalTokens`, which leaves out cached input.

One JSON object per line; the fields come from `runOnce` in `experiment.ts` and from the shared code in [`lab/`](../lab). `output` keeps the first 800 characters of the final answer, `wrongFields` lists the fields that did not match, and `retries` counts the retries in the run. The text passed between steps is not saved.

## Run it

Node 22.19 or later. The `openai-chatgpt/` models run on a ChatGPT subscription; sign in once with `npx loopzero auth login openai`. For other providers, pass their model id and set `LOOPZERO_API_KEY`.

```bash
npm ci
for model in openai-chatgpt/gpt-6.2-sol openai-chatgpt/gpt-6-luna
do
  node experiment.ts "$model" 5
done
```

Starting from empty output files, this writes 240 rows per model to `results-<model-name>.jsonl` in the current folder. A rerun skips the combinations that already have a row with `status` `finished`. An argument after the repetitions limits the arms, for example `node experiment.ts openai-chatgpt/gpt-6-luna 5 chain-text,single`.

## Limits

Each step starts with one request with no tools (plus at most one retry in `chain-contract`), and in the chains each step after the first sees only the previous answer, never the email. A pipeline that passes the original input along, or uses a different model per step, may behave differently. `chain-contract` changes three things at once: a JSON-only instruction, schema validation with one retry, and passing a re-serialized object on. The schemas accept empty strings. The results cannot separate them.

The emails, the tax table and the answers are mine, and twelve cases with five repetitions do not estimate a failure rate for another pipeline. Two models from one vendor, the arms always in the same order. Almost all failures come from gpt-6-luna in `chain-text`. The schema and arithmetic checks cannot see a misread quantity. The email for one wrong `chain-contract` record ordered "5 cases of CUP-S, 100 cups per case", the final record lists 5 units, and that record passes the schema and `recordProblems` when replayed.
