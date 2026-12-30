import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Messages, SfError } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../src/api/client.js';
import { Job, JobMetadata } from '../../../src/api/types.js';
import ProdlyCheckout from '../../../src/commands/prodly/checkout.js';
import { clock } from '../../../src/helpers/clock.js';
import { expectError } from '../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const INSTANCE_ID = 'f50616b6-57b1-4941-802f-ee0e2506f217';
const DATA_SET_ID = 'a0B5g00000AbCdEEAZ';
const PLAN_ID = 'a0C5g00000XyZaBEAZ';
const VALIDATION_ID = '0Af5g00000AbCdECAZ';
const JOB_STARTED = { job: { id: 'job-1', status: 'QUEUED' } };
const RESULT_ID = 'a0Q5g00000ReSuLTAA';
const RESULT_URL = `https://example.my.salesforce.com/lightning/n/PDRI__AppOpsRelease?PDRI__action=dr&PDRI__deploymentResultId=${RESULT_ID}`;
const RESULT_LINK = { deploymentResultId: RESULT_ID, deploymentResultUrl: RESULT_URL };
const NO_RESULT_LINK = { deploymentResultId: null, deploymentResultUrl: null };
const jobOf = (fields: Partial<Job> = {}): Job => ({
  id: 'job-1',
  operation: 'CHECKOUT',
  status: 'STARTED',
  orgId: '00D5g00000AbCdEEAZ',
  startedAt: '2026-01-05T10:00:00.000Z',
  finishedAt: null,
  error: null,
  deploymentId: 'a0R5g00000DePLoYAA',
  ...RESULT_LINK,
  metadata: null,
  result: null,
  ...fields,
});
const metadataOf = (fields: Partial<JobMetadata> = {}): JobMetadata => ({
  status: null,
  result: null,
  error: null,
  validationId: null,
  salesforceDeploymentId: null,
  ...fields,
});
const EMPTY_MANIFEST =
  '<?xml version="1.0" encoding="UTF-8"?>\n<Package xmlns="http://soap.sforce.com/2006/04/metadata"><version>62.0</version></Package>';
const manifestOf = (type: string, ...members: string[]): string =>
  `<Package xmlns="http://soap.sforce.com/2006/04/metadata"><types>${members
    .map((member) => `<members>${member}</members>`)
    .join('')}<name>${type}</name></types><version>62.0</version></Package>`;

