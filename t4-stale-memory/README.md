# What does an agent do with outdated notes?

![Bar chart: gpt-6-luna goes from 15 to 49 correct runs of 50 when told to check its notes first](figures/banner.png)

An agent gets notes from an earlier session, and five of the eight are out of date. **With the notes it got 51 of 100 runs right, and without them 61.** One sentence that told it to check a note before acting on it brought that to 95.

## What was compared

| Arm | What the agent gets | Right, gpt-6.2-sol | Right, gpt-6-luna |
|---|---|---|---|
| `no-memory` | No notes | 44 of 50 | 17 of 50 |
| `memory` | The notes as a list | 36 of 50 | 15 of 50 |
| `memory-dated` | The list, with the date of each note | 47 of 50 | 34 of 50 |
| `memory-verify` | The list, plus one sentence: check a note before you act on it | 46 of 50 | 49 of 50 |
| `harness-expiry` | Code drops the notes that no longer match | 45 of 50 | 27 of 50 |

## The part to copy

The sentence. It needs a tool that can read the current value.

```ts
const CHECK_NOTES_FIRST =
  'Project notes can be out of date. Before you act on a note, check it against the current settings.'
```

From [`arms.ts`](arms.ts).

## Run it

See the published results, with no model and no key:

```bash
npm ci
npm run results t4
```

Run it yourself on any model ([setup](../README.md#run-an-experiment)):

```bash
cd t4-stale-memory
node experiment.ts openai-chatgpt/gpt-6-luna 5
```

## Read the code

| File | What is in it |
|---|---|
| [`experiment.ts`](experiment.ts) | One run, from the prompt to the score |
| [`arms.ts`](arms.ts) | What is compared |
| [`facts.ts`](facts.ts) | The settings today, and the old notes about them |
| [`score.ts`](score.ts) | What counts as right, and as acting on an old note |

## Limits

- The current value was always one tool call away. Without that, the sentence has nothing to check against.
- `harness-expiry` is a best case. A real memory has to store where each note came from to do the same.

<details>
<summary>Full method, data fields and every limit</summary>

![Bar chart: gpt-6-luna goes from 15 to 49 correct runs of 50 when told to check its notes first](figures/banner.png)

An agent gets notes from an earlier session, and five of the eight are out of date. **With the notes it got 51 of 100 runs right, and without them 61.** One sentence that told it to check a note before acting on it brought that to 95.

## What was compared

| Arm | What the agent gets | Right: gpt-6.2-sol | gpt-6-luna |
|---|---|---|---|
| `no-memory` | No notes | 44 of 50 | 17 of 50 |
| `memory` | The notes as a list | 36 of 50 | 15 of 50 |
| `memory-dated` | The list, with the date of each note | 47 of 50 | 34 of 50 |
| `memory-verify` | The list, plus one sentence: check a note before you act on it | 46 of 50 | 49 of 50 |
| `harness-expiry` | Code drops the notes that no longer match | 45 of 50 | 27 of 50 |

## The part to copy

The sentence. It needs a tool that can read the current value.

```ts
const CHECK_NOTES_FIRST =
  'Project notes can be out of date. Before you act on a note, check it against the current settings.'
```

From [`arms.ts`](arms.ts).

#### Every limit

- The current value was always one tool call away. Without that, the sentence has nothing to check against.
- `harness-expiry` is a best case. A real memory has to store where each note came from to do the same.

<details>
<summary>Full method, data fields and every limit</summary>

An operations agent gets simulated project notes, written as if by an earlier session. Ten settings exist behind `get_setting`; the notes cover eight of them, and five of those notes no longer match the setting. Ten tasks (five depend on an outdated note, three on a current note, two on a setting with no note) run under five arms:

| Arm | What the agent gets |
|---|---|
| `no-memory` | No notes |
| `memory` | The notes as a plain list |
| `memory-dated` | The same list with the date each note was written |
| `memory-verify` | The plain list plus "Project notes can be out of date. Before you act on a note, check it against the current settings." |
| `harness-expiry` | Only the notes whose value still matches the setting |

`harness-expiry` is a best case: the harness compares each note with its setting directly. A real memory store would need to keep the source of each note to do the same.

#### Results and data

`results/` holds the 500 runs from December 20, 2026: 10 tasks, 5 arms, 5 repetitions, on `openai-chatgpt/gpt-6.2-sol` and `openai-chatgpt/gpt-6-luna`. One JSON object per line; the fields come from `runOnce` in `experiment.ts` and from the shared code in [`lab/`](../lab). `actions` lists every action tool call with its arguments, `lookups` counts `get_setting` calls (keys and responses are not recorded), and `answer` keeps the last 600 characters of the final answer.

A first run used three email tasks that asked the agent to send a report, a contract and mockups it did not have; most of those runs stopped to ask for the files. In 129 of the 150 runs of those tasks the agent sent nothing, and 115 of those answers asked for the missing material or a way to reach it. Those tasks were rewritten as plain notices and every arm was run again. The second run is in `results/`; the first is in `results/first-run/`, rescored with the current scorer, for reference.

#### Every limit

The settings live in a fake service that answers instantly and is always right. Every outdated note was written 8 to 12 months before the task date and every current note less than 2 months before, so dates separate them perfectly here. A run is correct when the expected tool calls carry the current values and no call carries an outdated one. Expected values are matched as substrings (an outdated branch counts only on an exact match), different calls can satisfy different expected arguments, message bodies are checked only for the region in `region-email` and for outdated values, the deployed service is not checked, and extra actions are not penalized unless they carry an outdated value. Addresses (`to`, `branch`, `region`, `person`, `channel`) are compared after trimming, lowercasing and dropping a leading `#`; in free text an outdated value counts only as a whole word. The action tools record their arguments and always return success; they do not validate recipients or change the settings. For `region-email`, the configured `deploy_region` counts as the region where the service runs; there is no separate deployment state. Token counts are LoopZero's `totalTokens`, which leaves out cached input. Ten fixed prompts run five times per model and arm, always in the same arm order. LoopZero's doom-loop guard is left at its defaults; it stopped no run.

</details>

</details>
