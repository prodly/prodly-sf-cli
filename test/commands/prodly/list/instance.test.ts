import { Messages } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../../src/api/client.js';
import { Instance } from '../../../../src/api/types.js';
import ProdlyListInstance from '../../../../src/commands/prodly/list/instance.js';
import { expectError } from '../../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const INSTANCES: Instance[] = [
  {
    id: '5f0c1d2e-3f4a-4b5c-8d6e-7f8a9b0c1d2e',
    orgId: '00D5g000000AbCdEAK',
    name: 'Control',
    url: 'https://control-example.my.salesforce.com',
    type: 'Production',
    connectionId: 'a015g00000AbCdEAAV',
    isControl: true,
  },
  {
    id: '9a2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a',
    orgId: '00D5g000000XyZaEAK',
    name: 'UAT',
    url: null,
    type: null,
    connectionId: null,
    isControl: false,
  },
];

describe('prodly list instance', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;

  beforeEach(async () => {
    await $$.stubAuths(controlOrg);
    requestStub = $$.SANDBOX.stub(api, 'request').resolves({ items: INSTANCES });
    uxStubs = stubSfCommandUx($$.SANDBOX);
  });

  afterEach(() => {
    $$.restore();
  });

  it('lists the instances of the control org in one table', async () => {
    const result = await ProdlyListInstance.run(['--control-org', controlOrg.username]);

    expect(requestStub.calledOnce).to.equal(true);
    const request = requestStub.firstCall.args[0] as ApiRequest;
    expect(request.method).to.equal('GET');
    expect(request.path).to.equal('/instances');
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(result).to.deep.equal({ items: INSTANCES });
    expect(uxStubs.table.calledOnce).to.equal(true);
    expect(uxStubs.table.firstCall.args[0]).to.have.property('data', INSTANCES);
  });

  it('passes on the API error', async () => {
    requestStub.rejects(new Error('Unauthorized'));

    const error = await expectError(() => ProdlyListInstance.run(['--control-org', controlOrg.username]));

    expect(error.message).to.equal('Unauthorized');
    expect(uxStubs.table.called).to.equal(false);
  });

  it('requires a control org, even when target-org is set', async () => {
    await $$.stubConfig({ 'target-org': controlOrg.username });
    const error = await expectError(() => ProdlyListInstance.run([]));

    expect(error.message).to.include('Missing required flag control-org');
    expect(requestStub.called).to.equal(false);
  });
});
