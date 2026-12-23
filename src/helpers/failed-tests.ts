import { Messages } from '@salesforce/core';
import { JobMetadata } from '../api/types.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'failed-tests');

/** The API lists at most this many failed tests. */
const MAX_LISTED_FAILED_TESTS = 10;

/** True while Prodly hasn't saved all the failed tests it can list yet. */
export const failedTestsMissing = (metadata: JobMetadata | null): boolean =>
  (metadata?.failedTests?.length ?? 0) < Math.min(metadata?.testsFailed ?? 0, MAX_LISTED_FAILED_TESTS);

/** One line per failed Apex test, then how many more failed; no lines when no test failed. */
export const failedTestLines = (metadata: JobMetadata | null): string[] => {
  const tests = metadata?.failedTests ?? [];
  const testsFailed = Math.max(metadata?.testsFailed ?? 0, tests.length);
  if (!testsFailed) return [];
  if (!tests.length) return [messages.getMessage('info.TestsFailedNotListed', [testsFailed])];

  const lines = [
    messages.getMessage('info.FailedTests'),
    ...tests.map(({ className, methodName, message }) =>
      message
        ? messages.getMessage('info.FailedTest', [className, methodName, message])
        : messages.getMessage('info.FailedTestNoMessage', [className, methodName])
    ),
  ];
  if (testsFailed > tests.length) lines.push(messages.getMessage('info.MoreFailedTests', [testsFailed - tests.length]));
  return lines;
};
