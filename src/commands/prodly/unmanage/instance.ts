import { Messages, SfError } from '@salesforce/core';
import { Flags, SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../../api/client.js';
import { controlOrgFlag, typedControlOrg } from '../../../flags/control-org.js';
import { terminal } from '../../../helpers/terminal.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.unmanage.instance');

export type ProdlyUnmanageInstanceResult = {
  instanceId: string;
  /** False when the ID typed at the prompt didn't match and nothing was unmanaged. */
  unmanaged: boolean;
};

export default class ProdlyUnmanageInstance extends SfCommand<ProdlyUnmanageInstanceResult> {
  public static readonly summary = messages.getMessage('summary');
  public static readonly description = messages.getMessage('description');
  public static readonly examples = messages.getMessages('examples');

  public static readonly flags = {
    'control-org': controlOrgFlag,
    'instance-id': Flags.string({
      char: 'i',
      summary: messages.getMessage('flags.instance-id.summary'),
      required: true,
    }),
    'no-prompt': Flags.boolean({
      summary: messages.getMessage('flags.no-prompt.summary'),
    }),
  };

  public async run(): Promise<ProdlyUnmanageInstanceResult> {
    const { flags, raw } = await this.parse(ProdlyUnmanageInstance);
    const instanceId = flags['instance-id'];

    if (!flags['no-prompt']) {
      if (this.jsonEnabled() || !terminal.isInteractive()) {
        throw new SfError(
          messages.getMessage('error.ConfirmationNeeded'),
          'ConfirmationNeeded',
          messages.getMessages('error.ConfirmationNeeded.actions', [typedControlOrg(raw), instanceId])
        );
      }
      const answer = await terminal.ask(`${messages.getMessage('prompt.Confirm', [instanceId])} `);
      if (answer.trim() !== instanceId) {
        this.log(messages.getMessage('info.NotConfirmed'));
        return { instanceId, unmanaged: false };
      }
    }

    await api.request<void>({
      org: flags['control-org'],
      method: 'DELETE',
      path: `/instances/${encodeURIComponent(instanceId)}`,
    });
    this.log(messages.getMessage('info.Unmanaged', [instanceId]));
    return { instanceId, unmanaged: true };
  }
}
