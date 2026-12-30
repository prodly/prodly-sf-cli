import { Messages } from '@salesforce/core';
import { Flags, SfCommand } from '@salesforce/sf-plugins-core';
import { DeploymentRequest } from '../../api/types.js';
import { DeploymentJob, DeploymentJobResult, NOTHING_STARTED } from '../../helpers/deployment-job.js';
import { dataFields, leavesNothing, readComponents, testFields } from '../../helpers/request.js';
import { controlOrgFlag, typedControlOrg } from '../../flags/control-org.js';
import {
  dataSetIdFlag,
  deactivateEventsFlag,
  deploymentPlanIdFlag,
  filterFlag,
  manifestFlag,
  metadataFlag,
  metadataRollbackOnFailureFlag,
  nameFlag,
  notesFlag,
  testLevelFlag,
  testsFlag,
  validationFlag,
  waitFlag,
} from '../../flags/deployment.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.deploy');

export type ProdlyDeployResult = DeploymentJobResult;

export default class ProdlyDeploy extends SfCommand<ProdlyDeployResult> {
  public static readonly summary = messages.getMessage('summary');
  public static readonly description = messages.getMessage('description');
  public static readonly examples = messages.getMessages('examples');

  public static readonly flags = {
    'control-org': controlOrgFlag,
    'source-instance-id': Flags.string({
      summary: messages.getMessage('flags.source-instance-id.summary'),
      required: true,
    }),
    'target-instance-id': Flags.string({
      summary: messages.getMessage('flags.target-instance-id.summary'),
      required: true,
    }),
    name: nameFlag(messages),
    notes: notesFlag(messages),
    validation: validationFlag(messages),
    'deactivate-events': deactivateEventsFlag(messages),
    'data-set-id': dataSetIdFlag(messages),
    'deployment-plan-id': deploymentPlanIdFlag(messages, { validation: true }),
    filter: filterFlag(messages),
    metadata: metadataFlag(messages),
    manifest: manifestFlag(messages),
    'test-level': testLevelFlag(messages, ['metadata', 'manifest']),
    tests: testsFlag(messages),
    'metadata-rollback-on-failure': metadataRollbackOnFailureFlag(messages),
    wait: waitFlag(messages),
  };

  public async run(): Promise<ProdlyDeployResult> {
    const { flags, raw } = await this.parse(ProdlyDeploy);

    const components = await readComponents(flags);
    if (leavesNothing([flags.manifest], [components], flags)) {
      this.log(messages.getMessage('info.NothingToDeploy'));
      return NOTHING_STARTED;
    }

    const body: DeploymentRequest = {
      sourceInstanceId: flags['source-instance-id'],
      targetInstanceId: flags['target-instance-id'],
      name: flags.name,
      notes: flags.notes,
      ...dataFields(flags),
      validation: flags.validation,
      deactivateEvents: flags['deactivate-events'],
      metadata: components ? { components, ...testFields(flags) } : undefined,
    };

    return new DeploymentJob(messages, (line) => this.log(line), typedControlOrg(raw)).start({
      org: flags['control-org'],
      path: '/deployment',
      body,
      wait: flags.wait,
    });
  }
}
