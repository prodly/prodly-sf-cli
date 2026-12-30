import { Messages } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { api, ApiRequest } from '../../../../src/api/client.js';
import { ChangeType } from '../../../../src/api/types.js';
import ProdlyGetChangeType from '../../../../src/commands/prodly/get/change-type.js';
import { expectError } from '../../../expect-error.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

const CHANGE_TYPE_ID = 'a1h5g000000ChTyAAK';
const FULL: ChangeType = {
  id: CHANGE_TYPE_ID,
  name: 'Feature org',
  environmentType: 'Scratch Org',
  durationDays: 7,
  features: 'Communities;ServiceCloud',
  metadataRollbackOnFailure: true,
  skipDataOnMetadataFailure: false,
  source: {
    orgId: '00D5g000000AbCdEAK',
    name: 'Control',
    url: 'https://control-example.my.salesforce.com',
    type: 'Production',
    isControl: true,
  },
  dataSet: { id: 'a0B5g000000DaTaEAC', name: 'Price books' },
  deploymentPlan: { id: 'a0C5g000000PlAnEAC', name: 'Pricing plan' },
  metadataFilter: { id: 'a0D5g000000FiLtEAC', name: null },
  apexClass: null,
  packageIds: ['04t5g000000PkG1AAC', '04t5g000000PkG2AAC'],
};
const BARE: ChangeType = {
  ...FULL,
  environmentType: null,
  durationDays: null,
  features: null,
  source: null,
  dataSet: null,
  deploymentPlan: null,
  metadataFilter: null,
  packageIds: [],
};

describe('prodly get change-type', () => {
  const $$ = new TestContext();
  const controlOrg = new MockTestOrgData();
  let requestStub: SinonStub;
  let uxStubs: ReturnType<typeof stubSfCommandUx>;

  const runGet = (id = CHANGE_TYPE_ID): Promise<unknown> =>
    ProdlyGetChangeType.run(['--control-org', controlOrg.username, '--change-type-id', id]);
  const printed = (): Record<string, unknown> => uxStubs.styledObject.firstCall.args[0] as Record<string, unknown>;

  beforeEach(async () => {
    await $$.stubAuths(controlOrg);
    requestStub = $$.SANDBOX.stub(api, 'request').resolves(FULL);
    uxStubs = stubSfCommandUx($$.SANDBOX);
  });

  afterEach(() => {
    $$.restore();
  });

  it("gets the change type for the control org and prints its fields", async () => {
    const result = await runGet();

    expect(requestStub.calledOnce).to.equal(true);
    const request = requestStub.firstCall.args[0] as ApiRequest;
    expect(request.method).to.equal('GET');
    expect(request.path).to.equal(`/change-types/${CHANGE_TYPE_ID}`);
    expect(request.org.getUsername()).to.equal(controlOrg.username);
    expect(result).to.deep.equal(FULL);
    expect(printed()).to.deep.equal({
      Name: 'Feature org',
      ID: CHANGE_TYPE_ID,
      'Environment Type': 'Scratch Org',
      Source: 'Control (00D5g000000AbCdEAK)',
      Packages: '04t5g000000PkG1AAC, 04t5g000000PkG2AAC',
      Features: 'Communities, ServiceCloud',
      'Metadata Filter': '(a0D5g000000FiLtEAC)',
      'Data Set': 'Price books (a0B5g000000DaTaEAC)',
      'Deployment Plan': 'Pricing plan (a0C5g000000PlAnEAC)',
      'Duration (Days)': 7,
    });
  });

  it('leaves out the fields the change type has no value for', async () => {
    requestStub.resolves(BARE);

    await runGet();

    expect(printed()).to.deep.equal({ Name: 'Feature org', ID: CHANGE_TYPE_ID });
  });

  it('puts the change type ID in the path encoded', async () => {
    await runGet('a/b');

    expect((requestStub.firstCall.args[0] as ApiRequest).path).to.equal('/change-types/a%2Fb');
  });

  it('passes on the API error', async () => {
    requestStub.rejects(new Error(`Change type ${CHANGE_TYPE_ID} was not found`));

    const error = await expectError(() => runGet());

    expect(error.message).to.equal(`Change type ${CHANGE_TYPE_ID} was not found`);
    expect(uxStubs.styledObject.called).to.equal(false);
  });

  it('requires --change-type-id', async () => {
    const error = await expectError(() => ProdlyGetChangeType.run(['--control-org', controlOrg.username]));

    expect(error.message).to.include('Missing required flag change-type-id');
    expect(requestStub.called).to.equal(false);
  });
});
