import { Messages } from '@salesforce/core';
import { Flags, SfCommand } from '@salesforce/sf-plugins-core';
import { CheckinRequest, JobStarted } from '../../api/types.js';
import { DeploymentJob, NOTHING_STARTED } from '../../helpers/deployment-job.js';
import { dataFields, leavesNothing, readComponents } from '../../helpers/request.js';
import { controlOrgFlag, typedControlOrg } from '../../flags/control-org.js';
import {
  branchFlag,
  dataFolderIdFlag,
  dataSetIdFlag,
  deploymentPlanIdFlag,
  filterFlag,
  manifestFlag,
  metadataFlag,
  metadataFolderIdFlag,
  notesFlag,
} from '../../flags/deployment.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.checkin');

export type ProdlyCheckinResult = {
  /** Null when the manifest left nothing to check in and no check-in was started. */
  job: JobStarted['job'] | null;
  deploymentResultId: string | null;
  deploymentResultUrl: string | null;
};

export default class ProdlyCheckin extends SfCommand<ProdlyCheckinResult> {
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
    'commit-message': Flags.string({
      summary: messages.getMessage('flags.commit-message.summary'),
      required: true,
    }),
    branch: branchFlag(messages),
    notes: notesFlag(messages),
    'data-set-id': dataSetIdFlag(messages),
    'deployment-plan-id': deploymentPlanIdFlag(messages, { validation: false }),
    filter: filterFlag(messages),
    'data-folder-id': dataFolderIdFlag(messages),
    metadata: metadataFlag(messages),
    manifest: manifestFlag(messages),
    'metadata-folder-id': metadataFolderIdFlag(messages),
  };

  public async run(): Promise<ProdlyCheckinResult> {
    const { flags, raw } = await this.parse(ProdlyCheckin);

    const components = await readComponents(flags);
    if (leavesNothing([flags.manifest], [components], flags)) {
      this.log(messages.getMessage('info.NothingToCheckIn'));
      return NOTHING_STARTED;
    }

    const body: CheckinRequest = {
      instanceId: flags['instance-id'],
      commitMessage: flags['commit-message'],
      branch: flags.branch,
      notes: flags.notes,
      ...dataFields(flags),
      dataFolder: flags['data-folder-id'],
      metadataFolder: flags['metadata-folder-id'],
      metadata: components ? { components } : undefined,
    };

    return new DeploymentJob(messages, (line) => this.log(line), typedControlOrg(raw)).start({
      org: flags['control-org'],
      path: '/checkin',
      body,
      wait: false,
    });
  }
}
