import { Messages, SfError } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { AnyJson } from '@salesforce/ts-types';
import { expect } from 'chai';
import ProdlyDeploy from '../../../../src/commands/prodly/deploy.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const prodlyMessages = Messages.loadMessages('prodlysfcli', 'prodly');

describe('prodly:deploy', () => {
  const $$ = new TestContext();

  afterEach(() => {
    $$.restore();
  });

  it('should throw an error when target dev hub is not provided', async () => {
    try {
      await ProdlyDeploy.run(['--target-org', 'test']);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include('No default control org found');
      }
    }
  });

  it('should throw an error when target org is not provided', async () => {
    try {
      await ProdlyDeploy.run(['--target-dev-hub', 'test']);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include('No default environment found');
      }
    }
  });

  it('should throw an error when deployment name flag is not provided.', async () => {
    try {
      await ProdlyDeploy.run(['--target-org', 'test', '--target-dev-hub', 'test', '--dataset', 'test']);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include('Missing required flag name');
      }
    }
  });

  it('should throw an error when data set or deployment flags are not provided.', async () => {
    try {
      await ProdlyDeploy.run(['--target-org', 'test', '--target-dev-hub', 'test', '--name', 'test']);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include(prodlyMessages.getMessage('errorNoDatasetAndPlanFlags', []));
      }
    }
  });

  it('should throw an error when both data set and deployment flags are provided.', async () => {
    try {
      await ProdlyDeploy.run([
        '--target-org',
        'test',
        '--target-dev-hub',
        'test',
        '-t',
        'test',
        '-p',
        'test',
        '--name',
        'test',
      ]);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include(prodlyMessages.getMessage('errorDatasetAndPlanFlags', []));
      }
    }
  });

  it('should throw an error when query filter flag is provided without a dataset flag', async () => {
    try {
      await ProdlyDeploy.run([
        '--target-org',
        'test',
        '--target-dev-hub',
        'test',
        '--plan',
        'test',
        '--filter',
        'test',
        '--name',
        'test',
      ]);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include('All of the following must be provided when using --filter: --dataset');
      }
    }
  });

  it('should not require dataset or plan when metadata quick select components are provided.', async () => {
    try {
      await ProdlyDeploy.run([
        '--target-org',
        'test',
        '--target-dev-hub',
        'test',
        '--name',
        'test',
        '--metadata-quick-select-components',
        '[{"type":"Profile","ids":["Profile1"]}]',
      ]);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.not.include(prodlyMessages.getMessage('errorNoDatasetAndPlanFlags', []));
      }
    }
  });

  it('should throw an error when test-option flag is provided without metadata-quick-select-components', async () => {
    try {
      await ProdlyDeploy.run([
        '--target-org',
        'test',
        '--target-dev-hub',
        'test',
        '--name',
        'test',
        '--test-option',
        'RunLocalTests',
        '--dataset',
        'test',
      ]);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include(
          'All of the following must be provided when using --test-option: --metadata-quick-select-components'
        );
      }
    }
  });

  describe('deploy request', () => {
    const testOrg = new MockTestOrgData();
    const hubOrg = new MockTestOrgData();
    hubOrg.makeDevHub();
    let deployBody: { metadata: Record<string, unknown> } | undefined;

    const runDeploy = (flags: string[]): Promise<unknown> =>
      ProdlyDeploy.run([
        '--target-org',
        testOrg.username,
        '--target-dev-hub',
        hubOrg.username,
        '--source',
        'source-instance-id',
        '--destination',
        'destination-instance-id',
        '--name',
        'CI deployment',
        '--metadata-quick-select-components',
        '[{"type":"ApexClass","ids":["Foo"]}]',
        ...flags,
      ]);

    beforeEach(async () => {
      deployBody = undefined;
      await $$.stubAuths(testOrg, hubOrg);
      $$.fakeConnectionRequest = (request: AnyJson): Promise<AnyJson> => {
        const { body, url } = request as { body: string; url: string };
        if (url.endsWith('/services/apexrest/PDRI/v1/instances/destination-instance-id/deploy')) {
          deployBody = JSON.parse(body) as typeof deployBody;
          return Promise.resolve(JSON.stringify({ jobs: [{ id: 'job-1' }] }));
        }
        return Promise.reject(new Error(`Unexpected request: ${url}`));
      };
    });

    it('asks for metadata rollback on failure by default', async () => {
      await runDeploy([]);

      expect(deployBody?.metadata).to.have.property('metadataRollbackOnFailure', true);
    });

    it('turns off metadata rollback on failure with --no-metadata-rollback-on-failure', async () => {
      await runDeploy(['--no-metadata-rollback-on-failure']);

      expect(deployBody?.metadata).to.have.property('metadataRollbackOnFailure', false);
    });
  });
});
