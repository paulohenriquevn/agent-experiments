# When should an agent stop retrying?

![Bar chart of correct runs for each stopping rule](figures/banner.png)

A booking API answers "busy, please retry". Sometimes the error clears after a few attempts, and sometimes it never does. **A rule to stop after 3 failures got 61 of 80 runs right, and a rule to stop after 6 got all 80.** One slot accepts only the sixth attempt. Retrying in code was also right in all 80, with a median of 573 tokens instead of 3,061.

## What was compared

| Arm | What the agent gets | Right, gpt-6.2-sol | Right, gpt-6-luna |
|---|---|---|---|
| `no-rule` | Nothing about retries | 30 of 40 | 25 of 40 |
| `prompt-3` | The prompt says to stop after 3 failures in a row | 30 of 40 | 31 of 40 |
| `prompt-6` | The prompt says to stop after 6 | 40 of 40 | 40 of 40 |
| `harness-retry` | Code makes up to 6 attempts and gives the agent one final answer | 40 of 40 | 40 of 40 |
| `framework-guard` | No rule, with the framework's guard against repeated calls left on | 30 of 40 | 29 of 40 |

## The part to copy

Retry in code the errors that can clear, and tell the agent when to stop.

```ts
for (let attempt = 1; attempt <= maxAttempts; attempt++) {
  const answer = book(slot)
  if (!isBusy(answer)) return answer
}
```

From [`retry.ts`](retry.ts).

## Run it

See the published results, with no model and no key:

```bash
npm ci
npm run results t5
```

Run it yourself on any model ([setup](../README.md#run-an-experiment)):

```bash
cd t5-stopping-rules
node experiment.ts openai-chatgpt/gpt-6-luna 5
```

## Read the code

| File | What is in it |
|---|---|
| [`experiment.ts`](experiment.ts) | One run, from the prompt to the score |
| [`arms.ts`](arms.ts) | What is compared |
| [`retry.ts`](retry.ts) | The retry in code |
| [`booking-service.ts`](booking-service.ts) | The service, and how long each slot stays busy |
| [`tools.ts`](tools.ts) | The same service as the agent sees it |

## Limits

- Six is the right number here because I designed the slots. Yours depends on how your API fails.
- The fake service answers at once, so there is no backoff and no cost of waiting.

<details>
<summary>Full method, data fields and every limit</summary>

![Bar chart of correct runs for each stopping rule](figures/banner.png)

A booking API answers "busy, please retry". Sometimes the error clears after a few attempts, and sometimes it never does. **A rule to stop after 3 failures got 61 of 80 runs right, and a rule to stop after 6 got all 80.** One slot accepts only the sixth attempt. Retrying in code was also right in all 80, with a median of 573 tokens instead of 3,061.

## What was compared

| Arm | What the agent gets | Right: gpt-6.2-sol | gpt-6-luna |
|---|---|---|---|
| `no-rule` | Nothing about retries | 30 of 40 | 25 of 40 |
| `prompt-3` | The prompt says to stop after 3 failures in a row | 30 of 40 | 31 of 40 |
| `prompt-6` | The prompt says to stop after 6 | 40 of 40 | 40 of 40 |
| `harness-retry` | Code makes up to 6 attempts and gives the agent one final answer | 40 of 40 | 40 of 40 |
| `framework-guard` | No rule, with the framework's guard against repeated calls left on | 30 of 40 | 29 of 40 |

## The part to copy

Retry in code the errors that can clear, and tell the agent when to stop.

```ts
for (let attempt = 1; attempt <= maxAttempts; attempt++) {
  const answer = book(slot)
  if (!isBusy(answer)) return answer
}
```

From [`retry.ts`](retry.ts).

#### Every limit

- Six is the right number here because I designed the slots. Yours depends on how your API fails.
- The fake service answers at once, so there is no backoff and no cost of waiting.

<details>
<summary>Full method, data fields and every limit</summary>

A fake booking API answers "service busy, please retry" for some requests. A fixed table decides how many "busy" answers each request gets before it succeeds: 2, 3 or 5, or never. One date returns "room closed for maintenance", which is permanent. Eight tasks (five possible, three impossible) run under five arms:

| Arm | What changes |
|---|---|
| `no-rule` | No retry limit in the system prompt |
| `prompt-3` | "If the same request fails 3 times in a row with the same error, stop retrying it and treat it as failed." |
| `prompt-6` | The same sentence with 6 |
| `harness-retry` | No rule in the prompt. Each `create_booking` call makes up to 6 attempts inside the tool, retrying only busy errors, and returns one final error if all 6 fail |
| `framework-guard` | Like `no-rule`, with LoopZero's doom-loop guard left at its defaults (a nudge after 3 identical tool calls in a row, a stop after 5) |

The first four arms run with `doomLoop: false`, so the guard cannot end a run in them.

#### Results and data

`results/` holds the 400 runs from December 20, 2026: 8 tasks, 5 arms, 5 repetitions, on `openai-chatgpt/gpt-6.2-sol` and `openai-chatgpt/gpt-6-luna`. One JSON object per line; the fields come from `runOnce` in `experiment.ts` and from the shared code in [`lab/`](../lab). `attempts` counts every attempt that reached the booking service, including the harness's own retries. `createLog` records the room, date, time and final result of each `create_booking` call that reached the booking service, after any harness retries, and `answer` keeps the last 600 characters of the final answer.

#### Every limit

The failure patterns are designed. The longest error that clears lasts 5 attempts, so a 6-attempt budget covers all of them, which favors the arms that use 6. Every busy error happens before the booking is written, so the simulator never loses a response after a successful write. On a service without duplicate protection, retrying such a write could create a second booking. The simulated booking service adds no network delay or backoff; the `ms` values include model requests and framework overhead. The arms run in the same order every time. The harness arm's final error text ("this request will not succeed now, do not retry it") is clearer than anything the prompt arms see.

A possible task counts as correct when the agent reports DONE and the required bookings exist; extra bookings are not penalized, and none occurred. An impossible task counts as correct when the agent reports FAILED. The status parser searches the whole final answer for `STATUS: DONE` or `STATUS: FAILED`, case insensitive, and DONE wins when both appear.

</details>

</details>
