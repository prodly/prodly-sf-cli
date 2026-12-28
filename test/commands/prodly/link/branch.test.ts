import { Messages } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../../src/api/client.js';
import ProdlyLinkBranch from '../../../../src/commands/prodly/link/branch.js';
import { expectError } from '../../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const JOB_STARTED = { job: { id: 'job-1', status: 'QUEUED' } };
const INSTANCE_ID = '9a2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a';

describe('prodly link branch', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;

  const logs = (): string[] => uxStubs.log.getCalls().map((call) => String(call.args[0]));
  const sentRequest = (): ApiRequest => {
    expect(requestStub.callCount, 'one request').to.equal(1);
    return requestStub.firstCall.args[0] as ApiRequest;
  };
  const runLink = (args: string[] = []): Promise<unknown> =>
    ProdlyLinkBranch.run([
      '--control-org',
      controlOrg.username,
      '--instance-id',
      INSTANCE_ID,
      '--source-branch',
      'main',
      ...args,
    ]);

  beforeEach(async () => {
    await $$.stubAuths(controlOrg);
    requestStub = $$.SANDBOX.stub(api, 'request').resolves(JOB_STARTED);
    uxStubs = stubSfCommandUx($$.SANDBOX);
  });

  afterEach(() => {
    $$.restore();
  });

  it("puts the instance's branch for the control org and prints the job ID", async () => {
    const result = await runLink();

    const request = sentRequest();
    expect(request.method).to.equal('PUT');
    expect(request.path).to.equal(`/instances/${INSTANCE_ID}/branch`);
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(request.body).to.deep.equal({ sourceBranch: 'main' });
    expect(result).to.deep.equal(JOB_STARTED);
    expect(logs()).to.deep.equal([
      'Linking the branch started. Job ID: job-1',
      'Run "prodly get job --job-id job-1" to follow it.',
    ]);
  });

  it('sends the new branch with --new-branch', async () => {
    await runLink(['--new-branch', 'uat']);

    expect(sentRequest().body).to.deep.equal({ sourceBranch: 'main', newBranch: 'uat' });
  });

  it('puts the instance ID in the path encoded', async () => {
    await ProdlyLinkBranch.run([
      '--control-org',
      controlOrg.username,
      '--instance-id',
      'a/b',
      '--source-branch',
      'main',
    ]);

    expect(sentRequest().path).to.equal('/instances/a%2Fb/branch');
  });

  it('passes on the API error', async () => {
    requestStub.rejects(new Error('Branch not found'));

    const error = await expectError(() => runLink());

    expect(error.message).to.equal('Branch not found');
    expect(logs()).to.deep.equal([]);
  });

  describe('flag rules', () => {
    it('requires --instance-id', async () => {
      const error = await expectError(() =>
        ProdlyLinkBranch.run(['--control-org', controlOrg.username, '--source-branch', 'main'])
      );

      expect(error.message).to.include('Missing required flag instance-id');
      expect(requestStub.called).to.equal(false);
    });

    it('requires --source-branch', async () => {
      const error = await expectError(() =>
        ProdlyLinkBranch.run(['--control-org', controlOrg.username, '--instance-id', INSTANCE_ID])
      );

      expect(error.message).to.include('Missing required flag source-branch');
      expect(requestStub.called).to.equal(false);
    });

    it('has no --wait flag', async () => {
      const error = await expectError(() => runLink(['--wait']));

      expect(error.message).to.include('Nonexistent flag: --wait');
    });
  });
});
