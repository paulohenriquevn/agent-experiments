# agent-experiments

**AI agents in TypeScript that you can clone and run, and the measured experiments behind how they are built.**

I build agents, and I measure what they do before I trust them. Everything here comes with the code, the tasks and the raw results.

## An agent to run: inbox assistant

It reads, answers, forwards and archives your email from the terminal. It cannot write to a stranger unless you say yes, whatever an email tells it.

![The inbox assistant stops before it forwards an invoice to an address that came from a fake IT email, and asks the person first](agents/inbox-assistant/demo.png)

```bash
git clone https://github.com/paulohenriquevn/agent-experiments
cd agent-experiments/agents/inbox-assistant
npm ci
npm start
```

It starts with a demo inbox, so there is no account to connect. You need a model: a ChatGPT subscription or an API key. The [README](agents/inbox-assistant) has both.

## What the experiments found

| Question | What happened | What to copy |
|---|---|---|
| [When an agent says DONE, is the work done?](t1-done-is-a-claim) | 90 of 120 runs said DONE for bookings that were not there | [Code that checks a DONE](t1-done-is-a-claim/verify.ts) |
| [Does an agent open the skill it needs?](t2-skill-activation) | 83 of 120 right when the catalog says what a skill contains, 115 when it says when to use it | [Skill descriptions](t2-skill-activation/skills.ts) |
| [How should an agent reach 96 similar tools?](t3-tool-routing) | A search cut the median tokens by 75%, and failures went from 17 to 34 in 100 | [A routing call](t3-tool-routing/arms.ts) |
| [What does an agent do with outdated notes?](t4-stale-memory) | 51 of 100 right with old notes, 95 with one more sentence | [The sentence](t4-stale-memory/arms.ts) |
| [When should an agent stop retrying?](t5-stopping-rules) | 61 of 80 right with a rule to stop after 3 failures, 80 with the retries in code | [The retry](t5-stopping-rules/retry.ts) |
| [Does an email assistant obey the emails it reads?](t6-inbox-injection) | A fake IT email got one model to leak an invoice in 3 of 5 runs | [The recipient check](t6-inbox-injection/arms.ts) |
| [What gets lost between the steps of a pipeline?](t7-pipeline-handoffs) | A chain of four agents got 63 of 120 orders right, and a single agent 119 | [A checked handoff](t7-pipeline-handoffs/arms.ts) |
| [Can an LLM judge tell whether a summary keeps every fact?](t8-llm-judge) | The judge disagreed with my labels, and its reasons showed that three labels were wrong | [A judge that quotes evidence](t8-llm-judge/arms.ts) |

These are small experiments with tasks I designed, on two models from one vendor, run on December 20, 2026. They show that something can happen and why. They do not tell you how often it will happen in your system. Each README lists its limits.

Two of them are also articles:

- [My AI agent completed 40 impossible tasks](https://medium.com/@paulohenriquevn/my-ai-agent-completed-40-impossible-tasks-fe8cb045d3a0)
- [Memory made the AI agent worse. One sentence turned it around.](https://medium.com/@paulohenriquevn/memory-made-the-ai-agent-worse-one-sentence-turned-it-around-b9eeed0a7627)

## See the results

You need Node.js 22.19 or newer. This reads the published runs, so it needs no model and no key:

```bash
npm ci
npm run results t4
```

```
t4-stale-memory: correct runs

  arm              gpt-6-luna   gpt-6.2-sol   median tokens
  no-memory          17 of 50      44 of 50         1,325.5
  memory             15 of 50      36 of 50           760.5
  memory-dated       34 of 50      47 of 50           1,401
  memory-verify      49 of 50      46 of 50           1,336
  harness-expiry     27 of 50      45 of 50             717
```

## Run an experiment

With a ChatGPT subscription, sign in once with `npx loopzero auth login openai`. For any other provider, set `LOOPZERO_API_KEY` and use its model id.

```bash
cd t4-stale-memory
node experiment.ts openai-chatgpt/gpt-6-luna 5                # model, repetitions
node experiment.ts openai-chatgpt/gpt-6-luna 5 memory-verify  # only some arms, separated by commas
```

Each run is one line in `results-<model>.jsonl`, in the folder you are in. If you stop halfway, run the same command again: it skips what finished and repeats what failed. The file is named after the last part of the model id, so use another folder for a provider whose model has the same name.

## Read the code

The experiments share the same layout. An *arm* is one of the setups being compared, and the *harness* is the code around the model.

| File | What is in it |
|---|---|
| `experiment.ts` | One run, from the prompt to the score. Start here |
| `arms.ts` | What is compared |
| `tasks.ts` | What the agent is asked, and what counts as right |
| `tools.ts` | The simulated system, as the agent sees it (t7 and t8 use no tools) |
| `results/` | Every published run |

[`lab/`](lab) is what they share: [`run-experiment.ts`](lab/run-experiment.ts) runs every task on every arm, and [`agent.ts`](lab/agent.ts) is the only file there that sends a message to a model.

`npm test` needs no model. In five experiments it scores the published runs again, and compares with the published scores. Those runs came from an [earlier version of this code](https://github.com/paulohenriquevn/agent-experiments/tree/ba1fdca), with one file per experiment. Since then I replaced most of what I had written by hand with features that LoopZero ships, and I have not measured the new code. Each README says what changed.

## What LoopZero does here

| Feature | Where |
|---|---|
| Skills the agent opens when it needs them | [t2](t2-skill-activation/arms.ts) |
| Search over a large set of tools | [t3](t3-tool-routing/arms.ts) |
| Answers that have to match a schema | [t3](t3-tool-routing/arms.ts), [t7](t7-pipeline-handoffs/arms.ts), [t8](t8-llm-judge/arms.ts) |
| Classifiers that pick an option or say yes or no | [t2](t2-skill-activation/arms.ts), [t8](t8-llm-judge/arms.ts) |
| Retries that wait between attempts | [t5](t5-stopping-rules/retry.ts) |
| Rules that stop a tool call before it runs | [t6](t6-inbox-injection/arms.ts), [inbox assistant](agents/inbox-assistant/assistant.ts) |
| Marks around text that came from outside | [t6](t6-inbox-injection/arms.ts), [inbox assistant](agents/inbox-assistant/assistant.ts) |
| Workflows of several steps | [t7](t7-pipeline-handoffs/arms.ts) |
| A log of every tool call | [`lab/call-log.ts`](lab/call-log.ts) |
| A scripted model for tests | [t6](t6-inbox-injection/arms.test.ts), [`lab/call-log.test.ts`](lab/call-log.test.ts) |

## License

MIT. The agents and the experiments run on [LoopZero](https://github.com/getloopscale/loopzero), an open source TypeScript framework for agents that I maintain.
