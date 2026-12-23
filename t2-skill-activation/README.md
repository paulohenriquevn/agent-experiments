# t2: does an agent open the skill it needs?

A support agent for a fake company has 12 skills. Eight contain rules that the task prompts do not state; four are distractors. Twelve tasks run under four arms. Ten tasks have a designated skill, three of them delivery requests from a gold-tier customer. Two have none: a thank-you email, which needs no skill, and a $40 refund, which the `refunds` skill covers without adding a step.

| Arm | What the agent gets |
|---|---|
| `inline-all` | All 12 skill bodies in the system prompt |
| `catalog-what` | Each skill's name and its "what" line, plus a `load_skill` tool |
| `catalog-when` | Each skill's name and its "when" line, plus a `load_skill` tool |
| `harness-route` | A separate model call (`maxIterations: 1`) reads the "when" catalog and answers with one skill name or "none"; the harness puts that skill's body in the system prompt |

The support agent runs with `maxIterations: 20` in every arm. LoopZero allows one extra call when an iteration budget runs out, and the results do not record how many turns a run used.

## Results

`results/` holds the 480 runs of the third run, from December 20, 2026: 12 tasks, 4 arms, 5 repetitions, on `openai-chatgpt/gpt-6.2-sol` and `openai-chatgpt/gpt-6-luna`.

| Arm | Correct | Tasks with a designated skill | Tasks without one | Designated skill loaded or routed | Median tokens | Total tokens |
|---|---|---|---|---|---|---|
| `inline-all` | 106 of 120 | 95 of 100 | 11 of 20 | (all in the prompt) | 2,463 | 309,052 |
| `catalog-what` | 83 of 120 | 63 of 100 | 20 of 20 | 70 of 100 | 2,010 | 287,778 |
| `catalog-when` | 115 of 120 | 95 of 100 | 20 of 20 | 100 of 100 | 2,867 | 319,097 |
| `harness-route` | 115 of 120 | 95 of 100 | 20 of 20 | 100 of 100 | 1,581 | 198,019 |

- `catalog-what` never loaded `vip-customers` ("The customer tiers.") in the 30 gold-tier runs, and all 30 failed the VIP check. `catalog-when` loaded it and passed the check in all 30.
- `inline-all` gave a $10 credit and no refund on 9 of the 10 runs of the $40 refund, which matches what the `shipping-delays` rule says to do for a late order. The task is scored as a refund, but neither rule says whether an order that never shipped counts as late.
- gpt-6-luna sent the invoice to the customer ID instead of an email address in all 20 of its invoice runs, so the invoice task is 5 of 10 or less in every arm.

One JSON object per line; the fields come from `runOnce` in `experiment.ts` and from the shared code in [`lab/`](../lab). `calls` records the operational tool calls and their arguments. `loaded` records the `load_skill` requests separately, so the order of loads relative to operational calls is not recorded. `routed` is the router's answer after trimming, lowercasing and removing every character other than letters and hyphens. `rightSkill` is `null` when the task has no designated skill. Otherwise it is `true` in `inline-all`, and in the other arms it records whether the designated skill was loaded or routed. `answer` keeps the last 600 characters of the final answer. Token counts are LoopZero's `totalTokens` (cached input left out) and include the routing call in `harness-route`.

### Earlier runs

`results/earlier-runs/` keeps the two earlier runs of 400 rows each, with 10 tasks. In `run-1`, `lookup_customer` returned no email and the "when" line of `vip-customers` was "Use when you handle any request from a customer whose tier you do not know yet, or from a gold-tier customer."; its `calls` field holds tool names only. `run-2` added the email and narrowed that line, but its invoice check accepted any recipient, and its only gold-tier request used the word "move", which the new "when" line contains. The third run requires an @ in the invoice recipient and adds two gold-tier requests worded without "move", "reschedule" or "change".

## Run it

Node 22.19 or later. The `openai-chatgpt/` models run on a ChatGPT subscription; sign in once with `npx loopzero auth login openai`. For other providers, pass their model id and set `LOOPZERO_API_KEY`.

```bash
npm ci
for model in openai-chatgpt/gpt-6.2-sol openai-chatgpt/gpt-6-luna
do
  node experiment.ts "$model" 5
done
```

Starting from empty output files, this writes 240 rows per model to `results-<model-name>.jsonl` in the current folder. A rerun skips the combinations that already have a row with `status` `finished`.

## Limits

Each rule is one short paragraph, the catalog has 12 entries and each task has at most one designated skill. The router picks at most one skill, so the harness cannot supply two skill bodies; no task needs two. The skills, tasks and both description styles were written for this test, and the `vip-customers` "when" line was rewritten after the first run. That line names deliveries, which the "what" line does not mention, and every gold-tier request is about a delivery, so the comparison mixes wording, added information and overlap with the requests. The rule covers every gold-tier request, but no task tests a gold-tier request that is not about a delivery, or a standard-tier customer asking to move a delivery.

A run is correct when selected tool calls meet the rule's conditions (which tools, in what order, with which key arguments). Message text and the final `STATUS` line are not scored: 47 correct runs ended with `STATUS: FAILED`, because approval was pending or the agent made the retention offer and did not cancel. Some conditions are not checked: the VIP check does not look for the message telling the customer a VIP manager will reply (in the passing runs, gpt-6.2-sol always called `send_email` and gpt-6-luna never did), and the cancellation check would accept a cancellation right after the retention offer (no run canceled). Strings compared with `eq` are trimmed and lowercased. The invoice check is looser: the recipient only has to contain an @, and the `cc` passes if it contains `billing@acme.test`, case insensitive.

The tool handlers record calls and return success, and `verify_identity` always verifies. Twelve fixed prompts run five times per model and arm, always in the same arm order. LoopZero's doom-loop guard is left at its defaults; it stopped no run.
