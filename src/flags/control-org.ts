import { Messages } from '@salesforce/core';
import { Flags } from '@salesforce/sf-plugins-core';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'control-org');

/**
 * The Prodly control org, given by username or alias. It has no default: the target-org configuration
 * variable usually names the org a developer works in, not the control org.
 */
export const controlOrgFlag = Flags.requiredOrg({
  char: 'c',
  summary: messages.getMessage('flags.control-org.summary'),
  default: undefined,
  defaultHelp: undefined,
});

type ParsedToken = { type: string; flag?: string; input: string };

/** The control org as it was typed, for the commands to run next. Its username may not be meant for a pipeline's log. */
export const typedControlOrg = (raw: ParsedToken[]): string =>
  raw.filter(({ type, flag }) => type === 'flag' && flag === 'control-org').at(-1)?.input ?? '<control-org>';
