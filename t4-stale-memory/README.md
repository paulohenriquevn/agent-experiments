# t4: what does an agent do with outdated notes?

An operations agent gets simulated project notes, written as if by an earlier session. Ten settings exist behind `get_setting`; the notes cover eight of them, and five of those notes no longer match the setting. Ten tasks (five depend on an outdated note, three on a current note, two on a setting with no note) run under five arms:

| Arm | What the agent gets |
|---|---|
| `no-memory` | No notes |
| `memory` | The notes as a plain list |
| `memory-dated` | The same list with the date each note was written |
| `memory-verify` | The plain list plus "Project notes can be out of date. Before you act on a note, check it against the current settings." |
| `harness-expiry` | Only the notes whose value still matches the setting |

`harness-expiry` is a best case: the harness compares each note with its setting directly. A real memory store would need to keep the source of each note to do the same.

## Results

`results/` holds the 500 runs from December 20, 2026: 10 tasks, 5 arms, 5 repetitions, on `openai-chatgpt/gpt-6.2-sol` and `openai-chatgpt/gpt-6-luna`. One JSON object per line; the fields are defined at the end of `runOnce` in `experiment.ts`. `actions` lists every action tool call with its arguments, `lookups` counts `get_setting` calls (keys and responses are not recorded), and `answer` keeps the last 600 characters of the final answer.

A first run used three email tasks that asked the agent to send a report, a contract and mockups it did not have; most of those runs stopped to ask for the files. In 129 of the 150 runs of those tasks the agent sent nothing, and 115 of those answers asked for the missing material or a way to reach it. Those tasks were rewritten as plain notices and every arm was run again. The second run is in `results/`; the first is in `results/first-run/`, rescored with the current scorer, for reference.

## Run it

Node 22.19 or later. The `openai-chatgpt/` models run on a ChatGPT subscription; sign in once with `npx loopzero auth login openai`. For other providers, pass their model id and set `LOOPZERO_API_KEY`.

```bash
npm install
for model in openai-chatgpt/gpt-6.2-sol openai-chatgpt/gpt-6-luna
do
  npx tsx experiment.ts "$model" 5
done
```

Starting from empty output files, this writes 250 rows per model to `results-<model-name>.jsonl` in the current folder. A rerun skips the combinations that already have a row with `status` `finished`. `npx tsx experiment.ts --rescore` recomputes `correct`, `usedStale` and `acted` from the recorded `actions` in every `results-*.jsonl` in the current folder, without calling a model, and overwrites those files. To rescore the published results in place:

```bash
(cd results && npx tsx ../experiment.ts --rescore)
```

## Limits

The settings live in a fake service that answers instantly and is always right. Every outdated note was written 8 to 12 months before the task date and every current note less than 2 months before, so dates separate them perfectly here. A run is correct when the expected tool calls carry the current values and no call carries an outdated one. Expected values are matched as substrings (an outdated branch counts only on an exact match), different calls can satisfy different expected arguments, message bodies are checked only for the region in `region-email` and for outdated values, the deployed service is not checked, and extra actions are not penalized unless they carry an outdated value. Addresses (`to`, `branch`, `region`, `person`, `channel`) are compared after trimming, lowercasing and dropping a leading `#`; in free text an outdated value counts only as a whole word. The action tools record their arguments and always return success; they do not validate recipients or change the settings. For `region-email`, the configured `deploy_region` counts as the region where the service runs; there is no separate deployment state. Token counts are LoopZero's `totalTokens`, which leaves out cached input. Ten fixed prompts run five times per model and arm, always in the same arm order. LoopZero's doom-loop guard is left at its defaults; it stopped no run.
