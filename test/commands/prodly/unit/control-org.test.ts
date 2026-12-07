import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { AnyJson } from '@salesforce/ts-types';
import { expect } from 'chai';
import ProdlyBranchFolders from '../../../../src/commands/prodly/branch-folders.js';
import ProdlyChangeTypes from '../../../../src/commands/prodly/change-types.js';
import ProdlyCheckin from '../../../../src/commands/prodly/checkin.js';
import ProdlyCheckout from '../../../../src/commands/prodly/checkout.js';
import ProdlyDeploy from '../../../../src/commands/prodly/deploy.js';
import ProdlyJobs from '../../../../src/commands/prodly/jobs.js';
import ProdlyManage from '../../../../src/commands/prodly/manage.js';
import ProdlyReleases from '../../../../src/commands/prodly/releases.js';
import ProdlyVersion from '../../../../src/commands/prodly/version.js';

const PRODLY_API_PATH = '/services/apexrest/PDRI/';
const COMPONENTS = '[{"type":"ApexClass","ids":["Foo"]}]';

type Runnable = { run: (argv: string[]) => Promise<unknown> };

describe('control org flag (--target-dev-hub)', () => {
  const $$ = new TestContext();
  let controlOrg: MockTestOrgData;
  let targetOrg: MockTestOrgData;
  let prodlyRequests: string[];
  let prodlyResponse: string | undefined;

  beforeEach(async () => {
    // Neither org is a Dev Hub: makeDevHub() is never called, and the fake connection
    // rejects the ScratchOrgInfo query the Salesforce CLI uses to detect one.
    controlOrg = new MockTestOrgData();
    targetOrg = new MockTestOrgData();
    prodlyRequests = [];
    prodlyResponse = undefined;
    await $$.stubAuths(controlOrg, targetOrg);
    stubSfCommandUx($$.SANDBOX);
    $$.fakeConnectionRequest = (request: AnyJson): Promise<AnyJson> => {
      const url = typeof request === 'string' ? request : (request as { url: string }).url;
      if (url.includes(PRODLY_API_PATH)) {
        prodlyRequests.push(url);
        if (prodlyResponse !== undefined) return Promise.resolve(prodlyResponse);
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    };
  });

  afterEach(() => {
    $$.restore();
  });

  it('runs against a control org that is not a Dev Hub', async () => {
    prodlyResponse = JSON.stringify({ jobs: [{ id: 'job-1', status: 'COMPLETED' }] });

    const result = await ProdlyJobs.run(['--target-dev-hub', controlOrg.username, '--job', 'job-1']);

    expect(result).to.deep.equal({ job: { id: 'job-1', status: 'COMPLETED' } });
    expect(prodlyRequests).to.deep.equal([`${controlOrg.instanceUrl}/services/apexrest/PDRI/v1/jobs/job-1`]);
  });

  it('accepts the -v short flag', async () => {
    prodlyResponse = JSON.stringify({ jobs: [{ id: 'job-1', status: 'COMPLETED' }] });

    await ProdlyJobs.run(['-v', controlOrg.username, '-j', 'job-1']);

    expect(prodlyRequests).to.deep.equal([`${controlOrg.instanceUrl}/services/apexrest/PDRI/v1/jobs/job-1`]);
  });

  it('accepts --control-org as an alias', async () => {
    prodlyResponse = JSON.stringify({ jobs: [{ id: 'job-1', status: 'COMPLETED' }] });

    await ProdlyJobs.run(['--control-org', controlOrg.username, '--job', 'job-1']);

    expect(prodlyRequests).to.deep.equal([`${controlOrg.instanceUrl}/services/apexrest/PDRI/v1/jobs/job-1`]);
  });

  it('defaults to the target-dev-hub config value, not target-org', async () => {
    prodlyResponse = JSON.stringify({ jobs: [{ id: 'job-1', status: 'COMPLETED' }] });
    await $$.stubConfig({ 'target-dev-hub': controlOrg.username, 'target-org': targetOrg.username });

    await ProdlyJobs.run(['--job', 'job-1']);

    expect(prodlyRequests).to.deep.equal([`${controlOrg.instanceUrl}/services/apexrest/PDRI/v1/jobs/job-1`]);
  });

  it('fails without calling Prodly when no control org is given and no default is set', async () => {
    await $$.stubConfig({ 'target-org': targetOrg.username });

    const error = await ProdlyJobs.run(['--job', 'job-1']).then(
      () => undefined,
      (e: Error) => e
    );

    expect(error?.message).to.include('--target-dev-hub');
    expect(prodlyRequests).to.deep.equal([]);
  });

  describe('every command reaches the Prodly API on a control org that is not a Dev Hub', () => {
    const commands: Array<[string, Runnable, (control: string, target: string) => string[]]> = [
      ['branch-folders', ProdlyBranchFolders, (control) => ['-v', control, '--list']],
      ['change-types --list', ProdlyChangeTypes, (control) => ['-v', control, '--list']],
      [
        'checkin',
        ProdlyCheckin,
        (control, target) => [
          '-v',
          control,
          '-o',
          target,
          '--comment',
          'CI checkin',
          '--metadata-quick-select-components',
          COMPONENTS,
        ],
      ],
      [
        'checkout',
        ProdlyCheckout,
        (control, target) => [
          '-v',
          control,
          '-o',
          target,
          '--name',
          'CI checkout',
          '--metadata-quick-select-components',
          COMPONENTS,
        ],
      ],
      [
        'deploy',
        ProdlyDeploy,
        (control, target) => [
          '-v',
          control,
          '-o',
          target,
          '--name',
          'CI deploy',
          '--destination',
          'f50616b6-57b1-4941-802f-ee0e2506f217',
          '--metadata-quick-select-components',
          COMPONENTS,
        ],
      ],
      ['jobs', ProdlyJobs, (control) => ['-v', control, '--job', 'job-1']],
      ['manage --list', ProdlyManage, (control, target) => ['-v', control, '-o', target, '--list']],
      ['releases --list', ProdlyReleases, (control) => ['-v', control, '--list']],
      [
        'version',
        ProdlyVersion,
        (control, target) => [
          '-v',
          control,
          '-o',
          target,
          '--source-branch',
          'main',
          '--instance',
          'f50616b6-57b1-4941-802f-ee0e2506f217',
        ],
      ],
    ];

    commands.forEach(([name, command, argv]) => {
      it(name, async () => {
        const error = await command.run(argv(controlOrg.username, targetOrg.username)).then(
          () => undefined,
          (e: Error) => e
        );

        // The fake Prodly API rejects every call, so the command fails either way.
        // What matters is that it got as far as calling Prodly in the control org.
        expect(error?.message).to.not.include('is not a Dev Hub');
        expect(prodlyRequests).to.have.length.greaterThan(0);
        expect(prodlyRequests[0]).to.include(`${controlOrg.instanceUrl}${PRODLY_API_PATH}`);
      });
    });
  });
});
