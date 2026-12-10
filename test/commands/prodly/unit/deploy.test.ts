import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
        expect(error.message).to.include('No default dev hub found');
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
    let requestUrls: string[];
    // The sf flag parser identifies --target-org and --target-dev-hub with an Organization query
    // before run() starts; any other request comes from the command
    const commandRequests = (): string[] => requestUrls.filter((url) => !url.includes('FROM%20Organization'));

    const runDeploy = (flags: string[], components = '[{"type":"ApexClass","ids":["Foo"]}]'): Promise<unknown> =>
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
        components,
        ...flags,
      ]);

    beforeEach(async () => {
      deployBody = undefined;
      requestUrls = [];
      await $$.stubAuths(testOrg, hubOrg);
      $$.fakeConnectionRequest = (request: AnyJson): Promise<AnyJson> => {
        const { body, url } = request as { body: string; url: string };
        requestUrls.push(url);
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

    describe('with the component list in a file', () => {
      let dir: string;

      beforeEach(() => {
        dir = mkdtempSync(join(tmpdir(), 'prodly-deploy-'));
      });

      afterEach(() => {
        rmSync(dir, { recursive: true, force: true });
      });

      it('sends the same request body as with the inline list', async () => {
        await runDeploy(['--test-option', 'RunLocalTests']);
        const inlineBody = deployBody;
        const path = join(dir, 'components.json');
        writeFileSync(path, '[{"type":"ApexClass","ids":["Foo"]}]');

        const result = await runDeploy(['--test-option', 'RunLocalTests'], path);

        expect(result).to.deep.equal({ jobId: 'job-1', message: 'Deployment launched' });
        expect(deployBody).to.deep.equal(inlineBody);
        expect(deployBody?.metadata).to.have.deep.property('quickDeploymentComponents', [
          { type: 'ApexClass', ids: ['Foo'] },
        ]);
      });

      it('fails before any request when the file is malformed', async () => {
        const path = join(dir, 'components.json');
        writeFileSync(path, 'not json');
        let caught: unknown;
        try {
          // No --source or --destination, so the command would look up managed instances first
          await ProdlyDeploy.run([
            '--target-org',
            testOrg.username,
            '--target-dev-hub',
            hubOrg.username,
            '--name',
            'CI deployment',
            '--metadata-quick-select-components',
            path,
          ]);
        } catch (error) {
          caught = error;
        }

        expect((caught as Error).message).to.include(
          `Invalid JSON format for metadata-quick-select-components flag in file "${path}"`
        );
        expect(commandRequests()).to.deep.equal([]);
      });
    });
  });
});
