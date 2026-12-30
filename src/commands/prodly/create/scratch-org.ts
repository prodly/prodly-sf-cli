import { Messages } from '@salesforce/core';
import { Flags, SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../../api/client.js';
import { CreateScratchOrgRequest, JobStarted } from '../../../api/types.js';
import { controlOrgFlag, typedControlOrg } from '../../../flags/control-org.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.create.scratch-org');

export type ProdlyCreateScratchOrgResult = JobStarted;

export default class ProdlyCreateScratchOrg extends SfCommand<ProdlyCreateScratchOrgResult> {
  public static readonly summary = messages.getMessage('summary');
  public static readonly description = messages.getMessage('description');
  public static readonly examples = messages.getMessages('examples');

  public static readonly flags = {
    'control-org': controlOrgFlag,
    'change-type-id': Flags.string({
      summary: messages.getMessage('flags.change-type-id.summary'),
      required: true,
    }),
    name: Flags.string({
      char: 'n',
      summary: messages.getMessage('flags.name.summary'),
      required: true,
    }),
    'admin-email': Flags.string({
      summary: messages.getMessage('flags.admin-email.summary'),
      required: true,
    }),
  };

  public async run(): Promise<ProdlyCreateScratchOrgResult> {
    const { flags, raw } = await this.parse(ProdlyCreateScratchOrg);

    const body: CreateScratchOrgRequest = {
      changeTypeId: flags['change-type-id'],
      name: flags.name,
      adminEmail: flags['admin-email'],
    };
    const started = await api.request<JobStarted>({
      org: flags['control-org'],
      method: 'POST',
      path: '/scratch-orgs',
      body,
    });
    this.log(messages.getMessage('info.JobStarted', [started.job.id]));
    this.log(messages.getMessage('info.FollowJob', [typedControlOrg(raw), started.job.id]));
    return started;
  }
}
