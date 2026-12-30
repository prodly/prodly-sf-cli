import { Messages } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../../src/api/client.js';
import { ChangeType } from '../../../../src/api/types.js';
import ProdlyListChangeType from '../../../../src/commands/prodly/list/change-type.js';
import { expectError } from '../../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const BASE: Omit<ChangeType, 'id' | 'name' | 'source'> = {
  environmentType: 'Scratch Org',
  durationDays: 7,
  features: null,
  metadataRollbackOnFailure: true,
  skipDataOnMetadataFailure: false,
  dataSet: null,
  deploymentPlan: null,
  metadataFilter: null,
  apexClass: null,
  packageIds: [],
};
const CHANGE_TYPES: ChangeType[] = [
  {
    ...BASE,
    id: 'a1h5g000000ChTyAAK',
    name: 'Feature org',
    source: {
      orgId: '00D5g000000AbCdEAK',
      name: 'Control',
      url: 'https://control-example.my.salesforce.com',
      type: 'Production',
      isControl: true,
    },
  },
  { ...BASE, id: 'a1h5g000000ChTzAAK', name: 'Bare org', source: null },
];

describe('prodly list change-type', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;

  beforeEach(async () => {
    await $$.stubAuths(controlOrg);
    requestStub = $$.SANDBOX.stub(api, 'request').resolves({ items: CHANGE_TYPES });
    uxStubs = stubSfCommandUx($$.SANDBOX);
  });

  afterEach(() => {
    $$.restore();
  });

  it('lists the change types of the control org in one table, with the source instance by name', async () => {
    const result = await ProdlyListChangeType.run(['--control-org', controlOrg.username]);

    expect(requestStub.calledOnce).to.equal(true);
    const request = requestStub.firstCall.args[0] as ApiRequest;
    expect(request.method).to.equal('GET');
    expect(request.path).to.equal('/change-types');
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(result).to.deep.equal({ items: CHANGE_TYPES });
    const table = uxStubs.table.firstCall.args[0] as {
      data: Array<Record<string, unknown>>;
      columns: Array<{ key: string }>;
    };
    expect(table.columns.map((column) => column.key)).to.deep.equal([
      'name',
      'id',
      'environmentType',
      'sourceName',
      'durationDays',
    ]);
    expect(table.data.map((row) => row.sourceName)).to.deep.equal(['Control', null]);
  });

  it('has the alias list change-types', () => {
    expect(ProdlyListChangeType.aliases).to.deep.equal(['prodly:list:change-types']);
  });

  it('passes on the API error', async () => {
    requestStub.rejects(new Error('Unauthorized'));

    const error = await expectError(() => ProdlyListChangeType.run(['--control-org', controlOrg.username]));

    expect(error.message).to.equal('Unauthorized');
    expect(uxStubs.table.called).to.equal(false);
  });

  it('requires a control org', async () => {
    const error = await expectError(() => ProdlyListChangeType.run([]));

    expect(error.message).to.include('Missing required flag control-org');
    expect(requestStub.called).to.equal(false);
  });
});
