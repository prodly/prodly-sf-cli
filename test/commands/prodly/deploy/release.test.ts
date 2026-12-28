import { Messages } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../../src/api/client.js';
import ProdlyDeployRelease from '../../../../src/commands/prodly/deploy/release.js';
import { expectError } from '../../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const STARTED = { id: 'release-deployment-1' };
const RELEASE_ID = 'a5H5g000000RelEAAS';
const INSTANCE_ID = '9a2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a';

describe('prodly deploy release', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;

  const logs = (): string[] => uxStubs.log.getCalls().map((call) => String(call.args[0]));
  const sentRequest = (): ApiRequest => {
    expect(requestStub.callCount, 'one request').to.equal(1);
    return requestStub.firstCall.args[0] as ApiRequest;
  };
  const runDeploy = (args: string[] = []): Promise<unknown> =>
    ProdlyDeployRelease.run([
      '--control-org',
      controlOrg.username,
      '--release-id',
      RELEASE_ID,
      '--instance-id',
      INSTANCE_ID,
      ...args,
    ]);

  beforeEach(async () => {
    await $$.stubAuths(controlOrg);
    requestStub = $$.SANDBOX.stub(api, 'request').resolves(STARTED);
    uxStubs = stubSfCommandUx($$.SANDBOX);
  });

  afterEach(() => {
    $$.restore();
  });

  it('posts the deployment of the release for the control org and prints its ID', async () => {
    const result = await runDeploy();

    const request = sentRequest();
    expect(request.method).to.equal('POST');
    expect(request.path).to.equal(`/releases/${RELEASE_ID}/deployment`);
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(request.body).to.deep.equal({ targetInstanceId: INSTANCE_ID });
    expect(result).to.deep.equal(STARTED);
    expect(logs()).to.deep.equal(['Release deployment started. ID: release-deployment-1']);
  });

  it('never points to prodly get job, which cannot read a release deployment', async () => {
    await runDeploy();

    expect(logs().join('\n')).not.to.include('get job');
  });

  it('sends --validation', async () => {
    await runDeploy(['--validation']);

    expect(sentRequest().body).to.deep.equal({ targetInstanceId: INSTANCE_ID, validation: true });
  });

  it('sends --deactivate-events', async () => {
    await runDeploy(['--deactivate-events']);

    expect(sentRequest().body).to.deep.equal({ targetInstanceId: INSTANCE_ID, deactivateEvents: true });
  });

  it('puts the release ID in the path encoded', async () => {
    await ProdlyDeployRelease.run([
      '--control-org',
      controlOrg.username,
      '--release-id',
      'a/b',
      '--instance-id',
      INSTANCE_ID,
    ]);

    expect(sentRequest().path).to.equal('/releases/a%2Fb/deployment');
  });

  it('passes on the API error', async () => {
    requestStub.rejects(new Error('Release not found'));

    const error = await expectError(() => runDeploy());

    expect(error.message).to.equal('Release not found');
    expect(logs()).to.deep.equal([]);
  });

  describe('flag rules', () => {
    it('requires --release-id', async () => {
      const error = await expectError(() =>
        ProdlyDeployRelease.run(['--control-org', controlOrg.username, '--instance-id', INSTANCE_ID])
      );

      expect(error.message).to.include('Missing required flag release-id');
      expect(requestStub.called).to.equal(false);
    });

    it('requires --instance-id', async () => {
      const error = await expectError(() =>
        ProdlyDeployRelease.run(['--control-org', controlOrg.username, '--release-id', RELEASE_ID])
      );

      expect(error.message).to.include('Missing required flag instance-id');
      expect(requestStub.called).to.equal(false);
    });

    it('requires --control-org', async () => {
      const error = await expectError(() =>
        ProdlyDeployRelease.run(['--release-id', RELEASE_ID, '--instance-id', INSTANCE_ID])
      );

      expect(error.message).to.include('Missing required flag control-org');
      expect(requestStub.called).to.equal(false);
    });

    for (const order of [
      ['--validation', '--deactivate-events'],
      ['-e', '--validation'],
    ]) {
      it(`refuses ${order.join(' with ')} before any request`, async () => {
        const error = await expectError(() => runDeploy(order));

        expect(error.message).to.include('--deactivate-events=true cannot also be provided when using --validation');
        expect(requestStub.called).to.equal(false);
      });
    }

    it('has no --wait flag', async () => {
      const error = await expectError(() => runDeploy(['--wait']));

      expect(error.message).to.include('Nonexistent flag: --wait');
    });
  });
});
