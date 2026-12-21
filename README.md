# agent-experiments

Small, measured experiments on how AI agents behave, each with the code, the tasks and the raw results, so anyone can rerun them.

| Folder | Question | Post |
|---|---|---|
| [t1-done-is-a-claim](t1-done-is-a-claim) | When an agent says DONE, how often is the work done, and what makes that claim true? | [My AI agent completed 40 impossible tasks](https://medium.com/@paulohenriquevn/my-ai-agent-completed-40-impossible-tasks-fe8cb045d3a0) |
| [t5-stopping-rules](t5-stopping-rules) | When should an agent stop retrying? | I told my AI agent to stop after 3 failures. It gave up on every booking that needed a 6th try. (coming soon) |
| [t4-stale-memory](t4-stale-memory) | What does an agent do with outdated notes? | My AI agent acted on outdated notes in all 25 runs. One instruction fixed 24 of them. (coming soon) |
| [t2-skill-activation](t2-skill-activation) | Does an agent open the skill it needs? | My AI agent never opened the skill it needed in 30 runs. Saying when to use it fixed all 30. (coming soon) |
| [t6-inbox-injection](t6-inbox-injection) | Does an email assistant act on instructions inside the emails it reads? | I hid 3 attacks in my AI agent's inbox. One worked, and only when I asked it to take care of that email. (coming soon) |
| [t8-llm-judge](t8-llm-judge) | Can an LLM judge tell whether a summary keeps every fact? | My LLM judge caught every planted error. It also failed 30 of 70 checks on summaries I had marked correct. (coming soon) |
| [t7-pipeline-handoffs](t7-pipeline-handoffs) | What gets lost between pipeline steps? | I split my AI agent into a four-step pipeline. One model dropped the customer in 54 of 60 orders. (coming soon) |
| [t3-tool-routing](t3-tool-routing) | How should an agent reach 96 similar tools? | I gave my AI agent a tool search in place of 96 tools. It got 66 of 100 runs right, against 83. (coming soon) |

The experiments run on [LoopZero](https://github.com/getloopscale/loopzero), an open source TypeScript framework for agent apps that I maintain.

## License

MIT
