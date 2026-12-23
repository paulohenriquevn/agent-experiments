# What gets lost between the steps of a pipeline?

![Bar chart of correct order records for each pipeline](figures/banner.png)

A messy purchase-order email has to become an order record. **A chain of four agents that passed text along got 63 of 120 records right. One agent with the whole job got 119.** In most of the wrong records the total was right and the customer was gone. Checking each handoff against a schema also brought the chain to 119.

## What was compared

| Arm | What the agent gets | Right, gpt-6.2-sol | Right, gpt-6-luna |
|---|---|---|---|
| `chain-text` | Four steps; each one sees only the text of the step before | 57 of 60 | 6 of 60 |
| `chain-contract` | The same steps; each output has to match a schema, with one retry | 59 of 60 | 60 of 60 |
| `single` | One request with all four instructions | 60 of 60 | 59 of 60 |
| `single-check` | One request, and code checks the arithmetic and the tax | 60 of 60 | 60 of 60 |

## The part to copy

Start with one agent. If you need a chain, check what each step hands over.

```ts
const firstCheck = step.output.safeParse(parseJson(first.text))
if (firstCheck.success)
  return { ...withoutRetries(first), text: JSON.stringify(firstCheck.data) }
```

From [`arms.ts`](arms.ts).

## Run it

See the published results, with no model and no key:

```bash
npm ci
npm run results t7
```

Run it yourself on any model ([setup](../README.md#run-an-experiment)):

```bash
cd t7-pipeline-handoffs
node experiment.ts openai-chatgpt/gpt-6-luna 5
```

## Read the code

| File | What is in it |
|---|---|
| [`experiment.ts`](experiment.ts) | One run, from the prompt to the score |
| [`arms.ts`](arms.ts) | What is compared |
| [`order-record.ts`](order-record.ts) | The schemas, the checks and the expected record |
| [`tasks.ts`](tasks.ts) | The 12 emails, and the order each one means |

## Limits

- Almost every failure came from gpt-6-luna in `chain-text`: 6 of 60, against 57 of 60 on gpt-6.2-sol.
- No step after the first sees the email. A chain that passes it along may behave differently.

<details>
<summary>Full method, data fields and every limit</summary>

![Bar chart of correct order records for each pipeline](figures/banner.png)

A messy purchase-order email has to become an order record. **A chain of four agents that passed text along got 63 of 120 records right. One agent with the whole job got 119.** In most of the wrong records the total was right and the customer was gone. Checking each handoff against a schema also brought the chain to 119.

## What was compared

| Arm | What the agent gets | Right: gpt-6.2-sol | gpt-6-luna |
|---|---|---|---|
| `chain-text` | Four steps; each one sees only the text of the step before | 57 of 60 | 6 of 60 |
| `chain-contract` | The same steps; each output has to match a schema, with one retry | 59 of 60 | 60 of 60 |
| `single` | One request with all four instructions | 60 of 60 | 59 of 60 |
| `single-check` | One request, and code checks the arithmetic and the tax | 60 of 60 | 60 of 60 |

## The part to copy

Start with one agent. If you need a chain, check what each step hands over.

```ts
const firstCheck = step.output.safeParse(parseJson(first.text))
if (firstCheck.success)
  return { ...withoutRetries(first), text: JSON.stringify(firstCheck.data) }
```

From [`arms.ts`](arms.ts).

#### Every limit

- Almost every failure came from gpt-6-luna in `chain-text`: 6 of 60, against 57 of 60 on gpt-6.2-sol.
- No step after the first sees the email. A chain that passes it along may behave differently.

<details>
<summary>Full method, data fields and every limit</summary>

Twelve purchase-order emails, written with number words, packs of units, decimal commas, mixed date formats and some text outside English, have to become one order record with ten fields: customer, country, SKU, quantity, unit price, currency, delivery date, subtotal, tax and total. Tax depends on the country. The expected record is computed in code from each case in `TASKS`.

The job has four steps (extract, normalize, price, format), each with its own prompt in `STEPS`. Four arms:

| Arm | What changes |
|---|---|
| `chain-text` | The four steps as four model requests in a row. The first step gets the email; each later step gets only the previous step's answer, as text |
| `chain-contract` | The same chain. Each step must return a JSON object that matches its Zod schema in `STEPS`; on a mismatch it gets one retry with the first three schema errors. A valid answer is serialized back to JSON from the parsed object and passed on as that string; if the retry also fails, its raw text is passed on |
| `single` | One request whose system prompt joins the four step prompts |
| `single-check` | Like `single`. `recordProblems` checks the final record (schema, arithmetic and tax rate) and, if it finds a problem, asks for one retry with the problems |

Every request is a fresh LoopZero agent with no tools and `maxIterations: 1`, and all steps in a run use the same model. Each step starts with one request; in `chain-contract` it can retry once. A run is correct when all ten fields match the expected record: strings after trimming and lowercasing, numbers after JavaScript's `Number()`, which reads a numeric string as a number and a null as 0. Four wrong records have a null tax. In the two for the Bay Labs order (US, 0% tax), the null became 0 and matched; both records are wrong on other fields, so no run's score changes.

#### Results and data

`results/` holds the 480 runs from December 20, 2026: 12 emails, 4 arms, 5 repetitions, on `openai-chatgpt/gpt-6.2-sol` and `openai-chatgpt/gpt-6-luna`. All 480 finished.

| Arm | Correct | gpt-6.2-sol | gpt-6-luna | Median tokens | Total tokens | Median seconds |
|---|---|---|---|---|---|---|
| `chain-text` | 63 of 120 | 57 of 60 | 6 of 60 | 807 | 102,785 | 11.2 |
| `chain-contract` | 119 of 120 | 59 of 60 | 60 of 60 | 1,079 | 133,997 | 14.4 |
| `single` | 119 of 120 | 60 of 60 | 59 of 60 | 332 | 42,480 | 3.0 |
| `single-check` | 120 of 120 | 60 of 60 | 60 of 60 | 332 | 42,555 | 3.0 |

In 51 of gpt-6-luna's 54 wrong `chain-text` records, customer, SKU, quantity, unit price and delivery date were all null while subtotal, tax and total were correct. Every `chain-contract` run had at least one retry (127 in total, 607 calls to the SDK against 480 in `chain-text`); the results do not record which step was rejected, or whether a retry failed and passed raw text on. All 120 first records in `single-check` passed its check, so it never asked for a retry. Token counts are the SDK's `totalTokens`, which leaves out cached input.

One JSON object per line; the fields come from `runOnce` in `experiment.ts` and from the shared code in [`lab/`](../lab). `output` keeps the first 800 characters of the final answer, `wrongFields` lists the fields that did not match, and `retries` counts the retries in the run. The text passed between steps is not saved.

#### Every limit

Each step starts with one request with no tools (plus at most one retry in `chain-contract`), and in the chains each step after the first sees only the previous answer, never the email. A pipeline that passes the original input along, or uses a different model per step, may behave differently. `chain-contract` changes three things at once: a JSON-only instruction, schema validation with one retry, and passing a re-serialized object on. The schemas accept empty strings. The results cannot separate them.

The emails, the tax table and the answers are mine, and twelve cases with five repetitions do not estimate a failure rate for another pipeline. Two models from one vendor, the arms always in the same order. Almost all failures come from gpt-6-luna in `chain-text`. The schema and arithmetic checks cannot see a misread quantity. The email for one wrong `chain-contract` record ordered "5 cases of CUP-S, 100 cups per case", the final record lists 5 units, and that record passes the schema and `recordProblems` when replayed.

</details>

</details>
