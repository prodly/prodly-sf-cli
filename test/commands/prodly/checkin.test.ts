import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../src/api/client.js';
import { Job } from '../../../src/api/types.js';
import ProdlyCheckin from '../../../src/commands/prodly/checkin.js';
import { clock } from '../../../src/helpers/clock.js';
import { expectError } from '../../expect-error.js';

const INSTANCE_ID = 'f50616b6-57b1-4941-802f-ee0e2506f217';
const DATA_SET_ID = 'a0B5g00000AbCdEEAZ';
const PLAN_ID = 'a0C5g00000XyZaBEAZ';
const JOB_STARTED = { job: { id: 'job-1', status: 'QUEUED' } };
const RESULT_ID = 'a0Q5g00000ReSuLTAA';
const RESULT_URL = `https://example.my.salesforce.com/lightning/n/PDRI__AppOpsRelease?PDRI__action=dr&PDRI__deploymentResultId=${RESULT_ID}`;
const RESULT_LINK = { deploymentResultId: RESULT_ID, deploymentResultUrl: RESULT_URL };
const NO_RESULT_LINK = { deploymentResultId: null, deploymentResultUrl: null };
const jobOf = (fields: Partial<Job> = {}): Job => ({
  id: 'job-1',
  operation: 'CHECKIN',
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
const EMPTY_MANIFEST =
  '<?xml version="1.0" encoding="UTF-8"?>\n<Package xmlns="http://soap.sforce.com/2006/04/metadata"><version>62.0</version></Package>';
const MANIFEST =
  '<Package xmlns="http://soap.sforce.com/2006/04/metadata"><types><members>PricingService</members><name>ApexClass</name></types><version>62.0</version></Package>';

describe('prodly checkin', () => {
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

  const runCheckin = (flags: string[]): Promise<unknown> =>
    ProdlyCheckin.run([
      '--control-org',
      controlOrg.username,
      '--instance-id',
      INSTANCE_ID,
      '--commit-message',
      'Sprint 12 config',
      ...flags,
    ]);

  const sentRequest = (): ApiRequest => {
    const posts = requestStub.getCalls().filter((call) => (call.args[0] as ApiRequest).method === 'POST');
    expect(posts, 'one check-in request').to.have.length(1);
    return posts[0].args[0] as ApiRequest;
  };

  // The body as it goes on the wire: fields left undefined are not sent.
  const sentBody = (): unknown => JSON.parse(JSON.stringify(sentRequest().body)) as unknown;

  const logs = (): unknown[] => uxStubs.log.getCalls().map((call) => call.args[0] as unknown);

  const expectRefused = async (flags: string[], message: string): Promise<void> => {
    const error = await expectError(() => runCheckin(flags));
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
    dir = await mkdtemp(join(tmpdir(), 'prodly-checkin-'));
  });

  afterEach(async () => {
    $$.restore();
    await rm(dir, { recursive: true, force: true });
  });

  it('posts the check-in for the control org and prints the job ID and the deployment result link', async () => {
    const result = await runCheckin(['--data-set-id', DATA_SET_ID]);

    const request = sentRequest();
    expect(request.method).to.equal('POST');
    expect(request.path).to.equal('/checkin');
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(sentBody()).to.deep.equal({
      instanceId: INSTANCE_ID,
      commitMessage: 'Sprint 12 config',
      dataSetId: DATA_SET_ID,
    });
    expect(result).to.deep.equal({ ...JOB_STARTED, ...RESULT_LINK });
    expect(logs()).to.deep.equal([
      'Check-in started. Job ID: job-1',
      `Deployment result ID: ${RESULT_ID}`,
      `See it in Prodly: ${RESULT_URL}`,
    ]);
  });

  it('notes that the deployment result is not there yet, without failing', async () => {
    getJobStub.resolves(jobOf(NO_RESULT_LINK));

    const result = await runCheckin(['--data-set-id', DATA_SET_ID]);

    expect(result).to.deep.equal({ ...JOB_STARTED, ...NO_RESULT_LINK });
    expect(logs().at(-1)).to.equal(
      `Prodly hasn't created the deployment result yet. Run "sf prodly get job --control-org ${controlOrg.username} --job-id job-1" to find it later.`
    );
  });

  it('notes a failed look for the deployment result with a line that names the check-in', async () => {
    getJobStub.rejects(new Error('Prodly is unavailable right now (HTTP 503).\nRequest ID: req-1'));

    const result = await runCheckin(['--data-set-id', DATA_SET_ID]);

    expect(result).to.deep.equal({ ...JOB_STARTED, ...NO_RESULT_LINK });
    expect(logs()[1]).to.equal(
      `Couldn't look up the deployment result, but the check-in goes on. Run "sf prodly get job --control-org ${controlOrg.username} --job-id job-1" to find it later. The error: Prodly is unavailable right now (HTTP 503).`
    );
  });

  it('sends every flag in its field', async () => {
    await runCheckin([
      '--branch',
      'feature/pricing',
      '--notes',
      'Pipeline run 7',
      '--data-set-id',
      DATA_SET_ID,
      '--filter',
      "Region__c = 'EMEA'",
      '--data-folder-id',
      'a3d5g00000AaAaAAAA',
      '--metadata-folder-id',
      'a3d5g00000BbBbBAAA',
      '--metadata',
      'ApexClass:PricingService',
      '--metadata',
      'ApexClass:PricingRules',
    ]);

    expect(sentBody()).to.deep.equal({
      instanceId: INSTANCE_ID,
      commitMessage: 'Sprint 12 config',
      branch: 'feature/pricing',
      notes: 'Pipeline run 7',
      dataSetId: DATA_SET_ID,
      queryFilter: { filter: "Region__c = 'EMEA'" },
      dataFolder: 'a3d5g00000AaAaAAAA',
      metadataFolder: 'a3d5g00000BbBbBAAA',
      metadata: { components: [{ type: 'ApexClass', ids: ['PricingService', 'PricingRules'] }] },
    });
  });

  it('checks in a deployment plan', async () => {
    await runCheckin(['-p', PLAN_ID]);

    expect(sentBody()).to.deep.equal({
      instanceId: INSTANCE_ID,
      commitMessage: 'Sprint 12 config',
      deploymentPlanId: PLAN_ID,
    });
  });

  it('leaves the rule that something must be checked in to the API', async () => {
    await runCheckin([]);

    expect(sentBody()).to.deep.equal({ instanceId: INSTANCE_ID, commitMessage: 'Sprint 12 config' });
  });

  it('passes on the API error', async () => {
    postStub.rejects(new Error('Managed instance not found'));

    const error = await expectError(() => runCheckin(['--data-set-id', DATA_SET_ID]));

    expect(error.message).to.equal('Managed instance not found');
    expect(uxStubs.log.called).to.equal(false);
  });

  describe('manifest file', () => {
    it('checks in the components of --manifest', async () => {
      await runCheckin(['--manifest', await writeManifest(MANIFEST)]);

      expect(sentBody()).to.have.deep.property('metadata', {
        components: [{ type: 'ApexClass', ids: ['PricingService'] }],
      });
    });

    it('starts no check-in when the manifest leaves nothing to check in', async () => {
      const result = await runCheckin(['--manifest', await writeManifest(EMPTY_MANIFEST)]);

      expect(requestStub.called).to.equal(false);
      expect(result).to.deep.equal({ job: null, ...NO_RESULT_LINK });
      expect(logs()).to.deep.equal([
        'Nothing to check in. The manifest lists no components, and no data set or deployment plan was given.',
      ]);
    });

    it('checks in only data when the manifest is empty and a data set is given', async () => {
      await runCheckin(['--manifest', await writeManifest(EMPTY_MANIFEST), '--data-set-id', DATA_SET_ID]);

      expect(sentBody()).to.deep.equal({
        instanceId: INSTANCE_ID,
        commitMessage: 'Sprint 12 config',
        dataSetId: DATA_SET_ID,
      });
    });
  });

  describe('flag rules', () => {
    it('requires --instance-id', async () => {
      const error = await expectError(() =>
        ProdlyCheckin.run(['--control-org', controlOrg.username, '--commit-message', 'm'])
      );
      expect(error.message).to.include('Missing required flag instance-id');
    });

    it('requires --commit-message', async () => {
      const error = await expectError(() =>
        ProdlyCheckin.run(['--control-org', controlOrg.username, '--instance-id', INSTANCE_ID])
      );
      expect(error.message).to.include('Missing required flag commit-message');
    });

    it('requires a control org, even when target-org is set', async () => {
      await $$.stubConfig({ 'target-org': controlOrg.username });
      const error = await expectError(() => ProdlyCheckin.run(['--instance-id', INSTANCE_ID, '--commit-message', 'm']));
      expect(error.message).to.include('Missing required flag control-org');
    });

    it('takes a 15- or 18-character record ID for the data set', () =>
      expectRefused(['--data-set-id', 'a0B5g'], 'The id must be 15 or 18 characters'));

    it('does not take a data set and a deployment plan together', () =>
      expectRefused(
        ['--data-set-id', DATA_SET_ID, '--deployment-plan-id', PLAN_ID],
        `--deployment-plan-id=${PLAN_ID} cannot also be provided when using --data-set-id`
      ));

    it('takes --filter only with --data-set-id', () =>
      expectRefused(
        ['--deployment-plan-id', PLAN_ID, '--filter', 'X'],
        'All of the following must be provided when using --filter: --data-set-id'
      ));

    it('does not take --manifest with --metadata', async () =>
      expectRefused(
        ['--metadata', 'ApexClass:Foo', '--manifest', await writeManifest(MANIFEST)],
        'cannot also be provided when using --metadata'
      ));

    it('has no flags to wait, validate, run tests or delete metadata', async () => {
      for (const flag of ['--wait', '--validation', '--test-level', '--metadata-to-delete', '--deactivate-events']) {
        // eslint-disable-next-line no-await-in-loop
        const error = await expectError(() => runCheckin([flag]));
        expect(error.message, flag).to.include(`Nonexistent flag: ${flag}`);
      }
      expect(requestStub.called).to.equal(false);
    });

    it('refuses a metadata component that is not Type:Name', () =>
      expectRefused(['--metadata', 'PricingService'], '"PricingService" isn\'t a metadata component'));
  });
});
