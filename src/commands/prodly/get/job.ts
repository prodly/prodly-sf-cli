import { Messages } from '@salesforce/core';
import { Flags, SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../../api/client.js';
import { Job } from '../../../api/types.js';
import { controlOrgFlag } from '../../../flags/control-org.js';
import { failedTestLines } from '../../../helpers/failed-tests.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.get.job');

export type ProdlyGetJobResult = Job;

export default class ProdlyGetJob extends SfCommand<ProdlyGetJobResult> {
  public static readonly summary = messages.getMessage('summary');
  public static readonly description = messages.getMessage('description');
  public static readonly examples = messages.getMessages('examples');

  public static readonly flags = {
    'control-org': controlOrgFlag,
    'job-id': Flags.string({
      char: 'i',
      required: true,
      summary: messages.getMessage('flags.job-id.summary'),
    }),
  };

  public async run(): Promise<ProdlyGetJobResult> {
    const { flags } = await this.parse(ProdlyGetJob);

    const job = await api.request<Job>({
      org: flags['control-org'],
      method: 'GET',
      path: `/jobs/${encodeURIComponent(flags['job-id'])}`,
    });

    this.log(messages.getMessage('info.JobStatus', [job.id, job.status]));
    if (job.error) this.log(job.error);
    const { scratchOrgUsername, scratchOrgLoginUrl } = job.result ?? {};
    if (typeof scratchOrgUsername === 'string')
      this.log(messages.getMessage('info.ScratchOrgUsername', [scratchOrgUsername]));
    if (typeof scratchOrgLoginUrl === 'string')
      this.log(messages.getMessage('info.ScratchOrgUrl', [scratchOrgLoginUrl]));
    if (job.deploymentId) this.log(messages.getMessage('info.DeploymentId', [job.deploymentId]));
    if (job.deploymentResultId) this.log(messages.getMessage('info.DeploymentResultId', [job.deploymentResultId]));
    const { status, result, error } = job.deploymentResult ?? {};
    const outcome = [status, result].filter(Boolean).join(' / ');
    if (outcome) this.log(messages.getMessage('info.DeploymentResult', [outcome]));
    if (error && error !== job.error) this.log(error);
    failedTestLines(job.metadata).forEach((line) => this.log(line));
    return job;
  }
}
