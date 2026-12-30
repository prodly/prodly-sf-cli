import { Messages } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../../src/api/client.js';
import { Job } from '../../../../src/api/types.js';
import ProdlyGetJob from '../../../../src/commands/prodly/get/job.js';
import { expectError } from '../../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const JOB: Job = {
  id: 'job-1',
  operation: 'checkout',
  status: 'COMPLETED',
  orgId: '00D5g000000AbCdEAK',
  startedAt: '2026-12-18T09:14:03Z',
  finishedAt: '2026-12-18T09:14:21Z',
  error: null,
  deploymentId: null,
  deploymentResultId: null,
  deploymentResultUrl: null,
  metadata: null,
  result: { deployed: 3 },
};

describe('prodly get job', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;

  const logged = (): unknown[] => uxStubs.log.getCalls().map((call) => call.args[0]);

  beforeEach(async () => {
    await $$.stubAuths(controlOrg);
    requestStub = $$.SANDBOX.stub(api, 'request').resolves(JOB);
    uxStubs = stubSfCommandUx($$.SANDBOX);
  });

  afterEach(() => {
    $$.restore();
  });

  it('reads the job for the control org and prints its status', async () => {
    const result = await ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'job-1']);

    expect(requestStub.calledOnce).to.equal(true);
    const request = requestStub.firstCall.args[0] as ApiRequest;
    expect(request.method).to.equal('GET');
    expect(request.path).to.equal('/jobs/job-1');
    expect(request.body).to.equal(undefined);
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(result).to.deep.equal(JOB);
    expect(logged()).to.deep.equal(['Job job-1: COMPLETED']);
  });

  it("prints the job's error when it has one", async () => {
    requestStub.resolves({ ...JOB, status: 'ABORTED', error: 'The branch release/12 does not exist' });

    await ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'job-1']);

    expect(logged()).to.deep.equal(['Job job-1: ABORTED', 'The branch release/12 does not exist']);
  });

  describe('a scratch org job', () => {
    const SCRATCH_ORG = {
      scratchOrgUsername: 'test-abc123@example.com',
      scratchOrgLoginUrl: 'https://example-scratch.scratch.my.salesforce.com',
    };
    const run = (): Promise<unknown> => ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'job-1']);

    it("prints the new scratch org's username and URL, one line each, and returns the job unchanged", async () => {
      const job = { ...JOB, operation: 'NEW_SCRATCH_ORG', result: SCRATCH_ORG };
      requestStub.resolves(job);

      const result = await run();

      expect(logged()).to.deep.equal([
        'Job job-1: COMPLETED',
        'Scratch org username: test-abc123@example.com',
        'Scratch org URL: https://example-scratch.scratch.my.salesforce.com',
      ]);
      expect(result).to.deep.equal(job);
    });

    it('prints only what the result has', async () => {
      requestStub.resolves({ ...JOB, result: { scratchOrgUsername: SCRATCH_ORG.scratchOrgUsername } });

      await run();

      expect(logged()).to.deep.equal(['Job job-1: COMPLETED', 'Scratch org username: test-abc123@example.com']);
    });

    it('prints nothing more while the job has no result', async () => {
      requestStub.resolves({ ...JOB, operation: 'NEW_SCRATCH_ORG', status: 'STARTED', result: null });

      await run();

      expect(logged()).to.deep.equal(['Job job-1: STARTED']);
    });

    it('prints nothing else from the result', async () => {
      requestStub.resolves({ ...JOB, result: { ...SCRATCH_ORG, scratchOrgPassword: 'hunter2', deployed: 3 } });

      await run();

      expect(logged().join('\n')).not.to.include('hunter2');
      expect(logged()).to.have.length(3);
    });
  });

  it('prints the deployment and deployment result IDs once the job has them', async () => {
    requestStub.resolves({ ...JOB, deploymentId: 'a0R5g00000AbCdEEAZ', deploymentResultId: 'a0Q5g00000AbCdEEAZ' });

    await ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'job-1']);

    expect(logged()).to.deep.equal([
      'Job job-1: COMPLETED',
      'Deployment ID: a0R5g00000AbCdEEAZ',
      'Deployment result ID: a0Q5g00000AbCdEEAZ',
    ]);
  });

  it('prints the failed Apex tests of the metadata and returns them with --json', async () => {
    const metadata = {
      status: 'Failed',
      result: 'Failure',
      error: null,
      validationId: null,
      salesforceDeploymentId: null,
      testsFailed: 12,
      failedTests: [{ className: 'OrderServiceTest', methodName: 'createsOrder', message: 'Assertion Failed' }],
    };
    requestStub.resolves({ ...JOB, metadata });

    const result = await ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'job-1']);

    expect(logged()).to.deep.equal([
      'Job job-1: COMPLETED',
      'Failed Apex tests:',
      'OrderServiceTest.createsOrder: Assertion Failed',
      'and 11 more',
    ]);
    expect(result.metadata).to.deep.equal(metadata);
  });

  it('prints no failed tests when the API does not send them', async () => {
    requestStub.resolves({
      ...JOB,
      metadata: { status: 'Failed', result: 'Failure', error: null, validationId: null, salesforceDeploymentId: null },
    });

    await ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'job-1']);

    expect(logged()).to.deep.equal(['Job job-1: COMPLETED']);
  });

  it('prints the status and result of the whole deployment and returns it with --json', async () => {
    const deploymentResult = { status: 'Finished', result: 'Failure', error: 'Root data set not defined' };
    requestStub.resolves({ ...JOB, deploymentResultId: 'a0Q5g00000AbCdEEAZ', deploymentResult });

    const result = await ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'job-1']);

    expect(logged()).to.deep.equal([
      'Job job-1: COMPLETED',
      'Deployment result ID: a0Q5g00000AbCdEEAZ',
      'Deployment result: Finished / Failure',
      'Root data set not defined',
    ]);
    expect(result.deploymentResult).to.deep.equal(deploymentResult);
  });

  it('prints only the status while the deployment has no result', async () => {
    requestStub.resolves({ ...JOB, deploymentResult: { status: 'Started', result: null, error: null } });

    await ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'job-1']);

    expect(logged()).to.deep.equal(['Job job-1: COMPLETED', 'Deployment result: Started']);
  });

  it("does not print the deployment result's error again when it is the job's error", async () => {
    requestStub.resolves({
      ...JOB,
      status: 'ABORTED',
      error: 'The instance is not connected.',
      deploymentResult: { status: 'Finished', result: 'Failure', error: 'The instance is not connected.' },
    });

    await ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'job-1']);

    expect(logged()).to.deep.equal([
      'Job job-1: ABORTED',
      'The instance is not connected.',
      'Deployment result: Finished / Failure',
    ]);
  });

  it('prints no deployment result when it is null', async () => {
    requestStub.resolves({ ...JOB, deploymentResult: null });

    await ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'job-1']);

    expect(logged()).to.deep.equal(['Job job-1: COMPLETED']);
  });

  it('prints a status the API does not list as it comes', async () => {
    requestStub.resolves({ ...JOB, status: 'PAUSED' });

    const result = await ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'job-1']);

    expect(result.status).to.equal('PAUSED');
    expect(logged()).to.deep.equal(['Job job-1: PAUSED']);
  });

  it('encodes the job ID in the path', async () => {
    await ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'a/b?c']);

    expect((requestStub.firstCall.args[0] as ApiRequest).path).to.equal('/jobs/a%2Fb%3Fc');
  });

  it('passes on the API error', async () => {
    requestStub.rejects(new Error('Job not found'));

    const error = await expectError(() =>
      ProdlyGetJob.run(['--control-org', controlOrg.username, '--job-id', 'job-1'])
    );

    expect(error.message).to.equal('Job not found');
    expect(uxStubs.log.called).to.equal(false);
  });

  it('requires --job-id', async () => {
    const error = await expectError(() => ProdlyGetJob.run(['--control-org', controlOrg.username]));

    expect(error.message).to.include('Missing required flag job-id');
    expect(requestStub.called).to.equal(false);
  });

  it('requires a control org, even when target-org is set', async () => {
    await $$.stubConfig({ 'target-org': controlOrg.username });
    const error = await expectError(() => ProdlyGetJob.run(['--job-id', 'job-1']));

    expect(error.message).to.include('Missing required flag control-org');
  });
});
