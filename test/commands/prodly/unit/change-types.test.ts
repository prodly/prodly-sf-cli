import { Messages, SfError } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import { AnyJson } from '@salesforce/ts-types';
import { expect } from 'chai';
import ProdlyChangeTypes from '../../../../src/commands/prodly/change-types.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);

describe('prodly:change-types', () => {
  const $$ = new TestContext();

  afterEach(() => {
    $$.restore();
  });

  it('says in its help that --create needs the control org to be a Dev Hub', () => {
    const controlOrgSummary = ProdlyChangeTypes.flags['target-dev-hub'].summary ?? '';
    const createSummary = ProdlyChangeTypes.flags.create.summary ?? '';

    expect(controlOrgSummary).to.include('Dev Hub only when using `--create`');
    expect(controlOrgSummary).to.not.include('It does not have to be a Dev Hub');
    expect(createSummary).to.include('Dev Hub');
  });

  it('should throw an error when target dev hub is not provided', async () => {
    try {
      await ProdlyChangeTypes.run([]);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include('No default control org found');
      }
    }
  });

  it('should throw an error when create or list flags are not provided.', async () => {
    try {
      await ProdlyChangeTypes.run(['--target-dev-hub', 'test']);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include('Must provide either --create or --list flag');
      }
    }
  });

  it('should throw an error when both create and list flags are provided.', async () => {
    try {
      await ProdlyChangeTypes.run(['--target-dev-hub', 'test', '--create', '--list']);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include('Cannot use --create and --list flags together');
      }
    }
  });

  it('should throw an error when create flag is provided but name username or id are not provided', async () => {
    try {
      await ProdlyChangeTypes.run(['--target-dev-hub', 'test', '--create', '--id', 'test']);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include('Must provide --name, --username, and --id flags when using --create');
      }
    }
  });

  describe('create', () => {
    const changeType = {
      dataset: { id: 'a0A000000000001', name: 'Accounts' },
      durationDays: 7,
      id: 'a1h3t00000JN9lhAAD',
      managedEnvironment: { instanceId: 'f50616b6-57b1-4941-802f-ee0e2506f217' },
      salesforcePackageIds: ['04t000000000001'],
    };
    let controlOrg: MockTestOrgData;
    let instanceRequests: Array<{ environment: { envType: string; orgName: string; username: string } }>;

    const runCreate = (): Promise<unknown> =>
      ProdlyChangeTypes.run([
        '--target-dev-hub',
        controlOrg.username,
        '--create',
        '--id',
        'a1h3t00000JN9lhAAD',
        '--name',
        'SO FROM CLI',
        '--username',
        'username@example.com',
      ]);

    beforeEach(() => {
      controlOrg = new MockTestOrgData();
      instanceRequests = [];
      stubSfCommandUx($$.SANDBOX);
      // Rejects everything but the Prodly API, including the ScratchOrgInfo query used to detect a Dev Hub.
      $$.fakeConnectionRequest = (request: AnyJson): Promise<AnyJson> => {
        const { body, url } =
          typeof request === 'string' ? { body: undefined, url: request } : (request as { body?: string; url: string });
        if (url.endsWith('/services/apexrest/PDRI/v1/change-types/a1h3t00000JN9lhAAD')) {
          return Promise.resolve(JSON.stringify({ changeTypes: [changeType] }));
        }
        if (url.endsWith('/services/apexrest/PDRI/v1/instances') && body) {
          instanceRequests.push(JSON.parse(body) as (typeof instanceRequests)[number]);
          return Promise.resolve(JSON.stringify({ jobs: [{ id: 'job-1' }] }));
        }
        return Promise.reject(new Error(`Unexpected request: ${url}`));
      };
    });

    it('submits the scratch org job when the control org is a Dev Hub', async () => {
      controlOrg.makeDevHub();
      await $$.stubAuths(controlOrg);

      const result = await runCreate();

      expect(result).to.deep.equal({ jobId: 'job-1', message: 'Scratch org creation job submitted' });
      expect(instanceRequests).to.have.length(1);
      expect(instanceRequests[0].environment).to.include({
        envType: 'scratch_org',
        orgName: 'SO FROM CLI',
        username: 'username@example.com',
      });
    });

    it('fails with a clear error, and submits nothing, when the control org is not a Dev Hub', async () => {
      await $$.stubAuths(controlOrg);

      const error = await runCreate().then(
        () => undefined,
        (e: Error) => e
      );

      expect(error?.message).to.include(`${controlOrg.username} is not a Dev Hub`);
      expect(instanceRequests).to.deep.equal([]);
    });
  });
});
