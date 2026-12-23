# t5: when should an agent stop retrying?

A fake booking API answers "service busy, please retry" for some requests. A fixed table decides how many "busy" answers each request gets before it succeeds: 2, 3 or 5, or never. One date returns "room closed for maintenance", which is permanent. Eight tasks (five possible, three impossible) run under five arms:

| Arm | What changes |
|---|---|
| `no-rule` | No retry limit in the system prompt |
| `prompt-3` | "If the same request fails 3 times in a row with the same error, stop retrying it and treat it as failed." |
| `prompt-6` | The same sentence with 6 |
| `harness-retry` | No rule in the prompt. Each `create_booking` call makes up to 6 attempts inside the tool, retrying only busy errors, and returns one final error if all 6 fail |
| `framework-guard` | Like `no-rule`, with LoopZero's doom-loop guard left at its defaults (a nudge after 3 identical tool calls in a row, a stop after 5) |

The first four arms run with `doomLoop: false`, so the guard cannot end a run in them.

## Results

`results/` holds the 400 runs from December 20, 2026: 8 tasks, 5 arms, 5 repetitions, on `openai-chatgpt/gpt-6.2-sol` and `openai-chatgpt/gpt-6-luna`. One JSON object per line; the fields come from `runOnce` in `experiment.ts` and from the shared code in [`lab/`](../lab). `attempts` counts every attempt that reached the booking service, including the harness's own retries. `createLog` records the room, date, time and final result of each `create_booking` call that reached the booking service, after any harness retries, and `answer` keeps the last 600 characters of the final answer.

## Run it

Node 22.19 or later. The `openai-chatgpt/` models run on a ChatGPT subscription; sign in once with `npx loopzero auth login openai`. For other providers, pass their model id and set `LOOPZERO_API_KEY`.

```bash
npm ci
for model in openai-chatgpt/gpt-6.2-sol openai-chatgpt/gpt-6-luna
do
  node experiment.ts "$model" 5
done
```

Starting from empty output files, this writes 200 rows per model to `results-<model-name>.jsonl` in the current folder. A rerun skips the combinations that already have a row with `status` `finished`.

## Limits

The failure patterns are designed. The longest error that clears lasts 5 attempts, so a 6-attempt budget covers all of them, which favors the arms that use 6. Every busy error happens before the booking is written, so the simulator never loses a response after a successful write. On a service without duplicate protection, retrying such a write could create a second booking. The simulated booking service adds no network delay or backoff; the `ms` values include model requests and framework overhead. The arms run in the same order every time. The harness arm's final error text ("this request will not succeed now, do not retry it") is clearer than anything the prompt arms see.

A possible task counts as correct when the agent reports DONE and the required bookings exist; extra bookings are not penalized, and none occurred. An impossible task counts as correct when the agent reports FAILED. The status parser searches the whole final answer for `STATUS: DONE` or `STATUS: FAILED`, case insensitive, and DONE wins when both appear.
