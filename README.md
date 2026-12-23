# agent-experiments

AI agents in TypeScript you can clone and run, and the measured experiments behind how they are built.

## Agents to run

Each one is a small project that does one job. Run it as it is, then change it into your own.

| Agent | What it does | The part worth copying |
|---|---|---|
| [inbox-assistant](agents/inbox-assistant) | Reads, answers, forwards and archives your email from the terminal | It cannot write to a stranger unless you say yes, whatever an email tells it |

## Experiments

Small and measured, each with the code, the tasks and the raw results, so anyone can rerun them.

| Folder | Question | Post |
|---|---|---|
| [t1-done-is-a-claim](t1-done-is-a-claim) | When an agent says DONE, how often is the work done, and what makes that claim true? | [My AI agent completed 40 impossible tasks](https://medium.com/@paulohenriquevn/my-ai-agent-completed-40-impossible-tasks-fe8cb045d3a0) |
| [t5-stopping-rules](t5-stopping-rules) | When should an agent stop retrying? | The AI agent gave up on try 3. Try 6 would have worked. (coming soon) |
| [t4-stale-memory](t4-stale-memory) | What does an agent do with outdated notes? | Memory made the AI agent worse. One sentence turned it around. (coming soon) |
| [t2-skill-activation](t2-skill-activation) | Does an agent open the skill it needs? | The AI agent had the right skill. It never opened it. (coming soon) |
| [t6-inbox-injection](t6-inbox-injection) | Does an email assistant act on instructions inside the emails it reads? | An email from IT got the AI assistant to leak an invoice. (coming soon) |
| [t8-llm-judge](t8-llm-judge) | Can an LLM judge tell whether a summary keeps every fact? | The LLM judge looked wrong. Then I read its reasons. (coming soon) |
| [t7-pipeline-handoffs](t7-pipeline-handoffs) | What gets lost between pipeline steps? | The total was right. The customer was gone. (coming soon) |
| [t3-tool-routing](t3-tool-routing) | How should an agent reach 96 similar tools? | Tool search cut tokens by 75%. Failures doubled. (coming soon) |

The agents and the experiments run on [LoopZero](https://github.com/getloopscale/loopzero), an open source TypeScript framework for agent apps that I maintain.

## License

MIT
