// Each flag's type is inferred from its definition: oclif's flag types can't be written out here.
/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { Messages } from '@salesforce/core';
import { Flags } from '@salesforce/sf-plugins-core';
import { TEST_OPTIONS } from '../constants/index.js';

/**
 * The flags that checkout, deploy and checkin share, with the same names, letters, groups and rules. The text comes
 * from each command's own messages, under the plugin guide's keys, because it differs between the commands.
 */
type CommandMessages = Messages<string>;

const text = (messages: CommandMessages, flag: string): { summary: string; description: string } => ({
  summary: messages.getMessage(`flags.${flag}.summary`),
  description: messages.getMessage(`flags.${flag}.description`),
});

export const nameFlag = (messages: CommandMessages) =>
  Flags.string({ char: 'n', summary: messages.getMessage('flags.name.summary'), required: true });

export const branchFlag = (messages: CommandMessages) =>
  Flags.string({ char: 'b', summary: messages.getMessage('flags.branch.summary') });

export const notesFlag = (messages: CommandMessages) =>
  Flags.string({ char: 'z', summary: messages.getMessage('flags.notes.summary') });

export const validationFlag = (messages: CommandMessages) =>
  Flags.boolean({ ...text(messages, 'validation'), exclusive: ['deployment-plan-id'] });

/** Prodly deactivates events only while it deploys data. */
export const deactivateEventsFlag = (messages: CommandMessages) =>
  Flags.boolean({
    char: 'e',
    ...text(messages, 'deactivate-events'),
    helpGroup: 'Data',
    relationships: [{ type: 'some', flags: ['data-set-id', 'deployment-plan-id'] }],
  });

export const dataSetIdFlag = (messages: CommandMessages) =>
  // The key prefix of Prodly's custom objects differs between orgs, so the flag can't check it with startsWith.
  Flags.salesforceId({
    char: undefined,
    length: 'both',
    summary: messages.getMessage('flags.data-set-id.summary'),
    helpGroup: 'Data',
    exclusive: ['deployment-plan-id'],
  });

/** With validation, the command's messages explain why a plan can't be validated. */
export const deploymentPlanIdFlag = (messages: CommandMessages, { validation }: { validation: boolean }) =>
  Flags.salesforceId({
    char: undefined,
    length: 'both',
    ...(validation
      ? text(messages, 'deployment-plan-id')
      : { summary: messages.getMessage('flags.deployment-plan-id.summary') }),
    helpGroup: 'Data',
  });

export const filterFlag = (messages: CommandMessages) =>
  Flags.string({
    char: 'q',
    summary: messages.getMessage('flags.filter.summary'),
    helpGroup: 'Data',
    dependsOn: ['data-set-id'],
  });

export const dataFolderIdFlag = (messages: CommandMessages) =>
  Flags.string({ summary: messages.getMessage('flags.data-folder-id.summary'), helpGroup: 'Data' });

export const metadataFlag = (messages: CommandMessages) =>
  Flags.string({
    char: 'm',
    ...text(messages, 'metadata'),
    helpGroup: 'Metadata',
    multiple: true,
    exclusive: ['manifest'],
  });

export const manifestFlag = (messages: CommandMessages) =>
  Flags.file({ char: 'x', exists: true, ...text(messages, 'manifest'), helpGroup: 'Metadata' });

/** The tests run only for metadata, so --test-level needs one of the command's metadata flags. */
export const testLevelFlag = (messages: CommandMessages, metadataFlags: string[]) =>
  Flags.option({
    char: 'l',
    ...text(messages, 'test-level'),
    helpGroup: 'Metadata',
    relationships: [{ type: 'some', flags: metadataFlags }],
    options: TEST_OPTIONS,
  })();

export const testsFlag = (messages: CommandMessages) =>
  Flags.string({
    char: 't',
    summary: messages.getMessage('flags.tests.summary'),
    helpGroup: 'Metadata',
    dependsOn: ['test-level'],
    multiple: true,
  });

export const metadataRollbackOnFailureFlag = (messages: CommandMessages) =>
  Flags.boolean({
    ...text(messages, 'metadata-rollback-on-failure'),
    helpGroup: 'Metadata',
    default: true,
    allowNo: true,
  });

export const metadataFolderIdFlag = (messages: CommandMessages) =>
  Flags.string({ summary: messages.getMessage('flags.metadata-folder-id.summary'), helpGroup: 'Metadata' });

export const waitFlag = (messages: CommandMessages) => Flags.boolean({ char: 'w', ...text(messages, 'wait') });
