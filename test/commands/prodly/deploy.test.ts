import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SfError } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../src/api/client.js';
import { Job, JobMetadata } from '../../../src/api/types.js';
import ProdlyDeploy from '../../../src/commands/prodly/deploy.js';
import { clock } from '../../../src/helpers/clock.js';
import { expectError } from '../../expect-error.js';

const SOURCE_ID = '3c8f2a71-6d4e-4b9a-9f15-2e7d0c4a8b13';
const TARGET_ID = 'f50616b6-57b1-4941-802f-ee0e2506f217';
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
  operation: 'DEPLOY',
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
const MANIFEST =
  '<Package xmlns="http://soap.sforce.com/2006/04/metadata"><types><members>PricingService</members><name>ApexClass</name></types><version>62.0</version></Package>';

describe('prodly deploy', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let postStub: SinonStub;
  let getJobStub: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;
  let dir: string;

  const writeManifest = async (xml: string): Promise<string> => {
    const file = join(dir, 'package.xml');
    await writeFile(file, xml);
    return file;
  };

  const runDeploy = (flags: string[]): Promise<unknown> =>
    ProdlyDeploy.run([
      '--control-org',
      controlOrg.username,
      '--source-instance-id',
      SOURCE_ID,
      '--target-instance-id',
      TARGET_ID,
      '--name',
      'CI deployment',
      ...flags,
    ]);

  const sentRequest = (): ApiRequest => {
    const posts = requestStub.getCalls().filter((call) => (call.args[0] as ApiRequest).method === 'POST');
    expect(posts, 'one deployment request').to.have.length(1);
    return posts[0].args[0] as ApiRequest;
  };

  // The body as it goes on the wire: fields left undefined are not sent.
  const sentBody = (): unknown => JSON.parse(JSON.stringify(sentRequest().body)) as unknown;

  const logs = (): unknown[] => uxStubs.log.getCalls().map((call) => call.args[0] as unknown);

  const expectRefused = async (flags: string[], message: string): Promise<void> => {
    const error = await expectError(() => runDeploy(flags));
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
    $$.SANDBOX.stub(clock, 'sleep').resolves();
    uxStubs = stubSfCommandUx($$.SANDBOX);
    dir = await mkdtemp(join(tmpdir(), 'prodly-deploy-'));
  });

  afterEach(async () => {
    $$.restore();
    await rm(dir, { recursive: true, force: true });
  });

  it('posts the deployment for the control org and prints the job ID and the deployment result link', async () => {
    const result = await runDeploy(['--data-set-id', DATA_SET_ID]);

    const request = sentRequest();
    expect(request.path).to.equal('/deployment');
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(sentBody()).to.deep.equal({
      sourceInstanceId: SOURCE_ID,
      targetInstanceId: TARGET_ID,
      name: 'CI deployment',
      dataSetId: DATA_SET_ID,
    });
    expect(result).to.deep.equal({ ...JOB_STARTED, ...RESULT_LINK });
    expect(logs()).to.deep.equal([
      'Deployment started. Job ID: job-1',
      `Deployment result ID: ${RESULT_ID}`,
      `See it in Prodly: ${RESULT_URL}`,
    ]);
  });

  it('sends every flag in its field', async () => {
    await runDeploy([
      '--data-set-id',
      DATA_SET_ID,
      '--filter',
      "Region__c = 'EMEA'",
      '--notes',
      'Pipeline run 7',
      '--validation',
      '--deactivate-events',
      '--metadata',
      'ApexClass:PricingService',
      '--metadata',
      'CustomObject:Invoice__c',
      '--metadata',
      'ApexClass:PricingRules',
      '--test-level',
      'RunSpecifiedTests',
      '--tests',
      'PricingServiceTest',
      '--tests',
      'PricingRulesTest',
      '--no-metadata-rollback-on-failure',
    ]);

    expect(sentBody()).to.deep.equal({
      sourceInstanceId: SOURCE_ID,
      targetInstanceId: TARGET_ID,
      name: 'CI deployment',
      notes: 'Pipeline run 7',
      dataSetId: DATA_SET_ID,
      queryFilter: { filter: "Region__c = 'EMEA'" },
      validation: true,
      deactivateEvents: true,
      metadata: {
        components: [
          { type: 'ApexClass', ids: ['PricingService', 'PricingRules'] },
          { type: 'CustomObject', ids: ['Invoice__c'] },
        ],
        testLevel: 'RunSpecifiedTests',
        apexTestClasses: ['PricingServiceTest', 'PricingRulesTest'],
        rollbackOnFailure: false,
      },
    });
  });

  it('deploys a deployment plan', async () => {
    await runDeploy(['-p', PLAN_ID]);

    expect(sentBody()).to.deep.equal({
      sourceInstanceId: SOURCE_ID,
      targetInstanceId: TARGET_ID,
      name: 'CI deployment',
      deploymentPlanId: PLAN_ID,
    });
  });

  it("clears the data set's own filter with an empty query filter", async () => {
    await runDeploy(['--data-set-id', DATA_SET_ID, '--filter', '']);

    expect(sentBody()).to.have.deep.property('queryFilter', { filter: null, limit: null, orderBy: null });
  });

  it('asks for metadata rollback on failure by default and sends tests only with RunSpecifiedTests', async () => {
    await runDeploy(['--metadata', 'ApexClass:Foo', '--test-level', 'RunLocalTests', '--tests', 'FooTest']);

    expect(sentBody()).to.have.deep.property('metadata', {
      components: [{ type: 'ApexClass', ids: ['Foo'] }],
      testLevel: 'RunLocalTests',
      rollbackOnFailure: true,
    });
  });

  it('leaves the rule that something must be deployed to the API', async () => {
    await runDeploy([]);

    expect(sentBody()).to.deep.equal({
      sourceInstanceId: SOURCE_ID,
      targetInstanceId: TARGET_ID,
      name: 'CI deployment',
    });
  });

  it('passes on the API error', async () => {
    postStub.rejects(new Error('Managed instance not found'));

    const error = await expectError(() => runDeploy(['--data-set-id', DATA_SET_ID]));

    expect(error.message).to.equal('Managed instance not found');
    expect(uxStubs.log.called).to.equal(false);
  });

  describe('manifest file', () => {
    it('deploys the components of --manifest', async () => {
      await runDeploy(['--manifest', await writeManifest(MANIFEST)]);

      expect(sentBody()).to.have.deep.property('metadata', {
        components: [{ type: 'ApexClass', ids: ['PricingService'] }],
        rollbackOnFailure: true,
      });
    });

    it('starts no deployment when the manifest leaves nothing to deploy', async () => {
      const result = await runDeploy(['--manifest', await writeManifest(EMPTY_MANIFEST)]);

      expect(requestStub.called).to.equal(false);
      expect(result).to.deep.equal({ job: null, ...NO_RESULT_LINK });
      expect(logs()).to.deep.equal([
        'Nothing to deploy. The manifest lists no components, and no data set or deployment plan was given.',
      ]);
    });

    it('runs a data-only deployment when the manifest is empty and a data set is given', async () => {
      await runDeploy(['--manifest', await writeManifest(EMPTY_MANIFEST), '--data-set-id', DATA_SET_ID]);

      expect(sentBody()).to.deep.equal({
        sourceInstanceId: SOURCE_ID,
        targetInstanceId: TARGET_ID,
        name: 'CI deployment',
        dataSetId: DATA_SET_ID,
      });
    });
  });

  describe('deployment result link', () => {
    it('stops looking after a failed look with a note that names the deployment', async () => {
      getJobStub.rejects(new Error('Prodly is unavailable right now (HTTP 503).\nRequest ID: req-1'));

      const result = await runDeploy(['--data-set-id', DATA_SET_ID]);

      expect(result).to.deep.equal({ ...JOB_STARTED, ...NO_RESULT_LINK });
      expect(logs()[1]).to.equal(
        `Couldn't look up the deployment result, but the deployment goes on. Run "sf prodly get job --control-org ${controlOrg.username} --job-id job-1" to find it later. The error: Prodly is unavailable right now (HTTP 503).`
      );
    });
  });

  describe('--wait', () => {
    const METADATA = ['--metadata', 'ApexClass:PricingService'];

    it('waits for the metadata result and returns it on Success', async () => {
      const succeeded = metadataOf({ status: 'Succeeded', result: 'Success' });
      getJobStub.onCall(1).resolves(jobOf({ metadata: metadataOf({ status: 'In Progress' }) }));
      getJobStub.onCall(2).resolves(jobOf({ metadata: succeeded }));

      const result = await runDeploy([...METADATA, '--wait']);

      expect(result).to.deep.equal({ job: { id: 'job-1', status: 'STARTED' }, ...RESULT_LINK, metadata: succeeded });
      expect(logs().slice(3)).to.deep.equal([
        'Waiting for the metadata to finish. Checking every 30 seconds.',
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

      await runDeploy([...METADATA, '--validation', '--wait']);

      expect(logs().slice(-2)).to.deep.equal(['The metadata validation succeeded.', `Validation ID: ${VALIDATION_ID}`]);
    });

    it("fails with Prodly's error and the link when the result is not Success", async () => {
      const failed = metadataOf({ status: 'Failed', result: 'Failure', error: 'PricingServiceTest: 1 test failed.' });
      getJobStub.onCall(1).resolves(jobOf({ status: 'COMPLETED', metadata: failed }));

      const error = await expectError(() => runDeploy([...METADATA, '--wait']));

      expect(error.name).to.equal('MetadataDeploymentFailed');
      expect(error.message).to.equal(
        'The metadata deployment finished with the result Failure.\nPricingServiceTest: 1 test failed.'
      );
      expect((error as SfError).actions).to.deep.equal([`See the deployment result in Prodly: ${RESULT_URL}`]);
    });

    it('gives up after 20 failed looks in a row with an action that names the deployment', async () => {
      getJobStub.onCall(0).resolves(jobOf());
      getJobStub.rejects(new Error('Your session expired.'));

      const error = await expectError(() => runDeploy([...METADATA, '--wait']));

      expect(error.name).to.equal('WaitFailed');
      expect((error as SfError).actions).to.deep.equal([
        `The deployment may still be running. Run "sf prodly get job --control-org ${controlOrg.username} --job-id job-1" to check it.`,
      ]);
    });

    it('does not wait for a data-only deployment', async () => {
      const result = await runDeploy(['--data-set-id', DATA_SET_ID, '--wait']);

      expect(getJobStub.callCount).to.equal(1);
      expect(result).to.deep.equal({ ...JOB_STARTED, ...RESULT_LINK });
      expect(logs().at(-1)).to.equal('Not waiting: --wait waits for metadata, and this deployment moves only data.');
    });
  });

  describe('flag rules', () => {
    const run = (flags: string[]): Promise<unknown> =>
      ProdlyDeploy.run(['--control-org', controlOrg.username, '--data-set-id', DATA_SET_ID, ...flags]);

    it('requires --source-instance-id', async () => {
      const error = await expectError(() => run(['--target-instance-id', TARGET_ID, '--name', 'n']));
      expect(error.message).to.include('Missing required flag source-instance-id');
    });

    it('requires --target-instance-id', async () => {
      const error = await expectError(() => run(['--source-instance-id', SOURCE_ID, '--name', 'n']));
      expect(error.message).to.include('Missing required flag target-instance-id');
    });

    it('requires --name', async () => {
      const error = await expectError(() =>
        run(['--source-instance-id', SOURCE_ID, '--target-instance-id', TARGET_ID])
      );
      expect(error.message).to.include('Missing required flag name');
    });

    it('requires a control org, even when target-org is set', async () => {
      await $$.stubConfig({ 'target-org': controlOrg.username });
      const error = await expectError(() =>
        ProdlyDeploy.run(['--source-instance-id', SOURCE_ID, '--target-instance-id', TARGET_ID, '--name', 'n'])
      );
      expect(error.message).to.include('Missing required flag control-org');
    });

    it('does not take a data set and a deployment plan together', () =>
      expectRefused(
        ['--data-set-id', DATA_SET_ID, '--deployment-plan-id', PLAN_ID],
        `--deployment-plan-id=${PLAN_ID} cannot also be provided when using --data-set-id`
      ));

    it('does not take --validation with --deployment-plan-id', () =>
      expectRefused(
        ['--deployment-plan-id', PLAN_ID, '--validation'],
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
      await runDeploy(['--deployment-plan-id', PLAN_ID, '--deactivate-events']);

      expect(sentBody()).to.have.property('deactivateEvents', true);
    });

    it('takes --test-level only with components to deploy', () =>
      expectRefused(
        ['--data-set-id', DATA_SET_ID, '--test-level', 'RunLocalTests'],
        'One of the following must be provided when using --test-level: --metadata, --manifest'
      ));

    it('takes --test-level with a manifest file as the metadata', async () => {
      await runDeploy(['--manifest', await writeManifest(MANIFEST), '--test-level', 'RunLocalTests']);

      expect(sentBody()).to.have.nested.property('metadata.testLevel', 'RunLocalTests');
    });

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

    it('does not take --manifest with --metadata', async () =>
      expectRefused(
        ['--metadata', 'ApexClass:Foo', '--manifest', await writeManifest(MANIFEST)],
        'cannot also be provided when using --metadata'
      ));

    it('has no flags to delete metadata, to pick a branch or folder, or to quick deploy', async () => {
      for (const flag of [
        '--metadata-to-delete',
        '--pre-destructive-changes',
        '--post-destructive-changes',
        '--branch',
        '--data-folder-id',
        '--metadata-folder-id',
        '--validation-id',
      ]) {
        // eslint-disable-next-line no-await-in-loop
        const error = await expectError(() => runDeploy([flag, 'x']));
        expect(error.message, flag).to.include(`Nonexistent flag: ${flag}`);
      }
      expect(requestStub.called).to.equal(false);
    });

    it('refuses a metadata component that is not Type:Name', () =>
      expectRefused(['--metadata', 'PricingService'], '"PricingService" isn\'t a metadata component'));
  });
});
