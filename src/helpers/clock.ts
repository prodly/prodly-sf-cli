/** Commands wait through clock.sleep so that tests can stub it. */
export const clock = {
  sleep: (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms)),
};
