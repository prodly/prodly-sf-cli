import { Messages } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../../src/api/client.js';
import ProdlyUnlinkBranch from '../../../../src/commands/prodly/unlink/branch.js';
import { expectError } from '../../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const INSTANCE_ID = '9a2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a';

describe('prodly unlink branch', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;

  const logs = (): string[] => uxStubs.log.getCalls().map((call) => String(call.args[0]));
  const runUnlink = (instanceId = INSTANCE_ID): Promise<unknown> =>
    ProdlyUnlinkBranch.run(['--control-org', controlOrg.username, '--instance-id', instanceId]);

  beforeEach(async () => {
    await $$.stubAuths(controlOrg);
    requestStub = $$.SANDBOX.stub(api, 'request').resolves(undefined);
    uxStubs = stubSfCommandUx($$.SANDBOX);
  });

  afterEach(() => {
    $$.restore();
  });

  it("deletes the instance's branch link for the control org", async () => {
    const result = await runUnlink();

    expect(requestStub.calledOnce).to.equal(true);
    const request = requestStub.firstCall.args[0] as ApiRequest;
    expect(request.method).to.equal('DELETE');
    expect(request.path).to.equal(`/instances/${INSTANCE_ID}/branch`);
    expect(request.body).to.equal(undefined);
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(result).to.deep.equal({ instanceId: INSTANCE_ID });
    expect(logs()).to.deep.equal([`Instance ${INSTANCE_ID} is no longer linked to a branch.`]);
  });

  it('puts the instance ID in the path encoded', async () => {
    await runUnlink('a/b');

    expect((requestStub.firstCall.args[0] as ApiRequest).path).to.equal('/instances/a%2Fb/branch');
  });

  it('passes on the API error', async () => {
    requestStub.rejects(new Error('The instance has no branch'));

    const error = await expectError(() => runUnlink());

    expect(error.message).to.equal('The instance has no branch');
    expect(logs()).to.deep.equal([]);
  });

  it('requires --instance-id', async () => {
    const error = await expectError(() => ProdlyUnlinkBranch.run(['--control-org', controlOrg.username]));

    expect(error.message).to.include('Missing required flag instance-id');
    expect(requestStub.called).to.equal(false);
  });
});
