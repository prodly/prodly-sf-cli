import { Messages } from '@salesforce/core';
import { Flags, SfCommand } from '@salesforce/sf-plugins-core';
import { CheckoutRequest, JobMetadata, JobStarted } from '../../api/types.js';
import { DeploymentJob, NOTHING_STARTED } from '../../helpers/deployment-job.js';
import { parseMetadataComponents, readManifest } from '../../helpers/index.js';
import { dataFields, leavesNothing, readComponents, testFields } from '../../helpers/request.js';
import { controlOrgFlag, typedControlOrg } from '../../flags/control-org.js';
import {
  branchFlag,
  dataFolderIdFlag,
  dataSetIdFlag,
  deactivateEventsFlag,
  deploymentPlanIdFlag,
  filterFlag,
  manifestFlag,
  metadataFlag,
  metadataFolderIdFlag,
  metadataRollbackOnFailureFlag,
  nameFlag,
  notesFlag,
  testLevelFlag,
  testsFlag,
  validationFlag,
  waitFlag,
} from '../../flags/deployment.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.checkout');

const DESTRUCTIVE_CHANGES_ORDERS = { Pre: 'pre', Post: 'post' } as const;

export type ProdlyCheckoutResult = {
  /** Null when the manifest files left nothing to deploy and no checkout was started. */
  job: JobStarted['job'] | null;
  deploymentResultId: string | null;
  deploymentResultUrl: string | null;
  /** Only with --wait, when the checkout deploys metadata. */
  metadata?: JobMetadata | null;
};

export default class ProdlyCheckout extends SfCommand<ProdlyCheckoutResult> {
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
    name: nameFlag(messages),
    branch: branchFlag(messages),
    notes: notesFlag(messages),
    validation: validationFlag(messages),
    'deactivate-events': deactivateEventsFlag(messages),
    'data-set-id': dataSetIdFlag(messages),
    'deployment-plan-id': deploymentPlanIdFlag(messages, { validation: true }),
    filter: filterFlag(messages),
    'data-folder-id': dataFolderIdFlag(messages),
    metadata: metadataFlag(messages),
    manifest: manifestFlag(messages),
    'metadata-to-delete': Flags.string({
      char: 'd',
      summary: messages.getMessage('flags.metadata-to-delete.summary'),
      description: messages.getMessage('flags.metadata-to-delete.description'),
      helpGroup: 'Metadata',
      multiple: true,
      exclusive: ['pre-destructive-changes', 'post-destructive-changes'],
    }),
    'pre-destructive-changes': Flags.file({
      exists: true,
      summary: messages.getMessage('flags.pre-destructive-changes.summary'),
      description: messages.getMessage('flags.pre-destructive-changes.description'),
      helpGroup: 'Metadata',
      exclusive: ['destructive-changes-order', 'post-destructive-changes'],
    }),
    'post-destructive-changes': Flags.file({
      exists: true,
      summary: messages.getMessage('flags.post-destructive-changes.summary'),
      description: messages.getMessage('flags.post-destructive-changes.description'),
      helpGroup: 'Metadata',
      exclusive: ['destructive-changes-order'],
    }),
    'destructive-changes-order': Flags.option({
      summary: messages.getMessage('flags.destructive-changes-order.summary'),
      helpGroup: 'Metadata',
      dependsOn: ['metadata-to-delete'],
      options: Object.keys(DESTRUCTIVE_CHANGES_ORDERS) as Array<keyof typeof DESTRUCTIVE_CHANGES_ORDERS>,
    })(),
    'test-level': testLevelFlag(messages, [
      'metadata',
      'metadata-to-delete',
      'manifest',
      'pre-destructive-changes',
      'post-destructive-changes',
    ]),
    tests: testsFlag(messages),
    'metadata-rollback-on-failure': metadataRollbackOnFailureFlag(messages),
    'metadata-folder-id': metadataFolderIdFlag(messages),
    'validation-id': Flags.salesforceId({
      char: undefined,
      length: 'both',
      startsWith: '0Af',
      summary: messages.getMessage('flags.validation-id.summary'),
      description: messages.getMessage('flags.validation-id.description'),
      helpGroup: 'Metadata',
      exclusive: ['validation'],
    }),
    'fallback-to-standard-deployment': Flags.boolean({
      summary: messages.getMessage('flags.fallback-to-standard-deployment.summary'),
      description: messages.getMessage('flags.fallback-to-standard-deployment.description'),
      helpGroup: 'Metadata',
      dependsOn: ['validation-id'],
    }),
    wait: waitFlag(messages),
  };

  public async run(): Promise<ProdlyCheckoutResult> {
    const { flags, raw } = await this.parse(ProdlyCheckout);

    const components = await readComponents(flags);
    const { componentsToDelete, destructiveChangesOrder } = await readDeletions(flags);
    const validationId = flags['validation-id'];

    const files = [flags.manifest, flags['pre-destructive-changes'], flags['post-destructive-changes']];
    if (leavesNothing(files, [components, componentsToDelete], flags)) {
      this.log(messages.getMessage('info.NothingToDeploy'));
      return NOTHING_STARTED;
    }

    const body: CheckoutRequest = {
      instanceId: flags['instance-id'],
      name: flags.name,
      branch: flags.branch,
      notes: flags.notes,
      ...dataFields(flags),
      dataFolder: flags['data-folder-id'],
      metadataFolder: flags['metadata-folder-id'],
      validation: flags.validation,
      deactivateEvents: flags['deactivate-events'],
      metadata:
        // A validation ID goes to the API even without components, so that the API refuses it instead of it being lost.
        components ?? componentsToDelete ?? validationId
          ? {
              components,
              componentsToDelete,
              destructiveChangesOrder: componentsToDelete && destructiveChangesOrder,
              ...testFields(flags),
              validationId,
              fallbackToStandardDeployment: flags['fallback-to-standard-deployment'] || undefined,
            }
          : undefined,
    };

    return new DeploymentJob(messages, (line) => this.log(line), typedControlOrg(raw)).start({
      org: flags['control-org'],
      path: '/checkout',
      body,
      wait: flags.wait,
    });
  }
}

type DeletionFlags = {
  'pre-destructive-changes'?: string;
  'post-destructive-changes'?: string;
  'metadata-to-delete'?: string[];
  'destructive-changes-order'?: keyof typeof DESTRUCTIVE_CHANGES_ORDERS;
};

const readDeletions = async (
  flags: DeletionFlags
): Promise<Pick<NonNullable<CheckoutRequest['metadata']>, 'componentsToDelete' | 'destructiveChangesOrder'>> => {
  const preDestructiveChanges = flags['pre-destructive-changes'];
  const destructiveChanges = preDestructiveChanges ?? flags['post-destructive-changes'];
  return {
    componentsToDelete: destructiveChanges
      ? await readManifest(destructiveChanges)
      : parseMetadataComponents(flags['metadata-to-delete'], 'metadata-to-delete'),
    destructiveChangesOrder: destructiveChanges
      ? preDestructiveChanges
        ? 'pre'
        : 'post'
      : flags['destructive-changes-order'] && DESTRUCTIVE_CHANGES_ORDERS[flags['destructive-changes-order']],
  };
};
