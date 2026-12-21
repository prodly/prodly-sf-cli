import { Messages } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../../src/api/client.js';
import { BranchFolder } from '../../../../src/api/types.js';
import ProdlyListBranchFolder from '../../../../src/commands/prodly/list/branch-folder.js';
import { expectError } from '../../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const FOLDERS: BranchFolder[] = [
  { id: 'a0B5g00000AbCdEEAV', path: '/metadata', type: 'Metadata', isDefault: true },
  { id: 'a0B5g00000XyZaEEAV', path: '/data', type: 'Data', isDefault: true },
  { id: 'a0B5g00000QrStEEAV', path: '/data/seed', type: 'Data', isDefault: false },
];

describe('prodly list branch-folder', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;

  beforeEach(async () => {
    await $$.stubAuths(controlOrg);
    requestStub = $$.SANDBOX.stub(api, 'request').resolves({ items: FOLDERS });
    uxStubs = stubSfCommandUx($$.SANDBOX);
  });

  afterEach(() => {
    $$.restore();
  });

  it('lists the branch folders of the control org in one table', async () => {
    const result = await ProdlyListBranchFolder.run(['--control-org', controlOrg.username]);

    expect(requestStub.calledOnce).to.equal(true);
    const request = requestStub.firstCall.args[0] as ApiRequest;
    expect(request.method).to.equal('GET');
    expect(request.path).to.equal('/branch-folders');
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(result).to.deep.equal({ items: FOLDERS });
    expect(uxStubs.table.calledOnce).to.equal(true);
    expect(uxStubs.table.firstCall.args[0]).to.have.property('data', FOLDERS);
  });

  it('returns the API response with --json', async () => {
    const result = await ProdlyListBranchFolder.run(['--control-org', controlOrg.username, '--json']);

    expect(result).to.deep.equal({ items: FOLDERS });
  });

  it('prints an empty table when the account has no branch folders', async () => {
    requestStub.resolves({ items: [] });

    const result = await ProdlyListBranchFolder.run(['--control-org', controlOrg.username]);

    expect(result).to.deep.equal({ items: [] });
    expect(uxStubs.table.firstCall.args[0]).to.have.deep.property('data', []);
  });

  it('passes on the API error', async () => {
    requestStub.rejects(new Error('Unauthorized'));

    const error = await expectError(() => ProdlyListBranchFolder.run(['--control-org', controlOrg.username]));

    expect(error.message).to.equal('Unauthorized');
    expect(uxStubs.table.called).to.equal(false);
  });

  it('requires a control org, even when target-org is set', async () => {
    await $$.stubConfig({ 'target-org': controlOrg.username });
    const error = await expectError(() => ProdlyListBranchFolder.run([]));

    expect(error.message).to.include('Missing required flag control-org');
    expect(requestStub.called).to.equal(false);
  });
});
