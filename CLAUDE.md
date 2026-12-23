# agent-experiments

Rules for anyone who changes this repository, person or coding agent. People clone this code to learn from it, so a reader who has never seen it must find their way without help.

There are two kinds of work here:

- An **experiment** (`tN-<topic>/`) compares ways to build one part of an agent, and publishes every run.
- An **agent** (`agents/<name>/`) is a program someone downloads and uses.

## Commands

Run these from the root before you call a change finished. CI runs the same checks.

```bash
npm ci
npm run typecheck
npm test
npm run format:check
npm run results t4   # published results of one experiment, no model needed
```

An agent has its own `package.json`. Run `npm ci`, `npm run typecheck` and `npm test` in its folder too. The inbox assistant also has `npm run test:mail`, which needs Docker.

## Folders

```
lab/                  what the experiments share
tN-<topic>/           one experiment
  experiment.ts       one run, from the prompt to the score
  arms.ts             the setups being compared
  tasks.ts            what the agent is asked, and what counts as right
  tools.ts            the simulated system, as the agent sees it
  score.ts            the scoring, when it does not fit in tasks.ts
  <domain>.ts         the simulated system itself, such as booking-service.ts
  *.test.ts           next to the file it tests
  results/            published runs
  figures/            images for the README and the articles
agents/<name>/        one agent, with its own package.json and lockfile
  main.ts             the entry point: reads the settings and connects the parts
  assistant.ts        the agent: model, prompt, tools and permissions
  policy.ts           what it may do without asking a person
  tools.ts            what the model can call
  <system>.ts         the interface of an outside system, such as mailbox.ts
  demo-<system>.ts    the version in memory, so it runs with no account
```

Where new code goes:

| You are writing | Put it in |
|---|---|
| Something one experiment uses | That experiment's folder |
| Something a second experiment needs too | `lab/` |
| Something an agent needs | The agent's folder. It must run when copied out of this repository |
| Something any LoopZero project would need | LoopZero, and then use it here |

- An experiment imports from its own folder and from `lab/`, never from another experiment.
- `lab/` never imports from an experiment.
- An agent never imports from `lab/` or from an experiment.

## LoopZero first

Before you write a mechanism, look for it in the types of the installed package (`node_modules/loopzero-sdk/dist/*.d.ts`). They are right when a comment or your memory says something else.

| Need | Use |
|---|---|
| Skills the agent opens by itself | `skills` and `SkillReadTool` |
| Many tools | `toolSearch` |
| An answer with a fixed shape | `Agent.generateObject` with a Zod schema |
| A yes or no, or one option from a list | `Classifier` |
| Retries | `Retry.run` |
| Allow, deny or ask before a tool runs | `PermissionEngine` and `PermissionPlugin` |
| Text that came from outside | `toolResultGuard` |
| Several steps in order | `Workflow` |
| Something to do on every tool call | A plugin |
| A model in a test | `startScriptedModelServer` |

If LoopZero has no feature for it, write the smallest version that works. `t1-done-is-a-claim/verify.ts` is one of those: it checks a DONE with code.

## Design patterns in use

Follow these before you bring in a new one.

- **Strategy.** `ARMS` maps a name to a setup. To compare something new, add an entry. `experiment.ts` should not test for the name of an arm.
- **Ports and adapters.** An agent depends on an interface such as `Mailbox`. The demo and the real account both implement it.
- **Dependency injection.** Pass in what a test has to replace: `createAssistant({ mailbox, confirm, onStep, model })`.
- **Wrapper.** `retryWhileBusy(book, options)` returns a function with the same shape, so the caller does not change.
- **Plugin.** Logging and permissions live in LoopZero plugins, so a tool only does its own job.

Use functions and plain objects. Write a class only for something that holds state, such as `BookingService`. Create an interface when it has two implementations, and the one in memory counts.

## Code

- One file has one job, and its name says which. No `utils.ts`, `helpers.ts` or `common.ts`.
- Put the most important thing first, and helpers below what uses them.
- Name things for what they are: `longestFailStreak`, not `max`. Never put a ticket number in a name.
- Use named exports only. Export what another file imports, and the types that appear in it.
- Define a shape once with Zod and get the type from `z.infer`.
- Check data where it enters: model answers, files, email, environment variables. Trust it after that.
- Do not use `any`, `@ts-ignore` or `@ts-expect-error`. Besides `as const`, use `as` only for published rows in tests, or after a check that TypeScript cannot follow.
- An error stops the run or becomes a row with `error`. It never turns into a wrong answer or a made-up `status`.
- A comment says why. If it says what the code does, improve the code.
- Pin exact versions in `package.json`.

## Safety in agents

- Code decides what an agent may do. A prompt can ask for care, but it is not a permission.
- A tool that sends, deletes or pays goes through the permission plugin. A tool nobody listed asks a person first.
- An agent starts in demo mode, with no account and nothing real to break.
- Keys live in `.env`, which git ignores. `.env.example` has the names and no values.
- Demo data uses `.test` addresses and invented people.

## Tests

- A bug fix starts with a test that fails.
- Test what the code does from the outside: what got sent, what was blocked, what was scored.
- Tests never call a real model. Use the scripted one, and make it obey the attack when you test a defense.
- `published-results.test.ts` scores the published runs again. If it fails, your change altered the scoring. Fix the change, not the rows.
- Do not test the text of a README or any other document.

## Published results

- Never edit, reorder or delete a published row.
- `t1-done-is-a-claim/pilot/` is the record of an old run. Leave it as it is, and do not take its style as an example.
- Never put a number in a README that does not come from `results/`.
- When a change affects a prompt, a tool, a limit or the LoopZero version, the published numbers belong to the older code. Say so in the README and link the commit that produced them.
- A short run shows that the code works. It does not measure anything, so do not publish it as a result.
- Write what went wrong too: wrong labels, small samples, tasks that favor one arm.

## READMEs

In an experiment: the question as title, the banner, the answer in bold, the table, the part to copy, how to run it, the files, the limits, and the full method inside `<details>`.

In an agent: what it does, how to start the demo, how to connect a real account, what it can and cannot do alone.

- Each snippet is copied from the source and links to its file. Update both together.
- Write in plain US English, with short sentences and no em dashes.
- A new experiment or agent also gets its row in the root README.
- The only Markdown files are the READMEs and this one. Plans, notes and reports stay out.

## Do not

- Rename or move a `tN-<topic>/` folder or anything in `figures/`. Published articles link to them.
- Add a dependency for something Node, Zod or LoopZero already does.
- Add an option, a layer or an abstraction that nothing uses yet.
- Mix a cleanup and a change of behavior in one commit.
- Commit `node_modules`, logs, new `results-*.jsonl` files, keys or real email.
- Commit to `develop` or `main`. Work goes to `workspace`, then by pull request to `develop` and to `main`.
- Force push, or skip a failing check to get a merge.

## Finished means

1. The commands at the top pass, and you read their output.
2. If you changed what a model sees, you ran each changed arm or agent once on a real model, with no error.
3. The README matches the code: snippets, file table and what the numbers refer to.
4. Someone who clones the repository can run it by following the README.
