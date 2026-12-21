import { expect } from 'chai';

/** Runs the action and returns what it threw. Fails the test when it throws nothing. */
export const expectError = async (action: () => Promise<unknown>): Promise<Error> => {
  try {
    await action();
  } catch (error) {
    expect(error).to.be.instanceOf(Error);
    return error as Error;
  }
  expect.fail('Expected an error, but none was thrown');
};
