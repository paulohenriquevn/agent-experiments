// The conversation with the person: what the agent is doing, and the questions only they can answer.
import { type Interface, createInterface } from 'node:readline/promises'

export class Terminal {
  readonly interactive = process.stdin.isTTY === true
  readonly #lines: Interface = createInterface({ input: process.stdin, output: process.stdout })

  say(text: string): void {
    console.log(text)
  }

  /** Reports one action of the agent. */
  step(text: string): void {
    console.log(`  · ${text}`)
  }

  async ask(prompt: string): Promise<string> {
    return (await this.#lines.question(prompt)).trim()
  }

  /** Only a yes is a yes. When nobody is there to answer, the answer is no. */
  async confirm(question: string): Promise<boolean> {
    console.log(`\n! ${question}`)
    if (this.interactive) return /^y(es)?$/i.test(await this.ask('  y/N '))
    console.log('  Nobody is here to answer, so the answer is no.\n')
    return false
  }

  close(): void {
    this.#lines.close()
  }
}
