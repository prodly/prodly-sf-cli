import { Messages } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../../src/api/client.js';
import ProdlyCreateScratchOrg from '../../../../src/commands/prodly/create/scratch-org.js';
import { expectError } from '../../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const JOB_STARTED = { job: { id: 'job-1', status: 'QUEUED' } };
const CHANGE_TYPE_ID = 'a1h5g000000ChTyAAK';
const REQUIRED = [
  '--change-type-id',
  CHANGE_TYPE_ID,
  '--name',
  'Pricing feature',
  '--admin-email',
  'admin@example.com',
];

describe('prodly create scratch-org', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;

  const logs = (): string[] => uxStubs.log.getCalls().map((call) => String(call.args[0]));
  const sentRequest = (): ApiRequest => {
    expect(requestStub.callCount, 'one request').to.equal(1);
    return requestStub.firstCall.args[0] as ApiRequest;
  };
  const runCreate = (args: string[] = REQUIRED): Promise<unknown> =>
    ProdlyCreateScratchOrg.run(['--control-org', controlOrg.username, ...args]);
  const without = (flag: string): string[] => {
    const index = REQUIRED.indexOf(flag);
    return [...REQUIRED.slice(0, index), ...REQUIRED.slice(index + 2)];
  };

  beforeEach(async () => {
    await $$.stubAuths(controlOrg);
    requestStub = $$.SANDBOX.stub(api, 'request').resolves(JOB_STARTED);
    uxStubs = stubSfCommandUx($$.SANDBOX);
  });

  afterEach(() => {
    $$.restore();
  });

  it('posts the scratch org for the control org and prints the job ID', async () => {
    const result = await runCreate();

    const request = sentRequest();
    expect(request.method).to.equal('POST');
    expect(request.path).to.equal('/scratch-orgs');
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(request.body).to.deep.equal({
      changeTypeId: CHANGE_TYPE_ID,
      name: 'Pricing feature',
      adminEmail: 'admin@example.com',
    });
    expect(result).to.deep.equal(JOB_STARTED);
    expect(logs()).to.deep.equal([
      'Creating the scratch org started. Job ID: job-1',
      `Run "sf prodly get job --control-org ${controlOrg.username} --job-id job-1" to follow it.`,
    ]);
  });

  it('passes on the API error', async () => {
    requestStub.rejects(new Error('Change type not found'));

    const error = await expectError(() => runCreate());

    expect(error.message).to.equal('Change type not found');
    expect(logs()).to.deep.equal([]);
  });

  describe('flag rules', () => {
    for (const flag of ['change-type-id', 'name', 'admin-email']) {
      it(`requires --${flag}`, async () => {
        const error = await expectError(() => runCreate(without(`--${flag}`)));

        expect(error.message).to.include(`Missing required flag ${flag}`);
        expect(requestStub.called).to.equal(false);
      });
    }

    it('takes -n for --name', async () => {
      await runCreate([
        '--change-type-id',
        CHANGE_TYPE_ID,
        '-n',
        'Pricing feature',
        '--admin-email',
        'admin@example.com',
      ]);

      expect((sentRequest().body as { name: string }).name).to.equal('Pricing feature');
    });

    it('has no --username flag: Salesforce chooses the username', async () => {
      const error = await expectError(() => runCreate([...REQUIRED, '--username', 'admin@example.com']));

      expect(error.message).to.include('Nonexistent flag: --username');
    });

    it('has no --wait flag', async () => {
      const error = await expectError(() => runCreate([...REQUIRED, '--wait']));

      expect(error.message).to.include('Nonexistent flag: --wait');
    });
  });
});
