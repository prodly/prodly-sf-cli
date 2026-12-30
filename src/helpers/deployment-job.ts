import { Messages, Org, SfError } from '@salesforce/core';
import { api } from '../api/client.js';
import { Job, JobMetadata, JobStarted } from '../api/types.js';
import { clock } from './clock.js';
import { failedTestLines, failedTestsMissing } from './failed-tests.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'deployment-job');

const ENDED_JOB_STATUSES = new Set(['COMPLETED', 'ABORTED', 'STOPPED']);
const SUCCESS = 'Success';

// Prodly creates the deployment result about 10 seconds after the job starts.
const RESULT_LINK_INTERVAL_MS = 2000;
const RESULT_LINK_TIMEOUT_MS = 30_000;
const WAIT_INTERVAL_MS = 30_000;
const MAX_FAILED_LOOKS_IN_A_ROW = 20;
const FAILED_TESTS_LOOKS = 3;
const FAILED_TESTS_INTERVAL_MS = 2000;

export type DeploymentJobResult = {
  /** Null when the manifest files left nothing to do and no job was started. */
  job: JobStarted['job'] | null;
  deploymentResultId: string | null;
  deploymentResultUrl: string | null;
  /** Only with --wait, when the job deploys metadata. */
  metadata?: JobMetadata | null;
};

export const NOTHING_STARTED: DeploymentJobResult = { job: null, deploymentResultId: null, deploymentResultUrl: null };

export type DeploymentJobRequest = {
  org: Org;
  path: string;
  body: { validation?: boolean; metadata?: unknown };
  wait: boolean;
};

type ResultLink = Pick<DeploymentJobResult, 'deploymentResultId' | 'deploymentResultUrl'>;
const NO_RESULT_LINK: ResultLink = { deploymentResultId: null, deploymentResultUrl: null };
type Kind = 'Validation' | 'Deployment';

/**
 * Starts a job that deploys to a managed instance, prints its ID and the link to its deployment result, and with
 * wait, waits for its metadata. The command's own messages hold the lines that name the command: info.JobStarted and
 * info.ResultLinkLookFailed, and for a command with --wait also info.NoMetadataToWaitFor and error.WaitFailed.actions.
 */
export class DeploymentJob {
  public constructor(
    private readonly commandMessages: Messages<string>,
    private readonly log: (line: string) => void,
    /** As it was typed, for the commands to run next. */
    private readonly controlOrg: string
  ) {}

  public async start({ org, path, body, wait }: DeploymentJobRequest): Promise<DeploymentJobResult> {
    const response = await api.request<JobStarted>({ org, method: 'POST', path, body });
    const jobId = response.job.id;
    this.log(this.commandMessages.getMessage('info.JobStarted', [jobId]));

    const link = await this.lookForResultLink(org, jobId);
    if (!wait) return { job: response.job, ...link };

    if (!body.metadata) {
      this.log(this.commandMessages.getMessage('info.NoMetadataToWaitFor'));
      return { job: response.job, ...link };
    }

    return this.waitForOutcome(org, jobId, link, body.validation ? 'Validation' : 'Deployment');
  }

  /** Waits for the metadata result: returns on Success, throws on any other result or when there is none. */
  private async waitForOutcome(org: Org, jobId: string, link: ResultLink, kind: Kind): Promise<DeploymentJobResult> {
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

  /** Never fails the command: the job runs on whether or not the link turns up. */
  private async lookForResultLink(org: Org, jobId: string): Promise<ResultLink> {
    for (let looks = RESULT_LINK_TIMEOUT_MS / RESULT_LINK_INTERVAL_MS; looks > 0; looks--) {
      // eslint-disable-next-line no-await-in-loop
      await clock.sleep(RESULT_LINK_INTERVAL_MS);
      let job: Job;
      try {
        // eslint-disable-next-line no-await-in-loop
        job = await getJob(org, jobId);
      } catch (error) {
        this.log(
          this.commandMessages.getMessage('info.ResultLinkLookFailed', [this.controlOrg, jobId, firstLine(error)])
        );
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
            this.commandMessages.getMessages('error.WaitFailed.actions', [this.controlOrg, jobId])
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

const metadataError = (job: Job, kind: Kind, deploymentResultUrl: string | null, controlOrg: string): SfError => {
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