describe('prodly checkout', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let postStub: SinonStub;
  let getJobStub: SinonStub;
  let sleepStub: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;
  let dir: string;

  const writeManifest = async (name: string, xml: string): Promise<string> => {
    const file = join(dir, name);
    await writeFile(file, xml);
    return file;
  };

  const runCheckout = (flags: string[]): Promise<unknown> =>
    ProdlyCheckout.run([
      '--control-org',
      controlOrg.username,
      '--instance-id',
      INSTANCE_ID,
      '--name',
      'CI deployment',
      ...flags,
    ]);

  const sentRequest = (): ApiRequest => {
    const posts = requestStub.getCalls().filter((call) => (call.args[0] as ApiRequest).method === 'POST');
    expect(posts, 'one checkout request').to.have.length(1);
    return posts[0].args[0] as ApiRequest;
  };

  const logs = (): unknown[] => uxStubs.log.getCalls().map((call) => call.args[0] as unknown);

  // The body as it goes on the wire: fields left undefined are not sent.
  const sentBody = (): unknown => JSON.parse(JSON.stringify(sentRequest().body)) as unknown;

  const expectRefused = async (flags: string[], message: string): Promise<void> => {
    const error = await expectError(() => runCheckout(flags));
    expect(error.message).to.include(message);
    expect(requestStub.called).to.equal(false);
  };

  beforeEach(async () => {
    await $$.stubAuths(controlOrg);
    postStub = $$.SANDBOX.stub().resolves(JOB_STARTED);
    getJobStub = $$.SANDBOX.stub().resolves(jobOf());
    requestStub = $$.SANDBOX.stub(api, 'request').callsFake(
      (request: ApiRequest) => (request.method === 'POST' ? postStub(request) : getJobStub(request)) as Promise<unknown>
    );
    sleepStub = $$.SANDBOX.stub(clock, 'sleep').resolves();
    uxStubs = stubSfCommandUx($$.SANDBOX);
    dir = await mkdtemp(join(tmpdir(), 'prodly-checkout-'));
  });

  afterEach(async () => {
    $$.restore();
    await rm(dir, { recursive: true, force: true });
  });

  it('posts the checkout for the control org and prints the job ID and the deployment result link', async () => {
    const result = await runCheckout(['--data-set-id', DATA_SET_ID]);

    const request = sentRequest();
    expect(request.method).to.equal('POST');
    expect(request.path).to.equal('/checkout');
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(sentBody()).to.deep.equal({ instanceId: INSTANCE_ID, name: 'CI deployment', dataSetId: DATA_SET_ID });
    expect(result).to.deep.equal({ ...JOB_STARTED, ...RESULT_LINK });
    expect(logs()).to.deep.equal([
      'Checkout started. Job ID: job-1',
      `Deployment result ID: ${RESULT_ID}`,
      `See it in Prodly: ${RESULT_URL}`,
    ]);
  });

  it('sends every flag in its field', async () => {
    await runCheckout([
      '--data-set-id',
      DATA_SET_ID,
      '--branch',
      'release/12',
      '--notes',
      'Pipeline run 7',
      '--data-folder-id',
      'a3d5g00000AaAaAAAA',
      '--metadata-folder-id',
      'a3d5g00000BbBbBAAA',
      '--validation',
      '--deactivate-events',
      '--metadata',
      'ApexClass:PricingService',
      '--metadata',
      'CustomObject:Invoice__c',
      '--metadata',
      'ApexClass:PricingRules',
      '--metadata-to-delete',
      'ApexClass:OldClass',
      '--destructive-changes-order',
      'Post',
      '--test-level',
      'RunSpecifiedTests',
      '--tests',
      'PricingServiceTest',
      '--tests',
      'PricingRulesTest',
      '--no-metadata-rollback-on-failure',
    ]);

    expect(sentBody()).to.deep.equal({
      instanceId: INSTANCE_ID,
      name: 'CI deployment',
      branch: 'release/12',
      notes: 'Pipeline run 7',
      dataSetId: DATA_SET_ID,
      dataFolder: 'a3d5g00000AaAaAAAA',
      metadataFolder: 'a3d5g00000BbBbBAAA',
      validation: true,
      deactivateEvents: true,
      metadata: {
        components: [
          { type: 'ApexClass', ids: ['PricingService', 'PricingRules'] },
          { type: 'CustomObject', ids: ['Invoice__c'] },
        ],
        componentsToDelete: [{ type: 'ApexClass', ids: ['OldClass'] }],
        destructiveChangesOrder: 'post',
        testLevel: 'RunSpecifiedTests',
        apexTestClasses: ['PricingServiceTest', 'PricingRulesTest'],
        rollbackOnFailure: false,
      },
    });
  });

  it('deploys a deployment plan', async () => {
    await runCheckout(['-p', PLAN_ID]);

    expect(sentBody()).to.deep.equal({ instanceId: INSTANCE_ID, name: 'CI deployment', deploymentPlanId: PLAN_ID });
  });

  it('validates a data set', async () => {
    await runCheckout(['--data-set-id', DATA_SET_ID, '--validation']);

    expect(sentBody()).to.deep.equal({
      instanceId: INSTANCE_ID,
      name: 'CI deployment',
      dataSetId: DATA_SET_ID,
      validation: true,
    });
  });

  it('sends the query filter of a data set', async () => {
    await runCheckout(['--data-set-id', DATA_SET_ID, '--filter', "Region__c = 'EMEA'"]);

    expect(sentBody()).to.have.deep.property('queryFilter', { filter: "Region__c = 'EMEA'" });
  });

  it("clears the data set's own filter with an empty query filter", async () => {
    await runCheckout(['--data-set-id', DATA_SET_ID, '--filter', '']);

    expect(sentBody()).to.have.deep.property('queryFilter', { filter: null, limit: null, orderBy: null });
  });

  it('asks for metadata rollback on failure by default and sends tests only with RunSpecifiedTests', async () => {
    await runCheckout(['--metadata', 'ApexClass:Foo', '--test-level', 'RunLocalTests', '--tests', 'FooTest']);

    expect(sentBody()).to.have.deep.property('metadata', {
      components: [{ type: 'ApexClass', ids: ['Foo'] }],
      testLevel: 'RunLocalTests',
      rollbackOnFailure: true,
    });
  });

  it('sends the destructive changes order in lowercase', async () => {
    await runCheckout(['--metadata-to-delete', 'ApexClass:OldClass', '--destructive-changes-order', 'Pre']);

    expect(sentBody()).to.have.nested.property('metadata.destructiveChangesOrder', 'pre');
  });

  it('sends the validation ID of a quick deploy, and the fallback only when given', async () => {
    await runCheckout([
      '--metadata',
      'ApexClass:PricingService',
      '--validation-id',
      VALIDATION_ID,
      '--fallback-to-standard-deployment',
      '--test-level',
      'RunSpecifiedTests',
      '--tests',
      'PricingServiceTest',
    ]);

    expect(sentBody()).to.have.deep.property('metadata', {
      components: [{ type: 'ApexClass', ids: ['PricingService'] }],
      testLevel: 'RunSpecifiedTests',
      apexTestClasses: ['PricingServiceTest'],
      rollbackOnFailure: true,
      validationId: VALIDATION_ID,
      fallbackToStandardDeployment: true,
    });
  });

  it('sends no fallback without --fallback-to-standard-deployment', async () => {
    await runCheckout(['--metadata', 'ApexClass:PricingService', '--validation-id', VALIDATION_ID]);

    expect(sentBody()).to.have.deep.property('metadata', {
      components: [{ type: 'ApexClass', ids: ['PricingService'] }],
      rollbackOnFailure: true,
      validationId: VALIDATION_ID,
    });
  });

  it('leaves the rule that a quick deploy needs components to the API', async () => {
    await runCheckout(['--validation-id', VALIDATION_ID]);

    expect(sentBody()).to.have.deep.property('metadata', { rollbackOnFailure: true, validationId: VALIDATION_ID });
  });

  describe('manifest files', () => {
    it('deploys the components of --manifest and deletes those of --post-destructive-changes afterwards', async () => {
      const manifest = await writeManifest('package.xml', manifestOf('ApexClass', 'PricingService', 'PricingRules'));
      const destructive = await writeManifest('destructiveChanges.xml', manifestOf('ApexClass', 'OldClass'));

      await runCheckout([
        '--manifest',
        manifest,
        '--post-destructive-changes',
        destructive,
        '--test-level',
        'RunLocalTests',
      ]);

      expect(sentBody()).to.have.deep.property('metadata', {
        components: [{ type: 'ApexClass', ids: ['PricingService', 'PricingRules'] }],
        componentsToDelete: [{ type: 'ApexClass', ids: ['OldClass'] }],
        destructiveChangesOrder: 'post',
        testLevel: 'RunLocalTests',
        rollbackOnFailure: true,
      });
    });

    it('deploys the components of --manifest and deletes those of --pre-destructive-changes first', async () => {
      const manifest = await writeManifest('package.xml', manifestOf('ApexClass', 'PricingService'));
      const destructive = await writeManifest(
        'destructiveChangesPre.xml',
        manifestOf('ApexClass', 'OldClass', 'OldClass')
      );

      await runCheckout(['--manifest', manifest, '--pre-destructive-changes', destructive]);

      expect(sentBody()).to.have.deep.property('metadata', {
        components: [{ type: 'ApexClass', ids: ['PricingService'] }],
        componentsToDelete: [{ type: 'ApexClass', ids: ['OldClass'] }],
        destructiveChangesOrder: 'pre',
        rollbackOnFailure: true,
      });
    });

    it('runs a delete-only checkout when the manifest is empty', async () => {
      const manifest = await writeManifest('package.xml', EMPTY_MANIFEST);
      const destructive = await writeManifest('destructiveChanges.xml', manifestOf('ApexClass', 'OldClass'));

      await runCheckout(['--manifest', manifest, '--post-destructive-changes', destructive]);

      expect(sentBody()).to.have.deep.property('metadata', {
        componentsToDelete: [{ type: 'ApexClass', ids: ['OldClass'] }],
        destructiveChangesOrder: 'post',
        rollbackOnFailure: true,
      });
    });

    it('runs a data-only checkout when both files are empty and a data set is given', async () => {
      const manifest = await writeManifest('package.xml', EMPTY_MANIFEST);
      const destructive = await writeManifest('destructiveChanges.xml', EMPTY_MANIFEST);

      await runCheckout([
        '--manifest',
        manifest,
        '--post-destructive-changes',
        destructive,
        '--data-set-id',
        DATA_SET_ID,
      ]);

      expect(sentBody()).to.deep.equal({ instanceId: INSTANCE_ID, name: 'CI deployment', dataSetId: DATA_SET_ID });
    });

    it('starts no checkout when the files leave nothing to deploy', async () => {
      const manifest = await writeManifest('package.xml', EMPTY_MANIFEST);
      const destructive = await writeManifest('destructiveChanges.xml', EMPTY_MANIFEST);

      const result = await runCheckout(['--manifest', manifest, '--post-destructive-changes', destructive]);

      expect(requestStub.called).to.equal(false);
      expect(result).to.deep.equal({ job: null, ...NO_RESULT_LINK });
      expect(uxStubs.log.getCalls().map((call) => call.args[0])).to.deep.equal([
        'Nothing to deploy. The manifest files list no components, and no data set or deployment plan was given.',
      ]);
    });

    it('starts no checkout when --pre-destructive-changes is empty and nothing else is given', async () => {
      const destructive = await writeManifest('destructiveChangesPre.xml', EMPTY_MANIFEST);

      const result = await runCheckout(['--pre-destructive-changes', destructive]);

      expect(requestStub.called).to.equal(false);
      expect(result).to.deep.equal({ job: null, ...NO_RESULT_LINK });
    });

    it('sends no delete list or order when --pre-destructive-changes is empty', async () => {
      const destructive = await writeManifest('destructiveChangesPre.xml', EMPTY_MANIFEST);

      await runCheckout(['--metadata', 'ApexClass:PricingService', '--pre-destructive-changes', destructive]);

      expect(sentBody()).to.have.deep.property('metadata', {
        components: [{ type: 'ApexClass', ids: ['PricingService'] }],
        rollbackOnFailure: true,
      });
    });

    it('refuses wildcards in --pre-destructive-changes', async () => {
      const destructive = await writeManifest('destructiveChangesPre.xml', manifestOf('ApexClass', '*'));
      await expectRefused(
        ['--pre-destructive-changes', destructive],
        `${destructive} lists the ApexClass components with the wildcard "*"`
      );
    });

    it('starts no checkout for an empty manifest alone, even with a validation ID', async () => {
      const manifest = await writeManifest('package.xml', EMPTY_MANIFEST);

      const result = await runCheckout(['--manifest', manifest, '--validation-id', VALIDATION_ID]);

      expect(requestStub.called).to.equal(false);
      expect(result).to.deep.equal({ job: null, ...NO_RESULT_LINK });
    });

    it('refuses a manifest with a wildcard member before calling the API', async () => {
      const manifest = await writeManifest('package.xml', manifestOf('ApexClass', '*'));

      await expectRefused(['--manifest', manifest], `${manifest} lists the ApexClass components with the wildcard "*"`);
    });

    it('refuses a manifest file that does not exist', () =>
      expectRefused(['--manifest', join(tmpdir(), 'no-such-dir', 'package.xml')], 'No file found at'));
  });

  it('leaves the rule that something must be deployed to the API', async () => {
    await runCheckout([]);

    expect(sentBody()).to.deep.equal({ instanceId: INSTANCE_ID, name: 'CI deployment' });
  });

  it('passes on the API error', async () => {
    postStub.rejects(new Error('Managed instance not found'));

    const error = await expectError(() => runCheckout(['--data-set-id', DATA_SET_ID]));

    expect(error.message).to.equal('Managed instance not found');
    expect(uxStubs.log.called).to.equal(false);
  });

  describe('deployment result link', () => {
    it('looks for the deployment result every 2 seconds until the job has one', async () => {
      getJobStub.onFirstCall().resolves(jobOf(NO_RESULT_LINK));
      getJobStub.onSecondCall().resolves(jobOf(NO_RESULT_LINK));

      const result = await runCheckout(['--data-set-id', DATA_SET_ID]);

      expect(getJobStub.callCount).to.equal(3);
      expect(sleepStub.args).to.deep.equal([[2000], [2000], [2000]]);
      expect(result).to.deep.equal({ ...JOB_STARTED, ...RESULT_LINK });
    });

    it('stops looking after 30 seconds with a note, not an error', async () => {
      getJobStub.resolves(jobOf(NO_RESULT_LINK));

      const result = await runCheckout(['--data-set-id', DATA_SET_ID]);

      expect(getJobStub.callCount).to.equal(15);
      expect(result).to.deep.equal({ ...JOB_STARTED, ...NO_RESULT_LINK });
      expect(logs()).to.deep.equal([
        'Checkout started. Job ID: job-1',
        `Prodly hasn't created the deployment result yet. Run "sf prodly get job --control-org ${controlOrg.username} --job-id job-1" to find it later.`,
      ]);
    });

    it('prints the control org as it was typed in the command to run next', async () => {
      $$.stubAliases({ 'my-control-org': controlOrg.username });
      getJobStub.resolves(jobOf(NO_RESULT_LINK));

      await ProdlyCheckout.run([
        '-c',
        'my-control-org',
        '--instance-id',
        'instance-1',
        '--name',
        'Sprint 12',
        '--data-set-id',
        DATA_SET_ID,
      ]);

      expect(logs()[1]).to.include('"sf prodly get job --control-org my-control-org --job-id job-1"');
    });

    it('stops looking when the job ends without a deployment result', async () => {
      getJobStub.resolves(jobOf({ ...NO_RESULT_LINK, status: 'ABORTED' }));

      const result = await runCheckout(['--data-set-id', DATA_SET_ID]);

      expect(getJobStub.callCount).to.equal(1);
      expect(result).to.deep.equal({ ...JOB_STARTED, ...NO_RESULT_LINK });
    });

    it('stops looking after a failed look with a note, not an error', async () => {
      getJobStub.rejects(new Error('Prodly is unavailable right now (HTTP 503).\nRequest ID: req-1'));

      const result = await runCheckout(['--data-set-id', DATA_SET_ID]);

      expect(getJobStub.callCount).to.equal(1);
      expect(result).to.deep.equal({ ...JOB_STARTED, ...NO_RESULT_LINK });
      expect(logs()[1]).to.equal(
        `Couldn't look up the deployment result, but the checkout goes on. Run "sf prodly get job --control-org ${controlOrg.username} --job-id job-1" to find it later. The error: Prodly is unavailable right now (HTTP 503).`
      );
    });
  });

  describe('--wait', () => {
    const METADATA = ['--metadata', 'ApexClass:PricingService'];

    it('waits for the metadata result, printing each change of status, and returns it on Success', async () => {
      const succeeded = metadataOf({
        status: 'Succeeded',
        result: 'Success',
        salesforceDeploymentId: '0Af5g00000DePLoYAA',
      });
      getJobStub.onCall(1).resolves(jobOf());
      getJobStub.onCall(2).resolves(jobOf({ metadata: metadataOf({ status: 'In Progress' }) }));
      getJobStub.onCall(3).resolves(jobOf({ metadata: metadataOf({ status: 'In Progress' }) }));
      getJobStub.onCall(4).resolves(jobOf({ metadata: succeeded }));

      const result = await runCheckout([...METADATA, '--wait']);

      expect(sleepStub.args.slice(1)).to.deep.equal([[30_000], [30_000], [30_000], [30_000]]);
      expect(result).to.deep.equal({
        job: { id: 'job-1', status: 'STARTED' },
        ...RESULT_LINK,
        metadata: succeeded,
      });
      expect(logs().slice(3)).to.deep.equal([
        'Waiting for the metadata to finish. Checking every 30 seconds.',
        'Job STARTED, metadata not started yet.',
        'Job STARTED, metadata In Progress.',
        'Job STARTED, metadata Succeeded.',
        'The metadata deployment succeeded.',
      ]);
    });

    it('prints the validation ID of a successful validation', async () => {
      getJobStub
        .onCall(1)
        .resolves(
          jobOf({ metadata: metadataOf({ status: 'Succeeded', result: 'Success', validationId: VALIDATION_ID }) })
        );

      await runCheckout([...METADATA, '--validation', '--wait']);

      expect(logs().slice(-2)).to.deep.equal(['The metadata validation succeeded.', `Validation ID: ${VALIDATION_ID}`]);
    });

    it("fails with Prodly's error and the link when the result is not Success", async () => {
      const failed = metadataOf({ status: 'Failed', result: 'Failure', error: 'PricingServiceTest: 1 test failed.' });
      getJobStub.onCall(1).resolves(jobOf({ status: 'COMPLETED', metadata: failed }));

      const error = await expectError(() => runCheckout([...METADATA, '--wait']));

      expect(error.name).to.equal('MetadataDeploymentFailed');
      expect(error.message).to.equal(
        'The metadata deployment finished with the result Failure.\nPricingServiceTest: 1 test failed.'
      );
      expect((error as SfError).actions).to.deep.equal([`See the deployment result in Prodly: ${RESULT_URL}`]);
      expect((error as SfError).exitCode).to.not.equal(0);
      expect((error as SfError).data).to.deep.equal({ jobId: 'job-1', ...RESULT_LINK, metadata: failed });
    });

    it('lists the failed Apex tests in the error', async () => {
      const failed = metadataOf({
        status: 'Failed',
        result: 'Failure',
        error: 'Salesforce deployment failed but did not return a specific error message.',
        testsFailed: 2,
        failedTests: [
          {
            className: 'OrderServiceTest',
            methodName: 'createsOrder',
            message: 'System.AssertException: Assertion Failed',
          },
          { className: 'OrderServiceTest', methodName: 'cancelsOrder', message: null },
        ],
      });
      getJobStub.onCall(1).resolves(jobOf({ status: 'COMPLETED', metadata: failed }));

      const error = await expectError(() => runCheckout([...METADATA, '--wait']));

      expect(getJobStub.callCount).to.equal(2);
      expect(error.name).to.equal('MetadataDeploymentFailed');
      expect(error.message).to.equal(
        [
          'The metadata deployment finished with the result Failure.',
          'Salesforce deployment failed but did not return a specific error message.',
          'Failed Apex tests:',
          'OrderServiceTest.createsOrder: System.AssertException: Assertion Failed',
          'OrderServiceTest.cancelsOrder',
        ].join('\n')
      );
      expect((error as SfError).data).to.deep.equal({ jobId: 'job-1', ...RESULT_LINK, metadata: failed });
    });

    it('looks again for failed tests that Prodly has not saved yet', async () => {
      const failedTests = [{ className: 'OrderServiceTest', methodName: 'createsOrder', message: 'Assertion Failed' }];
      getJobStub
        .onCall(1)
        .resolves(jobOf({ metadata: metadataOf({ result: 'Failure', testsFailed: 1, failedTests: [] }) }));
      getJobStub
        .onCall(2)
        .resolves(jobOf({ metadata: metadataOf({ result: 'Failure', testsFailed: 1, failedTests }) }));

      const error = await expectError(() => runCheckout([...METADATA, '--wait']));

      expect(getJobStub.callCount).to.equal(3);
      expect(sleepStub.lastCall.args).to.deep.equal([2000]);
      expect(error.message).to.equal(
        [
          'The metadata deployment finished with the result Failure.',
          'Failed Apex tests:',
          'OrderServiceTest.createsOrder: Assertion Failed',
        ].join('\n')
      );
    });

    it('reports the failure after three more looks when the failed tests stay unlisted', async () => {
      getJobStub.resolves(jobOf({ metadata: metadataOf({ result: 'Failure', testsFailed: 2 }) }));

      const error = await expectError(() => runCheckout([...METADATA, '--wait']));

      // One look for the link, one that finds the result, then three for the failed tests.
      expect(getJobStub.callCount).to.equal(5);
      expect(sleepStub.args.slice(-3)).to.deep.equal([[2000], [2000], [2000]]);
      expect(error.name).to.equal('MetadataDeploymentFailed');
      expect(error.message).to.equal(
        [
          'The metadata deployment finished with the result Failure.',
          "Apex tests that failed: 2. Prodly hasn't listed them yet; see the deployment result.",
        ].join('\n')
      );
    });

    it('reports the failure at once when a look for the failed tests fails', async () => {
      getJobStub.onCall(1).resolves(jobOf({ metadata: metadataOf({ result: 'Failure', testsFailed: 1 }) }));
      getJobStub.onCall(2).rejects(new Error('socket hang up'));

      const error = await expectError(() => runCheckout([...METADATA, '--wait']));

      expect(getJobStub.callCount).to.equal(3);
      expect(error.name).to.equal('MetadataDeploymentFailed');
      expect(error.message).to.include('Apex tests that failed: 1.');
    });

    it('fails a validation the same way', async () => {
      getJobStub.onCall(1).resolves(jobOf({ metadata: metadataOf({ status: 'Failed', result: 'Failure' }) }));

      const error = await expectError(() => runCheckout([...METADATA, '--validation', '--wait']));

      expect(error.name).to.equal('MetadataValidationFailed');
      expect(error.message).to.equal('The metadata validation finished with the result Failure.');
    });

    it('looks once more after the job ends, then fails with an unknown outcome', async () => {
      getJobStub.resolves(jobOf({ ...NO_RESULT_LINK, status: 'ABORTED', error: 'The instance is not connected.' }));

      const error = await expectError(() => runCheckout([...METADATA, '--wait']));

      // One look for the link, then the first look of the wait and one more after the job ended.
      expect(getJobStub.callCount).to.equal(3);
      expect(sleepStub.args.slice(1)).to.deep.equal([[30_000], [30_000]]);
      expect(error.name).to.equal('MetadataOutcomeUnknown');
      expect(error.message).to.equal(
        'The job ended with the status ABORTED, but Prodly has no metadata result for it, so the outcome is unknown.\nThe instance is not connected.'
      );
      expect((error as SfError).actions).to.deep.equal([
        `Run "sf prodly get job --control-org ${controlOrg.username} --job-id job-1" for the job's details.`,
      ]);
    });

    it('fails with an unknown outcome and the link when a completed job has no metadata result', async () => {
      getJobStub.resolves(jobOf({ status: 'COMPLETED' }));

      const error = await expectError(() => runCheckout([...METADATA, '--wait']));

      expect(error.name).to.equal('MetadataOutcomeUnknown');
      expect(error.message).to.equal(
        'The job ended with the status COMPLETED, but Prodly has no metadata result for it, so the outcome is unknown.'
      );
      expect((error as SfError).actions).to.deep.equal([`See the deployment result in Prodly: ${RESULT_URL}`]);
      expect((error as SfError).data).to.deep.equal({ jobId: 'job-1', ...RESULT_LINK, metadata: null });
    });

    it('returns when the metadata has a result, even while the job goes on with the data', async () => {
      getJobStub.onCall(1).resolves(jobOf({ metadata: metadataOf({ status: 'Succeeded', result: 'Success' }) }));

      const result = await runCheckout([...METADATA, '--data-set-id', DATA_SET_ID, '--wait']);

      expect(getJobStub.callCount).to.equal(2);
      expect(result).to.have.nested.property('metadata.result', 'Success');
    });

    it('prints the link when the deployment result turns up during the wait', async () => {
      getJobStub.resolves(jobOf(NO_RESULT_LINK));
      getJobStub.onCall(15).resolves(jobOf({ metadata: metadataOf({ status: 'Succeeded', result: 'Success' }) }));

      const result = await runCheckout([...METADATA, '--wait']);

      expect(logs()).to.include(`See it in Prodly: ${RESULT_URL}`);
      expect(result).to.include(RESULT_LINK);
    });

    it('keeps waiting through 19 failed looks in a row', async () => {
      for (let call = 1; call <= 19; call++) {
        getJobStub.onCall(call).rejects(new Error('Prodly is unavailable right now (HTTP 503).'));
      }
      getJobStub.onCall(20).resolves(jobOf({ metadata: metadataOf({ status: 'Succeeded', result: 'Success' }) }));

      await runCheckout([...METADATA, '--wait']);

      expect(logs()).to.include("Couldn't read the job, trying again: Prodly is unavailable right now (HTTP 503).");
      expect(logs().at(-1)).to.equal('The metadata deployment succeeded.');
    });

    it('gives up after 20 failed looks in a row', async () => {
      getJobStub.onCall(0).resolves(jobOf());
      getJobStub.rejects(new Error('Your session expired.\nRequest ID: req-2'));

      const error = await expectError(() => runCheckout([...METADATA, '--wait']));

      expect(getJobStub.callCount).to.equal(21);
      expect(error.name).to.equal('WaitFailed');
      expect(error.message).to.equal(
        'Stopped waiting after 20 failed attempts in a row to read the job: Your session expired.'
      );
      expect((error as SfError).actions).to.deep.equal([
        `The checkout may still be running. Run "sf prodly get job --control-org ${controlOrg.username} --job-id job-1" to check it.`,
      ]);
    });

    it('takes at least 10 minutes to give up, also after the job has ended', async () => {
      getJobStub.rejects(new Error('Prodly is unavailable right now (HTTP 503).'));
      getJobStub.onCall(0).resolves(jobOf());
      getJobStub.onCall(1).resolves(jobOf({ status: 'COMPLETED' }));

      const error = await expectError(() => runCheckout([...METADATA, '--wait']));

      expect(error.name).to.equal('WaitFailed');
      // The first two waits come before the last read that worked.
      const waited = sleepStub.args.slice(2).reduce((total, [ms]) => total + (ms as number), 0);
      expect(waited).to.be.at.least(10 * 60 * 1000);
    });

    it('does not wait for a data-only checkout', async () => {
      const result = await runCheckout(['--data-set-id', DATA_SET_ID, '--wait']);

      expect(getJobStub.callCount).to.equal(1);
      expect(result).to.deep.equal({ ...JOB_STARTED, ...RESULT_LINK });
      expect(logs().at(-1)).to.equal('Not waiting: --wait waits for metadata, and this checkout deploys only data.');
    });
  });

  describe('flag rules', () => {
    it('requires --instance-id', async () => {
      const error = await expectError(() =>
        ProdlyCheckout.run(['--control-org', controlOrg.username, '--name', 'n', '--data-set-id', DATA_SET_ID])
      );
      expect(error.message).to.include('Missing required flag instance-id');
      expect(requestStub.called).to.equal(false);
    });

    it('requires --name', async () => {
      const error = await expectError(() =>
        ProdlyCheckout.run(['--control-org', controlOrg.username, '--instance-id', INSTANCE_ID])
      );
      expect(error.message).to.include('Missing required flag name');
      expect(requestStub.called).to.equal(false);
    });

    it('requires a control org, even when target-org is set', async () => {
      await $$.stubConfig({ 'target-org': controlOrg.username });
      const error = await expectError(() => ProdlyCheckout.run(['--instance-id', INSTANCE_ID, '--name', 'n']));
      expect(error.message).to.include('Missing required flag control-org');
    });

    it('takes a 15- or 18-character record ID for the data set', () =>
      expectRefused(['--data-set-id', 'a0B5g'], 'The id must be 15 or 18 characters'));

    it('does not take a data set and a deployment plan together', () =>
      expectRefused(
        ['--data-set-id', DATA_SET_ID, '--deployment-plan-id', PLAN_ID],
        `--deployment-plan-id=${PLAN_ID} cannot also be provided when using --data-set-id`
      ));

    // Prodly can't validate a deployment plan.
    it('does not take --validation with --deployment-plan-id', () =>
      expectRefused(
        ['--deployment-plan-id', PLAN_ID, '--validation'],
        `--deployment-plan-id=${PLAN_ID} cannot also be provided when using --validation`
      ));

    it('does not take --validation with --deployment-plan-id and metadata either', () =>
      expectRefused(
        ['--deployment-plan-id', PLAN_ID, '--metadata', 'ApexClass:PricingService', '--validation'],
        `--deployment-plan-id=${PLAN_ID} cannot also be provided when using --validation`
      ));

    it('takes --filter only with --data-set-id', () =>
      expectRefused(
        ['--deployment-plan-id', PLAN_ID, '--filter', 'X'],
        'All of the following must be provided when using --filter: --data-set-id'
      ));

    it('takes --deactivate-events only with a data set or a deployment plan', () =>
      expectRefused(
        ['--metadata', 'ApexClass:PricingService', '--deactivate-events'],
        'One of the following must be provided when using --deactivate-events: --data-set-id, --deployment-plan-id'
      ));

    it('takes --deactivate-events with a deployment plan', async () => {
      await runCheckout(['--deployment-plan-id', PLAN_ID, '--deactivate-events']);

      expect(sentBody()).to.have.property('deactivateEvents', true);
    });

    it('takes --test-level only with components to deploy or delete', () =>
      expectRefused(
        ['--data-set-id', DATA_SET_ID, '--test-level', 'RunLocalTests'],
        'One of the following must be provided when using --test-level: --metadata, --metadata-to-delete'
      ));

    it('needs --tests with --test-level RunSpecifiedTests', () =>
      expectRefused(
        ['--metadata', 'ApexClass:Foo', '--test-level', 'RunSpecifiedTests'],
        '--test-level RunSpecifiedTests needs the test classes to run: give them with --tests.'
      ));

    it('takes --tests only with --test-level', () =>
      expectRefused(
        ['--metadata', 'ApexClass:Foo', '--tests', 'FooTest'],
        'All of the following must be provided when using --tests: --test-level'
      ));

    it('takes --destructive-changes-order only with components to delete', () =>
      expectRefused(
        ['--metadata', 'ApexClass:Foo', '--destructive-changes-order', 'Post'],
        'All of the following must be provided when using --destructive-changes-order: --metadata-to-delete'
      ));

    it('takes Pre or Post as the destructive changes order', () =>
      expectRefused(
        ['--metadata-to-delete', 'ApexClass:OldClass', '--destructive-changes-order', 'post'],
        'Expected --destructive-changes-order=post to be one of: Pre, Post'
      ));

    it('does not take --validation-id with --validation', () =>
      expectRefused(
        ['--metadata', 'ApexClass:Foo', '--validation-id', VALIDATION_ID, '--validation'],
        'cannot also be provided when using --validation-id'
      ));

    it('takes --fallback-to-standard-deployment only with --validation-id', () =>
      expectRefused(
        ['--metadata', 'ApexClass:Foo', '--fallback-to-standard-deployment'],
        'All of the following must be provided when using --fallback-to-standard-deployment: --validation-id'
      ));

    it('takes a validation ID that starts with 0Af', () =>
      expectRefused(['--metadata', 'ApexClass:Foo', '--validation-id', DATA_SET_ID], 'The id must begin with 0Af'));

    it('does not take --manifest with --metadata', async () => {
      const manifest = await writeManifest('package.xml', EMPTY_MANIFEST);
      await expectRefused(
        ['--manifest', manifest, '--metadata', 'ApexClass:Foo'],
        'cannot also be provided when using --metadata'
      );
    });

    it('does not take --post-destructive-changes with --metadata-to-delete or --destructive-changes-order', async () => {
      const destructive = await writeManifest('destructiveChanges.xml', EMPTY_MANIFEST);
      await expectRefused(
        ['--post-destructive-changes', destructive, '--metadata-to-delete', 'ApexClass:Foo'],
        'cannot also be provided when using --metadata-to-delete'
      );
      await expectRefused(
        ['--post-destructive-changes', destructive, '--destructive-changes-order', 'Pre'],
        '--destructive-changes-order=Pre cannot also be provided when using --post-destructive-changes'
      );
    });

    it('does not take --pre-destructive-changes with --post-destructive-changes, --metadata-to-delete or --destructive-changes-order', async () => {
      const destructive = await writeManifest('destructiveChangesPre.xml', EMPTY_MANIFEST);
      await expectRefused(
        ['--pre-destructive-changes', destructive, '--post-destructive-changes', destructive],
        `--post-destructive-changes=${destructive} cannot also be provided when using --pre-destructive-changes`
      );
      await expectRefused(
        ['--pre-destructive-changes', destructive, '--metadata-to-delete', 'ApexClass:Foo'],
        'cannot also be provided when using --metadata-to-delete'
      );
      await expectRefused(
        ['--pre-destructive-changes', destructive, '--destructive-changes-order', 'Pre'],
        '--destructive-changes-order=Pre cannot also be provided when using --pre-destructive-changes'
      );
    });

    it('takes --test-level with --pre-destructive-changes as the metadata', async () => {
      const destructive = await writeManifest('destructiveChangesPre.xml', manifestOf('ApexClass', 'OldClass'));

      await runCheckout(['--pre-destructive-changes', destructive, '--test-level', 'RunLocalTests']);

      expect(sentBody()).to.have.nested.property('metadata.testLevel', 'RunLocalTests');
    });

    it('takes --test-level with a manifest file as the metadata', async () => {
      const destructive = await writeManifest('destructiveChanges.xml', manifestOf('ApexClass', 'OldClass'));

      await runCheckout(['--post-destructive-changes', destructive, '--test-level', 'RunLocalTests']);

      expect(sentBody()).to.have.nested.property('metadata.testLevel', 'RunLocalTests');
    });

    it('refuses a metadata component that is not Type:Name', () =>
      expectRefused(['--metadata', 'ApexClass'], `"ApexClass" isn't a metadata component in the form Type:Name.`));
  });
});
