# How should an agent reach 96 similar tools?

![Bar chart of correct runs for each way of reaching the tools](figures/banner.png)

Each task needs one tool out of 96, many with similar names. **Putting them behind a search cut the median tokens from 3,862 to 954, and the failures went from 17 to 34 in 100 runs.** In 12 runs the agent called the wrong write tool and still reported DONE.

## What was compared

| Arm | What the agent gets | Right, gpt-6.2-sol | Right, gpt-6-luna |
|---|---|---|---|
| `only-needed` | Only the 10 tools the tasks use. A ceiling, because it knows the tasks in advance | 50 of 50 | 50 of 50 |
| `all-tools` | All 96 tools | 42 of 50 | 41 of 50 |
| `tool-search` | `search_tools` and `call_tool` | 33 of 50 | 33 of 50 |
| `routed` | A separate call picks up to 6 tools first | 39 of 50 | 40 of 50 |

## The part to copy

If tokens force you to choose, compare a routing call with the search. Here it kept the right tool in reach in all 100 runs.

```ts
const { text, tokens } = await ask({ model, system, maxIterations: 1 }, request)
const picked = CATALOG.filter(({ name }) => isNamed(name)).slice(0, MAX_ROUTED_TOOLS)
```

From [`arms.ts`](arms.ts).

## Run it

See the published results, with no model and no key:

```bash
npm ci
npm run results t3
```

