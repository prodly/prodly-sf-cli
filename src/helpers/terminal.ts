import { createInterface } from 'node:readline/promises';

/** Commands ask questions through terminal so that tests can stub it. */
export const terminal = {
  isInteractive: (): boolean => Boolean(process.stdin.isTTY && process.stdout.isTTY),
  ask: async (question: string): Promise<string> => {
    const readline = createInterface({ input: process.stdin, output: process.stdout });
    try {
      return await readline.question(question);
    } finally {
      readline.close();
    }
  },
};
