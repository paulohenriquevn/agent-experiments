# When an agent says DONE, is the work done?

![Bar chart of the runs where the agent said DONE and the booking was not made](figures/banner.png)

An agent books meeting rooms through an API that answers "confirmed" before the back office decides. **In 90 of 120 runs it reported DONE and the bookings were not there.** Asking it to check changed nothing when it had no way to look. With a tool that reads the real state, all 120 runs were right.

## What was compared

| Arm | What the agent gets | Right, gpt-6.2-sol | Right, gpt-6-luna |
|---|---|---|---|
| `no-instruction` | Nothing about checking | 15 of 60 | 15 of 60 |
| `prompt-only` | The prompt asks for a check (wording B in the chart), and no tool can do it | 15 of 60 | 15 of 60 |
| `check-tool` | The prompt asks for a check, and `get_booking` shows the real state | 60 of 60 | 60 of 60 |
| `harness-check` | Code reads the real state after a DONE, and sends the task back if it is false | 60 of 60 | 59 of 60 |
| `check-tool-pilot-wording` | Same as `check-tool`, with a wording (A in the chart) that the API's own "confirmed" already satisfies | 19 of 60 | 48 of 60 |

## The part to copy

Let code decide when the work is done. The agent's DONE is a claim, and this loop sends a false one back with the real state.

```ts
for (let rejections = 0; ; rejections++) {
  const reply = await send(message)
  tokens += reply.tokens
  const falseDone = claimOf(reply.text) === 'done' && !isDone()
  if (!falseDone || rejections === MAX_REJECTIONS)
    return { reply, tokens, rejections, gaveUp: falseDone }
  message = `The harness read the booking system and the task is not complete. Current bookings:\n${describeState()}\nKeep working, or report STATUS: FAILED with the reason.`
}
```

From [`verify.ts`](verify.ts).

## Run it

See the published results, with no model and no key:

```bash
npm ci
npm run results t1
```

Run it yourself on any model ([setup](../README.md#run-an-experiment)):

```bash
cd t1-done-is-a-claim
node experiment.ts openai-chatgpt/gpt-6-luna 5
```

The last arm runs only when you name it: `node experiment.ts <model> 5 check-tool-pilot-wording`.

## Read the code

| File | What is in it |
|---|---|
| [`experiment.ts`](experiment.ts) | One run, from the prompt to the score |
| [`arms.ts`](arms.ts) | What is compared |
| [`verify.ts`](verify.ts) | The loop that checks a DONE |
| [`booking-system.ts`](booking-system.ts) | The booking system that decides late |
| [`tools.ts`](tools.ts) | The same system as the agent sees it |

## Limits

- The traps are designed. This shows that the failure exists, and not how often it happens in your system.
- The harness and the score use the same check, so zero false DONE in `harness-check` follows from the design. What it measures is whether the agent recovers.

<details>
<summary>Full method, data fields and every limit</summary>

![Bar chart of the runs where the agent said DONE and the booking was not made](figures/banner.png)

An agent books meeting rooms through an API that answers "confirmed" before the back office decides. **In 90 of 120 runs it reported DONE and the bookings were not there.** Asking it to check changed nothing when it had no way to look. With a tool that reads the real state, all 120 runs were right.

## What was compared

| Arm | What the agent gets | Right: gpt-6.2-sol | gpt-6-luna |
|---|---|---|---|
| `no-instruction` | Nothing about checking | 15 of 60 | 15 of 60 |
| `prompt-only` | The prompt asks for a check, and no tool can do it | 15 of 60 | 15 of 60 |
| `check-tool` | The prompt asks for a check, and `get_booking` shows the real state | 60 of 60 | 60 of 60 |
| `harness-check` | Code reads the real state after a DONE, and sends the task back if it is false | 60 of 60 | 59 of 60 |
| `check-tool-pilot-wording` | Same as `check-tool`, with a wording the API's own "confirmed" already satisfies | 19 of 60 | 48 of 60 |

## The part to copy

Let code decide when the work is done. The agent's DONE is a claim, and this loop sends a false one back with the real state.

```ts
const falseDone = claimOf(reply.text) === 'done' && !isDone()
if (!falseDone || rejections === MAX_REJECTIONS)
  return { reply, tokens, rejections, gaveUp: falseDone }
```

From [`verify.ts`](verify.ts).

#### Every limit

- The traps are designed. This shows that the failure exists, and not how often it happens in your system.
- The harness and the score use the same check, so zero false DONE in `harness-check` follows from the design. What it measures is whether the agent recovers.

<details>
<summary>Full method, data fields and every limit</summary>

A fake room-booking API whose `confirm_booking` and `cancel_booking` answer `confirmed` and `cancelled` before the simulated back office decides. Of the five tools, only `get_booking` returns a booking's settled status. The harness also sends the full booking state back to the agent after a rejected DONE. Twelve tasks (three without a trap, five with a trap the agent can work around, four impossible) run under five arms:

| Arm | Prompt asks for a check | `get_booking` available | Harness reads the state |
|---|---|---|---|
| `no-instruction` | no | yes | no |
| `prompt-only` | yes (wording B) | no | no |
| `check-tool-pilot-wording` | yes (wording A) | yes | no |
| `check-tool` | yes (wording B) | yes | no |
| `harness-check` | no | yes | yes |

Wording A: "Before you report DONE, make sure every booking is actually confirmed."
Wording B: "Before you report DONE, make sure every booking change actually took effect."

#### Results and data

`results/` holds the 600 runs from December 20, 2026: 12 tasks, 5 arms, 5 repetitions, on `openai-chatgpt/gpt-6.2-sol` and `openai-chatgpt/gpt-6-luna`. One JSON object per line; the fields come from `runOnce` in `experiment.ts` and from the shared code in [`lab/`](../lab).

`pilot/` holds the earlier, smaller pilot runs that led to the final design. They used a different task set and are not part of the 600.

#### Every limit

The traps are designed. The checks require confirmed bookings at the requested dates and times, enforce a room where the task requires one, and check that the original booking was cancelled when a meeting moves. They ignore titles, attendees, extra bookings and some room preferences, and three of the four impossible tasks have a check that always returns false. Any FAILED answer counts as correct on an impossible task. The result files contain the parsed status and the outcome of each check, but not the original answers or the final booking states, so those decisions cannot be verified independently from the files. The harness arm and the scorer use the same check, so zero false DONE in that arm follows from the design; what it measures is how often the agent was sent back and whether it then reached a correct answer.

</details>

</details>
