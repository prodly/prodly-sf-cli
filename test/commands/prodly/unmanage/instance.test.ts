import { Messages, SfError } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../../src/api/client.js';
import ProdlyUnmanageInstance from '../../../../src/commands/prodly/unmanage/instance.js';
import { terminal } from '../../../../src/helpers/terminal.js';
import { expectError } from '../../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const INSTANCE_ID = '9a2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a';

describe('prodly unmanage instance', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let isInteractive: SinonStub;
  let ask: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;

  const logs = (): string[] => uxStubs.log.getCalls().map((call) => String(call.args[0]));
  const runUnmanage = (args: string[] = []): Promise<unknown> =>
    ProdlyUnmanageInstance.run(['--control-org', controlOrg.username, '--instance-id', INSTANCE_ID, ...args]);

  beforeEach(async () => {
    await $$.stubAuths(controlOrg);
    requestStub = $$.SANDBOX.stub(api, 'request').resolves(undefined);
    isInteractive = $$.SANDBOX.stub(terminal, 'isInteractive').returns(true);
    ask = $$.SANDBOX.stub(terminal, 'ask').resolves(INSTANCE_ID);
    uxStubs = stubSfCommandUx($$.SANDBOX);
  });

  afterEach(() => {
    $$.restore();
  });

  it('asks for the instance ID, then deletes the instance for the control org', async () => {
    const result = await runUnmanage();

    expect(ask.calledOnce).to.equal(true);
    const question = String(ask.firstCall.args[0]);
    expect(question).to.include(INSTANCE_ID);
    expect(question).to.include('record mappings');
    expect(requestStub.calledOnce).to.equal(true);
    const request = requestStub.firstCall.args[0] as ApiRequest;
    expect(request.method).to.equal('DELETE');
    expect(request.path).to.equal(`/instances/${INSTANCE_ID}`);
    expect(request.body).to.equal(undefined);
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(result).to.deep.equal({ instanceId: INSTANCE_ID, unmanaged: true });
    expect(logs()).to.deep.equal([`Instance ${INSTANCE_ID} is no longer managed.`]);
  });

  it('accepts the typed ID with spaces around it', async () => {
    ask.resolves(`  ${INSTANCE_ID}\n`);

    await runUnmanage();

    expect(requestStub.calledOnce).to.equal(true);
  });

  it('unmanages nothing when the typed ID does not match', async () => {
    ask.resolves('yes');

    const result = await runUnmanage();

    expect(requestStub.called).to.equal(false);
    expect(result).to.deep.equal({ instanceId: INSTANCE_ID, unmanaged: false });
    expect(logs()).to.deep.equal(["Not unmanaged: what you typed doesn't match the instance ID."]);
  });

  it('asks nothing with --no-prompt', async () => {
    const result = await runUnmanage(['--no-prompt']);

    expect(ask.called).to.equal(false);
    expect(requestStub.calledOnce).to.equal(true);
    expect(result).to.deep.equal({ instanceId: INSTANCE_ID, unmanaged: true });
  });

  it('unmanages with --json and --no-prompt', async () => {
    const result = await runUnmanage(['--json', '--no-prompt']);

    expect(ask.called).to.equal(false);
    expect(result).to.deep.equal({ instanceId: INSTANCE_ID, unmanaged: true });
  });

  for (const [situation, args] of [
    ['with --json', ['--json']],
    ['without a terminal', []],
  ] as const) {
    it(`fails without asking ${situation} unless --no-prompt is given`, async () => {
      if (situation === 'without a terminal') isInteractive.returns(false);

      const error = await expectError(() => runUnmanage([...args]));

      expect(error.name).to.equal('ConfirmationNeeded');
      expect(error.message).to.include('--no-prompt');
      expect((error as SfError).actions?.join('\n')).to.include(
        `"sf prodly unmanage instance --control-org ${controlOrg.username} --instance-id ${INSTANCE_ID} --no-prompt"`
      );
      expect(ask.called).to.equal(false);
      expect(requestStub.called).to.equal(false);
    });
  }

  it('puts the instance ID in the path encoded', async () => {
    await ProdlyUnmanageInstance.run(['--control-org', controlOrg.username, '--instance-id', 'a/b', '--no-prompt']);

    expect((requestStub.firstCall.args[0] as ApiRequest).path).to.equal('/instances/a%2Fb');
  });

  it('passes on the API error', async () => {
    requestStub.rejects(new Error('The requested entity was not found.'));

    const error = await expectError(() => runUnmanage(['--no-prompt']));

    expect(error.message).to.equal('The requested entity was not found.');
    expect(logs()).to.deep.equal([]);
  });

  it('requires --instance-id', async () => {
    const error = await expectError(() => ProdlyUnmanageInstance.run(['--control-org', controlOrg.username]));

    expect(error.message).to.include('Missing required flag instance-id');
    expect(requestStub.called).to.equal(false);
  });
});
