import { Messages, Org } from '@salesforce/core';
import { Flags, SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../../api/client.js';
import { JobStarted, ManageInstanceRequest, OrgType } from '../../../api/types.js';
import { controlOrgFlag, typedControlOrg } from '../../../flags/control-org.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.manage.instance');

export type ProdlyManageInstanceResult = JobStarted;

const orgTypeOf = async (org: Org): Promise<OrgType> => {
  if (await org.determineIfScratch()) return 'Scratch Org';
  return (await org.determineIfSandbox()) ? 'Sandbox' : 'Production';
};

export default class ProdlyManageInstance extends SfCommand<ProdlyManageInstanceResult> {
  public static readonly summary = messages.getMessage('summary');
  public static readonly description = messages.getMessage('description');
  public static readonly examples = messages.getMessages('examples');

  public static readonly flags = {
    'control-org': controlOrgFlag,
    'target-org': Flags.requiredOrg({
      summary: messages.getMessage('flags.target-org.summary'),
    }),
    label: Flags.string({
      summary: messages.getMessage('flags.label.summary'),
      required: true,
    }),
    // The key prefix of Prodly's custom objects differs between orgs, so the flag can't check it with startsWith.
    // eslint-disable-next-line sf-plugin/id-flag-suggestions
    'connection-id': Flags.salesforceId({
      char: undefined,
      summary: messages.getMessage('flags.connection-id.summary'),
      length: 'both',
    }),
  };

  public async run(): Promise<ProdlyManageInstanceResult> {
    const { flags, raw } = await this.parse(ProdlyManageInstance);
    const org = flags['target-org'];
    const orgId = org.getOrgId();
    const label = flags.label;
    const connectionId = flags['connection-id'];

    const body: ManageInstanceRequest = connectionId
      ? { orgId, label, connectionId }
      : {
          orgId,
          label,
          instanceUrl: org.getField<string>(Org.Fields.INSTANCE_URL),
          username: org.getUsername() ?? '',
          orgType: await orgTypeOf(org),
        };

    const started = await api.request<JobStarted>({
      org: flags['control-org'],
      method: 'POST',
      path: '/instances',
      body,
    });
    this.log(messages.getMessage('info.JobStarted', [started.job.id]));
    const controlOrg = typedControlOrg(raw);
    this.log(messages.getMessage('info.FollowJob', [controlOrg, started.job.id, controlOrg]));
    return started;
  }
}
