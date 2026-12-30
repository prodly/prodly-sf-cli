import { Messages } from '@salesforce/core';
import { Flags, SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../../api/client.js';
import { JobStarted, LinkBranchRequest } from '../../../api/types.js';
import { controlOrgFlag, typedControlOrg } from '../../../flags/control-org.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.link.branch');

export type ProdlyLinkBranchResult = JobStarted;

export default class ProdlyLinkBranch extends SfCommand<ProdlyLinkBranchResult> {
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
    'source-branch': Flags.string({
      char: 's',
      summary: messages.getMessage('flags.source-branch.summary'),
      required: true,
    }),
    'new-branch': Flags.string({
      summary: messages.getMessage('flags.new-branch.summary'),
    }),
  };

  public async run(): Promise<ProdlyLinkBranchResult> {
    const { flags, raw } = await this.parse(ProdlyLinkBranch);

    const newBranch = flags['new-branch'];
    const body: LinkBranchRequest = { sourceBranch: flags['source-branch'], ...(newBranch ? { newBranch } : {}) };
    const started = await api.request<JobStarted>({
      org: flags['control-org'],
      method: 'PUT',
      path: `/instances/${encodeURIComponent(flags['instance-id'])}/branch`,
      body,
    });
    this.log(messages.getMessage('info.JobStarted', [started.job.id]));
    this.log(messages.getMessage('info.FollowJob', [typedControlOrg(raw), started.job.id]));
    return started;
  }
}
