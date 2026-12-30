import { Messages, Org, SfError } from '@salesforce/core';
import { Flags, SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../api/client.js';
import { CheckoutRequest, Job, JobMetadata, JobStarted } from '../../api/types.js';
import { clock } from '../../helpers/clock.js';
import { failedTestLines, failedTestsMissing } from '../../helpers/failed-tests.js';
import { constructQueryFilter, parseMetadataComponents, readManifest, specifiedTests } from '../../helpers/index.js';
import { TEST_OPTIONS } from '../../constants/index.js';
import { controlOrgFlag, typedControlOrg } from '../../flags/control-org.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.checkout');

const DESTRUCTIVE_CHANGES_ORDERS = { Pre: 'pre', Post: 'post' } as const;

const ENDED_JOB_STATUSES = new Set(['COMPLETED', 'ABORTED', 'STOPPED']);
const SUCCESS = 'Success';

// Prodly creates the deployment result about 10 seconds after the job starts.
const RESULT_LINK_INTERVAL_MS = 2000;
const RESULT_LINK_TIMEOUT_MS = 30_000;
const WAIT_INTERVAL_MS = 30_000;
const MAX_FAILED_LOOKS_IN_A_ROW = 20;
const FAILED_TESTS_LOOKS = 3;
const FAILED_TESTS_INTERVAL_MS = 2000;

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
    name: Flags.string({
      char: 'n',
      summary: messages.getMessage('flags.name.summary'),
      required: true,
    }),
    branch: Flags.string({ char: 'b', summary: messages.getMessage('flags.branch.summary') }),
    notes: Flags.string({ char: 'z', summary: messages.getMessage('flags.notes.summary') }),
    validation: Flags.boolean({
      summary: messages.getMessage('flags.validation.summary'),
      description: messages.getMessage('flags.validation.description'),
      exclusive: ['deployment-plan-id'],
    }),
    'deactivate-events': Flags.boolean({
      char: 'e',
      summary: messages.getMessage('flags.deactivate-events.summary'),
      description: messages.getMessage('flags.deactivate-events.description'),
      helpGroup: 'Data',
      relationships: [{ type: 'some', flags: ['data-set-id', 'deployment-plan-id'] }],
    }),
    // The key prefix of Prodly's custom objects differs between orgs, so startsWith would reject valid IDs.
    // eslint-disable-next-line sf-plugin/id-flag-suggestions
    'data-set-id': Flags.salesforceId({
      char: undefined,
      length: 'both',
      summary: messages.getMessage('flags.data-set-id.summary'),
      helpGroup: 'Data',
      exclusive: ['deployment-plan-id'],
    }),
    // eslint-disable-next-line sf-plugin/id-flag-suggestions
    'deployment-plan-id': Flags.salesforceId({
      char: 'p',
      length: 'both',
      summary: messages.getMessage('flags.deployment-plan-id.summary'),
      description: messages.getMessage('flags.deployment-plan-id.description'),
      helpGroup: 'Data',
    }),
    filter: Flags.string({
      char: 'q',
      summary: messages.getMessage('flags.filter.summary'),
      helpGroup: 'Data',
      dependsOn: ['data-set-id'],
    }),
    'data-folder-id': Flags.string({
      summary: messages.getMessage('flags.data-folder-id.summary'),
      helpGroup: 'Data',
    }),
    metadata: Flags.string({
      char: 'm',
      summary: messages.getMessage('flags.metadata.summary'),
      description: messages.getMessage('flags.metadata.description'),
      helpGroup: 'Metadata',
      multiple: true,
      exclusive: ['manifest'],
    }),
    manifest: Flags.file({
      char: 'x',
      exists: true,
      summary: messages.getMessage('flags.manifest.summary'),
      description: messages.getMessage('flags.manifest.description'),
      helpGroup: 'Metadata',
    }),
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
    'test-level': Flags.option({
      char: 'l',
      summary: messages.getMessage('flags.test-level.summary'),
      description: messages.getMessage('flags.test-level.description'),
      helpGroup: 'Metadata',
      relationships: [
        {
          type: 'some',
          flags: ['metadata', 'metadata-to-delete', 'manifest', 'pre-destructive-changes', 'post-destructive-changes'],
        },
      ],
      options: TEST_OPTIONS,
    })(),
    tests: Flags.string({
      char: 't',
      summary: messages.getMessage('flags.tests.summary'),
      helpGroup: 'Metadata',
      dependsOn: ['test-level'],
      multiple: true,
    }),
    'metadata-rollback-on-failure': Flags.boolean({
      summary: messages.getMessage('flags.metadata-rollback-on-failure.summary'),
      description: messages.getMessage('flags.metadata-rollback-on-failure.description'),
      helpGroup: 'Metadata',
      default: true,
      allowNo: true,
    }),
    'metadata-folder-id': Flags.string({
      summary: messages.getMessage('flags.metadata-folder-id.summary'),
      helpGroup: 'Metadata',
    }),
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
    wait: Flags.boolean({
      char: 'w',
      summary: messages.getMessage('flags.wait.summary'),
      description: messages.getMessage('flags.wait.description'),
    }),
  };

  private controlOrg = '';

  public async run(): Promise<ProdlyCheckoutResult> {
    const { flags, raw } = await this.parse(ProdlyCheckout);
    this.controlOrg = typedControlOrg(raw);

    const { components, componentsToDelete, destructiveChangesOrder } = await readMetadataFlags(flags);
    const validationId = flags['validation-id'];

    // Empty manifest files, as sfdx-git-delta writes when nothing changed, must not start a checkout.
    const fromFiles =
      flags.manifest !== undefined ||
      flags['pre-destructive-changes'] !== undefined ||
      flags['post-destructive-changes'] !== undefined;
    if (fromFiles && !components && !componentsToDelete && !flags['data-set-id'] && !flags['deployment-plan-id']) {
      this.log(messages.getMessage('info.NothingToDeploy'));
      return { job: null, deploymentResultId: null, deploymentResultUrl: null };
    }

    const body: CheckoutRequest = {
      instanceId: flags['instance-id'],
      name: flags.name,
      branch: flags.branch,
      notes: flags.notes,
      dataSetId: flags['data-set-id'],
      deploymentPlanId: flags['deployment-plan-id'],
      queryFilter: flags.filter === undefined ? undefined : constructQueryFilter(flags.filter),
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
              testLevel: flags['test-level'],
              apexTestClasses: specifiedTests(flags['test-level'], flags.tests),
              rollbackOnFailure: flags['metadata-rollback-on-failure'],
              validationId,
              fallbackToStandardDeployment: flags['fallback-to-standard-deployment'] || undefined,
            }
          : undefined,
    };

    const response = await api.request<JobStarted>({
      org: flags['control-org'],
      method: 'POST',
      path: '/checkout',
      body,
    });

    const jobId = response.job.id;
    this.log(messages.getMessage('info.CheckoutStarted', [jobId]));

    const org = flags['control-org'];
    const link = await this.lookForResultLink(org, jobId);
    if (!flags.wait) return { job: response.job, ...link };

    if (!body.metadata) {
      this.log(messages.getMessage('info.NoMetadataToWaitFor'));
      return { job: response.job, ...link };
    }

    return this.waitForOutcome(org, jobId, link, flags.validation ? 'Validation' : 'Deployment');
  }

  /** Waits for the metadata result: returns on Success, throws on any other result or when there is none. */
  private async waitForOutcome(
    org: Org,
    jobId: string,
    link: ResultLink,
    kind: 'Validation' | 'Deployment'
  ): Promise<ProdlyCheckoutResult> {
    const job = await this.waitForMetadata(org, jobId, link.deploymentResultId !== null);
    const deploymentResultUrl = job.deploymentResultUrl ?? link.deploymentResultUrl;
    if (job.metadata?.result !== SUCCESS) {
      throw metadataError(await lookForFailedTests(org, job), kind, deploymentResultUrl, this.controlOrg);
    }

    this.log(messages.getMessage(`info.${kind}Succeeded`));
    if (kind === 'Validation' && job.metadata.validationId) {
      this.log(messages.getMessage('info.ValidationId', [job.metadata.validationId]));
    }
    return {
      job: { id: jobId, status: job.status },
      deploymentResultId: job.deploymentResultId ?? link.deploymentResultId,
      deploymentResultUrl,
      metadata: job.metadata,
    };
  }

  private logResultLink(job: Job): void {
    this.log(messages.getMessage('info.DeploymentResult', [job.deploymentResultId]));
    if (job.deploymentResultUrl) this.log(messages.getMessage('info.DeploymentResultUrl', [job.deploymentResultUrl]));
  }

  /** Never fails the checkout: the job runs on whether or not the link turns up. */
  private async lookForResultLink(org: Org, jobId: string): Promise<ResultLink> {
    for (let looks = RESULT_LINK_TIMEOUT_MS / RESULT_LINK_INTERVAL_MS; looks > 0; looks--) {
      // eslint-disable-next-line no-await-in-loop
      await clock.sleep(RESULT_LINK_INTERVAL_MS);
      let job: Job;
      try {
        // eslint-disable-next-line no-await-in-loop
        job = await getJob(org, jobId);
      } catch (error) {
        this.log(messages.getMessage('info.ResultLinkLookFailed', [this.controlOrg, jobId, firstLine(error)]));
        return NO_RESULT_LINK;
      }
      if (job.deploymentResultId) {
        this.logResultLink(job);
        return { deploymentResultId: job.deploymentResultId, deploymentResultUrl: job.deploymentResultUrl };
      }
      if (ENDED_JOB_STATUSES.has(job.status)) break;
    }
    this.log(messages.getMessage('info.NoResultLinkYet', [this.controlOrg, jobId]));
    return NO_RESULT_LINK;
  }

  /** Returns the job once its metadata has a result, or once the job has ended without one. */
  private async waitForMetadata(org: Org, jobId: string, linkLogged: boolean): Promise<Job> {
    this.log(messages.getMessage('info.Waiting', [WAIT_INTERVAL_MS / 1000]));
    let failedLooks = 0;
    let jobEnded = false;
    let lastStatus: string | undefined;
    let resultLinkLogged = linkLogged;

    for (;;) {
      // eslint-disable-next-line no-await-in-loop
      await clock.sleep(WAIT_INTERVAL_MS);
      let job: Job;
      try {
        // eslint-disable-next-line no-await-in-loop
        job = await getJob(org, jobId);
        failedLooks = 0;
      } catch (error) {
        failedLooks++;
        if (failedLooks >= MAX_FAILED_LOOKS_IN_A_ROW) {
          throw new SfError(
            messages.getMessage('error.WaitFailed', [failedLooks, firstLine(error)]),
            'WaitFailed',
            messages.getMessages('error.WaitFailed.actions', [this.controlOrg, jobId])
          );
        }
        this.log(messages.getMessage('info.LookFailed', [firstLine(error)]));
        continue;
      }

      if (!resultLinkLogged && job.deploymentResultId) {
        this.logResultLink(job);
        resultLinkLogged = true;
      }
      const status = messages.getMessage('info.Status', [
        job.status,
        job.metadata?.status ?? messages.getMessage('info.NotStartedYet'),
      ]);
      if (status !== lastStatus) this.log(status);
      lastStatus = status;

      if (job.metadata?.result) return job;
      if (ENDED_JOB_STATUSES.has(job.status)) {
        // Prodly can end the job a moment before it writes the metadata result, so look once more.
        if (jobEnded) return job;
        jobEnded = true;
      }
    }
  }
}