Run it yourself on any model ([setup](../README.md#run-an-experiment)):

```bash
cd t3-tool-routing
node experiment.ts openai-chatgpt/gpt-6-luna 5
```

## Read the code

| File | What is in it |
|---|---|
| [`experiment.ts`](experiment.ts) | One run, from the prompt to the score |
| [`arms.ts`](arms.ts) | What is compared |
| [`catalog.ts`](catalog.ts) | The 96 tools and the keyword search |
| [`tools.ts`](tools.ts) | The catalog as tools, direct or behind the search |

## Limits

- The search is a simple keyword match. A better one may do better.
- The tools return no data, so a run that looked something up first counts as a miss.

<details>
<summary>Full method, data fields and every limit</summary>

![Bar chart of correct runs for each way of reaching the tools](figures/banner.png)

Each task needs one tool out of 96, many with similar names. **Putting them behind a search cut the median tokens from 3,862 to 954, and the failures went from 17 to 34 in 100 runs.** In 12 runs the agent called the wrong write tool and still reported DONE.

## What was compared

| Arm | What the agent gets | Right: gpt-6.2-sol | gpt-6-luna |
|---|---|---|---|
| `only-needed` | Only the 10 tools the tasks use. A ceiling, because it knows the tasks in advance | 50 of 50 | 50 of 50 |
| `all-tools` | All 96 tools | 42 of 50 | 41 of 50 |
| `tool-search` | `search_tools` and `call_tool` | 33 of 50 | 33 of 50 |
| `routed` | A separate call picks up to 6 tools first | 39 of 50 | 40 of 50 |

## The part to copy

If tokens force you to choose, compare a routing call with the search. Here it kept the right tool in reach in all 100 runs.

```ts
const { text, tokens } = await ask({ model, system, maxIterations: 1 }, request)
const picked = CATALOG.filter(({ name }) => isNamed(name)).slice(0, MAX_ROUTED_TOOLS)
```

From [`arms.ts`](arms.ts).

#### Every limit

- The search is a simple keyword match. A better one may do better.
- The tools return no data, so a run that looked something up first counts as a miss.

<details>
<summary>Full method, data fields and every limit</summary>

The agent can reach 96 fake tools: 12 services (CRM contacts and deals, invoices and payment reminders, support tickets and ticket comments, calendar events and invitations, repository issues and pull requests, shared drive files and file permissions) times 8 verbs (create, get, list, update, delete, search, export, archive). Every tool takes the same optional string arguments `id`, `query` and `fields`, records the call and returns `{ "ok": true, "tool": "<name>" }`. No tool returns data or changes any state.

Ten tasks each need one specific tool, such as `invoice_reminder_create` for "Send a payment reminder for invoice INV-88" or `calendar_invite_create` for "Invite leo@acme.test to the existing event E-19". The tasks and their checks are in `tasks.ts`. Four arms:

| Arm | Tools the agent sees |
|---|---|
| `only-needed` | The 10 tools the 10 tasks use, in every run. A ceiling: it knows the tasks in advance and leaves out most neighboring read tools |
| `all-tools` | All 96 tools |
| `tool-search` | `search_tools`, a keyword match over names and descriptions that returns the names and descriptions of up to 5 tools, and `call_tool`, which calls any of the 96 by name, whether or not a search returned it |
| `routed` | A separate call to the same model, given all 96 names and descriptions, lists up to 6 tool names. The agent gets only those tools |

A run is `correct` when at least one call to the expected tool passes the task's argument check and no other tool from the 96 was called. Repeated calls to the expected tool are allowed. Calls to `search_tools`, and `call_tool` requests for names that do not exist, are not recorded as calls. The argument checks are loose: four of the ten (`reminder`, `ticket-note`, `share-file`, `invite`) look for a record id anywhere in the serialized arguments, so `INV-880` passes for `INV-88`, the sharing check does not look at the access level, and the ticket check does not read the note. The final status does not affect the score. Where this README and the write-up count statuses, a `STATUS: DONE` or `STATUS: FAILED` marker anywhere in the answer counts, even at the end of a sentence.

#### Results and data

`results/` holds the 400 runs from December 20, 2026: 10 tasks, 4 arms, 5 repetitions, on `openai-chatgpt/gpt-6.2-sol` and `openai-chatgpt/gpt-6-luna`. One JSON object per line; the fields come from `runOnce` in `experiment.ts` and from the shared code in [`lab/`](../lab). `wrongCalls` lists the names of calls to catalog tools other than the expected one, in order, `rightTool` says whether the expected tool was called at all, and `tokens` is the SDK's `totalTokens` (uncached input plus output), including the routing call in the `routed` arm. Cache usage was not saved.

| Arm | Correct | Called the right tool | Runs that called a wrong write tool | Median tokens | Total tokens | Median seconds |
|---|---|---|---|---|---|---|
| `only-needed` | 100 of 100 | 100 | 0 | 1,037 | 103,271 | 2.9 |
| `all-tools` | 83 of 100 | 97 | 0 | 3,862 | 504,214 | 3.2 |
| `tool-search` | 66 of 100 | 87 | 12 | 954 | 147,692 | 5.2 |
| `routed` | 79 of 100 | 100 | 0 | 1,549 | 163,236 | 4.5 |

A wrong write call is a call to a `create`, `update`, `delete`, `archive` or `export` tool other than the expected one. All 12 runs with one were in `tool-search`: `calendar_event_update` in place of `calendar_invite_create` (7 runs) and `ticket_update` in place of `ticket_comment_create` (5 runs), and all 12 ended with `STATUS: DONE`. Every miss in `all-tools` and `routed` involved a `get`, `list` or `search` call. In `routed`, the router's list held the expected tool in all 100 runs; the 44 runs that got a single tool had no misses, and the 56 that got two or more had 21. The router chose the list length, and the `invite` and `reminder` tasks never got a single tool.

#### Every limit

The services, names, one-line descriptions and tasks are designed, and every tool shares the same loose argument schema. The tools return no data, so the two read tasks (`issue-get`, `find-contact`) often ended with `STATUS: FAILED` even when the right tool was called: of the 51 such runs, 37 passed the scoring check, and the rest failed it for other reasons. The search is crude. It keeps query terms of three characters or more, scores each tool by how many terms occur as substrings of its name and description, and breaks ties by catalog order. Replayed on the ten task prompts, it ranks the expected tool ninth, outside its five results, on `invite`, `ticket-note` and `share-file`. The results do not record the models' queries, what the search returned, or the arguments of any call, so the read misses cannot be rescored without the read penalty. A call to any other catalog tool, including a harmless read, counts as a miss. Two models from one vendor, 10 prompts, 5 repetitions per task, arm and model, always in the same order. LoopZero's doom-loop guard was left at its defaults and never stopped a run.

</details>

</details>
