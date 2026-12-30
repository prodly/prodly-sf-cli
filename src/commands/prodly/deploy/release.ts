import { Messages } from '@salesforce/core';
import { Flags, SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../../api/client.js';
import { DeployReleaseRequest, ReleaseDeploymentStarted } from '../../../api/types.js';
import { controlOrgFlag } from '../../../flags/control-org.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.deploy.release');

export type ProdlyDeployReleaseResult = ReleaseDeploymentStarted;

export default class ProdlyDeployRelease extends SfCommand<ProdlyDeployReleaseResult> {
  public static readonly summary = messages.getMessage('summary');
  public static readonly description = messages.getMessage('description');
  public static readonly examples = messages.getMessages('examples');

  public static readonly flags = {
    'control-org': controlOrgFlag,
    'release-id': Flags.string({
      char: 'r',
      summary: messages.getMessage('flags.release-id.summary'),
      required: true,
    }),
    'instance-id': Flags.string({
      char: 'i',
      summary: messages.getMessage('flags.instance-id.summary'),
      required: true,
    }),
    validation: Flags.boolean({
      summary: messages.getMessage('flags.validation.summary'),
      description: messages.getMessage('flags.validation.description'),
      exclusive: ['deactivate-events'],
    }),
    'deactivate-events': Flags.boolean({
      char: 'e',
      summary: messages.getMessage('flags.deactivate-events.summary'),
      description: messages.getMessage('flags.deactivate-events.description'),
    }),
  };

  public async run(): Promise<ProdlyDeployReleaseResult> {
    const { flags } = await this.parse(ProdlyDeployRelease);

    const body: DeployReleaseRequest = {
      targetInstanceId: flags['instance-id'],
      ...(flags.validation ? { validation: true } : {}),
      ...(flags['deactivate-events'] ? { deactivateEvents: true } : {}),
    };
    const started = await api.request<ReleaseDeploymentStarted>({
      org: flags['control-org'],
      method: 'POST',
      path: `/releases/${encodeURIComponent(flags['release-id'])}/deployment`,
      body,
    });
    this.log(messages.getMessage('info.DeploymentStarted', [started.id]));
    return started;
  }
}