type MetadataFlags = {
  manifest?: string;
  metadata?: string[];
  'pre-destructive-changes'?: string;
  'post-destructive-changes'?: string;
  'metadata-to-delete'?: string[];
  'destructive-changes-order'?: keyof typeof DESTRUCTIVE_CHANGES_ORDERS;
};

const readMetadataFlags = async (
  flags: MetadataFlags
): Promise<
  Pick<NonNullable<CheckoutRequest['metadata']>, 'components' | 'componentsToDelete' | 'destructiveChangesOrder'>
> => {
  const preDestructiveChanges = flags['pre-destructive-changes'];
  const destructiveChanges = preDestructiveChanges ?? flags['post-destructive-changes'];
  return {
    components: flags.manifest
      ? await readManifest(flags.manifest)
      : parseMetadataComponents(flags.metadata, 'metadata'),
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

type ResultLink = Pick<ProdlyCheckoutResult, 'deploymentResultId' | 'deploymentResultUrl'>;
const NO_RESULT_LINK: ResultLink = { deploymentResultId: null, deploymentResultUrl: null };

const firstLine = (error: unknown): string => (error instanceof Error ? error.message : String(error)).split('\n')[0];

const getJob = (org: Org, jobId: string): Promise<Job> =>
  api.request<Job>({ org, method: 'GET', path: `/jobs/${encodeURIComponent(jobId)}` });

/** Gives Prodly a few seconds to save the failed tests of a failed result; never fails or holds up the failure for long. */
const lookForFailedTests = async (org: Org, job: Job): Promise<Job> => {
  let latest = job;
  for (let looks = FAILED_TESTS_LOOKS; looks > 0 && failedTestsMissing(latest.metadata); looks--) {
    // eslint-disable-next-line no-await-in-loop
    await clock.sleep(FAILED_TESTS_INTERVAL_MS);
    try {
      // eslint-disable-next-line no-await-in-loop
      const next = await getJob(org, job.id);
      if (!next.metadata?.result) break;
      latest = next;
    } catch {
      break;
    }
  }
  return latest;
};

const metadataError = (
  job: Job,
  kind: 'Validation' | 'Deployment',
  deploymentResultUrl: string | null,
  controlOrg: string
): SfError => {
  const { metadata } = job;
  const lines = metadata?.result
    ? [messages.getMessage(`error.${kind}Failed`, [metadata.result]), metadata.error, ...failedTestLines(metadata)]
    : [messages.getMessage('error.OutcomeUnknown', [job.status]), job.error];
  const actions = deploymentResultUrl
    ? messages.getMessages('error.Metadata.actions.url', [deploymentResultUrl])
    : messages.getMessages('error.Metadata.actions.job', [controlOrg, job.id]);
  const error = new SfError(
    lines.filter(Boolean).join('\n'),
    metadata?.result ? `Metadata${kind}Failed` : 'MetadataOutcomeUnknown',
    actions
  );
  error.setData({ jobId: job.id, deploymentResultId: job.deploymentResultId, deploymentResultUrl, metadata });
  return error;
};
