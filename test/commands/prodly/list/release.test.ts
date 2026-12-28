import { Messages } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../../src/api/client.js';
import { Release } from '../../../../src/api/types.js';
import ProdlyListRelease from '../../../../src/commands/prodly/list/release.js';
import { expectError } from '../../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const RELEASES: Release[] = [
  {
    id: 'a5H5g000000RelEAAS',
    name: 'Spring pricing',
    description: 'New price books',
    status: 'Ready',
    createdAt: '2026-12-01T09:30:00Z',
    createdBy: 'Pat Example',
  },
  { id: 'a5H5g000000RemEAAS', name: null, description: null, status: null, createdAt: null, createdBy: null },
];

describe('prodly list release', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;

  beforeEach(async () => {
    await $$.stubAuths(controlOrg);
    requestStub = $$.SANDBOX.stub(api, 'request').resolves({ items: RELEASES });
    uxStubs = stubSfCommandUx($$.SANDBOX);
  });

  afterEach(() => {
    $$.restore();
  });

  it('lists the releases of the control org in one table', async () => {
    const result = await ProdlyListRelease.run(['--control-org', controlOrg.username]);

    expect(requestStub.calledOnce).to.equal(true);
    const request = requestStub.firstCall.args[0] as ApiRequest;
    expect(request.method).to.equal('GET');
    expect(request.path).to.equal('/releases');
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(result).to.deep.equal({ items: RELEASES });
    expect(uxStubs.table.calledOnce).to.equal(true);
    const table = uxStubs.table.firstCall.args[0] as { data: unknown; columns: Array<{ key: string }> };
    expect(table.data).to.equal(RELEASES);
    expect(table.columns.map((column) => column.key)).to.deep.equal(['name', 'id', 'status', 'createdAt', 'createdBy']);
  });

  it('has the alias list releases', () => {
    expect(ProdlyListRelease.aliases).to.deep.equal(['prodly:list:releases']);
  });

  it('passes on the API error', async () => {
    requestStub.rejects(new Error('Unauthorized'));

    const error = await expectError(() => ProdlyListRelease.run(['--control-org', controlOrg.username]));

    expect(error.message).to.equal('Unauthorized');
    expect(uxStubs.table.called).to.equal(false);
  });

  it('requires a control org', async () => {
    const error = await expectError(() => ProdlyListRelease.run([]));

    expect(error.message).to.include('Missing required flag control-org');
    expect(requestStub.called).to.equal(false);
  });
});
