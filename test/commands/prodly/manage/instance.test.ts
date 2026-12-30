import { Messages, Org } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../../src/api/client.js';
import ProdlyManageInstance from '../../../../src/commands/prodly/manage/instance.js';
import { expectError } from '../../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const JOB_STARTED = { job: { id: 'job-1', status: 'QUEUED' } };
const CONNECTION_ID = 'a085g00000CoNnEAAV';

describe('prodly manage instance', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  const targetOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let isScratch: SinonStub;
  let isSandbox: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;

  const logs = (): string[] => uxStubs.log.getCalls().map((call) => String(call.args[0]));
  const sentRequest = (): ApiRequest => {
    expect(requestStub.callCount, 'one request').to.equal(1);
    return requestStub.firstCall.args[0] as ApiRequest;
  };
  const runManage = (args: string[] = []): Promise<unknown> =>
    ProdlyManageInstance.run([
      '--control-org',
      controlOrg.username,
      '--target-org',
      targetOrg.username,
      '--label',
      'UAT',
      ...args,
    ]);

  beforeEach(async () => {
    await $$.stubAuths(controlOrg, targetOrg);
    requestStub = $$.SANDBOX.stub(api, 'request').resolves(JOB_STARTED);
    isScratch = $$.SANDBOX.stub(Org.prototype, 'determineIfScratch').resolves(false);
    isSandbox = $$.SANDBOX.stub(Org.prototype, 'determineIfSandbox').resolves(true);
    uxStubs = stubSfCommandUx($$.SANDBOX);
  });

  afterEach(() => {
    $$.restore();
  });

  it("posts the target org's details for the control org and prints the job ID", async () => {
    const result = await runManage();

    const request = sentRequest();
    expect(request.method).to.equal('POST');
    expect(request.path).to.equal('/instances');
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(request.body).to.deep.equal({
      orgId: targetOrg.orgId,
      label: 'UAT',
      instanceUrl: targetOrg.instanceUrl,
      username: targetOrg.username,
      orgType: 'Sandbox',
    });
    expect(result).to.deep.equal(JOB_STARTED);
    expect(logs()).to.deep.equal([
      'Managing the org started. Job ID: job-1',
      `Run "sf prodly get job --control-org ${controlOrg.username} --job-id job-1" to follow it, then "sf prodly list instance --control-org ${controlOrg.username}" to find the new instance's ID.`,
    ]);
  });

  it("never sends the target org's access token", async () => {
    await runManage();

    expect(JSON.stringify(sentRequest().body)).to.not.include(targetOrg.accessToken);
  });

  for (const [scratch, sandbox, orgType] of [
    [true, true, 'Scratch Org'],
    [false, true, 'Sandbox'],
    [false, false, 'Production'],
  ] as const) {
    it(`sends the org type ${orgType}`, async () => {
      isScratch.resolves(scratch);
      isSandbox.resolves(sandbox);

      await runManage();

      expect(sentRequest().body).to.have.property('orgType', orgType);
    });
  }

  it('sends only the org ID, the label and the connection ID with --connection-id', async () => {
    await runManage(['--connection-id', CONNECTION_ID]);

    expect(sentRequest().body).to.deep.equal({ orgId: targetOrg.orgId, label: 'UAT', connectionId: CONNECTION_ID });
    expect(isScratch.called).to.equal(false);
    expect(isSandbox.called).to.equal(false);
  });

  it('passes on the API error', async () => {
    requestStub.rejects(new Error('Instance already managed'));

    const error = await expectError(() => runManage());

    expect(error.message).to.equal('Instance already managed');
    expect(logs()).to.deep.equal([]);
  });

  describe('flag rules', () => {
    it('requires --label', async () => {
      const error = await expectError(() =>
        ProdlyManageInstance.run(['--control-org', controlOrg.username, '--target-org', targetOrg.username])
      );

      expect(error.message).to.include('Missing required flag label');
      expect(requestStub.called).to.equal(false);
    });

    it('requires a control org', async () => {
      const error = await expectError(() =>
        ProdlyManageInstance.run(['--target-org', targetOrg.username, '--label', 'UAT'])
      );

      expect(error.message).to.include('Missing required flag control-org');
      expect(requestStub.called).to.equal(false);
    });

    it('takes a connection record ID only, not a connection name', async () => {
      const error = await expectError(() => runManage(['--connection-id', 'UAT connection']));

      expect(error.message).to.include('--connection-id');
      expect(requestStub.called).to.equal(false);
    });

    for (const flag of ['--version', '--comment', '--refresh', '--wait', '-i']) {
      it(`has no ${flag} flag`, async () => {
        const error = await expectError(() => runManage([flag]));

        expect(error.message).to.include(`Nonexistent flag: ${flag}`);
        expect(requestStub.called).to.equal(false);
      });
    }
  });
});
