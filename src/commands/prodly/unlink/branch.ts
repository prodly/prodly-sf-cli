import { Messages } from '@salesforce/core';
import { Flags, SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../../api/client.js';
import { controlOrgFlag } from '../../../flags/control-org.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.unlink.branch');

export type ProdlyUnlinkBranchResult = {
  instanceId: string;
};

export default class ProdlyUnlinkBranch extends SfCommand<ProdlyUnlinkBranchResult> {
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
  };

  public async run(): Promise<ProdlyUnlinkBranchResult> {
    const { flags } = await this.parse(ProdlyUnlinkBranch);
    const instanceId = flags['instance-id'];

    await api.request<void>({
      org: flags['control-org'],
      method: 'DELETE',
      path: `/instances/${encodeURIComponent(instanceId)}/branch`,
    });
    this.log(messages.getMessage('info.Unlinked', [instanceId]));
    return { instanceId };
  }
}
